import type { Metadata } from "next";
import { headers } from "next/headers";
import { Results } from "@/components/result";
import { Empty, LinkButton, PageHeader } from "@/components/ui";
import { AppError } from "@/server/errors";
import { checkReference, type PublicCheck } from "@/server/public";
import { clientIp } from "@/server/ratelimit";

export const metadata: Metadata = { title: "Device record", robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ ref: string }> }) {
  const ref = decodeURIComponent((await params).ref);
  let check: PublicCheck | null = null, problem: string | null = null;
  try { check = await checkReference(ref, clientIp(await headers())); } catch (e) { if (!(e instanceof AppError)) throw e; problem = e.message; }
  const again = <LinkButton href="/verify" variant="secondary" className="mt-4 w-full">Check another device</LinkButton>;
  if (!check) return <><PageHeader title="Device record" /><Empty icon="search" title="We could not check that" action={<LinkButton href="/verify">Check another way</LinkButton>}>{problem}</Empty></>;
  if (!check.results.length) return <><PageHeader title="Device record" /><Empty icon="search" title={`No record for ${check.query}`} action={<LinkButton href="/verify">Check another way</LinkButton>}>This IDENTRA ID does not exist. If it came with a device, be careful: the code may be made up.</Empty></>;
  return <><PageHeader title="Device record" sub="Public information only. Owner details are never shown." /><Results check={check} />{again}</>;
}
