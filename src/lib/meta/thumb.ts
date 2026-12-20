import type { IgMedia } from "./media";

/** The picture to show for a post (videos use their thumbnail). */
export function mediaThumb(m: Pick<IgMedia, "media_type" | "media_url" | "thumbnail_url">): string | undefined {
  return m.media_type === "VIDEO" ? m.thumbnail_url : m.media_url;
}
