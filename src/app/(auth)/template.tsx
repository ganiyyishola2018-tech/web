import { PageMotion } from "@/components/motion";
export default function Template({ children }: { children: React.ReactNode }) { return <PageMotion className="flex flex-1 flex-col">{children}</PageMotion>; }
