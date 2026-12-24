import { isAxiosError } from "axios";
import { useEffect, useMemo, useState } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import {
  getCurrentClubSeason,
  updateCurrentClubSeason,
} from "../../api/pages";
import api from "../../api/axios";
import { useClub } from "../../context/ClubContext";
import { sectionCapabilities } from "../../context/clubAccess";
import AdminCard from "./AdminCard";
import { useAuth } from "../../context/useAuth";
import { useConfirm } from "../confirmation/useConfirm";
import type { AdminClubSeason } from "../../types/page";
import styles from "./AdminLayout.module.css";

type NavItem = {
  to: string;
  label: string;
  icon:
    | "dashboard"
    | "analytics"
    | "posts"
    | "pages"
    | "polls"
    | "club-info"
    | "partners"
    | "categories"
    | "players"
    | "users"
    | "recruitment"
    | "sports-data";
};

const navItems: NavItem[] = [
  { to: "/", label: "Dashboard", icon: "dashboard" },
  { to: "/analytics", label: "Analytika", icon: "analytics" },
  { to: "/pages", label: "Stránky", icon: "pages" },
  { to: "/club-info", label: "Klubové informácie", icon: "club-info" },
  { to: "/partners", label: "Partneri", icon: "partners" },
  { to: "/categories", label: "Kategórie", icon: "categories" },
  { to: "/players", label: "Hráči", icon: "players" },
  { to: "/recruitment", label: "Nábor", icon: "recruitment" },
  { to: "/users", label: "Používatelia a oprávnenia", icon: "users" },
  { to: "/posts", label: "Články", icon: "posts" },
  { to: "/polls", label: "Ankety", icon: "polls" },
  { to: "/sports-data", label: "Športové dáta", icon: "sports-data" },
];

