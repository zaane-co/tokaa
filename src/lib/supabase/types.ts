/**
 * Hand-written types matching supabase/migrations. Once the project is linked,
 * these can be replaced with `supabase gen types typescript --linked`.
 */

type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type TriggerType = "comment_keyword" | "dm_keyword" | "story_reply" | "story_mention" | "welcome";
export type MatchType = "contains" | "exact";
export type StepType = "message" | "buttons" | "follow_gate" | "delay" | "add_tag" | "capture_input";
export type Direction = "inbound" | "outbound";

type Table<Row, Required extends keyof Row> = {
  Row: Row;
  Insert: Pick<Row, Required> & Partial<Omit<Row, Required>>;
  Update: Partial<Row>;
  Relationships: [];
};

export type ConnectedAccount = {
  id: string;
  instagram_account_id: string;
  username: string | null;
  access_token: string; // ciphertext
  token_expires_at: string | null;
  owner_user_id: string | null;
  created_at: string;
  name: string | null;
  profile_picture_url: string | null;
  status: "active" | "token_error" | "disconnected";
  status_detail: string | null;
  account_for: "own" | "client" | "employer" | null;
  token_refreshed_at: string | null;
  fallback_enabled: boolean;
  fallback_message: string | null;
  sends_per_minute: number;
};

export type Contact = {
  id: string;
  account_id: string;
  instagram_scoped_id: string;
  username: string | null;
  name: string | null;
  tags: string[];
  is_following: boolean | null;
  last_interaction_at: string | null;
  created_at: string;
  email: string | null;
  phone: string | null;
  custom_fields: Json;
  human_takeover: boolean;
  first_seen_dm_at: string | null;
};

export type Flow = { id: string; account_id: string; name: string; created_at: string; template_key: string | null };

export type FlowStep = {
  id: string;
  account_id: string;
  flow_id: string;
  position: number;
  type: StepType;
  content: Json;
  created_at: string;
  canvas_position: Json | null;
};

export type Trigger = {
  id: string;
  account_id: string;
  type: TriggerType;
  keywords: string[];
  match_type: MatchType;
  post_id: string | null;
  flow_id: string | null;
  is_active: boolean;
  created_at: string;
  name: string | null;
  public_replies: string[];
};

export type Conversation = {
  id: string;
  account_id: string;
  contact_id: string;
  current_flow_id: string | null;
  current_step_id: string | null;
  state: Json;
  updated_at: string;
};

export type MessageLog = {
  id: string;
  account_id: string;
  contact_id: string | null;
  direction: Direction;
  payload: Json;
  status: string;
  error: string | null;
  created_at: string;
};

export type WebhookEvent = {
  id: string;
  account_id: string | null;
  raw: Json;
  received_at: string;
  processed_at: string | null;
  error: string | null;
  attempts: number;
};

export type ScheduledJob = {
  id: string;
  account_id: string;
  contact_id: string;
  flow_id: string;
  step_id: string;
  run_at: string;
  status: "pending" | "running" | "done" | "failed" | "cancelled";
  attempts: number;
  error: string | null;
  created_at: string;
};

export type PostMedia = { url: string; path: string; type: "image" | "video" };

export type SitePostRow = {
  id: string;
  kind: "changelog" | "guide";
  slug: string;
  title: string;
  summary: string;
  body: string;
  tag: string;
  cover_url: string | null;
  status: "draft" | "published";
  published_at: string;
  created_at: string;
  updated_at: string;
};

export type ScheduledPost = {
  id: string;
  account_id: string;
  kind: "post" | "reel" | "story";
  caption: string;
  media: PostMedia[];
  publish_at: string;
  status: "draft" | "scheduled" | "publishing" | "published" | "failed";
  container_id: string | null;
  ig_media_id: string | null;
  permalink: string | null;
  attempts: number;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export type ProcessedEventKey = { account_id: string; event_key: string; created_at: string };

export type Database = {
  public: {
    Tables: {
      connected_accounts: Table<ConnectedAccount, "instagram_account_id" | "access_token">;
      contacts: Table<Contact, "account_id" | "instagram_scoped_id">;
      flows: Table<Flow, "account_id" | "name">;
      flow_steps: Table<FlowStep, "account_id" | "flow_id" | "position" | "type">;
      triggers: Table<Trigger, "account_id" | "type">;
      conversations: Table<Conversation, "account_id" | "contact_id">;
      message_logs: Table<MessageLog, "account_id" | "direction" | "status">;
      webhook_events: Table<WebhookEvent, "raw">;
      scheduled_jobs: Table<ScheduledJob, "account_id" | "contact_id" | "flow_id" | "step_id" | "run_at">;
      processed_event_keys: Table<ProcessedEventKey, "account_id" | "event_key">;
      scheduled_posts: Table<ScheduledPost, "account_id" | "kind" | "publish_at">;
      site_posts: Table<SitePostRow, "kind" | "slug" | "title">;
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
};

export type { Json };
