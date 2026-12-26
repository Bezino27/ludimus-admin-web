import { useEffect, useRef, useState, type FormEvent } from "react";
import { getRecruitmentSettings, updateRecruitmentSettings } from "../../api/recruitment";
import AdminCard from "../../components/layout/AdminCard";
import AdminPage from "../../components/layout/AdminPage";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import { useClub } from "../../context/ClubContext";
import type { RecruitmentSettings } from "../../types/recruitment";
import styles from "../players/PlayersPage.module.css";
import RecruitmentNavigation from "./RecruitmentNavigation";
import layout from "./RecruitmentPage.module.css";
import { recruitmentError } from "./recruitmentDisplay";

function Settings({ club, name }: { club: string; name: string }) {
  const controllerRef = useRef<AbortController | null>(null);
  const [settings, setSettings] = useState<RecruitmentSettings>();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;
    void getRecruitmentSettings(club, controller.signal).then(
      (data) => {
        if (controller.signal.aborted) return;
        setSettings(data);
        setEmail(data.notification_email);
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
    if (!signal || signal.aborted || saving || !settings || settings.notification_email === email.trim()) return;
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const data = await updateRecruitmentSettings(club, email.trim(), signal);
      if (signal.aborted) return;
      setSettings(data);
      setEmail(data.notification_email);
      setSaved(true);
    } catch (failure: unknown) {
      if (!signal.aborted) setError(recruitmentError(failure, "Nastavenie sa nepodarilo uložiť."));
    } finally {
      if (!signal.aborted) setSaving(false);
    }
  }

  return (
    <AdminPage title="Nastavenia náboru" clubName={name}>
      <RecruitmentNavigation current="settings" />
      {error && <p role="alert" className={styles.errorBox}>{error}</p>}
      {settings ? (
        <div className={layout.settingsGrid}>
          <AdminCard compact>
            <h2 className={sectionStyles.sectionTitle}>Odosielanie správ</h2>
            <dl className={sectionStyles.metadata}>
              <div>
                <dt>Stav nastavenia</dt>
                <dd><span className={settings.mail_available ? styles.statusActive : styles.badge}>
                  {settings.mail_available ? "Nakonfigurované" : "Nenakonfigurované"}
                </span></dd>
              </div>
              {settings.mail_available && settings.sender_email && (
                <div><dt>Adresa odosielateľa</dt><dd>{settings.sender_email}</dd></div>
              )}
            </dl>
            {!settings.mail_available && <p className={styles.mutedText}>Odosielaciu schránku nastavuje prevádzkovateľ servera.</p>}
          </AdminCard>
          <AdminCard compact>
            <h2 className={sectionStyles.sectionTitle}>Notifikačný e-mail</h2>
            <form className={layout.workflowForm} onSubmit={save} aria-busy={saving}>
              <label className={styles.field}>
                <span>Príjemca oznámení o nových prihláškach</span>
                <input type="email" maxLength={254} aria-describedby="recruitment-email-help" value={email} disabled={saving} onChange={(event) => {
                  setEmail(event.target.value);
                  setSaved(false);
                }} />
              </label>
              <p id="recruitment-email-help" className={styles.mutedText}>Prázdna adresa vypne oznámenia pre tento klub.</p>
              <div className={sectionStyles.toolbar}>
                <button type="submit" className={styles.primaryButton} disabled={saving || settings.notification_email === email.trim()}>Uložiť nastavenie</button>
                {saved && <span role="status" className={styles.mutedText}>Nastavenie bolo uložené.</span>}
              </div>
            </form>
          </AdminCard>
        </div>
      ) : !error && <div role="status" className={styles.stateBox}>Načítavam nastavenie…</div>}
    </AdminPage>
  );
}

export default function RecruitmentSettingsPage() {
  const { activeClub } = useClub();
  return activeClub && <Settings key={activeClub.slug} club={activeClub.slug} name={activeClub.name} />;
}
