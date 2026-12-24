import type { ReactNode } from "react";
import styles from "./AdminCard.module.css";
import common from "../../pages/players/PlayersPage.module.css";

type AdminCardProps = {
  children: ReactNode;
  compact?: boolean;
};

export default function AdminCard({ children, compact = false }: AdminCardProps) {
  return <div className={compact ? common.card : styles.card}>{children}</div>;
}