function NavIcon({ name }: { name: NavItem["icon"] }) {
  const paths: Record<NavItem["icon"], string> = {
    analytics: "M4 20h16v1.5H2.5V4H4v16Zm3-2V11h2v7H7Zm4.5 0V6h2v12h-2Zm4.5 0V9h2v9h-2Z",
    dashboard:
      "M4 5.5A1.5 1.5 0 0 1 5.5 4h4A1.5 1.5 0 0 1 11 5.5v4A1.5 1.5 0 0 1 9.5 11h-4A1.5 1.5 0 0 1 4 9.5v-4Zm9 0A1.5 1.5 0 0 1 14.5 4h4A1.5 1.5 0 0 1 20 5.5v4a1.5 1.5 0 0 1-1.5 1.5h-4A1.5 1.5 0 0 1 13 9.5v-4Zm-9 9A1.5 1.5 0 0 1 5.5 13h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 9.5 20h-4A1.5 1.5 0 0 1 4 18.5v-4Zm9 0a1.5 1.5 0 0 1 1.5-1.5h4a1.5 1.5 0 0 1 1.5 1.5v4a1.5 1.5 0 0 1-1.5 1.5h-4a1.5 1.5 0 0 1-1.5-1.5v-4Z",
    posts:
      "M6 4h12a2 2 0 0 1 2 2v12.5a1.5 1.5 0 0 1-2.28 1.28L15.8 18.6a1.5 1.5 0 0 0-.78-.22H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm2 4.25a.75.75 0 0 0 0 1.5h8a.75.75 0 0 0 0-1.5H8Zm0 3.5a.75.75 0 0 0 0 1.5h5.5a.75.75 0 0 0 0-1.5H8Z",
    pages:
      "M7 3.5h7.2c.4 0 .78.16 1.06.44l3.8 3.8c.28.28.44.66.44 1.06V18A2.5 2.5 0 0 1 17 20.5H7A2.5 2.5 0 0 1 4.5 18V6A2.5 2.5 0 0 1 7 3.5Zm7 1.9V8a1 1 0 0 0 1 1h2.6L14 5.4ZM8 12a.75.75 0 0 0 0 1.5h8a.75.75 0 0 0 0-1.5H8Zm0 3a.75.75 0 0 0 0 1.5h5.5a.75.75 0 0 0 0-1.5H8Z",
    "club-info":
      "M4 20V9.35L12 4l8 5.35V20h-5.25v-5.75h-5.5V20H4Zm2-2h1.25v-5.75h9.5V18H18V10.42l-6-4.02-6 4.02V18Zm3-8.25h6v1.8H9v-1.8Z",
    partners:
      "M12 3.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Zm-6.5 2A2.5 2.5 0 1 1 5.5 10a2.5 2.5 0 0 1 0-5Zm13 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM12 12c3.67 0 6.5 2.1 6.5 4.75V20h-13v-3.25C5.5 14.1 8.33 12 12 12Zm-6.5-.5c.67 0 1.3.1 1.88.27A7.07 7.07 0 0 0 3.5 17v1H1v-2.25c0-2.37 1.98-4.25 4.5-4.25Zm13 0c2.52 0 4.5 1.88 4.5 4.25V18h-2.5v-1a7.07 7.07 0 0 0-3.88-5.23c.59-.17 1.21-.27 1.88-.27Z",
    categories:
      "M4 5.5A2.5 2.5 0 0 1 6.5 3h3A2.5 2.5 0 0 1 12 5.5v3A2.5 2.5 0 0 1 9.5 11h-3A2.5 2.5 0 0 1 4 8.5v-3Zm8 0A2.5 2.5 0 0 1 14.5 3h3A2.5 2.5 0 0 1 20 5.5v3a2.5 2.5 0 0 1-2.5 2.5h-3A2.5 2.5 0 0 1 12 8.5v-3ZM4 15.5A2.5 2.5 0 0 1 6.5 13h3a2.5 2.5 0 0 1 2.5 2.5v3A2.5 2.5 0 0 1 9.5 21h-3A2.5 2.5 0 0 1 4 18.5v-3Zm8 0a2.5 2.5 0 0 1 2.5-2.5h3a2.5 2.5 0 0 1 2.5 2.5v3a2.5 2.5 0 0 1-2.5 2.5h-3a2.5 2.5 0 0 1-2.5-2.5v-3Z",
    recruitment:
      "M6 3.5h8l4 4V20a.5.5 0 0 1-.5.5h-11A.5.5 0 0 1 6 20V3.5Zm1.5 1.5V19h9V8.5h-3.5V5H7.5Zm7 1.06V7h.94l-.94-.94ZM9 11h6v1.5H9V11Zm0 4h6v1.5H9V15Z",
    users:
      "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm0 1.5c-3.59 0-6 1.79-6 4V19h12v-2.5c0-2.21-2.41-4-6-4ZM16.5 11a2.5 2.5 0 1 0-1.42-4.56 4.5 4.5 0 0 1 .13 4.2c.38.23.82.36 1.29.36Zm.5 1.54c-.51 0-1 .04-1.45.12A4.93 4.93 0 0 1 16.5 16v3H21v-2.5c0-2.06-1.56-3.72-4-3.96Z",
    players:
      "M12 12.25a4.25 4.25 0 1 0 0-8.5 4.25 4.25 0 0 0 0 8.5Zm-7.25 7.5c0-3.17 3.36-5.75 7.25-5.75s7.25 2.58 7.25 5.75a.75.75 0 0 1-.75.75h-13a.75.75 0 0 1-.75-.75Z",
    polls:
      "M7 5h10a2.5 2.5 0 0 1 2.5 2.5v6A2.5 2.5 0 0 1 17 16H8.5l-3.02 2.27A.9.9 0 0 1 4 17.55V7.5A2.5 2.5 0 0 1 6.5 5H7Zm1.5 4.25a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Zm3.5 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Zm3.5 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5Z",
    "sports-data":
      "M5 4.5A2.5 2.5 0 0 1 7.5 2h9A2.5 2.5 0 0 1 19 4.5v15A2.5 2.5 0 0 1 16.5 22h-9A2.5 2.5 0 0 1 5 19.5v-15Zm3 2.25a.75.75 0 0 0 0 1.5h8a.75.75 0 0 0 0-1.5H8Zm0 3.5a.75.75 0 0 0 0 1.5h8a.75.75 0 0 0 0-1.5H8Z",
  };

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

function getSeasonStartYear(season: string) {
  const match = season.match(/^(\d{4})\/(\d{4})$/);
  return match ? Number(match[1]) : null;
}

function formatSeason(startYear: number) {
  return `${startYear}/${startYear + 1}`;
}

function getFallbackSeason() {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  return formatSeason(month >= 6 ? year : year - 1);
}

function buildSeasonOptions(clubSeason: AdminClubSeason | null) {
  const seasons = new Set<string>();

  clubSeason?.available_seasons?.forEach((season) => {
    if (season) seasons.add(season);
  });

  if (clubSeason?.season) seasons.add(clubSeason.season);

  const baseSeason = clubSeason?.season || getFallbackSeason();
  const startYear = getSeasonStartYear(baseSeason);

  if (startYear) {
    for (let offset = -2; offset <= 2; offset += 1) {
      seasons.add(formatSeason(startYear + offset));
    }
  }

  return Array.from(seasons).sort((a, b) => b.localeCompare(a));
}

function ClubSeasonSwitcher({ activeClubSlug }: { activeClubSlug: string }) {
  const confirmAction = useConfirm();
  const [clubSeason, setClubSeason] = useState<AdminClubSeason | null>(null);
  const [seasonStatus, setSeasonStatus] = useState("");
  const [isSeasonLoading, setIsSeasonLoading] = useState(false);
  const [isSeasonSaving, setIsSeasonSaving] = useState(false);

  const seasonOptions = useMemo(
    () => buildSeasonOptions(clubSeason),
    [clubSeason]
  );

  useEffect(() => {
    if (!activeClubSlug) return;

    let isMounted = true;

    const loadSeason = async () => {
      setIsSeasonLoading(true);
      setSeasonStatus("");

      try {
        const data = await getCurrentClubSeason(activeClubSlug);
        if (isMounted) setClubSeason(data);
      } catch (error) {
        console.error("Nepodarilo sa načítať sezónu klubu:", error);
        if (isMounted) setSeasonStatus("Sezónu sa nepodarilo načítať.");
      } finally {
        if (isMounted) setIsSeasonLoading(false);
      }
    };

    void loadSeason();

    return () => {
      isMounted = false;
    };
  }, [activeClubSlug]);

  const handleSeasonChange = async (
    event: React.ChangeEvent<HTMLSelectElement>
  ) => {
    const nextSeason = event.target.value;

    if (!activeClubSlug || !nextSeason || nextSeason === clubSeason?.season) {
      return;
    }

    const confirmed = await confirmAction({
      title: "Zmeniť aktívnu sezónu?",
      message:
        "Zmena prepočíta sezónu kategórií a ovplyvní údaje zobrazované v celom adminovi aj na webe.",
      subject: `${clubSeason?.season || "Bez sezóny"} → ${nextSeason}`,
      confirmLabel: "Áno, zmeniť sezónu",
      variant: "warning",
      requireSecondStep: true,
    });
    if (!confirmed) return;

    setIsSeasonSaving(true);
    setSeasonStatus("");

    try {
      const data = await updateCurrentClubSeason(activeClubSlug, {
        season: nextSeason,
        recalculate_categories: true,
      });

      setClubSeason(data);
      setSeasonStatus("Sezóna prepnutá.");
    } catch (error) {
      console.error("Nepodarilo sa zmeniť sezónu klubu:", error);
      setSeasonStatus("Zmenu sezóny sa nepodarilo uložiť.");
    } finally {
      setIsSeasonSaving(false);
    }
  };

  return (
    <div className={styles.seasonSwitcher}>
      <div className={styles.seasonSwitcherTop}>
        <span className={styles.seasonLabel}>Sezóna</span>
        {isSeasonSaving ? (
          <span className={styles.seasonSaving}>Ukladám</span>
        ) : null}
      </div>

      <select
        className={styles.seasonSelect}
        value={clubSeason?.season || ""}
        onChange={handleSeasonChange}
        disabled={!activeClubSlug || isSeasonLoading || isSeasonSaving}
      >
        {!clubSeason?.season ? (
          <option value="">
            {isSeasonLoading ? "Načítavam..." : "Vybrať sezónu"}
          </option>
        ) : null}

        {seasonOptions.map((season) => (
          <option key={season} value={season}>
            {season}
          </option>
        ))}
      </select>

      {seasonStatus ? (
        <div
          className={
            seasonStatus === "Sezóna prepnutá."
              ? styles.seasonStatusSuccess
              : styles.seasonStatusError
          }
        >
          {seasonStatus}
        </div>
      ) : (
        <div className={styles.seasonHint}>Aktívna sezóna klubu</div>
      )}
    </div>
  );
}

function ForbiddenNotice() {
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    const interceptor = api.interceptors.response.use(undefined, (error: unknown) => {
      if (isAxiosError(error) && error.response?.status === 403) setForbidden(true);
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(interceptor);
  }, []);

  if (!forbidden) return null;
  return (
    <AdminCard>
      <p role="alert">Server zamietol prístup k tejto operácii.</p>
      <button type="button" className={styles.seasonSelect} onClick={() => setForbidden(false)}>
        Zavrieť upozornenie
      </button>
    </AdminCard>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { activeClub, clubs, selectClub, hasCapability, permissionsReady } = useClub();
  const location = useLocation();

  const isActive = (to: string) => {
    if (to === "/") return location.pathname === "/";

    return (
      location.pathname === to ||
      location.pathname.startsWith(`${to}/`) ||
      location.pathname === `/admin${to}` ||
      location.pathname.startsWith(`/admin${to}/`)
    );
  };

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.sidebarContent}>
          <div className={styles.brand}>
            <div className={styles.brandMark}>
              <img src="/image.png" alt="Ludimus logo" />
            </div>

            <div>
              <h2 className={styles.brandTitle}>Ludimus</h2>
              <p className={styles.brandSubtitle}>Admin panel</p>
            </div>
          </div>

          <div className={styles.contextStack}>
            <div className={styles.userCard}>
              <div className={styles.userAvatar}>
                {(user?.username || "guli").slice(0, 1).toUpperCase()}
              </div>
              <div className={styles.userInfo}>
                <div className={styles.userName}>
                  {user?.username || "guli"}
                </div>
                <div className={styles.userMeta}>
                  {user?.email || "Prihlásený používateľ"}
                </div>
              </div>
            </div>

            <div className={styles.clubCard}>
              <div className={styles.clubAvatar}>
                {(activeClub?.name || "Klub").slice(0, 1).toUpperCase()}
              </div>
              <div className={styles.clubInfo}>
                {clubs.length > 1 || (clubs.length === 1 && !activeClub) ? (
                  <select
                    aria-label="Aktívny klub"
                    className={styles.seasonSelect}
                    value={activeClub?.id ?? ""}
                    onChange={(event) => selectClub(Number(event.target.value))}
                  >
                    <option value="" disabled>Vybrať klub</option>
                    {clubs.map((club) => (
                      <option key={club.id} value={club.id}>
                        {club.name}{club.is_active ? "" : " (neaktívny)"}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className={styles.clubName}>{activeClub?.name || "Klub"}</div>
                )}
                <div className={styles.clubMeta}>
                  {activeClub?.slug || (permissionsReady ? "Bez vybraného klubu" : "Oprávnenia sa nepodarilo načítať")}
                </div>
              </div>
            </div>
          </div>

          <nav className={styles.nav} aria-label="Admin navigácia">
            {activeClub && hasCapability("teams.seasons.manage") && (
              <ClubSeasonSwitcher key={activeClub.id} activeClubSlug={activeClub.slug} />
            )}

            {navItems.filter((item) => (
              item.icon === "dashboard" || hasCapability(sectionCapabilities[item.icon])
            )).map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`${styles.navLink} ${
                  isActive(item.to) ? styles.navLinkActive : ""
                }`}
              >
                <span className={styles.navIcon}>
                  <NavIcon name={item.icon} />
                </span>
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>
        </div>

        <button type="button" onClick={logout} className={styles.logoutButton}>
          Odhlásiť sa
        </button>
      </aside>

      <main className={styles.main}>
        <ForbiddenNotice key={`${activeClub?.id ?? "no-club"}:${location.pathname}`} />
        <Outlet key={activeClub?.id ?? "no-club"} />
      </main>
    </div>
  );
}
