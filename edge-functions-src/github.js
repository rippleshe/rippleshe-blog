const OWNER = 'rippleshe';
const EXCLUDED = new Set(['rippleshe', '.github']);
const HIDE_TOPIC = 'rippleshe-hide';
const FEATURE_TOPICS = new Set(['featured', 'showcase']);

function json(payload, status = 200, maxAge = 300, sMaxAge = 1800) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': status === 200
        ? `public, max-age=${maxAge}, s-maxage=${sMaxAge}, stale-while-revalidate=86400`
        : 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

function normalizeRepos(rawList) {
  return (Array.isArray(rawList) ? rawList : [])
    .filter((repo) => repo && typeof repo === 'object' && !repo.fork && !repo.archived && !repo.disabled)
    .filter((repo) => {
      const name = String(repo.name || '').toLowerCase();
      const topics = Array.isArray(repo.topics) ? repo.topics.map((t) => String(t).toLowerCase()) : [];
      return Boolean(name) && !EXCLUDED.has(name) && !topics.includes(HIDE_TOPIC);
    })
    .map((repo) => {
      const topics = Array.isArray(repo.topics) ? repo.topics.map(String) : [];
      return {
        name: String(repo.name),
        fullName: String(repo.full_name || `${OWNER}/${repo.name}`),
        url: String(repo.html_url || `https://github.com/${OWNER}/${repo.name}`),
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

function summarizeRepos(repos) {
  let totalStars = 0;
  let totalForks = 0;
  for (const repo of repos) {
    totalStars += Number(repo.stars || 0);
    totalForks += Number(repo.forks || 0);
  }
  return {
    repoCount: repos.length,
    totalStars,
    totalForks,
  };
}

function buildMilestoneStarSeries(repos) {
  const starred = repos
    .filter((r) => r.stars > 0 && r.createdAt)
    .sort((a, b) => new Date(a.createdAt).valueOf() - new Date(b.createdAt).valueOf());

  const points = [];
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
    points.push({ date: today, total: running });
  }
  return points;
}

function parseContributionCells(html) {
  const days = [];
  const re = /data-date="(\d{4}-\d{2}-\d{2})"[^>]*data-level="(\d)"|data-level="(\d)"[^>]*data-date="(\d{4}-\d{2}-\d{2})"/g;
  for (const match of html.matchAll(re)) {
    const date = match[1] || match[4];
    const level = Number(match[2] ?? match[3] ?? 0);
    if (date) days.push({ date, level: Math.max(0, Math.min(4, level)) });
  }
  days.sort((a, b) => a.date.localeCompare(b.date));
  const headingMatch = html.match(/<h2[^>]*id="js-contribution-activity-description"[^>]*>([\s\S]*?)<\/h2>|<h2[^>]*class="[^"]*mb-2[^"]*"[^>]*>([\s\S]*?)<\/h2>/i);
  const rawHeading = (headingMatch?.[1] || headingMatch?.[2] || '').replace(/\s+/g, ' ').trim();
  const numMatch = rawHeading.match(/([\d,]+)\s+contributions?/i);
  const total = numMatch ? Number(numMatch[1].replaceAll(',', '')) : days.filter((d) => d.level > 0).length;
  return { total, days };
}

async function githubFetch(url, accept = 'application/vnd.github+json', context) {
  const headers = {
    accept,
    'user-agent': 'rippleshe-edgeone-function',
  };
  const token = context?.env?.GITHUB_TOKEN;
  if (token) headers.authorization = `Bearer ${token}`;
  return fetch(url, { headers });
}

export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/github\/?/, '').replace(/\/+$/, '');

  if (request.method !== 'GET') {
    return json({ ok: false, error: 'Method not allowed' }, 405);
  }

  if (!route || route === 'repos') {
    const response = await githubFetch(
      `https://api.github.com/users/${OWNER}/repos?sort=pushed&per_page=100`,
      'application/vnd.github+json',
      context,
    );
    if (!response.ok) {
      return json({ ok: false, error: `GitHub API returned ${response.status}` }, 502);
    }
    const raw = await response.json();
    const repos = normalizeRepos(raw);
    return json({
      ok: true,
      owner: OWNER,
      fetchedAt: new Date().toISOString(),
      summary: summarizeRepos(repos),
      repos,
    });
  }

  if (route === 'contributions') {
    const response = await fetch(`https://github.com/users/${OWNER}/contributions`, {
      headers: {
        accept: 'text/html',
        'user-agent': 'Mozilla/5.0 (compatible; RipplesheSite/1.0)',
      },
    });
    if (!response.ok) {
      return json({ ok: false, error: `GitHub contributions returned ${response.status}` }, 502);
    }
    const html = await response.text();
    const parsed = parseContributionCells(html);
    if (!parsed.days.length) {
      return json({ ok: false, error: 'No contribution cells parsed' }, 502);
    }
    return json({
      ok: true,
      owner: OWNER,
      fetchedAt: new Date().toISOString(),
      total: parsed.total,
      days: parsed.days,
    }, 200, 600, 3600);
  }

  if (route === 'star-history') {
    const reposRes = await githubFetch(
      `https://api.github.com/users/${OWNER}/repos?sort=pushed&per_page=100`,
      'application/vnd.github+json',
      context,
    );
    if (!reposRes.ok) {
      return json({ ok: false, error: `GitHub API returned ${reposRes.status}` }, 502);
    }
    const repos = normalizeRepos(await reposRes.json());
    const summary = summarizeRepos(repos);
    const token = context?.env?.GITHUB_TOKEN;

    if (token) {
      const topStarred = repos.filter((r) => r.stars > 0).slice(0, 6);
      const timestamps = [];
      let exactOk = topStarred.length > 0;
      for (const repo of topStarred) {
        const stRes = await githubFetch(
          `https://api.github.com/repos/${OWNER}/${encodeURIComponent(repo.name)}/stargazers?per_page=100`,
          'application/vnd.github.star+json',
          context,
        );
        if (!stRes.ok) {
          exactOk = false;
          break;
        }
        const entries = await stRes.json();
        if (Array.isArray(entries)) {
          for (const item of entries) {
            if (item?.starred_at) timestamps.push(String(item.starred_at).slice(0, 10));
          }
        }
      }

      if (exactOk && timestamps.length) {
        const byDay = new Map();
        for (const day of timestamps) {
          byDay.set(day, (byDay.get(day) || 0) + 1);
        }
        const sortedDays = [...byDay.keys()].sort();
        let cumulative = Math.max(0, summary.totalStars - timestamps.length);
        const points = sortedDays.map((date) => {
          cumulative += byDay.get(date) || 0;
          return { date, total: cumulative };
        });
        const today = new Date().toISOString().slice(0, 10);
        if (points.length && points[points.length - 1].date !== today) {
          points.push({ date: today, total: summary.totalStars });
        }
        return json({
          ok: true,
          mode: 'exact',
          fetchedAt: new Date().toISOString(),
          ...summary,
          points,
        }, 200, 600, 3600);
      }
    }

    return json({
      ok: true,
      mode: 'milestone',
      fetchedAt: new Date().toISOString(),
      ...summary,
      points: buildMilestoneStarSeries(repos),
    }, 200, 600, 3600);
  }

  if (route === 'readme') {
    const repo = String(url.searchParams.get('repo') || '').trim();
    if (!/^[a-zA-Z0-9._-]+$/.test(repo)) {
      return json({ ok: false, error: 'Invalid repository name' }, 400);
    }
    const response = await githubFetch(
      `https://api.github.com/repos/${OWNER}/${encodeURIComponent(repo)}/readme`,
      'application/vnd.github.raw+json',
      context,
    );
    if (!response.ok) {
      return json({ ok: false, error: `README unavailable (${response.status})` }, response.status === 404 ? 404 : 502);
    }
    const markdown = await response.text();
    return json({
      ok: true,
      repo,
      readme: markdown.slice(0, 12000),
    });
  }

  return json({ ok: false, error: 'Unknown GitHub route' }, 404);
}
