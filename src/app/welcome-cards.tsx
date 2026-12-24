import Image from "next/image";
import { PayTag, PostCover } from "@/components/post-card";
import type { BoardPost } from "@/lib/board";
import { POST_KIND_GEL } from "@/lib/tokens";

/**
 * The welcome screen's picture: the product itself, not a stock concert (iPhone review, Dec 23,
 * picked by Sundy over the crowd photo). Two example cards, each labeled as one, so nobody reads
 * them as real members: a musician's profile and a Board post.
 */
const POST = {
  id: "welcome",
  sample: true,
  kind: "Band seeking",
  title: "Drummer for neo-soul trio",
  role: "Drums",
} as unknown as BoardPost;

function ExampleTag() {
  return <span className="glass-thick h-6 px-2 rounded-full text-caption font-semibold flex items-center">Example</span>;
}

export function WelcomeCards() {
  return (
    <div aria-hidden="true" className="absolute inset-0 overflow-hidden bg-[radial-gradient(circle_at_50%_32%,var(--color-riser)_0%,var(--color-ink)_68%)]">
      <div className="absolute left-1/2 top-[52%] -translate-x-1/2 -translate-y-1/2 w-[340px] h-[300px] md:scale-125">
        {/* A musician's profile, tilted back left. */}
        <div className="absolute left-0 top-0 w-[176px] h-[262px] rounded-card-lg overflow-hidden bg-stage -rotate-6 shadow-[0_18px_40px_rgb(0_0_0/0.55)]">
          <Image src="/photos/eli-stage.jpg" alt="" fill sizes="176px" className="object-cover object-[50%_25%]" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,rgb(15_13_11/0)_40%,rgb(15_13_11/0.92)_100%)]" />
          <div className="absolute top-3 right-3"><ExampleTag /></div>
          <div className="absolute inset-x-3.5 bottom-3.5 flex flex-col gap-1">
            <span className="text-caption font-semibold tracking-[0.08em] uppercase text-paper/70">Guitar</span>
            <span className="headline text-title2 leading-none">Eli Navarro</span>
            <span className="text-footnote text-gel-blue">Open to joining a band</span>
          </div>
        </div>

        {/* A Board post, tilted forward right. */}
        <div className="absolute right-0 top-[44px] w-[172px] rounded-card-lg overflow-hidden bg-stage rotate-[5deg] shadow-[0_18px_40px_rgb(0_0_0/0.55)]">
          <div className="relative">
            <PostCover post={POST} className="h-[96px]" />
            <span className="absolute top-2.5 left-2.5 h-6 px-2 rounded-full text-caption font-semibold tracking-[0.06em] uppercase text-ink flex items-center" style={{ background: POST_KIND_GEL["Band seeking"] }}>
              Band seeking
            </span>
            <div className="absolute bottom-2.5 right-2.5"><ExampleTag /></div>
          </div>
          <div className="p-3 flex flex-col gap-1">
            <span className="text-callout font-semibold leading-[1.25]">Drummer for neo-soul trio</span>
            <PayTag label="Paid" />
            <span className="text-caption text-smoke">Echo Park · Gigs monthly</span>
          </div>
        </div>
      </div>
    </div>
  );
}
