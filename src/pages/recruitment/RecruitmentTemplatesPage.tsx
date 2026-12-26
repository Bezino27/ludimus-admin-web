import { useEffect, useRef, useState, type FormEvent } from "react";
import { deleteMessageTemplate, listMessageTemplates, saveMessageTemplate } from "../../api/recruitment";
import AdminRichTextEditor from "../../components/editor/AdminRichTextEditor";
import { useConfirm } from "../../components/confirmation/useConfirm";
import AdminCard from "../../components/layout/AdminCard";
import AdminPage from "../../components/layout/AdminPage";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import { useClub } from "../../context/ClubContext";
import type { RecruitmentMessageTemplate } from "../../types/recruitment";
import styles from "../players/PlayersPage.module.css";
import layout from "./RecruitmentPage.module.css";
import RecruitmentNavigation from "./RecruitmentNavigation";
import { recruitmentError } from "./recruitmentDisplay";

const emptyTemplate = { id: 0, name: "", subject: "", body_html: "", is_active: true, needs_manual_edit: false };

function Templates({ club, name }: { club: string; name: string }) {
  const confirm = useConfirm();
  const [templates, setTemplates] = useState<RecruitmentMessageTemplate[]>();
  const [draft, setDraft] = useState<RecruitmentMessageTemplate>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const titleField = useRef<HTMLInputElement>(null);
  const draftId = draft?.id;

  useEffect(() => {
    if (draftId !== undefined) titleField.current?.focus();
  }, [draftId]);

  useEffect(() => {
    const controller = new AbortController();
    void listMessageTemplates(club, controller.signal).then(
      (rows) => {
        if (controller.signal.aborted) return;
        setTemplates(rows);
      },
      (failure: unknown) => {
        if (!controller.signal.aborted) setError(recruitmentError(failure, "Šablóny sa nepodarilo načítať."));
      },
    );
    return () => controller.abort();
  }, [club]);

  async function mutate(operation: () => Promise<unknown>) {
    setPending(true);
    setError("");
    try {
      await operation();
      setTemplates(await listMessageTemplates(club));
      setDraft(undefined);
    } catch (failure: unknown) {
      setError(recruitmentError(failure, "Zmenu šablóny sa nepodarilo uložiť."));
    } finally {
      setPending(false);
    }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (!draft || pending) return;
    const { id, name, subject, body_html, is_active } = draft;
    void mutate(() => saveMessageTemplate(club, { name, subject, body_html, is_active }, id || undefined));
  }

  async function remove(row: RecruitmentMessageTemplate) {
    if (pending || !await confirm({ title: "Vymazať šablónu?", message: "Šablóna sa odstráni zo zoznamu správ.", subject: row.name, confirmLabel: "Vymazať", variant: "danger" })) return;
    await mutate(() => deleteMessageTemplate(club, row.id));
  }

  return (
    <AdminPage
      title="Šablóny správ"
      clubName={name}
      actions={
        <button type="button" className={styles.primaryButton} disabled={pending || !templates}
          onClick={() => { setError(""); setDraft(emptyTemplate); }}>
          + Nová šablóna
        </button>
      }
    >
      <RecruitmentNavigation current="templates" />
      {error && <p role="alert" className={styles.errorBox}>{error}</p>}
      {draft && (
        <AdminCard compact>
          <h2 className={sectionStyles.sectionTitle}>{draft.id ? "Upraviť šablónu" : "Nová šablóna"}</h2>
          <form onSubmit={save} className={layout.templateForm} aria-busy={pending}>
            <label className={styles.field}>
              <span>Názov</span>
              <input ref={titleField} required maxLength={120} value={draft.name} disabled={pending} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </label>
            <label className={styles.field}>
              <span>Predmet</span>
              <input required maxLength={200} value={draft.subject} disabled={pending} onChange={(event) => setDraft({ ...draft, subject: event.target.value })} />
            </label>
            <div className={`${styles.field} ${layout.fullRow}`}>
              <span>Text správy</span>
              {draft.needs_manual_edit && <p className={styles.mutedText}>Nahraď pôvodné premenné skutočnými údajmi.</p>}
              <AdminRichTextEditor
                key={draft.id} mode="email" label="Text správy" minHeight={180}
                value={draft.body_html} disabled={pending}
                onChange={(body_html) => setDraft((current) => current && { ...current, body_html })}
              />
            </div>
            <div className={`${layout.formFooter} ${layout.fullRow}`}>
              <label className={styles.checkboxRow}><input type="checkbox" checked={draft.is_active} disabled={pending} onChange={(event) => setDraft({ ...draft, is_active: event.target.checked })} /> Aktívna šablóna</label>
              <div className={sectionStyles.toolbar}>
                <button type="button" className={styles.secondaryButton} disabled={pending} onClick={() => setDraft(undefined)}>Zrušiť</button>
                <button type="submit" className={styles.primaryButton} disabled={pending || !draft.body_html}>Uložiť šablónu</button>
              </div>
            </div>
          </form>
        </AdminCard>
      )}
      {(templates || !error) && <AdminCard compact>
        {templates ? (templates.length ? (
          <div className={styles.tableWrap} role="region" aria-label="Šablóny správ" tabIndex={0}>
            <table className={`${styles.table} ${layout.templateTable}`}>
              <thead><tr><th scope="col">Názov</th><th scope="col">Predmet</th><th scope="col">Stav</th><th scope="col">Akcie</th></tr></thead>
              <tbody>{templates.map((row) => (
                <tr key={row.id}>
                  <td><strong>{row.name}</strong>{row.needs_manual_edit && <small>Text vyžaduje úpravu</small>}</td>
                  <td>{row.subject}</td>
                  <td><span className={row.is_active ? styles.statusActive : styles.badge}>{row.is_active ? "Aktívna" : "Neaktívna"}</span></td>
                  <td><div className={sectionStyles.toolbar}>
                    <button className={styles.smallButton} type="button" disabled={pending} onClick={() => { setError(""); setDraft(row); }} aria-label={`Upraviť šablónu ${row.name}`}>Upraviť</button>
                    <button className={styles.smallButton} type="button" disabled={pending} onClick={() => void remove(row)} aria-label={`Vymazať šablónu ${row.name}`}>Vymazať</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : (
          <div className={layout.emptyTemplates}>
            <h2 className={sectionStyles.sectionTitle}>Zatiaľ žiadne šablóny</h2>
            <p className={styles.mutedText}>Vytvor šablónu a pri odpovedi na prihlášku ju vlož do e-mailu.</p>
          </div>
        )) : <p role="status" className={styles.mutedText}>Načítavam šablóny…</p>}
      </AdminCard>}
    </AdminPage>
  );
}

export default function RecruitmentTemplatesPage() {
  const { activeClub } = useClub();
  return activeClub && <Templates key={activeClub.slug} club={activeClub.slug} name={activeClub.name} />;
}
