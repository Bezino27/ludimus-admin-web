import type { LudimusPerson, LudimusProgress } from "../types/post";

const ROLES: Record<LudimusPerson["role"], string> = { coach: "tréner", mvp: "MVP zápasu", player: "hráč" };

const STATUSES: Record<LudimusPerson["status"], string> = {
  waiting: "Čaká sa na rozhovor",
  answered: "Rozhovor je hotový",
  expired: "Neodpovedal(a) včas",
  declined: "Rozhovor nechce",
};

export const personStatus = (person: LudimusPerson) => STATUSES[person.status];

export const personRole = (person: LudimusPerson) =>
  [ROLES[person.role], person.category].filter(Boolean).join(", ");

export function personDeadline(person: LudimusPerson) {
  const date = new Date(person.deadline);
  if (person.status !== "waiting" || Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("sk-SK", {
    day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Bratislava",
  }).format(date);
}

/** Hotový článok jedného zápasu sa dá spojiť s iným. */
export const canCombine = (progress?: LudimusProgress | null) =>
  progress?.kind === "match" && (progress.status === "ready" || progress.status === "approved");

/** Krátky súhrn do zoznamu článkov. */
export function progressSummary({ status, status_label, people }: LudimusProgress) {
  if (status !== "collecting" || people.length === 0) return status_label;
  const done = people.filter((person) => person.status !== "waiting").length;
  return `${status_label} (${done} z ${people.length})`;
}

export const progressHint: Record<LudimusProgress["status"], string> = {
  collecting: "Text sa sem doplní sám, keď ľudia odpovedia alebo im uplynie čas. Fotku a kategóriu môžeš pridať už teraz.",
  writing: "Článok sa práve píše, o chvíľu sa objaví v obsahu.",
  ready: "Prečítaj si článok, pridaj fotku a kategóriu a zverejni ho.",
  approved: "Klub text v Ludimuse skontroloval. Pridaj fotku a kategóriu a zverejni ho.",
  cancelled: "Zápas alebo článok bol v Ludimuse zmazaný. Ak koncept nepotrebuješ, zmaž ho.",
};
