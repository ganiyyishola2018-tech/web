import type { Metadata } from "next";
import { ActionButton } from "@/components/client";
import { Conversation, Refresh, ReportConversation } from "@/components/forms";
import { Notice, PageHeader } from "@/components/ui";
import { getThread } from "@/server/contact";
import { or404 } from "@/server/page";
import { pageUser } from "@/server/session";
export const metadata: Metadata = { title: "Conversation" };
const WHY: Record<string, string> = { found: "They say they found it.", offered_for_sale: "They say someone is selling it.", other: "They have something to tell you." };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, { thread: t, messages } = await or404(getThread(await pageUser(), id)), open = ["pending", "accepted"].includes(t.status);
  return (<><PageHeader title={`${t.brand} ${t.model}`} sub={<><span className="ref">{t.reference}</span>, {t.is_owner ? "with someone who contacted you" : "with the owner"}</>} back={{ href: "/messages", label: "Messages" }} />
    {t.status === "accepted" && <div className="mb-5"><Notice icon="shield-alert" title="Stay safe">Meet in a busy public place, or hand the device over at a police station. Never pay in advance to get a device back.</Notice></div>}
    <div className={`mb-2 max-w-[82%] rounded-2xl px-4 py-2.5 break-words whitespace-pre-wrap ${t.is_owner ? "rounded-bl-md bg-sunken" : "ml-auto rounded-br-md bg-blue text-white"}`}>{t.message}</div>
    {t.status === "pending" && (t.is_owner ? <div className="card mt-5 p-4"><p className="font-semibold">{WHY[t.reason]}</p><p className="mt-1 text-muted">Accept to exchange messages here. They will not see your name or contact details.</p><div className="mt-4 grid grid-cols-2 gap-2"><ActionButton path={`contact/${id}/answer/reject`} done="Request declined">Decline</ActionButton><ActionButton variant="primary" path={`contact/${id}/answer/accept`}>Accept</ActionButton></div></div> : <p className="mt-5 text-center text-muted">Waiting for the owner to answer. We will notify you.<Refresh /></p>)}
    {t.status === "accepted" && <Conversation id={id} initial={messages.map((m) => ({ ...m, created_at: String(m.created_at) }))} />}
    {!open && <><ol className="grid gap-2">{messages.map((m) => <li key={m.id} className={`max-w-[82%] rounded-2xl px-4 py-2.5 break-words whitespace-pre-wrap ${m.mine ? "justify-self-end bg-blue text-white" : "justify-self-start bg-sunken"}`}>{m.body}</li>)}</ol><p className="mt-5 text-center text-muted">{t.status === "rejected" ? (t.is_owner ? "You declined this request." : "The owner declined this request.") : "This conversation is closed."}</p></>}
    <div className="mt-8 flex flex-wrap items-start gap-2 border-t border-line pt-4">{t.status === "accepted" && <ActionButton size="sm" variant="ghost" path={`contact/${id}/answer/close`} confirm={{ title: "End this conversation?", text: "Neither of you will be able to send more messages.", action: "End it" }}>End conversation</ActionButton>}{t.reported ? <p className="text-sm text-muted">You reported this conversation. Our moderators will review it.</p> : <ReportConversation id={id} />}</div></>);
}
