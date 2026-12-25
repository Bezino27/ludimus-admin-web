import api from "./axios";
import { withClub } from "./clubScope";
import { ADMIN_API_PREFIX } from "./config";
import type { PaginatedMembershipResponse } from "../types/membership";
import type {
  RecruitmentApplication,
  RecruitmentChange,
  RecruitmentCounts,
  RecruitmentDetail,
  RecruitmentFilters,
  RecruitmentSettings,
} from "../types/recruitment";

const base = `${ADMIN_API_PREFIX}/recruitment`;

function applicationUrl(club: string, id: number, action = "") {
  return withClub(`${base}/applications/${id}/${action}`, club);
}

function filterParams(filters: RecruitmentFilters) {
  const { search, status, birth_year, created_from, created_to, archived, missing_contact_date } = filters;
  return { search, status, birth_year, created_from, created_to, archived, missing_contact_date };
}

export async function listApplications(club: string, filters: RecruitmentFilters, page: number, signal?: AbortSignal) {
  const response = await api.get<PaginatedMembershipResponse<RecruitmentApplication>>(
    withClub(`${base}/applications/`, club), { params: { ...filterParams(filters), page }, signal },
  );
  return response.data;
}

export async function getApplicationCounts(club: string, filters: RecruitmentFilters, signal?: AbortSignal) {
  const response = await api.get<RecruitmentCounts>(withClub(`${base}/applications/counts/`, club), {
    params: filterParams(filters), signal,
  });
  return response.data;
}

export async function getApplication(club: string, id: number, signal?: AbortSignal) {
  const response = await api.get<RecruitmentDetail>(applicationUrl(club, id), { signal });
  return response.data;
}

export async function updateApplication(club: string, id: number, patch: Partial<Pick<RecruitmentDetail, "status" | "internal_note" | "last_contact_on" | "retention_approved">>, signal?: AbortSignal) {
  const response = await api.patch<RecruitmentDetail>(applicationUrl(club, id), patch, { signal });
  return response.data;
}

export async function setApplicationArchived(club: string, id: number, archived: boolean, signal?: AbortSignal) {
  const response = await api.post<RecruitmentDetail>(applicationUrl(club, id, archived ? "archive/" : "restore/"), undefined, { signal });
  return response.data;
}

export async function deleteApplication(club: string, id: number, signal?: AbortSignal) {
  await api.delete(applicationUrl(club, id), { signal });
}

export async function getApplicationHistory(club: string, id: number, page: number, signal?: AbortSignal) {
  const response = await api.get<PaginatedMembershipResponse<RecruitmentChange>>(applicationUrl(club, id, "history/"), {
    params: { page }, signal,
  });
  return response.data;
}

function settingsUrl(club: string) {
  if (!club) throw new Error("Najprv vyber klub.");
  return `${base}/clubs/${encodeURIComponent(club)}/settings/`;
}

export async function getRecruitmentSettings(club: string, signal?: AbortSignal) {
  const response = await api.get<RecruitmentSettings>(settingsUrl(club), { signal });
  return response.data;
}

export async function updateRecruitmentSettings(club: string, notificationEmail: string, signal?: AbortSignal) {
  const response = await api.patch<RecruitmentSettings>(settingsUrl(club), { notification_email: notificationEmail }, { signal });
  return response.data;
}
