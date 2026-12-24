export type MembershipRole = "club_admin" | "editor" | "match_manager" | "viewer";

export type ClubMembershipUser = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  is_active: boolean;
};

export type ClubMembership = {
  id: number;
  user: ClubMembershipUser;
  club: {
    id: number;
    slug: string;
    name: string;
    is_active: boolean;
  };
  role: MembershipRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type MembershipListFilters = {
  search?: string;
  role?: MembershipRole;
  user?: number;
  is_active?: boolean;
  user_is_active?: boolean;
  page?: number;
  page_size?: number;
};

export type MembershipPatch =
  | { role: MembershipRole; is_active?: boolean }
  | { role?: MembershipRole; is_active: boolean };

export type MembershipHistoryEntry = {
  id: number;
  membership_id: number;
  actor_id: number;
  user_id: number;
  old_role: MembershipRole | null;
  new_role: MembershipRole;
  old_is_active: boolean | null;
  new_is_active: boolean;
  created_at: string;
};

export type PaginatedMembershipResponse<T> = {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
};

export type MembershipConflictResponse = {
  code: "last_club_admin" | "duplicate_role";
  detail: string;
};
