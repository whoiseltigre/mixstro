import Link from "next/link";
import { notFound } from "next/navigation";
import { PersonPhoto } from "@/components/person-photo";
import { TimeAgo } from "@/components/time-ago";
import { PayTag, PostCover } from "@/components/post-card";
import { BackButton, ButtonLink } from "@/components/ui";
import { PageGlow } from "@/components/page-glow";
import { SafetyMenu } from "@/components/safety-menu";
import { getPost, type BoardPost } from "@/lib/board";
import type { Musician } from "@/lib/mock";
import { AnswerForm, ClosePostButton } from "./answer";
import { OpeningPanel } from "./opening";
import { COLOR, POST_KIND_GEL } from "@/lib/tokens";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const view = await getPost((await params).id);
  return { title: view ? `${view.post.title} · The Board` : "The Board · Mixstro" };
}

const KIND_COLOR = POST_KIND_GEL;

export default async function PostPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ posted?: string }> }) {
  const [view, { posted }] = await Promise.all([getPost((await params).id), searchParams]);
  if (!view) notFound();
  const { post } = view;

  return (
    <main className="pt-safe md:pt-6 px-5 md:px-0 pb-32 md:pb-16 flex flex-col gap-6 md:max-w-[680px] md:mx-auto">
      <PageGlow color={KIND_COLOR[post.kind] ?? COLOR.tungsten} />
      <div className="mt-2 flex items-center gap-2.5">
        <BackButton href="/board" />
        <span className="flex-1" />
        {view.kind === "theirs" && <SafetyMenu username={post.author.username} name={post.author.name} about={{ label: "this post", ref: `board post ${post.id}` }} />}
      </div>

      <PostHeader post={post} />

      {view.kind === "mine" && post.opening && <OpeningPanel postId={Number(post.id)} opening={post.opening} candidates={view.candidates} clips={view.clips} title={post.title} area={post.neighborhood} justPosted={posted === "1"} />}

      {view.kind === "mine" && (
        <section className="flex flex-col gap-3">
          <h2 className="text-title4 font-semibold tracking-[-0.01em]">
            {view.replies.length ? `${view.replies.length} answered` : "No answers yet"}
          </h2>
          {view.replies.length === 0 && <p className="text-callout text-smoke">When musicians answer, their profiles land here and at the top of your Today.</p>}
          <ul className="flex flex-col gap-2.5">
            {view.replies.map((r) => (
              <li key={r.id}>
                <PersonRow person={r.person} note={r.note} at={r.createdAt} />
              </li>
            ))}
          </ul>
          {!post.closed && (
            <ButtonLink href={`/board/${post.id}/edit`} variant="glass" className="h-12 text-body mt-2">
              Edit post
            </ButtonLink>
          )}
          {!post.opening && <ClosePostButton postId={Number(post.id)} />}
        </section>
      )}

      {view.kind === "theirs" && (
        <AnswerForm postId={Number(post.id)} authorId={post.author.id} authorName={post.author.name} me={view.me} answered={Boolean(post.answered)} myNote={view.myNote} />
      )}

      {view.kind === "sample" && (
        <p className="rounded-card bg-stage p-4 text-subhead leading-[1.45] text-smoke text-pretty">
          This is an example, so there&apos;s nobody to answer. On a real post you tap Answer, add a short note, and they get your profile with your songs on top.
        </p>
      )}
    </main>
  );
}

function PostHeader({ post }: { post: BoardPost }) {
  const color = KIND_COLOR[post.kind] ?? COLOR.tungsten;
  return (
    <section className="rounded-sheet overflow-hidden bg-stage">
      {/* The same Spotlight cover as its card on the Board, so the post you tapped is the post you land on. */}
      <PostCover post={post} className="h-[180px] md:h-[220px]" />
      <div className="p-5 md:p-6 flex flex-col gap-3" style={{ background: `radial-gradient(120% 120% at 0% 0%, ${color}24, transparent 60%)` }}>
        <span className="self-start h-7 px-2.5 rounded-full text-caption font-semibold tracking-[0.06em] uppercase text-ink flex items-center" style={{ background: color }}>
          {post.kind}
        </span>
        <h1 className="headline text-title-lg md:text-display leading-[1.1]">{post.title}</h1>
        {post.payLabel && <PayTag label={post.payLabel} />}
        <p className="text-callout text-smoke">
          {[post.meta, post.distanceMi !== undefined ? `${post.distanceMi} mi away` : null].filter(Boolean).join(" · ")}
        </p>
        {post.details && <p className="text-body leading-[1.5] whitespace-pre-line">{post.details}</p>}
        <div className="-mb-1.5 flex items-center justify-between gap-3 text-footnote text-smoke">
          {post.mine ? (
            <span>Your post</span>
          ) : (
            <Link href={`/m/${post.author.username}`} className="min-h-11 flex items-center gap-2.5 hover:text-paper transition">
              <span className="relative size-8 rounded-full overflow-hidden shrink-0">
                <PersonPhoto person={post.author} sizes="32px" initialsSize={12} />
              </span>
              Posted by <span className="font-semibold text-paper">{post.author.name}</span>
            </Link>
          )}
          {post.createdAt && <TimeAgo iso={post.createdAt} />}
        </div>
      </div>
    </section>
  );
}

function PersonRow({ person: m, note, at }: { person: Musician; note: string | null; at: string }) {
  return (
    <Link href={`/m/${m.username}`} className="flex gap-3.5 p-3.5 rounded-card bg-stage hover:bg-riser transition">
      <span className="relative size-14 rounded-full overflow-hidden shrink-0">
        <PersonPhoto person={m} sizes="56px" initialsSize={20} />
      </span>
      <span className="flex-1 min-w-0 flex flex-col gap-0.5">
        <span className="flex items-center justify-between gap-2">
          <span className="text-body font-semibold">{m.name}</span>
          <TimeAgo iso={at} className="text-caption text-smoke" />
        </span>
        <span className="text-footnote text-smoke truncate">
          {[m.instrument, m.genres, m.neighborhood].filter(Boolean).join(" · ")}
          {m.distanceMi ? ` · ${m.distanceMi} mi` : ""}
        </span>
        {m.shared.length > 0 && (
          <span className="text-footnote text-gel-blue">
            Also into {m.shared.slice(0, 3).map((a) => a.name).join(", ")}
          </span>
        )}
        {note && <span className="mt-1 text-callout leading-[1.45]">&ldquo;{note}&rdquo;</span>}
      </span>
    </Link>
  );
}
