import type { Metadata } from "next";
import { Reset } from "@/components/auth";
export const metadata: Metadata = { title: "Choose a new password", referrer: "no-referrer" };
export default function Page() { return <Reset />; }
