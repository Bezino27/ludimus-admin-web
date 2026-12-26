import { useEffect, useRef, useState } from "react";
import { getRecruitmentSentPreview } from "../../api/recruitment";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import type { RecruitmentEmailDelivery, RecruitmentSentPreview } from "../../types/recruitment";
import styles from "../players/PlayersPage.module.css";
import layout from "./RecruitmentPage.module.css";
import { formatRecruitmentDate, recruitmentError } from "./recruitmentDisplay";

const messages = {
  legacy: "Pri tejto staršej správe chýba Message-ID. Správu môžeš vyhľadať vo Webmaili.",
  not_configured: "Pre klub nie je nastavený prístup k priečinku odoslaných správ.",
  unreachable: "Priečinok odoslaných správ sa momentálne nepodarilo načítať.",
  missing: "Správa nie je dostupná v priečinku odoslaných správ. Mohla byť presunutá alebo vymazaná.",
};

function previewDocument(html: string) {
  return `<!doctype html><html lang="sk"><head><meta charset="utf-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>body{margin:16px;font:14px/1.6 system-ui,sans-serif;color:#111827;overflow-wrap:anywhere} p:first-child{margin-top:0}</style>
  </head><body>${html}</body></html>`;
}

export default function RecruitmentSentDialog({ club, applicationId, delivery, onClose }: {
  club: string;
  applicationId: number;
  delivery: RecruitmentEmailDelivery;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<RecruitmentSentPreview>();
  const [error, setError] = useState("");

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void getRecruitmentSentPreview(club, applicationId, delivery.id, controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) setPreview(result);
      },
      (failure: unknown) => {
        if (!controller.signal.aborted) setError(recruitmentError(failure, "Správu sa nepodarilo načítať."));
      },
    );
    return () => controller.abort();
  }, [club, applicationId, delivery.id]);

  const email = preview?.availability === "available" ? preview : undefined;
  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="recruitment-sent-title" className={layout.sentDialog}>
      <div className={layout.sentHeader}>
        <h2 id="recruitment-sent-title" className={sectionStyles.sectionTitle}>Odoslaný e-mail</h2>
        <button type="button" className={styles.secondaryButton} onClick={() => dialog.current?.close()}>Zavrieť</button>
      </div>
      <dl className={`${sectionStyles.metadata} ${layout.sentMetadata}`}>
        {email && <><div><dt>Odosielateľ</dt><dd>{email.sender || "—"}</dd></div><div><dt>Príjemca</dt><dd>{email.recipient || "—"}</dd></div></>}
        <div><dt>Predmet</dt><dd>{email?.subject ?? delivery.subject}</dd></div>
        <div><dt>Odoslaná</dt><dd>{formatRecruitmentDate(email?.sent_at ?? delivery.sent_at ?? delivery.created_at)}</dd></div>
      </dl>
      {error && <p role="alert" className={styles.errorBox}>{error}</p>}
      {!preview && !error && <p role="status" className={styles.mutedText}>Načítavam obsah správy…</p>}
      {preview && preview.availability !== "available" && <p role="status" className={styles.mutedText}>{messages[preview.availability]}</p>}
      {email && (email.body_html ? (
        <iframe title="Obsah odoslaného e-mailu" className={layout.sentContent} sandbox="" srcDoc={previewDocument(email.body_html)} />
      ) : <p className={styles.mutedText}>Správa neobsahuje zobraziteľný text.</p>)}
    </dialog>
  );
}
