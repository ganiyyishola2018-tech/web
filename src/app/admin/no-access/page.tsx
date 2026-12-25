import { Empty, LinkButton } from "@/components/ui";
export default function Page() { return <Empty icon="lock" title="Your role does not include this" action={<LinkButton href="/admin">Back to overview</LinkButton>}>Ask a super admin if you need access.</Empty>; }
