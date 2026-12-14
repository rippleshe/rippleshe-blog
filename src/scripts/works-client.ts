export interface LiveGitHubRepo {
  name: string;
  fullName: string;
  url: string;
  homepage: string;
  description: string;
  language: string;
  stars: number;
  forks: number;
  topics: string[];
  pushedAt: string;
  license: string;
  featured: boolean;
}

const CACHE_KEY = 'rippleshe:github:repos:v1';
const CACHE_TTL_MS = 10 * 60 * 1000;
const EXCLUDED = new Set(['rippleshe', '.github']);
const HIDE_TOPIC = 'rippleshe-hide';
const FEATURE_TOPICS = new Set(['featured', 'showcase']);

function normalizeDirectRepos(rawList: unknown[], username: string): LiveGitHubRepo[] {
  return (Array.isArray(rawList) ? rawList : [])
    .filter((repo): repo is Record<string, any> => Boolean(repo && typeof repo === 'object'))
    .filter((repo) => !repo.fork && !repo.archived && !repo.disabled)
    .filter((repo) => {
      const name = String(repo.name || '').toLowerCase();
      const topics = Array.isArray(repo.topics) ? repo.topics.map((t: unknown) => String(t).toLowerCase()) : [];
      return Boolean(name) && !EXCLUDED.has(name) && !topics.includes(HIDE_TOPIC);
    })
    .map((repo) => {
      const topics: string[] = Array.isArray(repo.topics) ? repo.topics.map(String) : [];
      return {
        name: String(repo.name),
        fullName: String(repo.full_name || `${username}/${repo.name}`),
        url: String(repo.html_url || `https://github.com/${username}/${repo.name}`),
        homepage: String(repo.homepage || '').trim(),
        description: String(repo.description || '').trim(),
        language: String(repo.language || '').trim(),
        stars: Number(repo.stargazers_count || 0),
        forks: Number(repo.forks_count || 0),
        topics,
        pushedAt: String(repo.pushed_at || repo.updated_at || ''),
        license: String(repo.license?.spdx_id || '').replace(/^NOASSERTION$/, ''),
        featured: topics.some((t) => FEATURE_TOPICS.has(t.toLowerCase())),
      };
    })
    .sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      if (a.stars !== b.stars) return b.stars - a.stars;
      return new Date(b.pushedAt).valueOf() - new Date(a.pushedAt).valueOf();
    });
}

function shouldTryEdgeProxy(): boolean {
  const { hostname, port } = window.location;
  return (
    hostname === 'rippleshe.cyou' ||
    hostname.endsWith('.rippleshe.cyou') ||
    hostname.endsWith('.edgeone.app') ||
    hostname.endsWith('.edgeone.ai') ||
    port === '8088'
  );
}

export async function fetchLiveRepos(username: string, force = false): Promise<LiveGitHubRepo[]> {
  let staleCached: LiveGitHubRepo[] | null = null;
  try {
    const rawCached = localStorage.getItem(CACHE_KEY) || sessionStorage.getItem(CACHE_KEY);
    const cached = rawCached ? JSON.parse(rawCached) : null;
    if (cached && Array.isArray(cached.repos) && cached.repos.length > 0) {
      staleCached = cached.repos as LiveGitHubRepo[];
      if (!force && Date.now() - Number(cached.ts || 0) < CACHE_TTL_MS) {
        return staleCached;
      }
    }
  } catch {}

  let repos: LiveGitHubRepo[] | null = null;

  // 1. Try EdgeOne同源边缘接口 when running on EdgeOne host/dev
  if (shouldTryEdgeProxy()) {
    try {
      const edgeRes = await fetch('/api/github/repos', { cache: force ? 'no-cache' : 'default' });
      const ct = edgeRes.headers.get('content-type') || '';
      if (edgeRes.ok && ct.includes('application/json')) {
        const payload = await edgeRes.json();
        if (payload?.ok && Array.isArray(payload.repos)) {
          repos = payload.repos as LiveGitHubRepo[];
        }
      }
    } catch {}
  }

  // 2. Fallback to direct public GitHub REST API (supports local dev & static fallback)
  if (!repos) {
    try {
      const ghRes = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=100`,
        { headers: { accept: 'application/vnd.github+json' } },
      );
      if (!ghRes.ok) throw new Error(`GitHub 暂时响应 ${ghRes.status}`);
      const raw = (await ghRes.json()) as unknown[];
      repos = normalizeDirectRepos(raw, username);
    } catch (err) {
      if (staleCached) return staleCached;
      throw err;
    }
  }

  try {
    const serialized = JSON.stringify({ ts: Date.now(), repos });
    localStorage.setItem(CACHE_KEY, serialized);
    sessionStorage.setItem(CACHE_KEY, serialized);
  } catch {}
  return repos;
}

export async function fetchRepoReadme(username: string, repoName: string): Promise<string> {
  // 1. Try EdgeOne同源接口 when running on EdgeOne host/dev
  if (shouldTryEdgeProxy()) {
    try {
      const edgeRes = await fetch(`/api/github/readme?repo=${encodeURIComponent(repoName)}`);
      const ct = edgeRes.headers.get('content-type') || '';
      if (edgeRes.ok && ct.includes('application/json')) {
        const payload = await edgeRes.json();
        if (payload?.ok && typeof payload.readme === 'string') return payload.readme;
      }
    } catch {}
  }

  // 2. Fallback to GitHub API raw README
  const ghRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(username)}/${encodeURIComponent(repoName)}/readme`,
    { headers: { accept: 'application/vnd.github.raw+json' } },
  );
  if (!ghRes.ok) throw new Error('该仓库暂无可读的 README');
  return (await ghRes.text()).slice(0, 12000);
}

export function renderCleanReadmeNodes(markdown: string, container: HTMLElement) {
  container.replaceChildren();
  const lines = markdown
    .replace(/\r/g, '')
    // Strip HTML badges/images/comments commonly found at top of GitHub READMEs
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n');

  let inCode = false;
  let codeLines: string[] = [];
  let paraLines: string[] = [];

  function flushParagraph() {
    if (!paraLines.length) return;
    const text = paraLines
      .join(' ')
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]+>/g, '')
      .replace(/[*_`~]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    paraLines = [];
    if (!text) return;
    const p = document.createElement('p');
    p.textContent = text;
    container.append(p);
  }

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('```')) {
      flushParagraph();
      if (inCode) {
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.textContent = codeLines.join('\n');
        pre.append(code);
        container.append(pre);
        codeLines = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeLines.push(raw);
      continue;
    }
    if (!trimmed) {
      flushParagraph();
      continue;
    }
    if (/^<[^>]+>$/.test(trimmed) || /^\[!\[/.test(trimmed)) continue;

    const heading = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      const level = Math.min(5, heading[1].length + 2);
      const h = document.createElement(`h${level}`);
      h.textContent = heading[2].replace(/<[^>]+>/g, '').replace(/[*_`]/g, '').trim();
      container.append(h);
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      flushParagraph();
      let ul = container.lastElementChild;
      if (!(ul instanceof HTMLUListElement)) {
        ul = document.createElement('ul');
        container.append(ul);
      }
      const li = document.createElement('li');
      li.textContent = trimmed
        .replace(/^[-*+]\s+/, '')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/[*_`]/g, '')
        .trim();
      ul.append(li);
      continue;
    }

    paraLines.push(trimmed);
  }
  flushParagraph();

  if (!container.childElementCount) {
    const empty = document.createElement('p');
    empty.textContent = '暂无纯文本简介，请前往 GitHub 仓库查看完整文档。';
    container.append(empty);
  }
}
