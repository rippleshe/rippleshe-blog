import fs from 'node:fs/promises';
import path from 'node:path';

export interface WorkMediaAsset {
  src: string;
  label: string;
}

const IMAGE_RE = /\.(png|jpe?g|webp|avif)$/i;

export async function discoverWorkMedia(): Promise<Record<string, WorkMediaAsset[]>> {
  const cwd = (globalThis as { process?: { cwd?: () => string } }).process?.cwd?.() || '.';
  const root = path.resolve(cwd, 'public', 'media', 'works');
  const map: Record<string, WorkMediaAsset[]> = {};
  let folders: string[] = [];
  try {
    const entries = await fs.readdir(root, { withFileTypes: true });
    folders = entries.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return map;
  }

  for (const folder of folders) {
    try {
      const files = (await fs.readdir(path.join(root, folder)))
        .filter((f) => IMAGE_RE.test(f))
        .sort();
      if (files.length) {
        map[folder.toLowerCase()] = files.map((file) => ({
          src: `/media/works/${folder}/${file}`,
          label: file.replace(/\.[^.]+$/, '').replace(/^\d+_?/, '').replaceAll('_', ' '),
        }));
      }
    } catch {}
  }
  return map;
}
