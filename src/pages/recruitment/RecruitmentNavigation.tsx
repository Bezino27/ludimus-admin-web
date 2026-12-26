import { Link } from "react-router-dom";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import { useClub } from "../../context/ClubContext";
import styles from "../players/PlayersPage.module.css";

export default function RecruitmentNavigation({ current }: {
  current: "applications" | "archive" | "templates" | "settings";
}) {
  const { hasCapability } = useClub();
  const links = [
    { key: "applications", to: "/recruitment", label: "Prihlášky", allowed: true },
    { key: "archive", to: "/recruitment?archived=true", label: "Archív", allowed: true },
    { key: "templates", to: "/recruitment/templates", label: "Šablóny správ", allowed: hasCapability("recruitment.applications.manage") },
    { key: "settings", to: "/recruitment/settings", label: "Nastavenia", allowed: hasCapability("recruitment.settings.manage") },
  ];
  return (
    <nav className={sectionStyles.toolbar} aria-label="Nábor">
      {links.filter(({ allowed }) => allowed).map(({ key, to, label }) => (
        <Link key={key} to={to} aria-current={key === current ? "page" : undefined}
          className={key === current ? styles.primaryButton : styles.secondaryButton}>{label}</Link>
      ))}
    </nav>
  );
}
