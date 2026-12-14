import {
  alignCalendarDays,
  buildMilestoneStarHistory,
  normalizeGitHubRepos,
  type GitHubContributionDay,
  type GitHubContributionsPayload,
  type GitHubFilterConfig,
  type GitHubRepo,
  type GitHubStarHistory,
} from '../lib/github-shared';

const REPO_CACHE_KEY = 'rippleshe:github:repos:v2';
const CONTRIB_CACHE_KEY = 'rippleshe:github:contrib:v1';
const STAR_CACHE_KEY = 'rippleshe:github:stars:v1';
const CACHE_TTL_MS = 10 * 60 * 1000;

interface GitHubCornerState {
  config: GitHubFilterConfig;
  repos: GitHubRepo[];
  contributions: GitHubContributionsPayload;
  starHistory: GitHubStarHistory;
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

async function fetchEdgeJson(url: string, force: boolean) {
  if (!shouldTryEdgeProxy()) return null;
  try {
    const res = await fetch(url, { cache: force ? 'no-cache' : 'default' });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) return await res.json();
  } catch {}
  return null;
}

async function fetchLiveRepos(config: GitHubFilterConfig, force: boolean): Promise<GitHubRepo[]> {
  const cached = readCache<GitHubRepo[]>(REPO_CACHE_KEY);
  if (!force && cached.fresh?.length) return cached.fresh;

  const edge = await fetchEdgeJson('/api/github/repos', force);
  let repos: GitHubRepo[] | null = edge?.ok && Array.isArray(edge.repos) ? (edge.repos as GitHubRepo[]) : null;

  if (!repos) {
    try {
      const ghRes = await fetch(
        `https://api.github.com/users/${encodeURIComponent(config.username)}/repos?sort=pushed&per_page=100`,
        { headers: { accept: 'application/vnd.github+json' } },
      );
      if (!ghRes.ok) throw new Error(`GitHub 暂时响应 ${ghRes.status}`);
      repos = normalizeGitHubRepos((await ghRes.json()) as unknown[], config);
    } catch (err) {
      if (cached.stale?.length) return cached.stale;
      throw err;
    }
  }

  writeCache(REPO_CACHE_KEY, repos);
  return repos;
}

async function fetchLiveContributions(force: boolean): Promise<GitHubContributionsPayload | null> {
  const cached = readCache<GitHubContributionsPayload>(CONTRIB_CACHE_KEY);
  if (!force && cached.fresh?.days?.length) return cached.fresh;

  const payload = await fetchEdgeJson('/api/github/contributions', force);
  if (payload?.ok && Array.isArray(payload.days)) {
    const data: GitHubContributionsPayload = {
      total: Number(payload.total || 0),
      days: payload.days as GitHubContributionDay[],
    };
    writeCache(CONTRIB_CACHE_KEY, data);
    return data;
  }
  return cached.stale || null;
}

async function fetchLiveStarHistory(repos: GitHubRepo[] | null, force: boolean): Promise<GitHubStarHistory | null> {
  const cached = readCache<GitHubStarHistory>(STAR_CACHE_KEY);
  if (!force && cached.fresh?.points?.length) return cached.fresh;

  const payload = await fetchEdgeJson('/api/github/star-history', force);
  if (payload?.ok && Array.isArray(payload.points)) {
    const data: GitHubStarHistory = {
      mode: payload.mode === 'exact' ? 'exact' : 'milestone',
      totalStars: Number(payload.totalStars || 0),
      totalForks: Number(payload.totalForks || 0),
      repoCount: Number(payload.repoCount || 0),
      points: payload.points,
    };
    writeCache(STAR_CACHE_KEY, data);
    return data;
  }

  if (repos?.length) {
    const fallback = buildMilestoneStarHistory(repos);
    writeCache(STAR_CACHE_KEY, fallback);
    return fallback;
  }
  return cached.stale || null;
}

