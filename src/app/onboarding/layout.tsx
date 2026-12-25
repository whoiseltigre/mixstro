import { FlowShell } from "@/components/flow-shell";
import { MotionProvider } from "@/components/motion-provider";
import { NoteSignupSource } from "@/components/note-signup-source";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <FlowShell>
      {children}
      <MotionProvider />
      <NoteSignupSource />
    </FlowShell>
  );
}
