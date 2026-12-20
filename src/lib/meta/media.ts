import { graph } from "./client";

export type IgMedia = {
  id: string;
  caption?: string;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  media_url?: string;
  thumbnail_url?: string;
  permalink?: string;
  timestamp?: string;
  like_count?: number;
  comments_count?: number;
};

/** The account's latest posts and reels (IG User /media edge), newest first. */
export async function listMedia(token: string, igAccountId: string, limit = 24): Promise<IgMedia[]> {
  const res = await graph<{ data: IgMedia[] }>(`/${igAccountId}/media`, {
    token,
    query: {
      fields: "id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count",
      limit: String(limit),
    },
  });
  return res.data ?? [];
}
