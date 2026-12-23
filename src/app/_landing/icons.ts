import {
  AtSign, CalendarDays, Clock, Gift, Hand, Link2, Lock, Mail, MessageCircle, MessageSquareText, Reply, ScrollText, Send, Tag, UserPlus, Users, Workflow,
} from "lucide-react";
import type { TemplateMeta } from "@/lib/flows/library";
import type { Feature } from "@/lib/site/features";

export const TEMPLATE_ICON: Record<TemplateMeta["icon"], typeof Send> = {
  link: MessageSquareText,
  tag: Tag,
  wave: Hand,
  reply: Reply,
  mention: AtSign,
  lock: UserPlus,
  gift: Gift,
  calendar: CalendarDays,
  mail: Mail,
};

export const FEATURE_ICON: Record<Feature["icon"], typeof Send> = {
  lock: Lock,
  calendar: CalendarDays,
  nodes: Workflow,
  reply: Reply,
  log: ScrollText,
  users: Users,
};

export const STEP_ICON: Record<string, typeof Send> = {
  message: Send,
  buttons: Link2,
  follow_gate: UserPlus,
  delay: Clock,
  add_tag: Tag,
  capture_input: Mail,
};

export const TRIGGER_ICON: Record<string, typeof Send> = {
  comment_keyword: MessageSquareText,
  dm_keyword: MessageCircle,
  story_reply: Reply,
  story_mention: AtSign,
  welcome: Hand,
};
