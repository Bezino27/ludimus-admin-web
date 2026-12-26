import sectionStyles from "../../components/layout/AdminSection.module.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import RecruitmentNavigation from "./RecruitmentNavigation";
import { getRecruitmentSettings, updateRecruitmentSettings } from "../../api/recruitment";
import AdminCard from "../../components/layout/AdminCard";
import AdminPage from "../../components/layout/AdminPage";
import { useClub } from "../../context/ClubContext";
import styles from "../players/PlayersPage.module.css";
import { recruitmentError } from "./recruitmentDisplay";

export default function RecruitmentSettingsPage() {
  const { activeClub } = useClub();
  const club = activeClub?.slug;
  const [mailAvailable, setMailAvailable] = useState<boolean>();
  const controllerRef = useRef<AbortController | null>(null);
  const [original, setOriginal] = useState<string>();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!club) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    void getRecruitmentSettings(club, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        setOriginal(data.notification_email);
        setEmail(data.notification_email);
        setMailAvailable(data.mail_available);
      },
      (failure: unknown) => {
        if (!controller.signal.aborted) setError(recruitmentError(failure, "Nastavenie sa nepodarilo načítať."));
      },
    );
    return () => controller.abort();
  }, [club]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const signal = controllerRef.current?.signal;
    if (!club || !signal || signal.aborted || saving || original === undefined || original === email.trim()) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const data = await updateRecruitmentSettings(club, email.trim(), signal);
      if (signal.aborted) return;
      setOriginal(data.notification_email);
      setEmail(data.notification_email);
      setSaved(true);
    } catch (failure: unknown) {
      if (!signal.aborted) setError(recruitmentError(failure, "Nastavenie sa nepodarilo uložiť."));
    } finally {
      if (!signal.aborted) setSaving(false);
    }
  }

  return (
    <AdminPage title="Nastavenia náboru" clubName={activeClub?.name}>
      <RecruitmentNavigation current="settings" />
      <AdminCard compact>
        <h2 className={sectionStyles.sectionTitle}>Odosielanie správ</h2>
        <p className={styles.mutedText}>{mailAvailable === undefined ? "Overuje sa stav konfigurácie." : mailAvailable ? "Odosielacia schránka je nakonfigurovaná." : "Odosielaciu schránku musí nastaviť prevádzkovateľ servera."}</p>
      </AdminCard>
      <AdminCard compact>
        <h2 className={sectionStyles.sectionTitle}>Notifikačný e-mail</h2>
        {error && <p role="alert" className={styles.errorBox}>{error}</p>}
        {saved && <p role="status" className={styles.messageBox}>Nastavenie bolo uložené.</p>}
        {original === undefined ? !error && <p role="status">Načítavam nastavenie…</p> : (
          <form onSubmit={save} aria-busy={saving}>
            <label className={styles.field}>
              <span>Príjemca oznámení o nových prihláškach</span>
              <input type="email" maxLength={254} aria-describedby="recruitment-email-help" value={email} disabled={saving} onChange={(event) => {
                setEmail(event.target.value);
                setSaved(false);
              }} />
            </label>
            <p id="recruitment-email-help" className={styles.mutedText}>Prázdna adresa vypne oznámenia pre tento klub.</p>
            <div className={sectionStyles.actions}>
              <button type="submit" className={styles.primaryButton} disabled={saving || original === email.trim()}>Uložiť nastavenie</button>
            </div>
          </form>
        )}
      </AdminCard>
    </AdminPage>
  );
}
