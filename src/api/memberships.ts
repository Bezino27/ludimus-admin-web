import api from "./axios";
import { withClub } from "./clubScope";
import { ADMIN_API_PREFIX } from "./config";
import type {
  ClubMembership,
  MembershipHistoryEntry,
  MembershipListFilters,
  MembershipPatch,
  PaginatedMembershipResponse,
} from "../types/membership";

const MEMBERSHIPS_URL = `${ADMIN_API_PREFIX}/memberships/`;

type MembershipPagination = Pick<MembershipListFilters, "page" | "page_size">;

function membershipUrl(id: number, clubSlug: string, suffix = "") {
  return withClub(`${MEMBERSHIPS_URL}${encodeURIComponent(id)}/${suffix}`, clubSlug);
}

export class MembershipClubMismatchError extends Error {
  constructor() {
    super("Členstvo nepatrí do vybraného klubu.");
    this.name = "MembershipClubMismatchError";
  }
}

function requireSelectedClub(membership: ClubMembership, clubSlug: string) {
  if (membership.club.slug !== clubSlug) throw new MembershipClubMismatchError();
  return membership;
}

export async function listMemberships(
  clubSlug: string,
  filters: MembershipListFilters = {},
  signal?: AbortSignal,
) {
  const { search, role, user, is_active, user_is_active, page, page_size } = filters;
  const response = await api.get<PaginatedMembershipResponse<ClubMembership>>(
    withClub(MEMBERSHIPS_URL, clubSlug),
    { params: { search: search?.trim() || undefined, role, user, is_active, user_is_active, page, page_size }, signal },
  );
  return response.data;
}

export async function getMembership(id: number, clubSlug: string, signal?: AbortSignal) {
  const response = await api.get<ClubMembership>(membershipUrl(id, clubSlug), { signal });
  return requireSelectedClub(response.data, clubSlug);
}

export async function updateMembership(
  id: number,
  clubSlug: string,
  changes: MembershipPatch,
  signal?: AbortSignal,
) {
  // The backend scopes detail by all authorized memberships, not by the frontend's selected club.
  await getMembership(id, clubSlug, signal);
  const response = await api.patch<ClubMembership>(membershipUrl(id, clubSlug), changes, { signal });
  return requireSelectedClub(response.data, clubSlug);
}

export async function getMembershipHistory(
  id: number,
  clubSlug: string,
  pagination: MembershipPagination = {},
  signal?: AbortSignal,
) {
  await getMembership(id, clubSlug, signal);
  const { page, page_size } = pagination;
  const response = await api.get<PaginatedMembershipResponse<MembershipHistoryEntry>>(
    membershipUrl(id, clubSlug, "history/"),
    { params: { page, page_size }, signal },
  );
  return response.data;
}
