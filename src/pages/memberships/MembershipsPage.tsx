import sectionStyles from "../../components/layout/AdminSection.module.css";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { listMemberships } from "../../api/memberships";
import AdminPage from "../../components/layout/AdminPage";
import { useClub } from "../../context/ClubContext";
import type { ClubMembership, PaginatedMembershipResponse } from "../../types/membership";
import styles from "../players/PlayersPage.module.css";
import layout from "./MembershipsPage.module.css";
import MembershipPagination from "./MembershipPagination";
import { membershipErrorMessage, membershipUserName, roleLabel, roleOptions } from "./membershipDisplay";

function statusFilter(value: string | null) {
  if (value === "true") return true;
  if (value === "false") return false;
  return undefined;
}

export default function MembershipsPage() {
  const { activeClub } = useClub();
  const clubSlug = activeClub?.slug;
  const [params, setParams] = useSearchParams();
  const search = params.get("search") ?? "";
  const role = roleOptions.find(({ value }) => value === params.get("role"))?.value;
  const isActive = statusFilter(params.get("is_active"));
  const userIsActive = statusFilter(params.get("user_is_active"));
  const rawPage = Number(params.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const query = params.toString();
  const requestKey = JSON.stringify([clubSlug, search, role, isActive, userIsActive, page]);
  const [result, setResult] = useState<{
    key: string;
    data?: PaginatedMembershipResponse<ClubMembership>;
    error?: string;
  }>();
  const current = result?.key === requestKey ? result : undefined;

  useEffect(() => {
    if (!clubSlug) return;
    const controller = new AbortController();
    void listMemberships(clubSlug, {
      search, role, is_active: isActive, user_is_active: userIsActive, page,
    }, controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, data });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setResult({ key: requestKey, error: membershipErrorMessage(error, "Členstvá sa nepodarilo načítať.") });
        }
      },
    );
    return () => controller.abort();
  }, [clubSlug, search, role, isActive, userIsActive, page, requestKey]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const name of ["search", "role", "is_active", "user_is_active"]) {
      const value = String(formData.get(name) ?? "").trim();
      if (value) next.set(name, value);
    }
    setParams(next);
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(params);
    if (nextPage === 1) next.delete("page");
    else next.set("page", String(nextPage));
    setParams(next);
  }

  const data = current?.data;

  return (
    <AdminPage title="Používatelia a oprávnenia" clubName={activeClub?.name}>
      <form className={styles.filtersCard} key={JSON.stringify([search, role, isActive, userIsActive])} onSubmit={applyFilters}>
        <div className={styles.filtersGrid}>
          <label className={styles.field}>
            <span>Vyhľadávanie</span>
            <input name="search" type="search" defaultValue={search} placeholder="Meno, používateľské meno alebo e-mail" />
          </label>
          <label className={styles.field}>
            <span>Rola</span>
            <select name="role" defaultValue={role ?? ""}>
              <option value="">Všetky roly</option>
              {roleOptions.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className={styles.field}>
            <span>Stav členstva</span>
            <select name="is_active" defaultValue={isActive?.toString() ?? ""}>
              <option value="">Všetky členstvá</option>
              <option value="true">Aktívne</option>
              <option value="false">Neaktívne</option>
            </select>
          </label>
          <label className={styles.field}>
            <span>Stav účtu</span>
            <select name="user_is_active" defaultValue={userIsActive?.toString() ?? ""}>
              <option value="">Všetky účty</option>
              <option value="true">Aktívny</option>
              <option value="false">Neaktívny</option>
            </select>
          </label>
        </div>
        <div className={sectionStyles.actions}>
          <button type="submit" className={styles.primaryButton}>Použiť filtre</button>
          <Link to="/users" className={styles.secondaryButton}>Vymazať filtre</Link>
        </div>
      </form>

      {!current && <div role="status" className={styles.stateBox}>Načítavam členstvá…</div>}
      {current?.error && (
        <div role="alert" className={styles.errorBox}>
          {current.error}{" "}
          {page > 1 && <button type="button" className={styles.smallButton} onClick={() => changePage(1)}>Prvá strana</button>}
        </div>
      )}
      {data && (data.results.length > 0 ? (
        <section className={styles.card}>
          <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="Tabuľka členstiev">
            <table className={`${styles.table} ${layout.membershipTable}`}>
              <thead><tr><th>Používateľ</th><th>E-mail</th><th>Rola</th><th>Členstvo</th><th>Účet</th><th>Akcia</th></tr></thead>
              <tbody>
                {data.results.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{membershipUserName(item.user)}</strong><small>@{item.user.username}</small></td>
                    <td>{item.user.email || "—"}</td>
                    <td><span className={styles.badge}>{roleLabel(item.role)}</span></td>
                    <td><span className={item.is_active ? styles.statusActive : styles.statusInactive}>{item.is_active ? "Aktívne" : "Neaktívne"}</span></td>
                    <td>{item.user.is_active ? "Aktívny" : "Neaktívny"}</td>
                    <td>
                      <Link className={`${styles.smallButton} ${layout.detailLink}`} to={{ pathname: `/users/${item.id}`, search: query }}
                        aria-label={`Detail členstva ${membershipUserName(item.user)} – ${roleLabel(item.role)}`}>
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <MembershipPagination data={data} page={page} onPageChange={changePage} label="Stránkovanie členstiev" />
        </section>
      ) : <div role="status" className={styles.stateBox}>Žiadne členstvá nezodpovedajú filtrom.</div>)}
    </AdminPage>
  );
}
