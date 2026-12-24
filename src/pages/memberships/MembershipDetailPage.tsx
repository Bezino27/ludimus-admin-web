import sectionStyles from "../../components/layout/AdminSection.module.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { getMembership, getMembershipHistory, updateMembership } from "../../api/memberships";
import { useConfirm } from "../../components/confirmation/useConfirm";
import AdminCard from "../../components/layout/AdminCard";
import AdminPage from "../../components/layout/AdminPage";
import { useClub } from "../../context/ClubContext";
import { useAuth } from "../../context/useAuth";
import type { ClubMembership, MembershipHistoryEntry, MembershipRole, PaginatedMembershipResponse } from "../../types/membership";
import styles from "../players/PlayersPage.module.css";
import layout from "./MembershipsPage.module.css";
import MembershipPagination from "./MembershipPagination";
import { membershipErrorMessage, membershipUserName, roleLabel, roleOptions } from "./membershipDisplay";

const dateFormatter = new Intl.DateTimeFormat("sk-SK", { dateStyle: "medium", timeStyle: "short" });

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : dateFormatter.format(date);
}

function membershipStatus(value: boolean) {
  return value ? "Aktívne" : "Neaktívne";
}

function MembershipHistory({ id, clubSlug, currentUserId }: { id: number; clubSlug: string; currentUserId?: number }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{
    page: number;
    data?: PaginatedMembershipResponse<MembershipHistoryEntry>;
    error?: string;
  }>();
  const current = result?.page === page ? result : undefined;

  useEffect(() => {
    const controller = new AbortController();
    void getMembershipHistory(id, clubSlug, { page }, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ page, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ page, error: membershipErrorMessage(error, "Históriu členstva sa nepodarilo načítať.") });
        }
      },
    );
    return () => controller.abort();
  }, [id, clubSlug, page]);

  const data = current?.data;
  return (
    <AdminCard compact>
      <h2 className={sectionStyles.sectionTitle}>História členstva</h2>
      {!current && <p role="status">Načítavam históriu…</p>}
      {current?.error && (
        <p role="alert" className={styles.errorBox}>
          {current.error}{" "}
          {page > 1 && <button type="button" className={styles.smallButton} onClick={() => setPage(1)}>Prvá strana</button>}
        </p>
      )}
      {data && (data.results.length > 0 ? (
        <>
          <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Tabuľka histórie členstva">
            <table className={`${styles.table} ${sectionStyles.historyTable}`}>
              <thead><tr><th>Čas</th><th>Vykonal</th><th>Rola</th><th>Stav členstva</th></tr></thead>
              <tbody>
                {data.results.map((entry) => (
                  <tr key={entry.id}>
                    <td><time dateTime={entry.created_at}>{formatDate(entry.created_at)}</time></td>
                    <td>{entry.actor_id === currentUserId ? "Ty" : `Používateľ #${entry.actor_id}`}</td>
                    <td>{entry.old_role && entry.old_role !== entry.new_role && `${roleLabel(entry.old_role)} → `}{roleLabel(entry.new_role)}</td>
                    <td>{entry.old_is_active !== null && entry.old_is_active !== entry.new_is_active &&
                      `${membershipStatus(entry.old_is_active)} → `}{membershipStatus(entry.new_is_active)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <MembershipPagination data={data} page={page} onPageChange={setPage} label="Stránkovanie histórie" />
        </>
      ) : <p role="status" className={styles.mutedText}>K tomuto členstvu zatiaľ nie sú zaznamenané zmeny.</p>)}
    </AdminCard>
  );
}

function MembershipDetail({ id, clubSlug }: { id: number; clubSlug: string }) {
  const { user } = useAuth();
  const { isPlatformAdmin, activeClub } = useClub();
  const { search } = useLocation();
  const confirmAction = useConfirm();
  const controllerRef = useRef<AbortController | null>(null);
  const [membership, setMembership] = useState<ClubMembership>();
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [roleDraft, setRoleDraft] = useState<MembershipRole>();
  const [statusDraft, setStatusDraft] = useState<boolean>();
  const [historyVersion, setHistoryVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    void getMembership(id, clubSlug, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setMembership(data);
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setLoadError(membershipErrorMessage(error, "Detail členstva sa nepodarilo načítať."));
      },
    );
    return () => controller.abort();
  }, [id, clubSlug]);

  const backLink = <Link to={{ pathname: "/users", search }} className={styles.secondaryButton}>Späť na zoznam</Link>;
  if (!membership) {
    return (
      <AdminPage title="Detail členstva" clubName={activeClub?.name}>
        <div>{backLink}</div>
        <AdminCard compact>{loadError ? <p role="alert">{loadError}</p> : <p role="status">Načítavam členstvo…</p>}</AdminCard>
      </AdminPage>
    );
  }

  const role = roleDraft ?? membership.role;
  const isActive = statusDraft ?? membership.is_active;
  const isOwnMembership = user?.id === membership.user.id;
  const allowedRoles = isPlatformAdmin
    ? roleOptions
    : roleOptions.filter(({ value }) => value === "club_admin" || value === "editor");
  const canEdit = isPlatformAdmin || (!isOwnMembership && allowedRoles.some(({ value }) => value === membership.role));
  const roleChanged = role !== membership.role;
  const statusChanged = isActive !== membership.is_active;

  async function saveMembership(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const signal = controllerRef.current?.signal;
    if (!membership || !signal || signal.aborted || saving || !canEdit || (!roleChanged && !statusChanged)) return;

    setSaved(false);
    setSaveError("");
    setSaving(true);
    try {
      if (roleChanged || !isActive) {
        const details = [
          roleChanged && `Rola: ${roleLabel(membership.role)} → ${roleLabel(role)}.`,
          statusChanged && `Členstvo: ${membershipStatus(membership.is_active)} → ${membershipStatus(isActive)}.`,
        ].filter(Boolean).join(" ");
        const confirmed = await confirmAction({
          title: "Zmeniť členstvo?",
          subject: `${membershipUserName(membership.user)} · ${membership.club.name}`,
          message: details,
          confirmLabel: "Uložiť zmeny",
          variant: !isActive ? "danger" : "warning",
          requireSecondStep: !isActive && membership.role === "club_admin",
        });
        if (!confirmed || signal.aborted) return;
      }

      const updated = await updateMembership(id, clubSlug, roleChanged ? { role, ...(statusChanged ? { is_active: isActive } : {}) } : { is_active: isActive }, signal);
      if (!signal.aborted) {
        setMembership(updated);
        setRoleDraft(undefined);
        setStatusDraft(undefined);
        setSaved(true);
        setHistoryVersion((version) => version + 1);
      }
    } catch (error: unknown) {
      if (!signal.aborted) setSaveError(membershipErrorMessage(error, "Zmeny členstva sa nepodarilo uložiť."));
    } finally {
      if (!signal.aborted) setSaving(false);
    }
  }

  return (
    <AdminPage title={membershipUserName(membership.user)} clubName={activeClub?.name}>
      <div>{backLink}</div>
      <AdminCard compact>
        <h2 className={sectionStyles.sectionTitle}>Používateľský účet</h2>
        <dl className={sectionStyles.metadata}>
          <div><dt>Používateľské meno</dt><dd>{membership.user.username}</dd></div>
          <div><dt>E-mail</dt><dd>{membership.user.email || "—"}</dd></div>
          <div><dt>Stav účtu</dt><dd>{membership.user.is_active ? "Aktívny" : "Neaktívny"}</dd></div>
          <div><dt>Členstvo vytvorené</dt><dd>{formatDate(membership.created_at)}</dd></div>
        </dl>
      </AdminCard>

      <AdminCard compact>
        <h2 className={sectionStyles.sectionTitle}>Klubové členstvo</h2>
        {canEdit ? (
          <form onSubmit={saveMembership} aria-busy={saving}>
            <div className={layout.formFields}>
              <label className={styles.field}>
                <span>Rola</span>
                <select value={role} disabled={saving} onChange={(event) => {
                  setRoleDraft(allowedRoles.find(({ value }) => value === event.target.value)?.value);
                  setSaved(false);
                  setSaveError("");
                }}>
                  {allowedRoles.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
                </select>
              </label>
              <label className={styles.field}>
                <span>Stav členstva</span>
                <select value={String(isActive)} disabled={saving} onChange={(event) => {
                  setStatusDraft(event.target.value === "true");
                  setSaved(false);
                  setSaveError("");
                }}>
                  <option value="true">Aktívne</option><option value="false">Neaktívne</option>
                </select>
              </label>
            </div>
            <div className={sectionStyles.actions}>
              <button type="submit" className={styles.primaryButton} disabled={saving || (!roleChanged && !statusChanged)}>
                {saving ? "Ukladám…" : "Uložiť zmeny"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <dl className={sectionStyles.metadata}>
              <div><dt>Rola</dt><dd>{roleLabel(membership.role)}</dd></div>
              <div><dt>Stav členstva</dt><dd>{membershipStatus(membership.is_active)}</dd></div>
            </dl>
            <p className={styles.mutedText}>{isOwnMembership ? "Vlastné členstvo môže upraviť platformový správca." : "Toto členstvo môže upraviť platformový správca."}</p>
          </>
        )}
        {saveError && <p role="alert" className={styles.errorBox}>{saveError}</p>}
        {saved && <p role="status" className={styles.messageBox}>Zmeny členstva boli uložené.</p>}
      </AdminCard>

      <MembershipHistory key={historyVersion} id={id} clubSlug={clubSlug} currentUserId={user?.id} />
    </AdminPage>
  );
}

export default function MembershipDetailPage() {
  const { id } = useParams();
  const { search } = useLocation();
  const { activeClub } = useClub();
  const membershipId = Number(id);
  if (!activeClub || !id || !/^\d+$/.test(id) || !Number.isSafeInteger(membershipId) || membershipId < 1) {
    return (
      <AdminPage title="Detail členstva" clubName={activeClub?.name}>
        <div><Link to={{ pathname: "/users", search }} className={styles.secondaryButton}>Späť na zoznam</Link></div>
        <AdminCard compact>Členstvo sa nepodarilo nájsť.</AdminCard>
      </AdminPage>
    );
  }
  return <MembershipDetail key={`${activeClub.id}:${membershipId}`} id={membershipId} clubSlug={activeClub.slug} />;
}
