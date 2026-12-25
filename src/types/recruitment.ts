export type RecruitmentStatus = "unassigned" | "new" | "contacted" | "completed";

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
  archived_at: string | null;
};

export type RecruitmentDetail = RecruitmentApplication & {
  internal_note: string;
  last_contact_on: string | null;
  retention_approved: boolean;
};
export type RecruitmentCounts = { counts: Record<RecruitmentStatus, number>; total: number };

export type RecruitmentFilters = {
  search?: string;
  status?: RecruitmentStatus;
  birth_year?: number;
  created_from?: string;
  created_to?: string;
  archived: boolean;
  missing_contact_date?: boolean;
};

export type RecruitmentChange = {
  id: number;
  kind: "status_changed" | "note_changed" | "archived" | "restored" | "contact_changed" | "retention_changed";
  actor_id: number | null;
  actor_username: string | null;
  old_status: RecruitmentStatus | "";
  new_status: RecruitmentStatus | "";
  created_at: string;
};

export type RecruitmentSettings = {
  club_id: number;
  club_slug: string;
  club_name: string;
  notification_email: string;
};
