export interface GitHubFilterConfig {
  username: string;
  excludeRepos: string[];
  hideTopic: string;
  featureTopics: string[];
}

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

export interface GitHubContributionsPayload {
  total: number;
  days: GitHubContributionDay[];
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

export function normalizeGitHubRepos(rawList: unknown[], config: GitHubFilterConfig): GitHubRepo[] {
  const excluded = new Set(config.excludeRepos.map((s) => s.toLowerCase()));
  const featureTopics = new Set(config.featureTopics.map((s) => s.toLowerCase()));
  const hideTopic = config.hideTopic.toLowerCase();

  return (Array.isArray(rawList) ? rawList : [])
    .filter((repo): repo is Record<string, any> => Boolean(repo && typeof repo === 'object'))
    .filter((repo) => !repo.fork && !repo.archived && !repo.disabled)
    .filter((repo) => {
      const name = String(repo.name || '').toLowerCase();
      const topics = Array.isArray(repo.topics) ? repo.topics.map((t: unknown) => String(t).toLowerCase()) : [];
      return Boolean(name) && !excluded.has(name) && !topics.includes(hideTopic);
    })
    .map((repo) => {
      const topics: string[] = Array.isArray(repo.topics) ? repo.topics.map(String) : [];
      return {
        name: String(repo.name),
        fullName: String(repo.full_name || `${config.username}/${repo.name}`),
        url: String(repo.html_url || `https://github.com/${config.username}/${repo.name}`),
        homepage: String(repo.homepage || '').trim(),
        description: String(repo.description || '').trim(),
        language: String(repo.language || '').trim(),
        stars: Number(repo.stargazers_count || 0),
        forks: Number(repo.forks_count || 0),
        topics,
        createdAt: String(repo.created_at || ''),
        pushedAt: String(repo.pushed_at || repo.updated_at || ''),
        license: String(repo.license?.spdx_id || '').replace(/^NOASSERTION$/, ''),
        featured: topics.some((t) => featureTopics.has(t.toLowerCase())),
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
    points.push({ date: repo.createdAt.slice(0, 10), total: running, label: repo.name });
  }
  const today = new Date().toISOString().slice(0, 10);
  if (points.length && points[points.length - 1].date !== today) {
    points.push({ date: today, total: totalStars });
  }

  return { mode: 'milestone', totalStars, totalForks, repoCount: repos.length, points };
}

/** Pad the trailing year of contribution cells to align on Sunday-start week columns. */
export function alignCalendarDays(days: GitHubContributionDay[]): GitHubContributionDay[] {
  if (!days.length) return [];
  const sliced = days.slice(-371);
  const firstDayOfWeek = new Date(`${sliced[0].date}T00:00:00Z`).getUTCDay();
  const padded: GitHubContributionDay[] = [];
  for (let i = 0; i < firstDayOfWeek; i += 1) {
    padded.push({ date: '', level: -1 });
  }
  return [...padded, ...sliced];
}
