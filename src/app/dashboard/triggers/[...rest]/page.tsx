import { redirect } from "next/navigation";

/** Old trigger links: triggers now live inside each automation. */
export default function OldTriggerPage() {
  redirect("/dashboard/flows");
}
