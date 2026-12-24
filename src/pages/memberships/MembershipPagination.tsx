import styles from "../posts/PostsListPage.module.css";
import type { PaginatedMembershipResponse } from "../../types/membership";

export default function MembershipPagination({
  data, page, onPageChange, label,
}: {
  data: PaginatedMembershipResponse<unknown>;
  page: number;
  onPageChange: (page: number) => void;
  label: string;
}) {
  return (
    <nav className={styles.pagination} aria-label={label}>
      <button type="button" className={styles.paginationButton} onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
        Predchádzajúca
      </button>
      <span className={styles.paginationInfo}>Strana {page} · Záznamy: {data.count}</span>
      <button type="button" className={styles.paginationButton} onClick={() => onPageChange(page + 1)} disabled={!data.next}>
        Nasledujúca
      </button>
    </nav>
  );
}
