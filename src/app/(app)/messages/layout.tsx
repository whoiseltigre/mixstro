import { getMyBands } from "@/lib/band-hub";
import { getIncomingCount, getSentRequests, getThreads } from "@/lib/people";
import { MessagesShell, ThreadList } from "./thread-list";

export const dynamic = "force-dynamic";

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const [{ threads }, bands, asks, sent] = await Promise.all([getThreads(), getMyBands(), getIncomingCount(), getSentRequests()]);
  return <MessagesShell list={<ThreadList threads={threads} bands={bands} asks={asks} sent={sent} />}>{children}</MessagesShell>;
}
