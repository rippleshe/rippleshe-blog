import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE_JSON = 'D:/23661/桌面/涟漪集/作品编排.json';
const GARDEN_ROOT = path.join(ROOT, 'src', 'content', 'garden');
const TARGET_DIR = path.join(GARDEN_ROOT, '美与浪漫');
const LEGACY_DIR = path.join(GARDEN_ROOT, '美雨浪漫');

const ALIAS_MAP = new Map([
  ['欢宴之前', '欢宴之前·小说片段'],
  ['半夜随笔·奇思妙想', '半夜随笔-奇思妙想'],
  ['赠句二首', '晴窗初启墨光新，旧卷重开自有春。'],
]);

const DEFAULT_LAYOUT_BY_KIND = {
  现代诗: 'freeverse',
  诗: 'classical',
  七言诗: 'classical',
  五言诗: 'classical',
  词: 'ci',
  偶句: 'fragment',
  散文诗: 'lyrical',
  小札四则: 'notes',
  书信: 'letter',
  信: 'letter',
  赠句: 'dedication',
};

function sanitizeFilename(title) {
  return title
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseOldFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { tags: [], featured: false, description: '' };
  const fm = match[1].replace(/\r/g, '');
  let title = '';
  let featured = false;
  let description = '';
  const tags = [];
  let inTags = false;
  for (const line of fm.split('\n')) {
    if (line.startsWith('title:')) {
      title = line.slice(6).trim().replace(/^["']|["']$/g, '');
      inTags = false;
    } else if (line.startsWith('featured:')) {
      featured = /true/i.test(line);
      inTags = false;
    } else if (line.startsWith('description:')) {
      description = line.slice(12).trim().replace(/^["']|["']$/g, '');
      inTags = false;
    } else if (line.startsWith('tags:')) {
      inTags = true;
    } else if (inTags && /^\s+-\s+/.test(line)) {
      let tag = line.replace(/^\s+-\s+/, '').trim().replace(/^["']|["']$/g, '');
      if (tag === '美雨浪漫') tag = '美与浪漫';
      if (tag && !tags.includes(tag)) tags.push(tag);
    } else if (line.includes(':')) {
      inTags = false;
    }
  }
  return { title, tags, featured, description };
}

async function collectExistingMeta() {
  const byTitle = new Map();
  async function walk(dir) {
    let entries = [];
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.name.endsWith('.md')) {
        const raw = await fs.readFile(full, 'utf8');
        const meta = parseOldFrontmatter(raw);
        const key = meta.title || path.basename(entry.name, '.md');
        byTitle.set(key, { ...meta, file: full });
      }
    }
  }
  await walk(GARDEN_ROOT);
  return byTitle;
}

function parseBookDate(text) {
  const exact = String(text || '').match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if (exact) {
    const [, y, m, d] = exact;
    return {
      iso: `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`,
      display: undefined,
    };
  }
  const monthOnly = String(text || '').match(/(\d{4})\s*年\s*(\d{1,2})\s*月/);
  if (monthOnly) {
    const [, y, m] = monthOnly;
    const lastDay = new Date(Number(y), Number(m), 0).getDate();
    return {
      iso: `${y}-${m.padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
      display: String(text).trim(),
    };
  }
  throw new Error(`无法解析日期：${text}`);
}

function renderVerseBody(work) {
  const isDedication = work.layout === 'dedication';
  return work.stanzas
    .map((stanza, idx) => {
      const lines = stanza.map((line) => `${line.trim()}  `).join('\n');
      if (isDedication) {
        const label = idx === 0 ? '其一' : idx === 1 ? '其二' : `其${idx + 1}`;
        return `### ${label}\n\n${lines}`;
      }
      return lines;
    })
    .join('\n\n');
}

function renderProseBody(work) {
  const paras = [...(work.paragraphs || [])];
  let epigraph = '';
  const layout = work.layout || DEFAULT_LAYOUT_BY_KIND[work.kind] || 'prose';

  if (work.title === '重生' && paras.length > 0 && /–\s*题记\s*$/.test(paras[0])) {
    epigraph = paras.shift().replace(/–\s*题记\s*$/, '').trim();
  }

  let body = '';
  if (layout === 'letter') {
    body = `致朱富炯弟弟：\n\n${paras.join('\n\n')}`;
  } else if (layout === 'notes') {
    body = paras
      .map((para, index) => {
        if (index === 0 && para.includes('\n')) {
          return para
            .split('\n')
            .map((line) => `${line.trim()}  `)
            .join('\n');
        }
        return para.trim();
      })
      .join('\n\n---\n\n');
  } else {
    body = paras.map((para) => para.trim()).join('\n\n');
  }

  return { epigraph, body };
}

function buildMarkdown(work, existing) {
  const { iso, display } = parseBookDate(work.date);
  const layout = work.layout || DEFAULT_LAYOUT_BY_KIND[work.kind] || 'prose';
  let epigraph = '';
  let body = '';

  if (Array.isArray(work.stanzas)) {
    body = renderVerseBody(work);
  } else {
    const res = renderProseBody(work);
    epigraph = res.epigraph;
    body = res.body;
  }

  const noteParts = [work.note, work.lineation]
    .map((s) => String(s || '').trim())
    .filter(Boolean);
  const editorialNote = [...new Set(noteParts)].join(' ');

  const tags = existing?.tags?.length ? existing.tags : ['美与浪漫'];
  const featured = existing?.featured || work.title === '岳麓存青——登岳麓山';

  const fmLines = [
    '---',
    `title: ${JSON.stringify(work.title)}`,
    `date: ${iso}`,
    ...(display ? [`dateDisplay: ${JSON.stringify(display)}`] : []),
    `kind: ${JSON.stringify(work.kind)}`,
    `layout: ${JSON.stringify(layout)}`,
    'lang: zh',
    'publish: true',
    `featured: ${featured}`,
    'collection: "美与浪漫集"',
    ...(epigraph ? [`epigraph: ${JSON.stringify(epigraph)}`] : []),
    ...(editorialNote ? [`editorialNote: ${JSON.stringify(editorialNote)}`] : []),
    ...(existing?.description ? [`description: ${JSON.stringify(existing.description)}`] : []),
    'tags:',
    ...tags.map((tag) => `  - ${JSON.stringify(tag)}`),
    '---',
  ];

  return `${fmLines.join('\n')}\n\n${body.trim()}\n`;
}

const checkOnly = process.argv.includes('--check');
const rawJson = await fs.readFile(SOURCE_JSON, 'utf8');
const works = JSON.parse(rawJson);
const existingMeta = await collectExistingMeta();

if (checkOnly) {
  const missing = [];
  for (const work of works) {
    const file = path.join(TARGET_DIR, `${sanitizeFilename(work.title)}.md`);
    try {
      await fs.access(file);
    } catch {
      missing.push(work.title);
    }
  }
  console.log(JSON.stringify({ total: works.length, missing, ok: missing.length === 0 }, null, 2));
  if (missing.length) process.exit(1);
  process.exit(0);
}

await fs.mkdir(TARGET_DIR, { recursive: true });

const writtenFiles = new Set();
for (const work of works) {
  const lookupTitle = ALIAS_MAP.get(work.title) || work.title;
  const existing = existingMeta.get(work.title) || existingMeta.get(lookupTitle);
  const filename = `${sanitizeFilename(work.title)}.md`;
  const targetPath = path.join(TARGET_DIR, filename);
  const markdown = buildMarkdown(work, existing);
  await fs.writeFile(targetPath, markdown, 'utf8');
  writtenFiles.add(path.resolve(targetPath));
}

// Clean up legacy typo folder and migrated root files that now live inside 美与浪漫/
await fs.rm(LEGACY_DIR, { recursive: true, force: true });
for (const legacyRoot of ['12月份的回信.md', '半夜随笔-奇思妙想.md', '菜园子革命.md']) {
  const full = path.resolve(GARDEN_ROOT, legacyRoot);
  if (!writtenFiles.has(full)) {
    await fs.rm(full, { force: true });
  }
}

console.log(JSON.stringify({ synced: works.length, targetDir: 'src/content/garden/美与浪漫' }, null, 2));
