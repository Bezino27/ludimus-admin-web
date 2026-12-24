import type { MeResponse } from "../types/auth";

export const sectionCapabilities = {
  analytics: "analytics.read",
  posts: "posts.manage",
  polls: "polls.manage",
  pages: "pages.manage",
  "club-info": "club_info.manage",
  partners: "partners.manage",
  categories: "teams.manage",
  "sports-data": "szfb.read",
  players: "szfb.read",
  users: "clubs.memberships.manage",
  recruitment: "recruitment.applications.read",
} as const;

export function resolveClubAccess(
  user: MeResponse | null,
  selection?: { userId: number; clubId: number },
) {
  const permissionsReady = !!user && typeof user.is_platform_admin === "boolean"
    && Array.isArray(user.platform_capabilities) && Array.isArray(user.available_clubs);
  const isPlatformAdmin = permissionsReady && user.is_platform_admin;
  const clubs = permissionsReady
    ? user.available_clubs.filter((club) => club.is_active || isPlatformAdmin)
    : [];
  const activeClubs = clubs.filter((club) => club.is_active);
  const selectedClub = user && selection?.userId === user.id
    ? clubs.find((club) => club.id === selection.clubId)
    : undefined;
  const activeClub = selectedClub ?? (activeClubs.length === 1 ? activeClubs[0] : undefined);

  function hasCapability(capability: string) {
    return permissionsReady && !!activeClub && (
      activeClub.capabilities.includes(capability)
      || (isPlatformAdmin && user.platform_capabilities.includes(capability))
    );
  }

  return { clubs, activeClub, permissionsReady, isPlatformAdmin, hasCapability };
}
