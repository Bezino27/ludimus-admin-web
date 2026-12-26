export type RecruitmentStatus = "pending" | "completed";
export type RecruitmentHistoricalStatus = RecruitmentStatus | "unassigned" | "new" | "contacted";

export type RecruitmentApplication = {
  id: number;
  club_id: number;
  club_slug: string;
  club_name: string;
  child_full_name: string;
  birth_year: number;
  email: string;
  phone: string | null;
  note: string | null;
  created_at: string;
  status: RecruitmentStatus;
  is_new: boolean;
  needs_attention: boolean;
  archived_at: string | null;
};

export type RecruitmentDetail = RecruitmentApplication & {
  internal_note: string;
  last_contact_on: string | null;
  retention_approved: boolean;
};
export type RecruitmentCounts = { counts: Record<RecruitmentStatus, number>; total: number; new: number; needs_attention: number };

export type RecruitmentFilters = {
  search?: string;
  status?: RecruitmentStatus;
  birth_year?: number;
  created_from?: string;
  created_to?: string;
  archived: boolean;
  missing_contact_date?: boolean;
  is_new?: boolean;
};

export type RecruitmentChange = {
  id: number;
  kind: "status_changed" | "note_changed" | "archived" | "restored" | "contact_changed" | "retention_changed" | "workflow_migrated" | "email_sent";
  actor_id: number | null;
  actor_username: string | null;
  old_status: RecruitmentHistoricalStatus | "";
  new_status: RecruitmentHistoricalStatus | "";
  created_at: string;
};

export type RecruitmentSettings = {
  club_id: number;
  club_slug: string;
  club_name: string;
  notification_email: string;
  mail_available: boolean;
  sender_email: string | null;
};

export type RecruitmentTemplateDraft = {
  name: string;
  subject: string;
  body_html: string;
  is_active: boolean;
};

export type RecruitmentMessageTemplate = RecruitmentTemplateDraft & {
  id: number;
  needs_manual_edit: boolean;
};

export type RecruitmentEmailDelivery = {
  id: number;
  subject: string;
  status: "sending" | "sent" | "rejected" | "uncertain";
  copy_status: "" | "pending" | "saved" | "failed" | "provider";
  created_at: string;
  sent_at: string | null;
  actor_username: string | null;
};

export type RecruitmentSentPreview =
  | { availability: "available"; sender: string; recipient: string; subject: string; sent_at: string; body_html: string }
  | { availability: "legacy" | "not_configured" | "unreachable" | "missing" };
