import type { ReactNode } from "react";
import styles from "./AdminPage.module.css";

type AdminPageProps = {
  title: string;
  subtitle?: string;
  clubName?: string;
  actions?: ReactNode;
  children: ReactNode;
};

export default function AdminPage({
  title,
  subtitle,
  clubName,
  actions,
  children,
}: AdminPageProps) {
  return (
    <div className={styles.page}>
      <header className={styles.pageHeader}>
        <div className={clubName ? styles.clubHeader : styles.header}>
          {clubName && <p className={styles.clubName}>{clubName}</p>}
          <h1 className={styles.title}>{title}</h1>
          {subtitle ? <p className={styles.subtitle}>{subtitle}</p> : null}
        </div>
        {actions}
      </header>

      <div className={styles.content}>{children}</div>
    </div>
  );
}