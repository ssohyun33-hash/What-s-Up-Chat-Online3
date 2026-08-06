export type Role = "admin" | "moderator" | "user";

export interface UserProfile {
  uid: string;
  email: string;
  display_name: string;
  photo_url: string;
  bio: string;
  role: Role;
  gems_balance: number;
  language_preference: string;
  theme_preference: "dark" | "light" | string;
  real_time_protection_enabled: boolean;
  global_announcements_enabled: boolean;
  is_banned: boolean;
  is_guest?: boolean;
  is_verified?: boolean;
  warnings?: number;
  purchased_emoticons?: string[];
  permanent_id?: string; // 8 digit mixed letters and numbers
  account_type?: "personal" | "school";
  school_role?: "teacher" | "student";
  friends?: string[];
  app_color?: string;
  embed_code?: string;
  created_at?: any;
}

export interface ChatMessage {
  id?: string;
  message_id?: string;
  sender_uid: string;
  sender_email: string;
  sender_name: string;
  sender_photo_url: string;
  sender_is_verified?: boolean;
  is_announcement?: boolean;
  text_content: string;
  media_url?: string | null;
  media_type?: "text" | "image" | "video" | "file" | "emoticon";
  scan_status?: "pending" | "approved" | "flagged";
  gems_transferred?: number;
  recipient_email?: string;
  reply_to_id?: string;
  reply_to_name?: string;
  reply_to_text?: string;
  read_by?: string[];
  created_at?: any;
}

export interface DirectChat {
  id: string;
  chat_id: string;
  participants: string[];
  participant_data: Record<string, { name: string; photo_url: string; email: string }>;
  last_message?: string;
  last_updated?: any;
  unread?: boolean;
  workspace?: "personal" | "school";
}

export interface HostElection {
  active: boolean;
  votes: Record<string, string>; // voter_uid -> candidate_uid
  candidates: string[];
  created_at?: any;
}

export interface GroupChat {
  id: string;
  group_id: string;
  permanent_id?: string; // 8 digit mixed code for group
  group_name: string;
  group_icon_url?: string;
  creator_uid: string;
  members: string[];
  member_roles: Record<string, "owner" | "admin" | "member">;
  pin_code?: string | null;
  permissions: {
    allow_member_messages: boolean;
    allow_member_media: boolean;
    allow_member_invites: boolean;
  };
  is_education_mode?: boolean;
  education_role?: 'teacher' | 'student';
  hamburger_sections?: { id: string; title: string; content?: string }[];
  bg_color?: string;
  bg_image_url?: string;
  host_election?: HostElection;
  last_message?: string;
  last_updated?: any;
  workspace?: "personal" | "school";
}

export interface FriendRequest {
  id?: string;
  request_id: string;
  sender_uid: string;
  sender_email: string;
  sender_name: string;
  sender_photo_url: string;
  receiver_uid: string;
  receiver_email: string;
  status: "pending" | "accepted" | "declined" | "blocked";
  updated_at?: any;
  workspace?: "personal" | "school";
}

export interface EmoticonItem {
  id?: string;
  emoticon_id: string;
  creator_uid: string;
  creator_email: string;
  title: string;
  asset_url: string;
  is_transparent: boolean;
  format: "png" | "gif";
  price_in_gems: number;
  total_sales: number;
  stickers?: { url: string; name: string }[];
}

export interface AnnouncementItem {
  id?: string;
  title: string;
  content: string;
  created_at?: any;
  created_by: string;
}

export interface BanRecord {
  id?: string;
  userId: string;
  userEmail: string;
  userName: string;
  reason: string;
  status: "banned" | "appealed" | "revoked";
  appealText?: string;
  evidenceScreenshot?: string;
  created_at?: any;
}
