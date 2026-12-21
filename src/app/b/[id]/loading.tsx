import { Bone } from "@/components/skeletons";

/** A band page: back button, the band's name over its photo, then the first sections. */
export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading band" className="isolate relative min-h-dvh w-full">
      <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[480px] md:h-[560px] -z-10 bg-stage skeleton-shimmer" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[480px] md:h-[560px] -z-10 bg-[linear-gradient(180deg,transparent_40%,var(--color-ink))]" />
      <div className="w-full mx-auto max-w-[560px] md:max-w-[1000px] px-5 md:px-10 pb-32">
        <div className="pt-safe mt-3 md:mt-6 h-10">
          <Bone className="size-10" />
        </div>
        <div className="pt-[180px] md:pt-[260px] flex flex-col gap-3">
          <Bone className="h-3.5 w-40" />
          <Bone className="h-12 w-60 rounded-control" />
          <div className="flex gap-2 pt-1">
            <Bone className="h-9 w-24" />
            <Bone className="h-9 w-24" />
          </div>
          <Bone className="mt-3 h-14 w-full" />
        </div>
      </div>
    </div>
  );
}
