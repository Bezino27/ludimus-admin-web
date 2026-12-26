import RecruitmentNavigation from "./RecruitmentNavigation";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import { useEffect, useRef, useState, type FormEvent, type ToggleEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { deleteApplication, getApplicationCounts, listApplications, setApplicationArchived, updateApplication } from "../../api/recruitment";
import { useConfirm } from "../../components/confirmation/useConfirm";
import AdminPage from "../../components/layout/AdminPage";
import { useClub } from "../../context/ClubContext";
import type { PaginatedMembershipResponse } from "../../types/membership";
import type { RecruitmentApplication, RecruitmentCounts, RecruitmentStatus } from "../../types/recruitment";
import MembershipPagination from "../memberships/MembershipPagination";
import membershipLayout from "../memberships/MembershipsPage.module.css";
import styles from "../players/PlayersPage.module.css";
import layout from "./RecruitmentPage.module.css";
import { formatRecruitmentDate, recruitmentError, statuses, statusLabels } from "./recruitmentDisplay";

function positionActions(event: ToggleEvent<HTMLDivElement>) {
  if (event.newState !== "open") return;
  const popup = event.currentTarget;
  const trigger = popup.previousElementSibling;
  if (!(trigger instanceof HTMLButtonElement)) return;
  const rect = trigger.getBoundingClientRect();
  const viewport = document.documentElement;
  const spaceBelow = viewport.clientHeight - rect.bottom;
  const openAbove = spaceBelow < 160 && rect.top > spaceBelow;
  popup.style.right = `${Math.max(8, viewport.clientWidth - rect.right)}px`;
  popup.style.top = openAbove ? "auto" : `${rect.bottom + 4}px`;
  popup.style.bottom = openAbove ? `${viewport.clientHeight - rect.top + 4}px` : "auto";
  popup.style.maxHeight = `${(openAbove ? rect.top : spaceBelow) - 12}px`;
}

export default function RecruitmentListPage() {
  const { activeClub, hasCapability } = useClub();
  const confirmAction = useConfirm();
  const club = activeClub?.slug;
  const canManage = hasCapability("recruitment.applications.manage");
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const birthYearParam = params.get("birth_year") ?? "";
  const birthYear = /^\d{4}$/.test(birthYearParam) ? birthYearParam : "";
  const now = new Date();
  const currentYear = now.getFullYear();
  // Club seasons roll over in June, as in the admin season switcher.
  const seasonStart = now.getMonth() >= 5 ? currentYear : currentYear - 1;
  const firstYear = seasonStart - 10;
  const recentYears = Array.from({ length: currentYear - firstYear + 1 }, (_, index) => firstYear + index);
  const olderYears = Array.from({ length: firstYear - 2005 }, (_, index) => firstYear - index - 1);
  const archived = params.get("archived") === "true";
  const missingContact = params.get("missing_contact_date") === "true";
  const onlyNew = params.get("is_new") === "true";
  const status = statuses.find((value) => value === params.get("status"));
  const rawPage = Number(params.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const [revision, setRevision] = useState(0);
  const requestKey = JSON.stringify([club, search, birthYear, archived, missingContact, onlyNew, status, page]);
  const actionController = useRef<AbortController | null>(null);
  const actionRunning = useRef(false);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<{ id: number; text: string }>();
  const [result, setResult] = useState<{
    key: string;
    applications?: PaginatedMembershipResponse<RecruitmentApplication>;
    counts?: RecruitmentCounts;
    error?: string;
  }>();
  const current = result?.key === requestKey ? result : undefined;

  useEffect(() => {
    const controller = new AbortController();
    actionController.current = controller;
    return () => controller.abort();
  }, [club]);

  useEffect(() => {
    if (!club) return;
    const controller = new AbortController();
    const filters = { search, status, archived, is_new: onlyNew, missing_contact_date: missingContact, birth_year: birthYear ? Number(birthYear) : undefined };
    void Promise.allSettled([
      listApplications(club, filters, page, controller.signal),
      getApplicationCounts(club, filters, controller.signal),
    ]).then(([applications, counts]) => {
      if (controller.signal.aborted) return;
      setResult((previous) => ({
        key: requestKey,
        applications: applications.status === "fulfilled"
          ? applications.value
          : previous?.key === requestKey ? previous.applications : undefined,
        counts: counts.status === "fulfilled"
          ? counts.value
          : previous?.key === requestKey ? previous.counts : undefined,
        error: applications.status === "rejected"
          ? recruitmentError(applications.reason, "Prihlášky sa nepodarilo načítať.")
          : counts.status === "rejected" ? recruitmentError(counts.reason, "Počty sa nepodarilo načítať.") : undefined,
      }));
    });
    return () => controller.abort();
  }, [club, search, birthYear, archived, missingContact, onlyNew, status, page, requestKey, revision]);

  function selectStatus(value?: RecruitmentStatus | "new") {
    const next = new URLSearchParams(params);
    next.delete("is_new");
    next.delete("status");
    if (value === "new") next.set("is_new", "true");
    else if (value) next.set("status", value);
    next.delete("page");
    setParams(next);
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const name of ["search", "birth_year", "status", "missing_contact_date"]) {
      const value = String(formData.get(name) ?? "").trim();
      if (value) next.set(name, value);
      else next.delete(name);
    }
    setParams(next);
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(params);
    if (nextPage === 1) next.delete("page");
    else next.set("page", String(nextPage));
    setParams(next);
  }

  const data = current?.applications;
  const counts = current?.counts;

  async function runRowAction(item: RecruitmentApplication, action: "archive" | "delete" | "complete") {
    const signal = actionController.current?.signal;
    if (!club || !canManage || !signal || signal.aborted || actionRunning.current) return;
    actionRunning.current = true;
    setPending(true);
    setActionError(undefined);
    const restore = item.archived_at !== null;
    const startSearch = window.location.search;

    try {
      if (action === "delete") {
        const confirmed = await confirmAction({
          title: "Trvalo vymazať prihlášku?",
          message: "Odoslané údaje, interná poznámka a história tejto prihlášky budú trvalo vymazané.",
          subject: item.child_full_name,
          confirmLabel: "Trvalo vymazať",
          variant: "danger",
          requireSecondStep: true,
        });
        if (!confirmed || signal.aborted) return;
        await deleteApplication(club, item.id, signal);
      } else if (action === "complete") {
        const updated = await updateApplication(club, item.id, { status: "completed" }, signal);
        if (signal.aborted) return;
        // Keep the table mounted and reflect the saved status while counts refresh.
        setResult((previous) => {
          if (previous?.key !== requestKey || !previous.applications) return previous;
          return {
            ...previous,
            applications: {
              ...previous.applications,
              results: previous.applications.results.map((row) =>
                row.id === item.id ? { ...row, status: updated.status, is_new: updated.is_new, needs_attention: updated.needs_attention } : row),
            },
          };
        });
      } else {
        await setApplicationArchived(club, item.id, !restore, signal);
      }

      if (signal.aborted) return;
      const leavesList = action !== "complete" || onlyNew || Boolean(status && status !== "completed");
      if (leavesList && page > 1 && data?.results.length === 1 && window.location.search === startSearch) changePage(page - 1);
      setRevision((value) => value + 1);
    } catch (error: unknown) {
      if (!signal.aborted) setActionError({ id: item.id, text: recruitmentError(error, "Akciu sa nepodarilo vykonať.") });
    } finally {
      actionRunning.current = false;
      if (!signal.aborted) setPending(false);
    }
  }

  return (
    <AdminPage title="Nábor" clubName={activeClub?.name}>
      <RecruitmentNavigation current={archived ? "archive" : "applications"} />

      {Boolean(counts?.needs_attention) && (
        <p role="status" className={styles.stateBox}>
          Prihlášky nevybavené aspoň 7 dní: <strong>{counts?.needs_attention}</strong>
        </p>
      )}

      {counts && (
        <div className={layout.counts} aria-label="Počty prihlášok podľa stavu">
          <button type="button" className={styles.statCard} aria-pressed={!status && !onlyNew} onClick={() => selectStatus()}><span>Všetky</span><strong>{counts.total}</strong></button>
          <button type="button" className={styles.statCard} aria-pressed={onlyNew} onClick={() => selectStatus("new")}><span>Nové</span><strong>{counts.new}</strong></button>
          {statuses.map((value) => (
            <button key={value} type="button" className={styles.statCard} aria-pressed={status === value} onClick={() => selectStatus(value)}>
              <span>{statusLabels[value]}</span><strong>{counts.counts[value]}</strong>
            </button>
          ))}
        </div>
      )}

      <form className={styles.filtersCard} key={JSON.stringify([search, birthYear, status, archived, missingContact])} onSubmit={applyFilters}>
        <div className={styles.filtersGrid}>
          <label className={styles.field}><span>Vyhľadávanie</span><input type="search" name="search" defaultValue={search} placeholder="Meno, e-mail alebo telefón" /></label>
          <label className={styles.field}><span>Stav</span><select name="status" defaultValue={status ?? ""}><option value="">Všetky stavy</option>{statuses.map((value) => <option key={value} value={value}>{statusLabels[value]}</option>)}</select></label>
          <label className={styles.field}>
            <span>Rok narodenia</span>
            <select name="birth_year" defaultValue={birthYear}>
              <option value="">Všetky roky</option>
              {recentYears.map((year) => <option key={year} value={year}>{year}</option>)}
              <optgroup label="Staršie ročníky">
                {olderYears.map((year) => <option key={year} value={year}>{year}</option>)}
              </optgroup>
              {birthYear && (Number(birthYear) < 2005 || Number(birthYear) > currentYear) && (
                <option value={birthYear}>{birthYear}</option>
              )}
            </select>
          </label>
        </div>
        <div className={sectionStyles.actions}>
          <label className={styles.checkboxRow}>
            <input type="checkbox" name="missing_contact_date" value="true" defaultChecked={missingContact} />
            Bez dátumu komunikácie
          </label>
          <button type="submit" className={styles.primaryButton}>Použiť filtre</button>
          <Link className={styles.secondaryButton} to={archived ? "/recruitment?archived=true" : "/recruitment"}>Vymazať filtre</Link>
        </div>
      </form>

      {!current && <div role="status" className={styles.stateBox}>Načítavam prihlášky…</div>}
      {data && (data.results.length > 0 ? (
        <section className={styles.card}>
          <div className={styles.tableWrap} role="region" tabIndex={0} aria-label="Tabuľka náborových prihlášok">
            <table className={`${styles.table} ${membershipLayout.membershipTable}`}>
              <thead><tr><th>Meno dieťaťa</th><th>Rok narodenia</th><th>E-mail</th><th>Odoslaná</th><th>Stav</th><th>Akcia</th></tr></thead>
              <tbody>{data.results.map((item) => (
                <tr key={item.id}>
                  <td><strong>{item.child_full_name}</strong></td><td>{item.birth_year}</td><td>{item.email}</td>
                  <td><time dateTime={item.created_at}>{formatRecruitmentDate(item.created_at)}</time></td>
                  <td>
                    <div className={layout.rowStatus}>
                      {canManage && (
                        <input
                          type="checkbox"
                          checked={item.status === "completed"}
                          disabled={pending || item.status === "completed"}
                          aria-label={`Označiť ako vybavenú: ${item.child_full_name}`}
                          title="Označiť ako vybavenú"
                          onChange={() => void runRowAction(item, "complete")}
                        />
                      )}
                      <span className={item.status === "completed" ? styles.statusActive : styles.badge}>{statusLabels[item.status]}</span>
                    </div>
                    {item.needs_attention && <small className={layout.attention}>Nevybavená aspoň 7 dní</small>}
                    {actionError?.id === item.id && <p className={layout.rowError} role="alert">{actionError.text}</p>}
                  </td>
                  <td>
                    <button type="button" className={`${styles.smallButton} ${layout.actionTrigger}`} popoverTarget={`recruitment-actions-${item.id}`} aria-label={`Akcie prihlášky ${item.child_full_name}`}>
                      <span aria-hidden="true">⋯</span>
                    </button>
                    <div className={layout.actionPopover} id={`recruitment-actions-${item.id}`} popover="auto" onBeforeToggle={positionActions}>
                      <Link className={layout.rowAction} to={{ pathname: `/recruitment/${item.id}`, search: params.toString() }}>Detail</Link>
                      {canManage && (
                        <>
                          <button type="button" className={layout.rowAction} disabled={pending} popoverTarget={`recruitment-actions-${item.id}`} popoverTargetAction="hide" onClick={() => void runRowAction(item, "archive")}>
                            {item.archived_at ? "Obnoviť z archívu" : "Archivovať"}
                          </button>
                          <button type="button" className={`${layout.rowAction} ${layout.dangerAction}`} disabled={pending} popoverTarget={`recruitment-actions-${item.id}`} popoverTargetAction="hide" onClick={() => void runRowAction(item, "delete")}>
                            Trvalo vymazať
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <MembershipPagination data={data} page={page} onPageChange={changePage} label="Stránkovanie prihlášok" />
        </section>
      ) : <div role="status" className={styles.stateBox}>Žiadne prihlášky nezodpovedajú filtrom.</div>)}
      {current?.error && <div role="alert" className={styles.errorBox}>{current.error}{" "}{page > 1 && <button type="button" className={styles.smallButton} onClick={() => changePage(1)}>Prvá strana</button>}</div>}
    </AdminPage>
  );
}
