type Page = PromiseLike<{
  data: unknown[] | null;
  error: { message: string } | null;
  count: number | null;
}>;

// Maximum concurrent PostgREST requests per paginated read. Firing every page
// at once in one Promise.all can open dozens of simultaneous queries per
// function instance (e.g. 25+ for bots, plus owner groups) and trigger
// connection-pool timeouts during cache refreshes.
const DEFAULT_CONCURRENCY = 8;

async function mapLimited<Item, Result>(
  items: readonly Item[],
  concurrency: number,
  fn: (item: Item, index: number) => PromiseLike<Result>,
): Promise<Result[]> {
  const results = new Array<Result>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index], index);
    }
  };
  const limit = Math.max(1, Math.floor(concurrency));
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  );
  return results;
}

/**
 * Every row a query matches. The hosted Data API returns at most 100 rows a
 * request (fewer than a local stack does), so a list that can grow past that
 * is read a page at a time: the first page says how many rows there are, and
 * the rest are fetched in bounded parallel batches.
 *
 * `page(from, to)` builds the query afresh each time: selected with
 * `{ count: "exact" }`, in an order that doesn't change between requests
 * (end with a unique column), and ending in `.range(from, to)`.
 */
export async function allRows<T>(
  page: (from: number, to: number) => Page,
  { concurrency = DEFAULT_CONCURRENCY }: { concurrency?: number } = {},
): Promise<T[]> {
  const first = await page(0, 999);
  if (first.error) throw new Error(first.error.message);
  const rows = (first.data ?? []) as T[];
  const total = first.count ?? rows.length;
  // However many came back is the most the server gives in one request.
  const size = rows.length;
  if (size === 0 || size >= total) return rows;
  const pageCount = Math.ceil((total - size) / size);
  const offsets = Array.from({ length: pageCount }, (_, i) => (i + 1) * size);
  const rest = await mapLimited(offsets, concurrency, (from) =>
    page(from, from + size - 1),
  );
  for (const next of rest) {
    if (next.error) throw new Error(next.error.message);
    rows.push(...((next.data ?? []) as T[]));
  }
  return rows;
}

/**
 * Every row whose `column` is one of `ids`. The ids travel in the request's
 * address, so they go a hundred at a time, with bounded concurrency.
 * `page(group, from, to)` is as for `allRows`, with `.in(column, group)`.
 */
export async function allRowsIn<T>(
  ids: string[],
  page: (group: string[], from: number, to: number) => Page,
  { concurrency = DEFAULT_CONCURRENCY }: { concurrency?: number } = {},
): Promise<T[]> {
  const groups: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) groups.push(ids.slice(i, i + 100));
  const found = await mapLimited(groups, concurrency, (group) =>
    allRows<T>((from, to) => page(group, from, to), { concurrency: 1 }),
  );
  return found.flat();
}
