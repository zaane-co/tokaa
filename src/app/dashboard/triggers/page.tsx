import { redirect } from "next/navigation";

/** Triggers now live inside each automation. */
export default function TriggersPage() {
  redirect("/dashboard/flows");
}
