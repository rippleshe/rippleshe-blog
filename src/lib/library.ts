import libraryData from '../data/library.json';

export type LibraryItem = {
  id: string;
  type: 'photo' | 'document';
  title: string;
  date: string;
  tags: string[];
  src: string;
  thumb?: string;
  publish?: boolean;
  ext?: string;
  size?: number;
  sourceHash?: string;
  sourceFile?: string;
  width?: number;
  height?: number;
  display?: 'cover' | 'contain';
  location?: string;
  note?: string;
};

export const allLibraryItems = [...(libraryData.items as LibraryItem[])].sort(
  (a, b) => new Date(b.date).valueOf() - new Date(a.date).valueOf(),
);
export const libraryItems = allLibraryItems.filter((item) => item.publish !== false);
export const photos = libraryItems.filter((item) => item.type === 'photo');

export function formatLibraryDate(value: string) {
  return new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(value));
}
