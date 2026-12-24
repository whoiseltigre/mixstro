import { redirect } from "next/navigation";

/** "Just me or my band" is no longer a signup step: you add a band later from Profile. */
export default function Who() {
  redirect("/onboarding/basics");
}
