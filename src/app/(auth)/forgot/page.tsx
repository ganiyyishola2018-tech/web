import type { Metadata } from "next";
import { Forgot } from "@/components/auth";
export const metadata: Metadata = { title: "Reset your password", referrer: "no-referrer" };
export default function Page() { return <Forgot />; }
