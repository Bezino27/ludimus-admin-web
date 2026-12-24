import api from "./axios";
import { withClub } from "./clubScope";
import { ADMIN_API_PREFIX } from "./config";

export type ClubDashboard = {
  time_zone: string;
  start: string;
  end: string;
  traffic?: {
    page_views: number;
    visits: number;
    unique_browsers: number;
    recruitment_opens: number;
    series?: { day: string; page_views: number | null; visits: number | null }[];
  };
  posts?: {
    published: number;
    draft: number;
    scheduled: number;
    latest?: { id: number; title: string; status: string; created_at: string } | null;
  };
  polls?: {
    open: number;
    votes: number;
    latest: { pk: number; question: string; votes: number }[];
    series?: { day: string; votes: number }[];
  };
  recruitment?: { new: number; pending: number; latest?: { id: number; created_at: string } | null };
};

export async function getClubDashboard(club: string, signal?: AbortSignal) {
  const response = await api.get<ClubDashboard>(withClub(`${ADMIN_API_PREFIX}/dashboard/`, club), { signal });
  return response.data;
}
