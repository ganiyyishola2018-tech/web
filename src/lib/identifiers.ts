// Pure helpers shared by browser and server. No secrets here.
export type IdentifierKind = "imei" | "serial" | "manufacturer_id" | "other";

export const KIND_LABEL: Record<IdentifierKind, string> = {
  imei: "IMEI", serial: "Serial number", manufacturer_id: "Manufacturer ID", other: "Other unique number",
};
export const KIND_HELP: Record<IdentifierKind, string> = {
  imei: "A 15-digit number unique to every phone. Dial *#06# to see it. Phones with two SIMs have two, so add both.",
  serial: "The number a manufacturer gives each unit. Look in Settings, on the box, or on a label on the device.",
  manufacturer_id: "Any other unique number set by the maker, such as an EID, MEID or service tag.",
  other: "A unique number that is not from the manufacturer, such as an engraved asset tag.",
};

export function normalizeIdentifier(kind: IdentifierKind, raw: string) {
  const s = raw.normalize("NFKC").toUpperCase();
  return kind === "imei" ? s.replace(/[\s\-./]/g, "") : s.replace(/[\s\-_./:]/g, "");
}

export function luhnValid(digits: string) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Returns a plain-language problem, or null when the value is acceptable. */
export function identifierProblem(kind: IdentifierKind, raw: string): string | null {
  const v = normalizeIdentifier(kind, raw);
  if (!v) return `Enter the ${KIND_LABEL[kind]}.`;
  if (kind === "imei") {
    if (!/^\d+$/.test(v)) return "An IMEI contains digits only.";
    if (v.length === 16 || v.length === 17) return "That looks like an IMEISV. Enter only the 15-digit IMEI.";
    if (v.length !== 15) return `An IMEI has 15 digits. You entered ${v.length}.`;
    if (/^(\d)\1+$/.test(v) || !luhnValid(v)) return "That is not a valid IMEI. Check each digit and try again.";
    return null;
  }
  if (!/^[A-Z0-9]+$/.test(v)) return "Use letters and numbers only.";
  if (v.length < 4) return "That looks too short to be unique.";
  if (v.length > 40) return "That is longer than we can accept (40 characters).";
  if (/^(.)\1+$/.test(v) || ["UNKNOWN", "NONE", "SERIAL", "SERIALNUMBER", "TOBEFILLEDBYOEM", "DEFAULTSTRING", "SYSTEMSERIALNUMBER"].includes(v) || "1234567890".startsWith(v))
    return "That is a placeholder, not a unique number.";
  return null;
}

export const normalizeBrand = (b: string) =>
  b.normalize("NFKD").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/(INC|LTD|CORP|CORPORATION|ELECTRONICS|COLTD)$/, "") || b.toUpperCase();

/** Accepts sloppy input ("idt 8k42 m9ix") and returns a canonical reference, or null. */
export function parseReference(raw: string): string | null {
  const s = raw.trim().toUpperCase().replace(/^.*\/V\//, "").replace(/[?#].*$/, "").replace(/[^A-Z0-9]/g, "");
  const body = s.startsWith("IDT") ? s.slice(3) : s.startsWith("1DT") ? s.slice(3) : null;
  if (!body || body.length !== 8) return null;
  const fixed = body.replace(/O/g, "0").replace(/[IL]/g, "1");
  return /^[0-9A-HJKMNP-TV-Z]{8}$/.test(fixed) ? `IDT-${fixed.slice(0, 4)}-${fixed.slice(4)}` : null;
}

export const maskIdentifier = (last4: string) => `•••• ${last4}`;
