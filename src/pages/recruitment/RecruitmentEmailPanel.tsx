import { useEffect, useRef, useState, type FormEvent } from "react";
import { listMessageCategories, listMessageTemplates, listRecruitmentEmails, previewRecruitmentEmail, sendRecruitmentEmail } from "../../api/recruitment";
import AdminCard from "../../components/layout/AdminCard";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import type { PaginatedMembershipResponse } from "../../types/membership";
import type { RecruitmentEmailDelivery, RecruitmentGreeting, RecruitmentMessageCategory, RecruitmentMessageTemplate } from "../../types/recruitment";
import MembershipPagination from "../memberships/MembershipPagination";
import styles from "../players/PlayersPage.module.css";
import layout from "./RecruitmentPage.module.css";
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
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [history, setHistory] = useState<PaginatedMembershipResponse<RecruitmentEmailDelivery> & { mail_available: boolean }>();
  const [options, setOptions] = useState<{ templates: RecruitmentMessageTemplate[]; categories: RecruitmentMessageCategory[] }>();
  const [templateId, setTemplateId] = useState("");
  const [category, setCategory] = useState("");
  const [greeting, setGreeting] = useState<RecruitmentGreeting>("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [result, setResult] = useState<RecruitmentEmailDelivery>();
  const [templateError, setTemplateError] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<{ subject: string; body: string; id: string }>(null);
  const running = useRef(false);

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
    void Promise.all([listMessageTemplates(club, controller.signal), listMessageCategories(club, controller.signal)]).then(
      ([rows, categories]) => {
        if (!controller.signal.aborted) {
          setOptions({ templates: rows.filter((row) => row.is_active), categories });
          setTemplateError(false);
        }
      },
      () => {
        if (!controller.signal.aborted) setTemplateError(true);
      },
    );
    return () => controller.abort();
  }, [club, composing]);

  async function loadTemplate() {
    if (!templateId || running.current) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const draft = await previewRecruitmentEmail(club, Number(templateId), greeting, Number(category) || undefined);
      setSubject(draft.subject);
      setBody(draft.body);
      setResult(undefined);
    } catch (failure: unknown) {
      setError(recruitmentError(failure, "Šablónu sa nepodarilo vložiť."));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  async function send(event: FormEvent) {
    event.preventDefault();
    const cleanSubject = subject.trim();
    const cleanBody = body.trim();
    if (!cleanSubject || !cleanBody || !recipient || running.current) return;
    if (request.current?.subject !== cleanSubject || request.current?.body !== cleanBody) {
      request.current = { subject: cleanSubject, body: cleanBody, id: crypto.randomUUID() };
    }
    const key = request.current.id;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      const delivery = await sendRecruitmentEmail(club, id, cleanSubject, cleanBody, key);
      setPage(1);
      setRevision((value) => value + 1);
      setResult(delivery);
      if (delivery.status === "sent") {
        setSubject("");
        setBody("");
        onAccepted();
        onClose();
      }
    } catch (failure: unknown) {
      setError(recruitmentError(failure, "Výsledok sa nepodarilo potvrdiť. Stav môžeš bezpečne overiť opakovaním rovnakej požiadavky."));
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  return (
    <AdminCard compact>
      <h2 className={sectionStyles.sectionTitle}>E-mailová komunikácia</h2>
      {result && <p role="status" className={result.status === "sent" && result.copy_status !== "failed" ? styles.stateBox : styles.errorBox}>{deliveryLabel(result)}</p>}
      {composing && (
        <form className={layout.workflowForm} onSubmit={(event) => void send(event)} aria-busy={busy}>
          <label className={styles.field}><span>Adresát</span><input type="email" value={recipient ?? ""} readOnly /></label>
          {!history?.mail_available && <p className={styles.mutedText}>{history ? "Odosielaciu schránku musí nastaviť prevádzkovateľ servera." : "Overuje sa stav odosielacej schránky."}</p>}
          <div className={styles.filtersGrid}>
            <div className={styles.field}>
              <label htmlFor="recruitment-email-template"><span>Šablóna</span></label>
              <select id="recruitment-email-template" value={templateId} disabled={busy} onChange={(event) => { setTemplateId(event.target.value); setCategory(""); }}>
                <option value="">Vlastná správa</option>
                {options?.templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="recruitment-email-greeting"><span>Pozdrav</span></label>
              <select id="recruitment-email-greeting" value={greeting} disabled={busy} onChange={(event) => setGreeting(event.target.value as RecruitmentGreeting)}>
                <option value="">Bez pozdravu</option><option value="day">Dobrý deň</option><option value="evening">Dobrý večer</option>
              </select>
            </div>
            {templateId && (
              <div className={styles.field}>
                <label htmlFor="recruitment-email-category"><span>Kategória</span></label>
                <select id="recruitment-email-category" value={category} disabled={busy} onChange={(event) => setCategory(event.target.value)}>
                  <option value="">Podľa šablóny</option>
                  {options?.categories.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.season}</option>)}
                </select>
              </div>
            )}
          </div>
          <div>
            {templateId ? (
              <button type="button" className={styles.secondaryButton} disabled={busy} onClick={() => void loadTemplate()}>Vložiť šablónu</button>
            ) : greeting && (
              <button type="button" className={styles.secondaryButton} disabled={busy} onClick={() => setBody(`${greeting === "day" ? "Dobrý deň" : "Dobrý večer"},\n\n${body}`)}>Vložiť pozdrav</button>
            )}
          </div>
          {templateError && <p className={styles.mutedText}>Šablóny sa nepodarilo načítať. Správu môžeš napísať ručne.</p>}
          <label className={styles.field}><span>Predmet</span><input required maxLength={200} value={subject} disabled={busy} onChange={(event) => { setSubject(event.target.value); setResult(undefined); }} /></label>
          <div className={styles.field}>
            <label htmlFor="recruitment-email-body"><span>Správa</span></label>
            <textarea id="recruitment-email-body" required rows={9} maxLength={10000} value={body} disabled={busy} onChange={(event) => { setBody(event.target.value); setResult(undefined); }} />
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
            <table className={styles.table}>
              <thead><tr><th>Čas</th><th>Predmet</th><th>Administrátor</th><th>Stav</th></tr></thead>
              <tbody>{history.results.map((entry) => (
                <tr key={entry.id}>
                  <td>{formatRecruitmentDate(entry.sent_at ?? entry.created_at)}</td>
                  <td>{entry.subject}</td><td>{entry.actor_username ?? "—"}</td><td>{deliveryLabel(entry)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <MembershipPagination data={history} page={page} onPageChange={setPage} label="Stránkovanie komunikácie" />
        </>
      ) : <p className={styles.mutedText}>Zatiaľ bez správ z administrácie.</p>) : !historyError && <p role="status">Načítavam komunikáciu…</p>}
    </AdminCard>
  );
}
