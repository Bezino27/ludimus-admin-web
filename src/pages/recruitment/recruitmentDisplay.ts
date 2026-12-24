import { isAxiosError } from "axios";
import type { RecruitmentChange, RecruitmentStatus } from "../../types/recruitment";

export const statusLabels: Record<RecruitmentStatus, string> = {
  unassigned: "Nezaradená",
  new: "Nová",
  contacted: "Kontaktovaná",
  completed: "Vybavená",
};

export const statuses = Object.keys(statusLabels) as RecruitmentStatus[];

export const eventLabels: Record<RecruitmentChange["kind"], string> = {
  status_changed: "Zmena stavu",
  note_changed: "Zmena internej poznámky",
  archived: "Archivácia",
  restored: "Obnovenie z archívu",
};

const dateFormatter = new Intl.DateTimeFormat("sk-SK", { dateStyle: "medium", timeStyle: "short" });

export function formatRecruitmentDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

export function recruitmentError(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return fallback;
  if (error.response?.status === 404) return "Záznam sa vo vybranom klube nepodarilo nájsť.";
  if (error.response?.status === 403) return "Na túto operáciu nemáš oprávnenie.";
  return fallback;
}
