import { site } from './site';

export interface GitHubRepo {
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

export interface GitHubContributionDay {
  date: string;
  level: number;
}

export interface GitHubContributionsSnapshot {
  total: number;
  days: GitHubContributionDay[];
  source: 'live' | 'unavailable';
  fetchedAt: string;
}

export interface GitHubStarPoint {
  date: string;
  total: number;
  label?: string;
}

export interface GitHubStarHistory {
  mode: 'exact' | 'milestone';
  totalStars: number;
  totalForks: number;
  repoCount: number;
  points: GitHubStarPoint[];
}

export function normalizeGitHubRepos(rawList: unknown[]): GitHubRepo[] {
  const excluded = new Set(site.github.excludeRepos.map((s) => s.toLowerCase()));
  const featureTopics = new Set(site.github.featureTopics.map((s) => s.toLowerCase()));
  const hideTopic = site.github.hideTopic.toLowerCase();

  return (Array.isArray(rawList) ? rawList : [])
    .filter((repo): repo is Record<string, any> => Boolean(repo && typeof repo === 'object'))
    .filter((repo) => !repo.fork && !repo.archived && !repo.disabled)
    .filter((repo) => {
      const name = String(repo.name || '').toLowerCase();
      const topics = Array.isArray(repo.topics) ? repo.topics.map((t: unknown) => String(t).toLowerCase()) : [];
      if (!name || excluded.has(name)) return false;
      if (topics.includes(hideTopic)) return false;
      return true;
    })
    .map((repo) => {
      const topics: string[] = Array.isArray(repo.topics) ? repo.topics.map(String) : [];
      const featured = topics.some((t) => featureTopics.has(t.toLowerCase()));
      return {
        name: String(repo.name),
        fullName: String(repo.full_name || `${site.github.username}/${repo.name}`),
        url: String(repo.html_url || `https://github.com/${site.github.username}/${repo.name}`),
        homepage: String(repo.homepage || '').trim(),
        description: String(repo.description || '').trim(),
        language: String(repo.language || '').trim(),
        stars: Number(repo.stargazers_count || 0),
        forks: Number(repo.forks_count || 0),
        topics,
        createdAt: String(repo.created_at || ''),
        pushedAt: String(repo.pushed_at || repo.updated_at || ''),
        license: String(repo.license?.spdx_id || '').replace(/^NOASSERTION$/, ''),
        featured,
      };
    })
    .sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      if (a.stars !== b.stars) return b.stars - a.stars;
      return new Date(b.pushedAt).valueOf() - new Date(a.pushedAt).valueOf();
    });
}

export function buildMilestoneStarHistory(repos: GitHubRepo[]): GitHubStarHistory {
  let totalStars = 0;
  let totalForks = 0;
  for (const repo of repos) {
    totalStars += repo.stars;
    totalForks += repo.forks;
  }

  const starred = repos
    .filter((r) => r.stars > 0 && r.createdAt)
    .sort((a, b) => new Date(a.createdAt).valueOf() - new Date(b.createdAt).valueOf());

  const points: GitHubStarPoint[] = [];
  let running = 0;
  for (const repo of starred) {
    running += repo.stars;
    points.push({
      date: repo.createdAt.slice(0, 10),
      total: running,
      label: repo.name,
    });
  }
  const today = new Date().toISOString().slice(0, 10);
  if (points.length && points[points.length - 1].date !== today) {
    points.push({ date: today, total: totalStars });
  }

  return {
    mode: 'milestone',
    totalStars,
    totalForks,
    repoCount: repos.length,
    points,
  };
}

let cachedBuildFetch: Promise<{ repos: GitHubRepo[]; source: 'live' | 'unavailable'; fetchedAt: string }> | null = null;
let cachedContribFetch: Promise<GitHubContributionsSnapshot> | null = null;

export async function fetchGitHubReposAtBuild() {
  if (cachedBuildFetch) return cachedBuildFetch;
  cachedBuildFetch = (async () => {
    const headers: Record<string, string> = {
      accept: 'application/vnd.github+json',
      'user-agent': 'rippleshe-blog-ssg',
    };
    const runtimeEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
    const token = import.meta.env.GITHUB_TOKEN || runtimeEnv?.GITHUB_TOKEN;
    if (token) headers.authorization = `Bearer ${token}`;

    try {
      const url = `https://api.github.com/users/${encodeURIComponent(site.github.username)}/repos?sort=pushed&per_page=100`;
      const response = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = (await response.json()) as unknown[];
      return {
        repos: normalizeGitHubRepos(json),
        source: 'live' as const,
        fetchedAt: new Date().toISOString(),
      };
    } catch {
      return {
        repos: [] as GitHubRepo[],
        source: 'unavailable' as const,
        fetchedAt: new Date().toISOString(),
      };
    }
  })();
  return cachedBuildFetch;
}

export async function fetchGitHubContributionsAtBuild(): Promise<GitHubContributionsSnapshot> {
  if (cachedContribFetch) return cachedContribFetch;
  cachedContribFetch = (async () => {
    try {
      const response = await fetch(`https://github.com/users/${encodeURIComponent(site.github.username)}/contributions`, {
        headers: {
          accept: 'text/html',
          'user-agent': 'Mozilla/5.0 (compatible; RipplesheBuild/1.0)',
        },
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const html = await response.text();
      const days: GitHubContributionDay[] = [];
      const re = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"|data-level="(\d)"[^>]*data-date="(\d{4}-\d{2}-\d{2})"/g;
      for (const match of html.matchAll(re)) {
        const date = match[1] || match[4];
        const level = Number(match[2] ?? match[3] ?? 0);
        if (date) days.push({ date, level: Math.max(0, Math.min(4, level)) });
      }
      days.sort((a, b) => a.date.localeCompare(b.date));
      const hMatch = html.match(/<h2[^>]*class="[^"]*mb-2[^"]*"[^>]*>([\s\S]*?)<\/h2>/i);
      const rawH = (hMatch?.[1] || '').replace(/\s+/g, ' ').trim();
      const numMatch = rawH.match(/([\d,]+)\s+contributions?/i);
      const total = numMatch ? Number(numMatch[1].replaceAll(',', '')) : days.filter((d) => d.level > 0).length;
      if (!days.length) throw new Error('No cells');
      return {
        total,
        days,
        source: 'live' as const,
        fetchedAt: new Date().toISOString(),
      };
    } catch {
      return {
        total: 0,
        days: [],
        source: 'unavailable' as const,
        fetchedAt: new Date().toISOString(),
      };
    }
  })();
  return cachedContribFetch;
}
