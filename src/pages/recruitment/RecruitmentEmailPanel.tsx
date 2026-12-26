import { useEffect, useRef, useState, type FormEvent } from "react";
import { listMessageTemplates, listRecruitmentEmails, sendRecruitmentEmail } from "../../api/recruitment";
import { useConfirm } from "../../components/confirmation/useConfirm";
import AdminRichTextEditor from "../../components/editor/AdminRichTextEditor";
import AdminCard from "../../components/layout/AdminCard";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import type { PaginatedMembershipResponse } from "../../types/membership";
import type { RecruitmentEmailDelivery, RecruitmentMessageTemplate } from "../../types/recruitment";
import MembershipPagination from "../memberships/MembershipPagination";
import styles from "../players/PlayersPage.module.css";
import layout from "./RecruitmentPage.module.css";
import RecruitmentSentDialog from "./RecruitmentSentDialog";
import { formatRecruitmentDate, recruitmentError } from "./recruitmentDisplay";

function deliveryLabel(delivery: RecruitmentEmailDelivery) {
  if (delivery.status === "rejected") return "SMTP správu neprijal";
  if (delivery.status === "uncertain") return "Výsledok neznámy · over vo Webmaili";
  if (delivery.status === "sending") return "Čaká na potvrdenie SMTP";
  if (delivery.copy_status === "failed") return "Odoslaná · kópiu sa nepodarilo uložiť do Sent";
  if (delivery.copy_status === "pending") return "Odoslaná · uloženie do Sent sa ešte nepotvrdilo";
  return delivery.copy_status === "saved" ? "Odoslaná · uložená v Sent" : "Odoslaná";
}

type EmailPanelProps = {
  club: string;
  id: number;
  recipient: string | null;
  composing: boolean;
  onClose: () => void;
  onAccepted: () => void;
};

