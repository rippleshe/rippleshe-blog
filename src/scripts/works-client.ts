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
  createdAt: string;
  pushedAt: string;
  license: string;
  featured: boolean;
}

export interface LiveContributionDay {
  date: string;
  level: number;
}

export interface LiveContributionsPayload {
  total: number;
  days: LiveContributionDay[];
}

export interface LiveStarPoint {
  date: string;
  total: number;
  label?: string;
}

export interface LiveStarHistoryPayload {
  mode: 'exact' | 'milestone';
  totalStars: number;
  totalForks: number;
  repoCount: number;
  points: LiveStarPoint[];
}

const REPO_CACHE_KEY = 'rippleshe:github:repos:v2';
const CONTRIB_CACHE_KEY = 'rippleshe:github:contrib:v1';
const STAR_CACHE_KEY = 'rippleshe:github:stars:v1';
const CACHE_TTL_MS = 10 * 60 * 1000;
const EXCLUDED = new Set(['rippleshe', '.github']);
const HIDE_TOPIC = 'rippleshe-hide';
const FEATURE_TOPICS = new Set(['featured', 'showcase']);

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

function readCache<T>(key: string): { fresh: T | null; stale: T | null } {
  try {
    const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
    if (!raw) return { fresh: null, stale: null };
    const parsed = JSON.parse(raw);
    if (!parsed?.data) return { fresh: null, stale: null };
    const isFresh = Date.now() - Number(parsed.ts || 0) < CACHE_TTL_MS;
    return { fresh: isFresh ? (parsed.data as T) : null, stale: parsed.data as T };
  } catch {
    return { fresh: null, stale: null };
  }
}

function writeCache<T>(key: string, data: T) {
  try {
    const serialized = JSON.stringify({ ts: Date.now(), data });
    localStorage.setItem(key, serialized);
    sessionStorage.setItem(key, serialized);
  } catch {}
}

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
        createdAt: String(repo.created_at || ''),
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

export function buildMilestoneStarsFromRepos(repos: LiveGitHubRepo[]): LiveStarHistoryPayload {
  let totalStars = 0;
  let totalForks = 0;
  for (const repo of repos) {
    totalStars += repo.stars;
    totalForks += repo.forks;
  }

  const starred = repos
    .filter((r) => r.stars > 0 && r.createdAt)
    .sort((a, b) => new Date(a.createdAt).valueOf() - new Date(b.createdAt).valueOf());

  const points: LiveStarPoint[] = [];
  let running = 0;
  for (const repo of starred) {
    running += repo.stars;
    points.push({ date: repo.createdAt.slice(0, 10), total: running, label: repo.name });
  }
  const today = new Date().toISOString().slice(0, 10);
  if (points.length && points[points.length - 1].date !== today) {
    points.push({ date: today, total: totalStars });
  }

  return { mode: 'milestone', totalStars, totalForks, repoCount: repos.length, points };
}

export async function fetchLiveRepos(username: string, force = false): Promise<LiveGitHubRepo[]> {
  const cached = readCache<LiveGitHubRepo[]>(REPO_CACHE_KEY);
  if (!force && cached.fresh?.length) return cached.fresh;

  let repos: LiveGitHubRepo[] | null = null;
  if (shouldTryEdgeProxy()) {
    try {
      const edgeRes = await fetch('/api/github/repos', { cache: force ? 'no-cache' : 'default' });
      const ct = edgeRes.headers.get('content-type') || '';
      if (edgeRes.ok && ct.includes('application/json')) {
        const payload = await edgeRes.json();
        if (payload?.ok && Array.isArray(payload.repos)) repos = payload.repos as LiveGitHubRepo[];
      }
    } catch {}
  }

  if (!repos) {
    try {
      const ghRes = await fetch(
        `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=pushed&per_page=100`,
        { headers: { accept: 'application/vnd.github+json' } },
      );
      if (!ghRes.ok) throw new Error(`GitHub 暂时响应 ${ghRes.status}`);
      repos = normalizeDirectRepos((await ghRes.json()) as unknown[], username);
    } catch (err) {
      if (cached.stale?.length) return cached.stale;
      throw err;
    }
  }

  writeCache(REPO_CACHE_KEY, repos);
  return repos;
}

export async function fetchLiveContributions(force = false): Promise<LiveContributionsPayload | null> {
  const cached = readCache<LiveContributionsPayload>(CONTRIB_CACHE_KEY);
  if (!force && cached.fresh?.days?.length) return cached.fresh;

  if (!shouldTryEdgeProxy()) return cached.stale || null;
  try {
    const res = await fetch('/api/github/contributions', { cache: force ? 'no-cache' : 'default' });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) throw new Error(`HTTP ${res.status}`);
    const payload = await res.json();
    if (!payload?.ok || !Array.isArray(payload.days)) throw new Error('bad contributions');
    const data: LiveContributionsPayload = {
      total: Number(payload.total || 0),
      days: payload.days,
    };
    writeCache(CONTRIB_CACHE_KEY, data);
    return data;
  } catch {
    return cached.stale || null;
  }
}

export async function fetchLiveStarHistory(
  repos: LiveGitHubRepo[] | null,
  force = false,
): Promise<LiveStarHistoryPayload | null> {
  const cached = readCache<LiveStarHistoryPayload>(STAR_CACHE_KEY);
  if (!force && cached.fresh?.points?.length) return cached.fresh;

  if (shouldTryEdgeProxy()) {
    try {
      const res = await fetch('/api/github/star-history', { cache: force ? 'no-cache' : 'default' });
      const ct = res.headers.get('content-type') || '';
      if (res.ok && ct.includes('application/json')) {
        const payload = await res.json();
        if (payload?.ok && Array.isArray(payload.points)) {
          const data: LiveStarHistoryPayload = {
            mode: payload.mode === 'exact' ? 'exact' : 'milestone',
            totalStars: Number(payload.totalStars || 0),
            totalForks: Number(payload.totalForks || 0),
            repoCount: Number(payload.repoCount || 0),
            points: payload.points,
          };
          writeCache(STAR_CACHE_KEY, data);
          return data;
        }
      }
    } catch {}
  }

  if (repos?.length) {
    const fallback = buildMilestoneStarsFromRepos(repos);
    writeCache(STAR_CACHE_KEY, fallback);
    return fallback;
  }
  return cached.stale || null;
}

export async function fetchRepoReadme(username: string, repoName: string): Promise<string> {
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

  const ghRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(username)}/${encodeURIComponent(repoName)}/readme`,
    { headers: { accept: 'application/vnd.github.raw+json' } },
  );
  if (!ghRes.ok) throw new Error('该仓库暂无可读的 README');
  return (await ghRes.text()).slice(0, 12000);
}
