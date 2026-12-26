import RecruitmentEmailPanel from "./RecruitmentEmailPanel";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { deleteApplication, getApplication, getApplicationHistory, setApplicationArchived, updateApplication } from "../../api/recruitment";
import { useConfirm } from "../../components/confirmation/useConfirm";
import AdminCard from "../../components/layout/AdminCard";
import AdminPage from "../../components/layout/AdminPage";
import { useClub } from "../../context/ClubContext";
import type { PaginatedMembershipResponse } from "../../types/membership";
import type { RecruitmentChange, RecruitmentDetail, RecruitmentStatus } from "../../types/recruitment";
import MembershipPagination from "../memberships/MembershipPagination";
import styles from "../players/PlayersPage.module.css";
import layout from "./RecruitmentPage.module.css";
import { eventLabels, formatRecruitmentDate, recruitmentError, statuses, statusLabels } from "./recruitmentDisplay";

function ApplicationHistory({ club, id }: { club: string; id: number }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{ page: number; data?: PaginatedMembershipResponse<RecruitmentChange>; error?: string }>();
  const current = result?.page === page ? result : undefined;

  useEffect(() => {
    const controller = new AbortController();
    void getApplicationHistory(club, id, page, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ page, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ page, error: recruitmentError(error, "Históriu sa nepodarilo načítať.") });
      },
    );
    return () => controller.abort();
  }, [club, id, page]);

  const data = current?.data;
  return (
    <AdminCard compact>
      <h2 className={sectionStyles.sectionTitle}>História zmien</h2>
      {!current && <p role="status">Načítavam históriu…</p>}
      {current?.error && <p role="alert" className={styles.errorBox}>{current.error}{" "}{page > 1 && <button type="button" className={styles.smallButton} onClick={() => setPage(1)}>Prvá strana</button>}</p>}
      {data && (data.results.length > 0 ? (
        <>
          <div className={styles.tableWrap} role="region" tabIndex={0} aria-label="História náborovej prihlášky">
            <table className={`${styles.table} ${sectionStyles.historyTable}`}>
              <thead><tr><th>Čas</th><th>Vykonal</th><th>Zmena</th></tr></thead>
              <tbody>{data.results.map((entry) => (
                <tr key={entry.id}>
                  <td><time dateTime={entry.created_at}>{formatRecruitmentDate(entry.created_at)}</time></td>
                  <td>{entry.actor_username || (entry.actor_id ? `Používateľ #${entry.actor_id}` : "—")}</td>
                  <td>{eventLabels[entry.kind]}{entry.old_status && entry.new_status && <small>{statusLabels[entry.old_status]} → {statusLabels[entry.new_status]}</small>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <MembershipPagination data={data} page={page} onPageChange={setPage} label="Stránkovanie histórie" />
        </>
      ) : <p role="status" className={styles.mutedText}>Zatiaľ bez administratívnych zmien.</p>)}
    </AdminCard>
  );
}

function ApplicationDetail({ club, id }: { club: string; id: number }) {
  const { hasCapability, activeClub } = useClub();
  const { search } = useLocation();
  const navigate = useNavigate();
  const confirmAction = useConfirm();
  const controllerRef = useRef<AbortController | null>(null);
  const [application, setApplication] = useState<RecruitmentDetail>();
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [composing, setComposing] = useState(false);
  const [draftStatus, setDraftStatus] = useState<RecruitmentStatus>();
  const [draftNote, setDraftNote] = useState<string>();
  const [draftContact, setDraftContact] = useState<string>();
  const [historyVersion, setHistoryVersion] = useState(0);
  const back = { pathname: "/recruitment", search };
  const canManage = hasCapability("recruitment.applications.manage");

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    void getApplication(club, id, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setApplication(data); },
      (error: unknown) => {
        if (!controller.signal.aborted) setLoadError(recruitmentError(error, "Prihlášku sa nepodarilo načítať."));
      },
    );
    return () => controller.abort();
  }, [club, id]);

  if (!application) {
    return <AdminPage title="Detail prihlášky" clubName={activeClub?.name}><div><Link className={styles.secondaryButton} to={back}>Späť na zoznam</Link></div><AdminCard compact>{loadError ? <p role="alert">{loadError}</p> : <p role="status">Načítavam prihlášku…</p>}</AdminCard></AdminPage>;
  }

  const archived = application.archived_at !== null;
  const selectedStatus = draftStatus ?? application.status;
  const internalNote = draftNote ?? application.internal_note;
  const statusChanged = selectedStatus !== application.status;
  const noteChanged = internalNote.trim() !== application.internal_note;
  const lastContact = draftContact ?? application.last_contact_on ?? "";
  const contactChanged = (lastContact || null) !== application.last_contact_on;
  const workflowChanged = statusChanged || noteChanged || contactChanged;
  const retentionApproved = application.retention_approved;

  async function runAction(operation: (signal: AbortSignal) => Promise<void>, fallback: string) {
    const signal = controllerRef.current?.signal;
    if (!signal || signal.aborted || pending || !canManage) return;
    setPending(true);
    setActionError("");
    setMessage("");
    try {
      await operation(signal);
    } catch (error: unknown) {
      if (!signal.aborted) setActionError(recruitmentError(error, fallback));
    } finally {
      if (!signal.aborted) setPending(false);
    }
  }

  function acceptUpdate(next: RecruitmentDetail, success: string, resetDraft = false) {
    setApplication(next);
    if (resetDraft) {
      setDraftStatus(undefined);
      setDraftNote(undefined);
      setDraftContact(undefined);
    }
    setMessage(success);
    setHistoryVersion((version) => version + 1);
  }

  function saveWorkflow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workflowChanged) return;
    void runAction(async (signal) => {
      const updated = await updateApplication(club, id, {
        ...(statusChanged ? { status: selectedStatus } : {}),
        ...(noteChanged ? { internal_note: internalNote } : {}),
        ...(contactChanged ? { last_contact_on: lastContact || null } : {}),
      }, signal);
      if (!signal.aborted) acceptUpdate(updated, "Zmeny prihlášky boli uložené.", true);
    }, "Prihlášku sa nepodarilo uložiť.");
  }

  function toggleRetentionApproval() {
    void runAction(async (signal) => {
      if (!retentionApproved) {
        const confirmed = await confirmAction({
          title: "Schváliť automatické vymazanie?",
          message: "Potvrď, že komunikácia je ukončená a údaje prihlášky už klub nepotrebuje. Údržba ju môže vymazať po 12 mesiacoch od poslednej komunikácie.",
          confirmLabel: "Schváliť",
          variant: "danger",
        });
        if (!confirmed || signal.aborted) return;
      }
      const updated = await updateApplication(club, id, { retention_approved: !retentionApproved }, signal);
      if (!signal.aborted) acceptUpdate(updated, retentionApproved ? "Schválenie bolo zrušené." : "Retenčné vymazanie bolo schválené.");
    }, "Schválenie retencie sa nepodarilo zmeniť.");
  }

  function toggleArchive() {
    void runAction(async (signal) => {
      const updated = await setApplicationArchived(club, id, !archived, signal);
      if (!signal.aborted) acceptUpdate(updated, archived ? "Prihláška bola obnovená." : "Prihláška bola archivovaná.");
    }, archived ? "Prihlášku sa nepodarilo obnoviť." : "Prihlášku sa nepodarilo archivovať.");
  }

  function removeApplication() {
    const subject = application?.child_full_name;
    void runAction(async (signal) => {
      const confirmed = await confirmAction({
        title: "Trvalo vymazať prihlášku?",
        message: "Odoslané údaje, interná poznámka a história tejto prihlášky budú trvalo vymazané.",
        subject,
        confirmLabel: "Trvalo vymazať",
        variant: "danger",
        requireSecondStep: true,
      });
      if (!confirmed || signal.aborted) return;
      await deleteApplication(club, id, signal);
      if (!signal.aborted) navigate(back, { replace: true });
    }, "Prihlášku sa nepodarilo vymazať.");
  }

  return (
    <AdminPage title={application.child_full_name} clubName={activeClub?.name}>
      <div className={sectionStyles.toolbar}>
        <Link className={styles.secondaryButton} to={back}>Späť na zoznam</Link>
        {canManage && !archived && application.email && (
          <button type="button" className={styles.primaryButton} disabled={composing} onClick={() => setComposing(true)}>Napísať e-mail</button>
        )}
      </div>
      {actionError && <p role="alert" className={styles.errorBox}>{actionError}</p>}
      {message && <p role="status" className={styles.messageBox}>{message}</p>}
      <AdminCard compact>
        <h2 className={sectionStyles.sectionTitle}>Odoslané údaje</h2>
        <dl className={sectionStyles.metadata}>
          <div><dt>Rok narodenia</dt><dd>{application.birth_year}</dd></div>
          <div><dt>E-mail</dt><dd>{application.email || "—"}</dd></div>
          <div><dt>Telefón</dt><dd>{application.phone || "—"}</dd></div>
          <div><dt>Odoslaná</dt><dd>{formatRecruitmentDate(application.created_at)}</dd></div>
          <div><dt>Archív</dt><dd>{application.archived_at ? formatRecruitmentDate(application.archived_at) : "Aktívna prihláška"}</dd></div>
        </dl>
        <h3>Poznámka z formulára</h3>
        <p className={layout.note}>{application.note || "—"}</p>
      </AdminCard>
      <AdminCard compact>
        <h2 className={sectionStyles.sectionTitle}>Vybavenie prihlášky</h2>
        {canManage ? (
          <form className={layout.workflowForm} onSubmit={saveWorkflow} aria-busy={pending}>
            <label className={styles.field}>
              <span>Stav prihlášky</span>
              <select value={selectedStatus} disabled={pending} onChange={(event) => setDraftStatus(statuses.find((value) => value === event.target.value))}>
                {statuses.map((status) => <option key={status} value={status}>{statusLabels[status]}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              <span>Interná poznámka</span>
              <textarea rows={4} maxLength={10000} value={internalNote} disabled={pending} onChange={(event) => setDraftNote(event.target.value)} />
            </label>
            <label className={styles.field}>
              <span>Posledná komunikácia</span>
              <input type="date" value={lastContact} disabled={pending} onChange={(event) => setDraftContact(event.target.value)} />
            </label>
            <p className={styles.mutedText}>Zadaj overený dátum poslednej komunikácie vrátane Apple Mailu, Webmailu, telefonátu alebo osobného kontaktu. Pri neznámom dátume nechaj pole prázdne.</p>
            {retentionApproved && <p className={styles.mutedText}>Schválené na vymazanie po 12 mesiacoch od poslednej komunikácie.</p>}
            <div className={sectionStyles.toolbar}>
              <button type="submit" className={styles.primaryButton} disabled={pending || !workflowChanged}>Uložiť zmeny</button>
              <button type="button" className={styles.secondaryButton} disabled={pending} onClick={toggleArchive}>{archived ? "Obnoviť z archívu" : "Archivovať"}</button>
              {archived && application.status === "completed" && application.last_contact_on && (
                <button type="button" className={styles.secondaryButton} disabled={pending || workflowChanged} onClick={toggleRetentionApproval}>
                  {retentionApproved ? "Zrušiť schválenie retencie" : "Schváliť retenčné vymazanie"}
                </button>
              )}
              <button type="button" className={styles.secondaryButton} disabled={pending} onClick={removeApplication}>Trvalo vymazať</button>
            </div>
          </form>
        ) : <><p>{statusLabels[application.status]}</p><p className={layout.note}>{application.internal_note || "—"}</p></>}
      </AdminCard>
      <RecruitmentEmailPanel
        club={club} id={id} recipient={application.email} composing={canManage && composing && !archived}
        onClose={() => setComposing(false)}
        onAccepted={() => {
          const signal = controllerRef.current?.signal;
          void getApplication(club, id, signal).then(
            (next) => {
              if (signal?.aborted) return;
              setApplication(next);
              setHistoryVersion((version) => version + 1);
            },
            () => {},
          );
        }}
      />
      <ApplicationHistory key={historyVersion} club={club} id={id} />
    </AdminPage>
  );
}

export default function RecruitmentDetailPage() {
  const { id } = useParams();
  const { activeClub } = useClub();
  const applicationId = Number(id);
  if (!activeClub || !id || !/^\d+$/.test(id) || !Number.isSafeInteger(applicationId) || applicationId < 1) {
    return <AdminPage title="Detail prihlášky" clubName={activeClub?.name}><AdminCard compact>Prihlášku sa nepodarilo nájsť.</AdminCard></AdminPage>;
  }
  return <ApplicationDetail key={`${activeClub.id}:${applicationId}`} club={activeClub.slug} id={applicationId} />;
}
