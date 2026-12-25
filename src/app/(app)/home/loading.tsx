import { MeScene, Sheet, Stat } from "@/components/scene";
import { Skeleton } from "@/components/ui";
export default function Loading() {
  return <><MeScene on="home" ghost><div className="mt-6 grid grid-cols-3 gap-4 sm:max-w-sm">{["Registered", "Verified", "Reported"].map((l) => <Stat key={l} n={null} label={l} href="/assets" />)}</div></MeScene>
    <Sheet><div role="status" aria-label="Loading"><Skeleton className="h-19" /><div className="mt-3 grid grid-cols-2 grid-rows-[6.5rem_6.5rem] gap-3"><Skeleton className="row-span-2" /><Skeleton /><Skeleton /></div></div></Sheet></>;
}
