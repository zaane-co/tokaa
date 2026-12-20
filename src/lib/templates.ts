import type { Contact } from "@/lib/supabase/types";

/** Fills {first_name}, {name}, {username}, {email}, {phone} in message text. */
export function renderTemplate(text: string, contact: Pick<Contact, "name" | "username" | "email" | "phone">): string {
  const firstName = contact.name?.trim().split(/\s+/)[0] || contact.username || "there";
  const vars: Record<string, string> = {
    first_name: firstName,
    name: contact.name || contact.username || "there",
    username: contact.username ? `@${contact.username}` : "",
    email: contact.email ?? "",
    phone: contact.phone ?? "",
  };
  return text.replace(/\{(\w+)\}/g, (m, key: string) => (key in vars ? vars[key] : m));
}
