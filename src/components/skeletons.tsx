/**
 * Placeholder shapes shown the moment you tap, while the server fetches the real page.
 * Next.js prefetches these with each link, so a tap swaps to one with no wait.
 */
import { cx } from "./ui";
import { HeroSkeletonPhoto } from "./hero";

export function Bone({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cx("block rounded-full bg-paper/8 skeleton-shimmer", className)} />;
}

/** Generic page: a title and a few rows. */
export function PageSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading" className="pt-safe md:pt-6 px-5 md:px-0 pb-32 flex flex-col gap-6">
      <div className="mt-6 md:mt-0 flex flex-col gap-2.5">
        <Bone className="h-3.5 w-28" />
        <Bone className="h-9 w-48 rounded-control" />
      </div>
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-3">
          <Bone className="size-12 shrink-0" />
          <div className="flex-1 flex flex-col gap-2">
            <Bone className="h-4 w-2/5" />
            <Bone className="h-3.5 w-3/4" />
          </div>
        </div>
      ))}
    </main>
  );
}

/** A tab's large title and round buttons, in exactly the spot TabHeader puts the real ones. */
function TabTitleBones({ buttons = 1 }: { buttons?: number }) {
  return (
    <div className="mt-1 md:mt-0 -mb-2 md:mb-0 px-5 md:px-0 h-13 md:h-auto flex items-center justify-between gap-4">
      <Bone className="h-9 md:h-11 w-40 md:w-52 rounded-control" />
      <span className="md:hidden flex gap-2.5">
        {Array.from({ length: buttons }, (_, i) => (
          <Bone key={i} className="size-10 shrink-0" />
        ))}
      </span>
    </div>
  );
}

/** Home: the greeting, a row of musician cards, then the Board's cards. The app opens onto this. */
export function HomeSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading Home" className="pt-safe-bar md:pt-6 pb-36 md:pb-16 flex flex-col gap-7 md:gap-9 overflow-hidden">
      <TabTitleBones />
      <section className="flex flex-col gap-3">
        <Bone className="mx-5 md:mx-0 h-5 w-44" />
        <div className="flex gap-2.5 md:gap-3.5 px-5 md:px-0">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="shrink-0 w-[200px] md:w-[230px] h-[272px] md:h-[310px] rounded-card-lg bg-stage skeleton-shimmer" />
          ))}
        </div>
      </section>
      <Bone className="mx-5 md:mx-0 md:max-w-[560px] h-[76px] rounded-card-lg" />
      <section className="flex flex-col gap-3">
        <Bone className="mx-5 md:mx-0 h-5 w-36" />
        <div className="flex gap-3 md:gap-3.5 px-5 md:px-0">
          {[0, 1, 2].map((i) => (
            <div key={i} className="shrink-0 w-[250px] md:w-[300px] h-[150px] rounded-card-lg bg-stage skeleton-shimmer" />
          ))}
        </div>
      </section>
    </main>
  );
}

/** Today's lineup: Back, the title and line, then the first musician cards. */
export function TodaySkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading Today" className="pt-safe md:pt-6 pb-32 md:pb-16 px-5 md:px-0 flex flex-col gap-5 overflow-hidden md:max-w-[560px]">
      <div className="mt-2 md:mt-0 flex flex-col gap-1.5">
        <Bone className="md:hidden mb-2.5 size-10" />
        <Bone className="h-3.5 w-32" />
        <Bone className="h-9 w-56 rounded-control" />
        <Bone className="h-4 w-4/5" />
        <Bone className="h-4 w-2/3" />
      </div>
      {[0, 1].map((i) => (
        <div key={i} className="rounded-sheet overflow-hidden bg-stage">
          <div className="aspect-[4/5] md:aspect-auto md:h-[280px] bg-paper/5 skeleton-shimmer" />
          <div className="p-4 flex flex-col gap-3">
            <Bone className="h-4 w-3/4" />
            <div className="flex gap-2.5 pt-1">
              <Bone className="h-12 flex-1" />
              <Bone className="h-12 w-24" />
            </div>
          </div>
        </div>
      ))}
    </main>
  );
}

/** The Board: title, then shelves of cards. */
export function BoardSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading the Board" className="pt-safe-bar md:pt-6 pb-32 md:pb-16 flex flex-col gap-7 md:gap-9 overflow-hidden">
      <TabTitleBones buttons={2} />
      {[0, 1].map((s) => (
        <section key={s} className="flex flex-col gap-3">
          <Bone className="mx-5 md:mx-0 h-5 w-52" />
          <div className="flex gap-3 md:gap-3.5 px-5 md:px-0">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="shrink-0 w-[250px] md:w-[300px] rounded-card-lg overflow-hidden bg-stage">
                <div className="h-[140px] md:h-[160px] bg-paper/5 skeleton-shimmer" />
                <div className="p-4 flex flex-col gap-2">
                  <Bone className="h-4 w-4/5" />
                  <Bone className="h-3.5 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}

/** A profile: photo, name, a few facts. */
export function ProfileSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading profile" className="pb-32 flex flex-col gap-5 md:max-w-[760px] md:mx-auto md:pt-6">
      {/* Same box as the profile's photo, so a photo growing in from a card lands where the real one will be. */}
      <HeroSkeletonPhoto className="h-[420px] md:rounded-sheet overflow-hidden bg-stage skeleton-shimmer" />
      <div className="px-5 md:px-0 flex flex-col gap-3">
        <Bone className="h-10 w-48 rounded-control" />
        <Bone className="h-4 w-64" />
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          {[0, 1, 2, 3].map((i) => (
            <Bone key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      </div>
    </main>
  );
}

/** A conversation: header and a few bubbles. */
export function ChatSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading conversation" className="relative h-dvh md:h-full flex flex-col">
      <div className="pt-safe px-4 h-[72px] md:h-16 flex items-center gap-3 border-b border-paper/8">
        <Bone className="size-10 shrink-0" />
        <Bone className="h-4 w-32" />
      </div>
      <div className="flex-1 px-4 py-6 flex flex-col justify-end gap-3">
        <Bone className="h-10 w-3/5 rounded-card" />
        <Bone className="h-10 w-2/5 rounded-card self-end" />
        <Bone className="h-14 w-1/2 rounded-card" />
        <Bone className="h-10 w-1/3 rounded-card self-end" />
      </div>
      <div className="px-4 pb-[max(env(safe-area-inset-bottom),16px)]">
        <Bone className="h-12 w-full" />
      </div>
    </main>
  );
}

/** A Board post: back button, then the post card (cover, tag, title, details). */
export function PostSkeleton() {
  return (
    <main aria-busy="true" aria-label="Loading post" className="pt-safe md:pt-6 px-5 md:px-0 pb-32 flex flex-col gap-6 md:max-w-[680px] md:mx-auto">
      <Bone className="mt-2 size-10" />
      <div className="rounded-sheet overflow-hidden bg-stage">
        <div className="h-[180px] md:h-[220px] bg-paper/5 skeleton-shimmer" />
        <div className="p-5 md:p-6 flex flex-col gap-3">
          <Bone className="h-7 w-28" />
          <Bone className="h-8 w-4/5 rounded-control" />
          <Bone className="h-4 w-3/5" />
          <div className="flex items-center gap-2.5 pt-1">
            <Bone className="size-8 shrink-0" />
            <Bone className="h-3.5 w-36" />
          </div>
        </div>
      </div>
    </main>
  );
}
