/** Each screen settles in quickly. Kept short, because people see it many times a day. */
export default function Template({ children }: { children: React.ReactNode }) { return <div className="flex flex-1 animate-page flex-col">{children}</div>; }
