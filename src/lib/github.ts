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
  pushedAt: string;
  license: string;
  featured: boolean;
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

let cachedBuildFetch: Promise<{ repos: GitHubRepo[]; source: 'live' | 'unavailable'; fetchedAt: string }> | null = null;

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
