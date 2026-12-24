export function withClub(path: string, clubSlug: string) {
  if (!clubSlug) throw new Error("Najprv vyber klub.");
  const [pathname, query] = path.split("?", 2);
  const params = new URLSearchParams(query);
  params.set("club", clubSlug);
  return `${pathname}?${params}`;
}