/** Hydrate spot-ink contribution pixel band, linked Canvas star curve, and live GitHub repository index. */
export function mountGitHubCorner(root: HTMLElement) {
  let state: GitHubCornerState = {
    config: {
      username: 'rippleshe',
      excludeRepos: ['rippleshe', '.github'],
      hideTopic: 'rippleshe-hide',
      featureTopics: ['featured', 'showcase'],
    },
    repos: [],
    contributions: { total: 0, days: [] },
    starHistory: { mode: 'milestone', totalStars: 0, totalForks: 0, repoCount: 0, points: [] },
  };

  try {
    const rawAttr = root.getAttribute('data-github-corner');
    if (rawAttr) state = JSON.parse(rawAttr);
  } catch {}

  const statRepos = document.getElementById('gh-stat-repos');
  const statStars = document.getElementById('gh-stat-stars');
  const statForks = document.getElementById('gh-stat-forks');
  const statContribs = document.getElementById('gh-stat-contribs');
  const heatmapGrid = document.getElementById('gh-heatmap-grid');
  const heatmapReadout = document.getElementById('gh-heatmap-readout');
  const starCanvas = document.getElementById('gh-star-canvas') as HTMLCanvasElement | null;
  const starModeEl = document.getElementById('gh-star-mode');
  const starReadoutEl = document.getElementById('gh-star-readout');
  const repoListEl = document.getElementById('gh-repo-list');
  const syncNoteEl = document.getElementById('gh-sync-note');
  const refreshBtn = document.getElementById('github-refresh-btn') as HTMLButtonElement | null;

  let hoverPointIndex = -1;

  function renderHeatmap(total: number, days: GitHubContributionDay[]) {
    if (!heatmapGrid) return;
    const aligned = alignCalendarDays(days);
    heatmapGrid.replaceChildren();
    if (!aligned.length) {
      const msg = document.createElement('p');
      msg.className = 'gh-empty-msg';
      msg.textContent = '暂未拉取到贡献日历，可点击右上刷新。';
      heatmapGrid.append(msg);
      return;
    }

    for (const day of aligned) {
      if (day.level < 0) {
        const pad = document.createElement('span');
        pad.className = 'gh-cell gh-cell-pad';
        pad.setAttribute('aria-hidden', 'true');
        heatmapGrid.append(pad);
        continue;
      }
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'gh-cell';
      cell.dataset.level = String(day.level);
      cell.dataset.date = day.date;
      cell.setAttribute('aria-label', `${day.date} 提交等级 ${day.level}`);
      cell.title = `${day.date} · 活跃度 Lv.${day.level}`;
      heatmapGrid.append(cell);
    }

    if (statContribs) statContribs.textContent = String(total);
    if (heatmapReadout) heatmapReadout.textContent = `共 ${total} 次提交 · 移动查看日期`;
  }

  const onCellInspect = (e: Event) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>('.gh-cell[data-date]');
    if (cell && heatmapReadout) {
      heatmapReadout.textContent = `${cell.dataset.date} · 活跃度 Lv.${cell.dataset.level}`;
    }
  };
  heatmapGrid?.addEventListener('mouseover', onCellInspect);
  heatmapGrid?.addEventListener('focusin', onCellInspect);
  heatmapGrid?.addEventListener('mouseleave', () => {
    if (heatmapReadout && state.contributions.days.length) {
      heatmapReadout.textContent = `共 ${state.contributions.total} 次提交 · 移动查看日期`;
    }
  });

  function renderStarChart() {
    if (!starCanvas?.parentElement) return;
    const cssWidth = Math.max(260, Math.floor(starCanvas.parentElement.clientWidth));
    const cssHeight = 176;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    starCanvas.width = cssWidth * dpr;
    starCanvas.height = cssHeight * dpr;
    starCanvas.style.width = `${cssWidth}px`;
    starCanvas.style.height = `${cssHeight}px`;

    const ctx = starCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const cs = getComputedStyle(document.documentElement);
    const lineColor = cs.getPropertyValue('--accent-solid').trim() || '#01847f';
    const sealColor = cs.getPropertyValue('--seal').trim() || '#f34718';
    const mutedColor = cs.getPropertyValue('--ink-muted').trim() || '#2d5f5b';
    const ruleColor = cs.getPropertyValue('--rule').trim() || 'rgba(7,34,32,0.14)';

    const points = state.starHistory.points;
    if (!points.length) {
      ctx.fillStyle = mutedColor;
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('待同步 GitHub 星标数据后绘制曲线', cssWidth / 2, cssHeight / 2);
      return;
    }

    const padL = 34;
    const padR = 14;
    const padT = 14;
    const padB = 26;
    const plotW = cssWidth - padL - padR;
    const plotH = cssHeight - padT - padB;

    const maxY = Math.max(4, Math.ceil(Math.max(...points.map((p) => p.total)) * 1.12));
    const minTs = new Date(`${points[0].date}T00:00:00Z`).valueOf();
    const maxTs = Math.max(minTs + 86400000, new Date(`${points[points.length - 1].date}T00:00:00Z`).valueOf());

    const coords = points.map((p) => {
      const ts = new Date(`${p.date}T00:00:00Z`).valueOf();
      return {
        x: padL + ((ts - minTs) / (maxTs - minTs)) * plotW,
        y: padT + plotH - (p.total / maxY) * plotH,
        point: p,
      };
    });

    ctx.strokeStyle = ruleColor;
    ctx.lineWidth = 1;
    ctx.fillStyle = mutedColor;
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= 3; i += 1) {
      const val = Math.round((maxY * i) / 3);
      const y = padT + plotH - (val / maxY) * plotH;
      ctx.beginPath();
      ctx.setLineDash([2, 3]);
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + plotW, y);
      ctx.stroke();
      ctx.fillText(String(val), padL - 8, y);
    }
    ctx.setLineDash([]);

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(points[0].date.slice(0, 7), padL, padT + plotH + 8);
    ctx.textAlign = 'right';
    ctx.fillText(points[points.length - 1].date.slice(0, 7), padL + plotW, padT + plotH + 8);

    ctx.beginPath();
    ctx.moveTo(coords[0].x, padT + plotH);
    coords.forEach((c) => ctx.lineTo(c.x, c.y));
    ctx.lineTo(coords[coords.length - 1].x, padT + plotH);
    ctx.closePath();
    ctx.fillStyle = lineColor;
    ctx.globalAlpha = 0.14;
    ctx.fill();
    ctx.globalAlpha = 1;

    ctx.beginPath();
    coords.forEach((c, idx) => (idx === 0 ? ctx.moveTo(c.x, c.y) : ctx.lineTo(c.x, c.y)));
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 2.2;
    ctx.lineJoin = 'round';
    ctx.stroke();

    coords.forEach((c, idx) => {
      const active = idx === hoverPointIndex;
      ctx.beginPath();
      ctx.arc(c.x, c.y, active ? 5.5 : 3, 0, Math.PI * 2);
      ctx.fillStyle = active ? sealColor : lineColor;
      ctx.fill();
    });

    if (hoverPointIndex >= 0 && coords[hoverPointIndex]) {
      const c = coords[hoverPointIndex];
      ctx.beginPath();
      ctx.setLineDash([2, 2]);
      ctx.strokeStyle = sealColor;
      ctx.moveTo(c.x, padT);
      ctx.lineTo(c.x, padT + plotH);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function highlightRepoInChart(repoName: string | null) {
    const points = state.starHistory.points;
    if (!repoName) {
      hoverPointIndex = -1;
      if (starReadoutEl && points.length) {
        starReadoutEl.textContent = `当前累计 ${state.starHistory.totalStars} 颗星 · 悬停仓库可定位对应节点`;
      }
      renderStarChart();
      return;
    }
    const idx = points.findIndex((p) => p.label === repoName);
    if (idx >= 0) {
      hoverPointIndex = idx;
      const chosen = points[idx];
      if (starReadoutEl) {
        starReadoutEl.textContent = `${chosen.date} · 累计 ${chosen.total} ★（节点：${chosen.label}）`;
      }
      renderStarChart();
    }
  }

  repoListEl?.addEventListener('mouseover', (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>('.gh-repo-item[data-repo-name]');
    if (row) highlightRepoInChart(row.dataset.repoName || null);
  });
  repoListEl?.addEventListener('mouseleave', () => highlightRepoInChart(null));

  starCanvas?.addEventListener('mousemove', (e) => {
    const points = state.starHistory.points;
    if (!points.length || !starCanvas) return;
    const rect = starCanvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const padL = 34;
    const padR = 14;
    const plotW = Math.max(1, rect.width - padL - padR);
    const minTs = new Date(`${points[0].date}T00:00:00Z`).valueOf();
    const maxTs = Math.max(minTs + 86400000, new Date(`${points[points.length - 1].date}T00:00:00Z`).valueOf());

    let bestIdx = 0;
    let bestDist = Infinity;
    points.forEach((p, idx) => {
      const ts = new Date(`${p.date}T00:00:00Z`).valueOf();
      const px = padL + ((ts - minTs) / (maxTs - minTs)) * plotW;
      const d = Math.abs(px - mouseX);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
      }
    });

    hoverPointIndex = bestIdx;
    const chosen = points[bestIdx];
    if (starReadoutEl) {
      starReadoutEl.textContent = chosen.label
        ? `${chosen.date} · 累计 ${chosen.total} ★（节点：${chosen.label}）`
        : `${chosen.date} · 累计 ${chosen.total} ★`;
    }
    repoListEl?.querySelectorAll<HTMLElement>('.gh-repo-item').forEach((item) => {
      item.classList.toggle('is-highlighted', Boolean(chosen.label && item.dataset.repoName === chosen.label));
    });
    renderStarChart();
  });

  starCanvas?.addEventListener('mouseleave', () => {
    repoListEl?.querySelectorAll('.gh-repo-item').forEach((item) => item.classList.remove('is-highlighted'));
    highlightRepoInChart(null);
  });

  function renderRepoList(repos: GitHubRepo[]) {
    if (!repoListEl) return;
    repoListEl.replaceChildren();
    if (!repos.length) {
      const li = document.createElement('li');
      li.className = 'gh-repo-empty';
      const link = document.createElement('a');
      link.className = 'text-link';
      link.href = `https://github.com/${encodeURIComponent(state.config.username)}?tab=repositories`;
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = `前往 GitHub @${state.config.username} 查看仓库 ↗`;
      li.append('暂未能拉取 GitHub 列表（可能触发匿名请求频率限制），可稍后刷新或 ', link);
      repoListEl.append(li);
      return;
    }

    for (const repo of repos) {
      const li = document.createElement('li');
      li.className = 'gh-repo-item';
      li.dataset.repoName = repo.name;

      const top = document.createElement('div');
      top.className = 'gh-repo-top';

      const nameWrap = document.createElement('div');
      nameWrap.className = 'gh-repo-name';
      const a = document.createElement('a');
      a.href = repo.url;
      a.target = '_blank';
      a.rel = 'noreferrer';
      a.setAttribute('translate', 'no');
      a.textContent = repo.name;
      nameWrap.append(a);

      if (repo.featured) {
        const pin = document.createElement('span');
        pin.className = 'gh-repo-pin';
        pin.textContent = '置顶';
        nameWrap.append(pin);
      }
      if (repo.language) {
        const lang = document.createElement('span');
        lang.className = 'gh-repo-lang';
        lang.setAttribute('translate', 'no');
        lang.textContent = repo.language;
        nameWrap.append(lang);
      }

      const nums = document.createElement('div');
      nums.className = 'gh-repo-nums';
      const sSpan = document.createElement('span');
      sSpan.textContent = `★ ${repo.stars}`;
      const fSpan = document.createElement('span');
      fSpan.textContent = `Fork ${repo.forks}`;
      nums.append(sSpan, fSpan);

      if (repo.homepage) {
        const home = document.createElement('a');
        home.className = 'text-link';
        home.href = repo.homepage;
        home.target = '_blank';
        home.rel = 'noreferrer';
        home.textContent = '主页 ↗';
        nums.append(home);
      }

      top.append(nameWrap, nums);
      const updatedLabel = repo.pushedAt ? repo.pushedAt.slice(0, 7).replace('-', '.') : '';
      const fallbackDesc = [repo.language, updatedLabel ? `最近更新于 ${updatedLabel}` : ''].filter(Boolean).join(' · ') || '公开代码仓库';
      const desc = document.createElement('p');
      desc.className = 'gh-repo-desc';
      desc.textContent = repo.description || fallbackDesc;

      li.append(top, desc);
      repoListEl.append(li);
    }
  }

  function applyStarHistory(history: GitHubStarHistory) {
    state.starHistory = history;
    if (statRepos) statRepos.textContent = String(history.repoCount);
    if (statStars) statStars.textContent = String(history.totalStars);
    if (statForks) statForks.textContent = String(history.totalForks);
    if (starModeEl) starModeEl.textContent = history.mode === 'exact' ? '按日点星记录' : '按仓库累计轨迹';
    if (starReadoutEl) starReadoutEl.textContent = `当前累计 ${history.totalStars} 颗星 · 悬停仓库可定位对应节点`;
    renderStarChart();
  }

  async function syncAll(force = false) {
    if (refreshBtn) refreshBtn.disabled = true;
    if (syncNoteEl) syncNoteEl.textContent = '正在同步实时数据…';

    try {
      const [repos, contrib] = await Promise.all([
        fetchLiveRepos(state.config, force).catch(() => state.repos),
        fetchLiveContributions(force).catch(() => null),
      ]);

      if (repos?.length) {
        state.repos = repos;
        renderRepoList(repos);
        if (syncNoteEl) syncNoteEl.textContent = `共 ${repos.length} 个仓库 · 实时同步`;
        const starHist = await fetchLiveStarHistory(repos, force).catch(() => buildMilestoneStarHistory(repos));
        if (starHist) applyStarHistory(starHist);
      } else if (syncNoteEl) {
        syncNoteEl.textContent = state.repos.length ? `共 ${state.repos.length} 个仓库` : '暂时无法连上 GitHub';
      }

      if (contrib?.days?.length) {
        state.contributions = contrib;
        renderHeatmap(contrib.total, contrib.days);
      }
    } finally {
      if (refreshBtn) refreshBtn.disabled = false;
    }
  }

  renderStarChart();
  if (typeof ResizeObserver !== 'undefined' && starCanvas?.parentElement) {
    new ResizeObserver(() => renderStarChart()).observe(starCanvas.parentElement);
  }
  window.addEventListener('rippleshe:timechange', () => renderStarChart());
  refreshBtn?.addEventListener('click', () => { void syncAll(true); });
  void syncAll(false);
}
