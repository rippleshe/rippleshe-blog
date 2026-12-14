import { getCollection } from 'astro:content';
import { formatDate, gardenCategoryOf, gardenUrl, titleOf } from '../lib/content';

export async function GET() {
  const entries = (await getCollection('garden', ({ data }) => data.publish))
    .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

  const payload = entries.map((entry) => ({
    href: gardenUrl(entry),
    title: titleOf(entry),
    kind: entry.data.kind,
    category: gardenCategoryOf(entry.data.kind),
    date: formatDate(entry.data.date, entry.data.dateDisplay),
    tags: entry.data.tags,
    body: String(entry.body ?? '')
      .replace(/\[([^\]]+)\]\([^\)]+\)/g, '$1')
      .replace(/[#>*_`~]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  }));

  return new Response(JSON.stringify(payload), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
