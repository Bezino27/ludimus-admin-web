import { isAxiosError } from "axios";
import type { RecruitmentChange, RecruitmentHistoricalStatus, RecruitmentStatus } from "../../types/recruitment";

export const statusLabels: Record<RecruitmentHistoricalStatus, string> = {
  pending: "Nevybavená",
  unassigned: "Nezaradená",
  new: "Nová",
  contacted: "Kontaktovaná",
  completed: "Vybavená",
};

export const statuses = ["pending", "completed"] satisfies RecruitmentStatus[];

export const eventLabels: Record<RecruitmentChange["kind"], string> = {
  status_changed: "Zmena stavu",
  note_changed: "Zmena internej poznámky",
  archived: "Archivácia",
  restored: "Obnovenie z archívu",
  email_sent: "E-mail odoslaný",
  contact_changed: "Zmena dátumu poslednej komunikácie",
  workflow_migrated: "Zjednodušenie pracovného stavu",
  retention_changed: "Zmena schválenia retencie",
};

const dateFormatter = new Intl.DateTimeFormat("sk-SK", { dateStyle: "medium", timeStyle: "short" });

export function formatRecruitmentDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

export function recruitmentError(error: unknown, fallback: string) {
  if (!isAxiosError(error)) return fallback;
  if (error.response?.status === 404) return "Záznam sa vo vybranom klube nepodarilo nájsť.";
  if (error.response?.status === 400) {
    for (const field of ["last_contact_on", "retention_approved", "subject", "body", "body_html", "name", "request_id", "non_field_errors"]) {
      const messages = error.response.data?.[field];
      if (Array.isArray(messages) && typeof messages[0] === "string") return messages[0];
    }
  }
  if (error.response?.status === 403) return "Na túto operáciu nemáš oprávnenie.";
  const detail = error.response?.data?.detail;
  if (typeof detail === "string" && [400, 429, 503].includes(error.response?.status ?? 0)) return detail;
  return fallback;
}
