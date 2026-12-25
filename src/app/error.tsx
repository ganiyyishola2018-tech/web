"use client";
import { useEffect } from "react";
import { Button } from "@/components/client";
import { Empty } from "@/components/ui";
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <main className="mx-auto max-w-2xl px-4 py-16"><Empty icon="wifi-off" title="This page did not load" action={<Button onClick={reset}>Try again</Button>}>It may be a connection problem. Nothing you saved has been lost.{error.digest && ` Reference: ${error.digest}`}</Empty></main>;
}
