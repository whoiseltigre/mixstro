import { getMyBands } from "@/lib/band-hub";
import { getIncomingCount, getThreads } from "@/lib/people";
import { MessagesShell, ThreadList } from "./thread-list";

export const dynamic = "force-dynamic";

export default async function MessagesLayout({ children }: { children: React.ReactNode }) {
  const [{ threads }, bands, asks] = await Promise.all([getThreads(), getMyBands(), getIncomingCount()]);
  return <MessagesShell list={<ThreadList threads={threads} bands={bands} asks={asks} />}>{children}</MessagesShell>;
}
