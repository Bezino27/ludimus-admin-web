import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { combinePosts, deletePost, getPosts } from "../../api/posts";
import { getPublicPageUrl } from "../../api/config";
import { useClub } from "../../context/ClubContext";
import AdminPage from "../../components/layout/AdminPage";
import sectionStyles from "../../components/layout/AdminSection.module.css";
import shared from "../players/PlayersPage.module.css";
import { useConfirm } from "../../components/confirmation/useConfirm";
import type { AdminPost } from "../../types/post";
import { canCombine, personStatus, progressSummary } from "../../components/ludimusProgress";
import styles from "./PostsListPage.module.css";

const POSTS_PER_PAGE = 10;

function getStatusLabel(status: string) {
  switch (status) {
    case "published":
      return "Publikované";
    case "scheduled":
      return "Naplánované";
    case "archived":
      return "Archivované";
    default:
      return "Draft";
  }
}

function getStatusClass(status: string) {
  switch (status) {
    case "published":
      return styles.badgePublished;
    case "scheduled":
      return styles.badgeScheduled;
    case "archived":
      return styles.badgeArchived;
    default:
      return styles.badgeDraft;
  }
}

function formatDate(dateString: string) {
  if (!dateString) return "—";

  const date = new Date(dateString);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("sk-SK", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default function PostsListPage() {
  const confirmAction = useConfirm();
  const { activeClub: selectedClub } = useClub();

  const [posts, setPosts] = useState<AdminPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number[]>([]);
  const [combining, setCombining] = useState(false);
  const [notice, setNotice] = useState("");
  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    const loadPosts = async () => {
      try {
        setLoading(true);
        setError("");

        const data = await getPosts({ clubSlug: selectedClub?.slug ?? "" });

        const sorted = [...data.results].sort(
        (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

        setPosts(sorted);
      } catch (err) {
        console.error("Načítanie článkov zlyhalo", err);
        setError("Nepodarilo sa načítať články.");
      } finally {
        setLoading(false);
      }
    };

    loadPosts();
  }, [selectedClub?.slug]);

  useEffect(() => {
    setPage(1);
  }, [deferredSearch, statusFilter, categoryFilter]);

  const filteredPosts = useMemo(() => {
    const normalizedSearch = deferredSearch.trim().toLowerCase();

    return posts.filter((post) => {
      const matchesSearch =
        !normalizedSearch ||
        post.title.toLowerCase().includes(normalizedSearch) ||
        post.slug.toLowerCase().includes(normalizedSearch) ||
        post.excerpt.toLowerCase().includes(normalizedSearch);

      const matchesStatus =
        statusFilter === "all" || post.status === statusFilter;

      const matchesCategory =
        categoryFilter === "all" ||
        String(post.category ?? "none") === categoryFilter;

      return matchesSearch && matchesStatus && matchesCategory;
    });
  }, [posts, deferredSearch, statusFilter, categoryFilter]);

  const categories = useMemo(() => {
    const map = new Map<string, string>();

    posts.forEach((post) => {
      const key = String(post.category ?? "none");
      const label = post.category_name || "Bez kategórie";
      map.set(key, label);
    });

    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [posts]);

  const stats = useMemo(() => {
    const total = posts.length;
    const published = posts.filter((post) => post.status === "published").length;
    const drafts = posts.filter((post) => post.status === "draft").length;
    const featured = posts.filter((post) => post.is_featured).length;

    return { total, published, drafts, featured };
  }, [posts]);

  const totalPages = Math.max(1, Math.ceil(filteredPosts.length / POSTS_PER_PAGE));

  const paginatedPosts = useMemo(() => {
    const startIndex = (page - 1) * POSTS_PER_PAGE;
    const endIndex = startIndex + POSTS_PER_PAGE;
    return filteredPosts.slice(startIndex, endIndex);
  }, [filteredPosts, page]);

  // Zmazaný článok ani článok iného klubu vo výbere neostane.
  const chosen = posts.filter((post) => selected.includes(post.id) && canCombine(post.ludimus));

  const toggle = (postId: number) => {
    setNotice("");
    setSelected((current) =>
      current.includes(postId) ? current.filter((id) => id !== postId) : [...current, postId]
    );
  };

  const handleCombine = async (kind: "roundup" | "double") => {
    try {
      setCombining(true);
      setNotice("");
      await combinePosts(kind, chosen.map((post) => post.id), chosen[0].club, selectedClub?.slug ?? "");
      setSelected([]);
      setNotice(
        `Ludibot pripravuje ${kind === "double" ? "dvojkolo" : "prehľad"}. Do desiatich minút sa tu objaví ako nový koncept, obnov potom stránku. Pôvodné články ostávajú.`
      );
    } catch (err) {
      console.error("Spájanie článkov zlyhalo", err);
      const detail = (err as { response?: { data?: { detail?: unknown } } }).response?.data?.detail;
      setNotice(typeof detail === "string" ? detail : "Články sa nepodarilo spojiť. Skús to znova.");
    } finally {
      setCombining(false);
    }
  };

  const handleDelete = async ({ id: postId, title, external_source, ludimus }: AdminPost) => {
    const confirmed = await confirmAction({
      title: "Zmazať článok?",
      message: "Článok sa odstráni z administrácie aj verejného webu.",
      warning: external_source !== "ludimus"
        ? undefined
        : ludimus?.kind && ludimus.kind !== "match"
        ? "Spoločný článok sa odstráni z webu a do piatich minút aj z Ludimusu, spolu s rozhovormi, ktoré patria iba k nemu. Vrátiť sa to nedá. Články jednotlivých zápasov ostanú."
        : "Článok sa odstráni z webu a do piatich minút aj z Ludimusu, spolu s rozhovormi a nahrávkami k nemu. Vrátiť sa to nedá. Zápas ostane a článok sa z neho dá v appke začať odznova.",
      subject: title,
      confirmLabel: "Zmazať článok",
    });
    if (!confirmed) return;

    try {
      setDeletingId(postId);
      await deletePost(postId, selectedClub?.slug ?? "");

      setPosts((prev) => prev.filter((post) => post.id !== postId));

      const newFilteredCount = filteredPosts.length - 1;
      const newTotalPages = Math.max(1, Math.ceil(newFilteredCount / POSTS_PER_PAGE));

      if (page > newTotalPages) {
        setPage(newTotalPages);
      }
    } catch (err) {
      console.error("Mazanie článku zlyhalo", err);
      alert("Článok sa nepodarilo zmazať.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <AdminPage title="Články" clubName={selectedClub?.name}
      actions={<Link to="/posts/create" className={shared.primaryButton}>Nový článok</Link>}>
      <div className={sectionStyles.listStats}>
        <div className={shared.statCard}>
          <span>Všetky články</span>
          <strong>{stats.total}</strong>
        </div>

        <div className={shared.statCard}>
          <span>Publikované</span>
          <strong>{stats.published}</strong>
        </div>

        <div className={shared.statCard}>
          <span>Rozpracované</span>
          <strong>{stats.drafts}</strong>
        </div>

        <div className={shared.statCard}>
          <span>Zvýraznené</span>
          <strong>{stats.featured}</strong>
        </div>
      </div>

      <div className={shared.filtersCard}>
        <div className={styles.filtersGrid}>
          <div className={`${shared.field} ${sectionStyles.compactField}`}>
            <label htmlFor="posts-search">Vyhľadávanie</label>
            <input
              id="posts-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Hľadať podľa názvu, slugu alebo popisu"
            />
          </div>

          <div className={`${shared.field} ${sectionStyles.compactField}`}>
            <label htmlFor="posts-status">Stav</label>
            <select
              id="posts-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">Všetky stavy</option>
              <option value="draft">Rozpracované</option>
              <option value="published">Publikované</option>
              <option value="scheduled">Naplánované</option>
              <option value="archived">Archivované</option>
            </select>
          </div>

          <div className={`${shared.field} ${sectionStyles.compactField}`}>
            <label htmlFor="posts-category">Kategória</label>
            <select
              id="posts-category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">Všetky kategórie</option>
              {categories.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className={styles.loadingCard}>Načítavam články...</div>
      ) : error ? (
        <div className={styles.errorCard}>{error}</div>
      ) : filteredPosts.length === 0 ? (
        <div className={styles.emptyState}>
          <h2 className={styles.emptyTitle}>Žiadne články</h2>
          <p className={styles.emptyText}>
            Skúste upraviť filtre alebo vytvorte nový článok.
          </p>
        </div>
      ) : (
        <>
          <div className={styles.list}>
            {paginatedPosts.map((post) => {
              const liveUrl = post.slug
                ? getPublicPageUrl(`/clanky/${post.slug}`)
                : "#";

              return (
                <article key={post.id} className={styles.card}>
                  <div className={styles.imageWrap}>
                    {post.featured_image_url || post.featured_image ? (
                      <img
                        src={post.featured_image_url || post.featured_image || ""}
                        alt={post.title}
                        className={styles.image}
                      />
                    ) : (
                      <div className={styles.imageFallback}>Bez obrázka</div>
                    )}
                  </div>

                  <div className={styles.content}>
                    <div className={styles.headerRow}>
                      <div className={styles.titleWrap}>
                        <h2 className={styles.postTitle}>{post.title}</h2>

                        <div className={styles.badges}>
                          <span
                            className={`${styles.badge} ${getStatusClass(post.status)}`}
                          >
                            {getStatusLabel(post.status)}
                          </span>

                          {post.ludimus && (
                            <span className={`${styles.badge} ${styles.badgeLudimus}`}>
                              Ludimus: {progressSummary(post.ludimus)}
                            </span>
                          )}

                          {post.is_featured && (
                            <span className={`${styles.badge} ${styles.badgeFeatured}`}>
                              Featured
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className={styles.metaRow}>
                      <span className={styles.metaItem}>
                        Kategória: {post.category_name || "Bez kategórie"}
                      </span>
                      <span className={styles.metaItem}>
                        Vytvorené: {formatDate(post.created_at)}
                      </span>
                      <span className={styles.metaItem}>
                        Upravené: {formatDate(post.updated_at)}
                      </span>
                    </div>

                    {post.ludimus && post.ludimus.people.length > 0 && (
                      <ul className={styles.people}>
                        {post.ludimus.people.map((person, index) => (
                          <li key={index}>
                            <strong>{person.name}:</strong> {personStatus(person).toLowerCase()}
                          </li>
                        ))}
                      </ul>
                    )}

                    <p className={styles.excerpt}>
                      {post.excerpt || "Tento článok zatiaľ nemá krátky popis."}
                    </p>

                    <p className={styles.slug}>Slug: {post.slug}</p>

                    {canCombine(post.ludimus) && (
                      <label className={styles.combineChoice}>
                        <input type="checkbox" checked={selected.includes(post.id)} disabled={combining}
                          onChange={() => toggle(post.id)} />
                        Vybrať na spojenie s iným zápasom
                      </label>
                    )}

                    <div className={styles.actions}>
                      <Link
                        to={`/posts/${post.id}/edit`}
                        className={styles.actionButton}
                      >
                        Upraviť
                      </Link>

                      <a
                        href={liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={styles.actionButton}
                      >
                        Otvoriť live
                      </a>

                      <button
                        type="button"
                        onClick={() => handleDelete(post)}
                        className={`${styles.actionButton} ${styles.actionDanger}`}
                        disabled={deletingId === post.id}
                      >
                        {deletingId === post.id ? "Mažem..." : "Zmazať"}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div className={styles.pagination}>
            <button
              type="button"
              className={styles.paginationButton}
              onClick={() => setPage((prev) => Math.max(1, prev - 1))}
              disabled={page === 1}
            >
              Predchádzajúca
            </button>

            <div className={styles.paginationInfo}>
              Strana <strong>{page}</strong> z <strong>{totalPages}</strong>
            </div>

            <button
              type="button"
              className={styles.paginationButton}
              onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
              disabled={page === totalPages}
            >
              Ďalšia
            </button>
          </div>
        </>
      )}

      {(chosen.length > 0 || notice) && (
        <div className={styles.combineBar} role="status">
          {chosen.length > 0 ? (
            <>
              <span>
                {chosen.length === 1 ? "Vyber ešte aspoň jeden článok zápasu." : `Vybrané články: ${chosen.length}`}
              </span>
              <div className={styles.combineActions}>
                <button type="button" className={styles.actionButton} disabled={combining || chosen.length < 2}
                  onClick={() => handleCombine("roundup")}>
                  Spojiť do prehľadu
                </button>
                <button type="button" className={styles.actionButton} disabled={combining || chosen.length !== 2}
                  onClick={() => handleCombine("double")}>
                  Spojiť ako dvojkolo
                </button>
                <button type="button" className={styles.actionButton} disabled={combining} onClick={() => setSelected([])}>
                  Zrušiť výber
                </button>
              </div>
            </>
          ) : null}
          {notice && <p>{notice}</p>}
        </div>
      )}
    </AdminPage>
  );
}
