interface Page<Item> {
  items: Item[];
  total: number;
  pageSize: number;
}

export async function fetchAllPages<Item extends { id: string }>(
  fetchPage: (page: number, pageSize: number) => Promise<Page<Item>>,
) {
  const first = await fetchPage(1, 100);
  const items = new Map(first.items.map((item) => [item.id, item]));

  for (let page = 2; (page - 1) * first.pageSize < first.total; page += 1) {
    const next = await fetchPage(page, first.pageSize);
    for (const item of next.items) {
      items.set(item.id, item);
    }
  }

  return [...items.values()];
}
