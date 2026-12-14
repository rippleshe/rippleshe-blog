import fs from 'node:fs/promises';
import path from 'node:path';
import { listGardenNotes, readLibrary } from './content-core.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC_ROOT = path.join(ROOT, 'public');
const errors = [];

const fail = (message) => errors.push(message);

async function fileExists(urlPath) {
  if (!urlPath?.startsWith('/')) return false;
  const target = path.resolve(PUBLIC_ROOT, ...urlPath.split('/').filter(Boolean));
  if (!target.startsWith(PUBLIC_ROOT + path.sep)) return false;
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

const [libraryData, notes] = await Promise.all([readLibrary(), listGardenNotes()]);

for (const item of libraryData.items || []) {
  if (!item.id) fail('library 中存在缺少 id 的条目');
  if (!item.title) fail(`library 条目缺少标题：${item.id}`);
  if (!item.date || Number.isNaN(new Date(item.date).valueOf())) fail(`library 日期无效：${item.id}`);
  if (!item.src || !(await fileExists(item.src))) fail(`library 文件缺失：${item.id} (${item.src})`);
  if (item.thumb && !(await fileExists(item.thumb))) fail(`library 缩略图缺失：${item.id} (${item.thumb})`);
}

for (const note of notes) {
  if (!note.title) fail(`文章缺少标题：${note.id}`);
  if (!note.date || Number.isNaN(new Date(note.date).valueOf())) fail(`文章日期无效：${note.id}`);
}

const report = {
  ok: errors.length === 0,
  library: libraryData.items?.length || 0,
  notes: notes.length,
  errors,
};

console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);
