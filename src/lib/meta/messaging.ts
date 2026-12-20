import "server-only";
import { graph } from "@/lib/meta/client";

export type Recipient = { id: string } | { comment_id: string };

export type QuickReply = { content_type: "text"; title: string; payload: string };
export type Button = { type: "web_url"; title: string; url: string } | { type: "postback"; title: string; payload: string };

/** Message bodies supported by the Instagram Messaging API. */
export type OutgoingMessage =
  | { text: string; quick_replies?: QuickReply[] }
  | { attachment: { type: "template"; payload: { template_type: "button"; text: string; buttons: Button[] } } }
  | {
      attachment: {
        type: "template";
        payload: {
          template_type: "generic";
          elements: { title: string; subtitle?: string; image_url?: string; buttons?: Button[] }[];
        };
      };
    };

export function sendMessage(token: string, igAccountId: string, recipient: Recipient, message: OutgoingMessage) {
  return graph<{ recipient_id?: string; message_id?: string }>(`/${igAccountId}/messages`, {
    method: "POST",
    token,
    json: { recipient, message },
  });
}

/** Public reply under a comment. */
export function replyToComment(token: string, commentId: string, text: string) {
  return graph<{ id: string }>(`/${commentId}/replies`, { method: "POST", token, json: { message: text } });
}

export type IgUserProfile = { name?: string; username?: string; is_user_follow_business?: boolean };

/** Needs the user's consent: they must have messaged or tapped a button first. */
export function getUserProfile(token: string, igsid: string) {
  return graph<IgUserProfile>(`/${igsid}`, { token, query: { fields: "name,username,is_user_follow_business" } });
}
