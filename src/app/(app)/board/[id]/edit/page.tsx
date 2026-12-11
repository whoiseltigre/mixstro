import { notFound } from "next/navigation";
import { getPost } from "@/lib/board";
import { EditPostForm } from "./form";

export const metadata = { title: "Edit post · The Board" };
export const dynamic = "force-dynamic";

/** Fix the words on your post (or your band's) without closing it and starting over. */
export default async function EditPost({ params }: { params: Promise<{ id: string }> }) {
  const view = await getPost((await params).id);
  if (!view || view.kind !== "mine" || view.post.closed) notFound();
  const p = view.post;
  return (
    <EditPostForm
      postId={Number(p.id)}
      opening={Boolean(p.opening)}
      initial={{ title: p.title, details: p.details ?? "", neighborhood: p.neighborhood ?? "", paid: p.paid, pay: p.pay ?? "", closesOn: p.closesOn ?? "" }}
    />
  );
}