export default function RecruitmentEmailPanel({ club, id, recipient, composing, onClose, onAccepted }: EmailPanelProps) {
  const confirm = useConfirm();
  const mounted = useRef(false);
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState<PaginatedMembershipResponse<RecruitmentEmailDelivery> & { mail_available: boolean }>();
  const [templates, setTemplates] = useState<RecruitmentMessageTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [needsManualEdit, setNeedsManualEdit] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [selectedDelivery, setSelectedDelivery] = useState<RecruitmentEmailDelivery>();
  const [result, setResult] = useState<RecruitmentEmailDelivery>();
  const [templateError, setTemplateError] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<{ subject: string; body: string; id: string }>(null);
  const running = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void listRecruitmentEmails(club, id, page, controller.signal).then(
      (data) => { if (!controller.signal.aborted) { setHistory(data); setHistoryError(""); } },
      (failure: unknown) => { if (!controller.signal.aborted) setHistoryError(recruitmentError(failure, "E-mailovú históriu sa nepodarilo načítať.")); },
    );
    return () => controller.abort();
  }, [club, id, page, revision]);

  useEffect(() => {
    if (!composing) return;
    const controller = new AbortController();
    void listMessageTemplates(club, controller.signal).then(
      (rows) => {
        if (!controller.signal.aborted) {
          setTemplates(rows.filter((row) => row.is_active));
          setTemplateError(false);
        }
      },
      () => {
        if (!controller.signal.aborted) setTemplateError(true);
      },
    );
    return () => controller.abort();
  }, [club, composing]);

  function selectTemplate(id: string) {
    setTemplateId(id);
    const template = templates.find((item) => item.id === Number(id));
    if (!template) return;
    setSubject(template.subject);
    setBody(template.body_html);
    setNeedsManualEdit(template.needs_manual_edit);
    setResult(undefined);
    setError("");
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const cleanSubject = subject.trim();
    const cleanBody = body.trim();
    if (!cleanSubject || !cleanBody || !recipient || running.current) return;
    running.current = true;
    setBusy(true);
    try {
      const confirmed = await confirm({
        title: "Odoslať e-mail",
        question: "Naozaj chcete odoslať tento e-mail?",
        message: "",
        details: [{ label: "Adresát", value: recipient }, { label: "Predmet", value: cleanSubject }],
        confirmLabel: "Odoslať e-mail",
      });
      if (!confirmed || !mounted.current) return;
      setError("");
      if (request.current?.subject !== cleanSubject || request.current?.body !== cleanBody) {
        request.current = { subject: cleanSubject, body: cleanBody, id: crypto.randomUUID() };
      }
      const key = request.current.id;
      const delivery = await sendRecruitmentEmail(club, id, cleanSubject, cleanBody, key);
      if (!mounted.current) return;
      setPage(1);
      setRevision((value) => value + 1);
      setResult(delivery);
      setHistory((previous) => previous && {
        ...previous,
        results: page === 1
          ? [delivery, ...previous.results.filter((entry) => entry.id !== delivery.id)].slice(0, 25)
          : [delivery],
      });
      if (delivery.status === "sent") {
        setSubject("");
        setBody("");
        setTemplateId("");
        setNeedsManualEdit(false);
        onAccepted();
        onClose();
      }
    } catch (failure: unknown) {
      if (mounted.current) setError(recruitmentError(failure, "Výsledok sa nepodarilo potvrdiť. Stav môžeš bezpečne overiť opakovaním rovnakej požiadavky."));
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <AdminCard compact>
      <h2 className={sectionStyles.sectionTitle}>E-mailová komunikácia</h2>
      {result && <p role="status" className={result.status === "sent" && result.copy_status !== "failed" ? styles.stateBox : styles.errorBox}>{deliveryLabel(result)}</p>}
      {composing && (
        <form className={layout.emailComposer} onSubmit={(event) => void send(event)} aria-busy={busy}>
          <label className={styles.field}><span>Adresát</span><input type="email" value={recipient ?? ""} readOnly /></label>
          {!history?.mail_available && <p className={styles.mutedText}>{history ? "Odosielaciu schránku musí nastaviť prevádzkovateľ servera." : "Overuje sa stav odosielacej schránky."}</p>}
          <div className={styles.field}>
            <label htmlFor="recruitment-email-template"><span>Šablóna</span></label>
            <select id="recruitment-email-template" value={templateId} disabled={busy} onChange={(event) => selectTemplate(event.target.value)}>
              <option value="">Vlastná správa</option>
              {templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
            </select>
          </div>
          {templateError && <p className={styles.mutedText}>Šablóny sa nepodarilo načítať. Správu môžeš napísať ručne.</p>}
          <label className={styles.field}><span>Predmet</span><input required maxLength={200} value={subject} disabled={busy} onChange={(event) => { setSubject(event.target.value); setResult(undefined); }} /></label>
          <div className={styles.field}>
            <span>Správa</span>
            {needsManualEdit && <p className={styles.mutedText}>Nahraď pôvodné premenné skutočnými údajmi pred odoslaním.</p>}
            <AdminRichTextEditor mode="email" label="Správa" minHeight={180} value={body} disabled={busy}
              onChange={(html) => { setBody(html); setResult(undefined); }} />
          </div>
          {error && <p role="alert" className={styles.errorBox}>{error}</p>}
          <div className={sectionStyles.actions}>
            {result?.status === "rejected" && (
              <button type="button" className={styles.secondaryButton} disabled={busy} onClick={() => { request.current = null; setResult(undefined); }}>Pripraviť nový pokus</button>
            )}
            <button type="submit" className={styles.primaryButton} disabled={busy || !history?.mail_available || !recipient || !subject.trim() || !body.trim()}>
              {busy ? "Spracúva sa…" : result?.status === "sending" || result?.status === "uncertain" ? "Overiť výsledok" : "Odoslať e-mail"}
            </button>
            <button type="button" className={styles.secondaryButton} disabled={busy} onClick={onClose}>Zavrieť koncept</button>
          </div>
        </form>
      )}
      {historyError && <p role="alert" className={styles.errorBox}>{historyError}</p>}
      {history ? (history.results.length ? (
        <>
          <div className={styles.tableWrap} role="region" aria-label="História e-mailov" tabIndex={0}>
            <table className={`${styles.table} ${layout.emailHistoryTable}`}>
              <thead><tr><th>Čas</th><th>Predmet</th><th>Administrátor</th><th>Stav</th></tr></thead>
              <tbody>{history.results.map((entry) => (
                <tr key={entry.id} className={entry.status === "sent" ? layout.sentRow : undefined}
                  onClick={entry.status === "sent" ? () => setSelectedDelivery(entry) : undefined}>
                  <td>{formatRecruitmentDate(entry.sent_at ?? entry.created_at)}</td>
                  <td>{entry.status === "sent" ? (
                    <button type="button" className={layout.sentSubject} aria-haspopup="dialog">
                      {entry.subject}
                    </button>
                  ) : entry.subject}</td>
                  <td>{entry.actor_username ?? "—"}</td><td>{deliveryLabel(entry)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <MembershipPagination data={history} page={page} onPageChange={setPage} label="Stránkovanie komunikácie" />
        </>
      ) : <p className={styles.mutedText}>Zatiaľ bez správ z administrácie.</p>) : !historyError && <p role="status">Načítavam komunikáciu…</p>}
      {selectedDelivery && (
        <RecruitmentSentDialog club={club} applicationId={id} delivery={selectedDelivery} onClose={() => setSelectedDelivery(undefined)} />
      )}
    </AdminCard>
  );
}
