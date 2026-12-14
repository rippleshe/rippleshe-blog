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
    return json({
      ok: true,
      owner: OWNER,
      fetchedAt: new Date().toISOString(),
      repos: normalizeRepos(raw),
    });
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
