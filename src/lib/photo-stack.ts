import type { LibraryItem } from '../lib/library';
import { formatLibraryDate } from '../lib/library';

export interface StackPhoto {
  id: string;
  src: string;
  thumb: string;
  title: string;
  date: string;
  tags: string;
  contain: boolean;
}

export function selectHomeStackPhotos(photos: LibraryItem[]): StackPhoto[] {
  const preferredIds = [
    'legacy-life-08', // 向晚风举手
    'legacy-life-10', // 青山弦歌同行
    'legacy-life-01', // 青苔猪与旧日回声
    'legacy-life-05', // 湖山一页
    'legacy-life-02', // 好朋友们的合页
  ];
  const byId = new Map(photos.map((p) => [p.id, p]));
  const picked: LibraryItem[] = [];
  for (const id of preferredIds) {
    const match = byId.get(id);
    if (match) picked.push(match);
  }
  for (const p of photos) {
    if (picked.length >= 5) break;
    if (!picked.some((x) => x.id === p.id)) picked.push(p);
  }
  return picked.map((p) => ({
    id: p.id,
    src: p.src,
    thumb: p.thumb || p.src,
    title: p.title,
    date: formatLibraryDate(p.date),
    tags: p.tags.join(' · '),
    contain: p.display === 'contain',
  }));
}
