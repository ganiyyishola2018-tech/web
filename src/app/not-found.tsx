import { Empty, LinkButton } from "@/components/ui";
import { PublicShell } from "@/components/shell";
export default function NotFound() {
  return <PublicShell><Empty icon="search" title="We could not find that page" action={<><LinkButton href="/">Go to the start</LinkButton><LinkButton href="/verify" variant="secondary">Check a device</LinkButton></>}>The link may be old, or the record may belong to another account.</Empty></PublicShell>;
}
