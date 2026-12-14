import {
  normalizeGitHubRepos,
  type GitHubContributionDay,
  type GitHubRepo,
} from './github-shared';
import { site } from './site';

export interface GitHubContributionsSnapshot {
  total: number;
  days: GitHubContributionDay[];
  source: 'live' | 'unavailable';
  fetchedAt: string;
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
        repos: normalizeGitHubRepos(json, site.github),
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
