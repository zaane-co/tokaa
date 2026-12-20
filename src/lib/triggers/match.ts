import type { Trigger } from "@/lib/supabase/types";

const norm = (s: string) => s.toLowerCase().normalize("NFKC").replace(/\s+/g, " ").trim();

/**
 * Keyword match. "exact": the whole message equals a keyword. "contains": a
 * keyword appears as a whole word or phrase. With no keywords, story and
 * comment triggers match everything ("any word" in the compact editor).
 */
export function matchesKeywords(trigger: Pick<Trigger, "keywords" | "match_type" | "type">, text: string): boolean {
  const keywords = trigger.keywords.map(norm).filter(Boolean);
  if (keywords.length === 0) return trigger.type === "story_reply" || trigger.type === "story_mention" || trigger.type === "comment_keyword";
  const t = norm(text);
  if (!t) return false;
  return keywords.some((k) => {
    if (trigger.match_type === "exact") return t === k;
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, "u").test(t);
  });
}

export function matchesPost(trigger: Pick<Trigger, "post_id">, mediaIds: (string | null)[]): boolean {
  if (!trigger.post_id) return true;
  return mediaIds.includes(trigger.post_id.trim());
}
