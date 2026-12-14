export function buildInformationHref(path: string, page: number, query: string) {
  const params = new URLSearchParams();
  if (page > 1) params.set("page", String(page));
  if (query) params.set("q", query);

  const search = params.toString();
  return search ? `/${path}?${search}` : `/${path}`;
}
