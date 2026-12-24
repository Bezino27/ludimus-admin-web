import { isAxiosError } from "axios";
import { MembershipClubMismatchError } from "../../api/memberships";
import type { ClubMembership, MembershipConflictResponse, MembershipRole } from "../../types/membership";

export const roleOptions: { value: MembershipRole; label: string }[] = [
  { value: "club_admin", label: "Správca klubu" },
  { value: "editor", label: "Redaktor" },
  { value: "match_manager", label: "Správca zápasov" },
  { value: "viewer", label: "Pozorovateľ" },
];

export function roleLabel(role: MembershipRole) {
  return roleOptions.find(({ value }) => value === role)?.label ?? role;
}

export function membershipUserName(user: ClubMembership["user"]) {
  return `${user.first_name} ${user.last_name}`.trim() || user.username;
}

export function membershipErrorMessage(error: unknown, fallback: string) {
  if (error instanceof MembershipClubMismatchError) return error.message;
  if (!isAxiosError<MembershipConflictResponse>(error)) return fallback;
  const status = error.response?.status;
  if (status === 404) return "Členstvo sa v tomto klube nepodarilo nájsť.";
  if (status === 403) return "Na túto operáciu nemáš oprávnenie.";
  if (status === 409) {
    switch (error.response?.data.code) {
      case "last_club_admin": return "Klub musí mať aspoň jedného aktívneho správcu.";
      case "duplicate_role": return "Používateľ už má túto rolu v klube.";
    }
  }
  return fallback;
}
