type PageResult<T> = { data: T[] | null; error: unknown };

/**
 * Fetches every row of a query by walking it in `pageSize` chunks.
 *
 * PostgREST caps a single response at `max_rows`, so "fetch all" reads must
 * paginate with `.range()`. Centralizing the loop keeps the off-by-one and
 * has-more logic in one place.
 *
 * `fetchPage` receives an inclusive `[from, to]` row range and must apply it
 * with `.range(from, to)` on a freshly built query.
 *
 * `concurrency` is how many pages are asked for at a time. One page after
 * another is a round trip per page, which adds up on a long list: the plugin
 * list is over a hundred pages. Pages asked for together are still put in
 * order, and the walk still ends at the first page that comes back short or
 * empty, so a few requests past the end can be made and are ignored.
 *
 * Returns `{ data: null, error }` as soon as any page fails; otherwise all
 * rows with `error: null`.
 */
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PageResult<T>>,
  pageSize = 1000,
  { concurrency = 1 }: { concurrency?: number } = {},
): Promise<{ data: T[]; error: null } | { data: null; error: unknown }> {
  const all: T[] = [];
  let from = 0;

  while (true) {
    const pages = await Promise.all(
      Array.from({ length: concurrency }, (_, index) => {
        const start = from + index * pageSize;
        return fetchPage(start, start + pageSize - 1);
      }),
    );

    for (const { data, error } of pages) {
      if (error) return { data: null, error };
      if (!data || data.length === 0) return { data: all, error: null };

      all.push(...data);
      if (data.length < pageSize) return { data: all, error: null };
    }

    from += concurrency * pageSize;
  }
}
