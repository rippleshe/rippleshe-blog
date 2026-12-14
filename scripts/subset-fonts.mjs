import fs from 'node:fs/promises';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const SOURCE_FONT_DIR = process.env.LIANYIJI_FONT_DIR || 'D:/23661/桌面/涟漪集/fonts';
const OUT_DIR = path.join(ROOT, 'public', 'fonts');

const FONT_JOBS = [
  { src: 'LXGWNeoZhiSong.ttf', out: 'lxgw-neozhisong.woff', kind: 'cjk' },
  { src: 'LXGWWenKai-Regular.ttf', out: 'lxgw-wenkai.woff', kind: 'cjk' },
  { src: 'SourceHanSansSC-Light.otf', out: 'source-han-sans-light.woff', kind: 'cjk' },
  { src: 'EBGaramond-Regular.otf', out: 'eb-garamond-regular.woff', kind: 'latin' },
  { src: 'EBGaramond-Italic.otf', out: 'eb-garamond-italic.woff', kind: 'latin' },
  { src: 'EBGaramond-Bold.otf', out: 'eb-garamond-bold.woff', kind: 'latin' },
];

async function collectFiles(dir, exts) {
  const out = [];
  let entries = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await collectFiles(full, exts)));
    else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full);
  }
  return out;
}

async function gatherCorpusText() {
  const files = [
    ...(await collectFiles(path.join(ROOT, 'src'), ['.md', '.mdx', '.astro', '.ts', '.json'])),
  ];
  const chunks = [];
  for (const file of files) {
    chunks.push(await fs.readFile(file, 'utf8'));
  }
  // Essential punctuation, digits, Latin, and common UI glyphs for dynamic visitor notes / GitHub text
  chunks.push(
    '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ',
    '.,;:!?\'\"()[]{}<>/-_=+*&^%$#@~`|\\',
    '，。、；：？！“”‘’（）【】《》〈〉「」『』—…·～℃％★↗←→▾',
    '一二三四五六七八九十〇零百千万年月日时分秒春秋冬夏昼夜晨暮佘硕湖南师范大学桃花坪岳麓山风雪水澜涟漪文章影像聊聊首页绿粉红青紫黑天时翻面胶片明信片签诗漫游',
  );
  const chars = new Set();
  for (const chunk of chunks) {
    for (const ch of chunk) {
      const code = ch.codePointAt(0);
      if (code && code >= 0x20) chars.add(ch);
    }
  }
  return [...chars].sort().join('');
}

try {
  await fs.access(SOURCE_FONT_DIR);
} catch {
  console.error(`字体源目录不存在：${SOURCE_FONT_DIR}`);
  process.exit(1);
}

await fs.mkdir(OUT_DIR, { recursive: true });
const corpus = await gatherCorpusText();
const tmpTextFile = path.join(ROOT, '.tmp-font-corpus.txt');
await fs.writeFile(tmpTextFile, corpus, 'utf8');

const pyScript = `
import sys, os
from fontTools.subset import main as subset_main

src, dst, kind, corpus_file = sys.argv[1:5]
args = [
    src,
    f"--output-file={dst}",
    "--flavor=woff",
    "--layout-features=kern,liga,clig,calt,tnum,lnum",
    "--no-hinting",
    "--desubroutinize",
]
if kind == "latin":
    args.append("--unicodes=U+0020-00FF,U+2000-206F,U+2190-21FF,U+25C6-25C7")
else:
    args.append(f"--text-file={corpus_file}")
subset_main(args)
`;

try {
  const results = [];
  for (const job of FONT_JOBS) {
    const src = path.join(SOURCE_FONT_DIR, job.src);
    const dst = path.join(OUT_DIR, job.out);
    const res = spawnSync('python', ['-c', pyScript, src, dst, job.kind, tmpTextFile], {
      cwd: ROOT,
      encoding: 'utf8',
    });
    if (res.status !== 0) {
      throw new Error(`裁剪字体 ${job.src} 失败：${res.stderr || res.stdout}`);
    }
    const stat = await fs.stat(dst);
    results.push({ font: job.out, kb: Number((stat.size / 1024).toFixed(1)) });
  }
  console.log(JSON.stringify({ chars: corpus.length, fonts: results }, null, 2));
} finally {
  await fs.rm(tmpTextFile, { force: true }).catch(() => {});
}
