/** A device card takes the colour its owner gave the device. Every tone is dark enough for white text. */
const TINTS: [RegExp, string, string][] = [
  [/black|graphite|midnight|onyx|phantom/i, "#17191d", "#2b2e35"],
  [/silver|grey|gray|white|titan|platinum|chrome/i, "#3a4353", "#505b6e"],
  [/gold|beige|cream|bronze|brown|champagne|sand|copper/i, "#54390f", "#6d4b16"],
  [/orange|coral|peach|amber/i, "#7a3410", "#944316"],
  [/yellow|lemon/i, "#5c4705", "#755b0a"],
  [/pink|rose|magenta|lilac/i, "#7a2450", "#963264"],
  [/red|wine|burgundy|maroon/i, "#6a1a28", "#852536"],
  [/purple|violet|lavender|plum/i, "#3b2470", "#50338f"],
  [/green|mint|olive|sage|teal/i, "#0c4636", "#145c48"],
  [/blue|navy|cyan|sky|indigo/i, "#1a3a96", "#2550be"],
];
export const tint = (colour?: string | null): Record<"--tint" | "--tint-2", string> => {
  const t = colour ? TINTS.find(([r]) => r.test(colour)) : undefined;
  return { "--tint": t?.[1] ?? "#101b32", "--tint-2": t?.[2] ?? "#1d3159" };
};
