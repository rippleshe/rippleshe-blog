interface GardenIndexItem {
  href: string;
  title: string;
  kind: string;
  category: string;
  date: string;
  tags: string[];
  body: string;
}

/** Clean archive filtering, full-text search, and desktop margin photo echo on /garden/. */
export function mountGardenArchive() {
  const items = Array.from(document.querySelectorAll<HTMLElement>('.entry-item[data-href]'));
  const yearGroups = Array.from(document.querySelectorAll<HTMLElement>('[data-year-group]'));
  const groupButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-group-tab]'));
  const viewButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-view-tab]'));
  const tagButtons = Array.from(document.querySelectorAll<HTMLElement>('[data-garden-tag]'));
  const searchInput = document.getElementById('garden-search-input');
  const statusBox = document.getElementById('garden-filter-status');
  const statusLabel = document.getElementById('filter-status-label');
  const statusCount = document.getElementById('filter-status-count');
  const emptyBox = document.getElementById('garden-empty');
  const emptyMsg = document.getElementById('garden-empty-msg');
  const resetBtns = [
    document.getElementById('garden-reset-btn'),
    document.getElementById('garden-empty-reset'),
  ].filter((el): el is HTMLElement => el instanceof HTMLElement);

  // Desktop hover marginalia preview elements
  const echoBox = document.getElementById('garden-margin-echo');
  const echoImg = document.getElementById('echo-preview-img') as HTMLImageElement | null;
  const echoKind = document.getElementById('echo-preview-kind');
  const echoTitle = document.getElementById('echo-preview-title');
  const echoMeta = document.getElementById('echo-preview-meta');
  const echoLink = document.getElementById('echo-preview-link') as HTMLAnchorElement | null;

  const params = new URL(location.href).searchParams;
  let activeGroup = params.get('group') || 'all';
  if (!['all', '平时随写', '美与浪漫集'].includes(activeGroup)) activeGroup = 'all';
  let activeView = params.get('view') || 'all';
  if (!['all', 'poetry', 'essay', 'letter'].includes(activeView)) activeView = 'all';
  let activeTag = params.get('tag') || '';
  let activeQuery = params.get('q') || '';
  let searchIndexMap: Map<string, GardenIndexItem> | null = null;
  let indexLoading: Promise<Map<string, GardenIndexItem>> | null = null;

  const normalize = (v: string) => String(v || '').normalize('NFKC').toLocaleLowerCase('zh-CN').trim();

  async function ensureIndex() {
    if (searchIndexMap) return searchIndexMap;
    if (!indexLoading) {
      indexLoading = fetch('/garden-index.json')
        .then((r) => (r.ok ? (r.json() as Promise<GardenIndexItem[]>) : []))
        .then((arr) => {
          searchIndexMap = new Map(arr.map((entry) => [entry.href, entry]));
          return searchIndexMap;
        })
        .catch(() => {
          searchIndexMap = new Map();
          return searchIndexMap;
        });
    }
    return indexLoading;
  }

  function snippetFor(body: string, terms: string[]) {
    if (!body || !terms.length) return '';
    const lower = normalize(body);
    const first = terms[0];
    const at = lower.indexOf(first);
    if (at < 0) return '';
    const start = Math.max(0, at - 26);
    const end = Math.min(body.length, at + first.length + 46);
    return `${start > 0 ? '…' : ''}${body.slice(start, end).trim()}${end < body.length ? '…' : ''}`;
  }

  function renderHighlighted(container: Element, text: string, terms: string[]) {
    container.textContent = '';
    if (!text || !terms.length) return;
    const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const regex = new RegExp(`(${escaped})`, 'gi');
    for (const part of text.split(regex)) {
      if (!part) continue;
      if (terms.some((t) => t.toLowerCase() === part.toLowerCase())) {
        const mark = document.createElement('mark');
        mark.textContent = part;
        container.append(mark);
      } else {
        container.append(document.createTextNode(part));
      }
    }
  }

  function updateMarginEcho(row: HTMLElement | null) {
    if (!echoBox || !echoImg) return;
    const target = row && row.dataset.echoThumb ? row : items.find((item) => !item.hidden && item.dataset.echoThumb) || items.find((item) => item.dataset.echoThumb);
    if (!target || !target.dataset.echoThumb) return;

    echoImg.src = target.dataset.echoThumb;
    echoImg.alt = target.dataset.echoTitle || '';
    if (echoKind) echoKind.textContent = target.dataset.echoKind || '影像边注';
    if (echoTitle) echoTitle.textContent = target.dataset.echoTitle || '';
    if (echoMeta) echoMeta.textContent = `${target.dataset.title || ''} · ${target.dataset.echoDate || ''}`;
    if (echoLink) echoLink.href = target.dataset.echoId ? `/collection/?frame=${encodeURIComponent(target.dataset.echoId)}` : '/collection/';
  }

  items.forEach((item) => {
    item.addEventListener('mouseenter', () => updateMarginEcho(item));
    item.addEventListener('focusin', () => updateMarginEcho(item));
  });

  async function applyFilters(updateUrl = true) {
    const terms = normalize(activeQuery).split(/\s+/).filter(Boolean);
    if (terms.length > 0 && !searchIndexMap) {
      await ensureIndex();
    }

    document.body.dataset.gardenView = activeView;

    let count = 0;
    for (const item of items) {
      const href = item.getAttribute('data-href') || '';
      const grp = item.getAttribute('data-group') || '';
      const cat = item.getAttribute('data-category') || '';
      let rowTags: string[] = [];
      try { rowTags = JSON.parse(item.getAttribute('data-tags') || '[]'); } catch {}

      const matchGroup = activeGroup === 'all' || grp === activeGroup;
      const matchView = activeView === 'all' || cat === activeView;
      const matchTag = !activeTag || rowTags.includes(activeTag);
      let matchSearch = true;
      let snippet = '';

      if (terms.length > 0) {
        const indexed = searchIndexMap?.get(href);
        const fallbackText = item.textContent || '';
        const haystack = normalize(
          indexed
            ? [indexed.title, indexed.kind, ...(indexed.tags || []), indexed.body].join(' ')
            : fallbackText,
        );
        matchSearch = terms.every((t) => haystack.includes(t));
        if (matchSearch && indexed?.body) {
          snippet = snippetFor(indexed.body, terms);
        }
      }

      const show = matchGroup && matchView && matchTag && matchSearch;
      item.hidden = !show;
      const hitEl = item.querySelector<HTMLElement>('[data-search-hit]');
      if (hitEl) {
        hitEl.hidden = !snippet;
        if (snippet) renderHighlighted(hitEl, snippet, terms);
      }
      if (show) count += 1;
    }

    for (const group of yearGroups) {
      group.hidden = !group.querySelector('.entry-item:not([hidden])');
    }

    if (emptyBox) {
      emptyBox.hidden = count > 0;
      if (emptyMsg) {
        emptyMsg.textContent =
          activeGroup === '平时随写' && count === 0 && !activeQuery && !activeTag && activeView === 'all'
            ? '这一栏还在空着，写完新篇贴进本地写作台就会自动落在这里。'
            : '没有找到符合条件的文章。';
      }
    }

    groupButtons.forEach((btn) => {
      const active = btn.getAttribute('data-group-tab') === activeGroup;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    viewButtons.forEach((btn) => {
      const active = btn.getAttribute('data-view-tab') === activeView;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    tagButtons.forEach((btn) => {
      const active = (btn.getAttribute('data-garden-tag') || '') === activeTag;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    if (statusBox && statusLabel && statusCount) {
      const labels = [
        activeGroup !== 'all' ? activeGroup : '',
        activeView !== 'all' ? (activeView === 'poetry' ? '诗与词' : activeView === 'essay' ? '散文随笔' : '书信小说') : '',
        activeTag ? `#${activeTag}` : '',
        activeQuery ? `“${activeQuery}”` : '',
      ].filter(Boolean);
      statusBox.hidden = labels.length === 0;
      statusLabel.textContent = labels.join(' · ');
      statusCount.textContent = String(count);
    }

    updateMarginEcho(null);

    if (updateUrl) {
      const url = new URL(location.href);
      if (activeGroup !== 'all') url.searchParams.set('group', activeGroup); else url.searchParams.delete('group');
      if (activeView !== 'all') url.searchParams.set('view', activeView); else url.searchParams.delete('view');
      if (activeTag) url.searchParams.set('tag', activeTag); else url.searchParams.delete('tag');
      if (activeQuery) url.searchParams.set('q', activeQuery); else url.searchParams.delete('q');
      history.replaceState(null, '', url);
    }
  }

  groupButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeGroup = btn.getAttribute('data-group-tab') || 'all';
      void applyFilters(true);
    });
  });

  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeView = btn.getAttribute('data-view-tab') || 'all';
      void applyFilters(true);
    });
  });

  tagButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTag = btn.getAttribute('data-garden-tag') || '';
      void applyFilters(true);
    });
  });

  if (searchInput instanceof HTMLInputElement) {
    searchInput.value = activeQuery;
    searchInput.addEventListener('focus', () => { void ensureIndex(); }, { once: true });
    searchInput.addEventListener('input', () => {
      activeQuery = searchInput.value.trim();
      void applyFilters(true);
    });
  }

  resetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeGroup = 'all';
      activeView = 'all';
      activeTag = '';
      activeQuery = '';
      if (searchInput instanceof HTMLInputElement) searchInput.value = '';
      void applyFilters(true);
    });
  });

  void applyFilters(false);
}

mountGardenArchive();
