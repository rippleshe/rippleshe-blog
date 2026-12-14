type ThemeMode = 'auto' | 'blossom' | 'poster' | 'night';

interface GardenIndexItem {
  href: string;
  title: string;
  kind: string;
  category: string;
  date: string;
  tags: string[];
  body: string;
}

interface QuoteItem {
  text: string;
  source: string;
  href: string;
}

interface PhotoRef {
  id: string;
  title: string;
}

interface RoomItem {
  href: string;
  title: string;
  meta: string;
  keywords: string;
  external?: boolean;
}

declare global {
  interface Window {
    __ripplesheTheme?: {
      getMode?: () => ThemeMode;
      setMode?: (mode: ThemeMode) => void;
    };
  }
}

const ROOMS: RoomItem[] = [
  { href: '/', title: '首页 · 桃花坪手账扉页', meta: '扉页', keywords: 'home index 首页 佘硕 桃花坪' },
  { href: '/garden/', title: '《美与浪漫集》全部文章', meta: '文章 · 45 篇', keywords: 'garden articles poems 诗 散文 书信 文章' },
  { href: '/collection/', title: '胶片与影像明信片时间线', meta: '影像', keywords: 'collection photos timeline 照片 摄影 底片 明信片' },
  { href: '/#github', title: 'GitHub 小专栏 · 星标与热力图', meta: '开源', keywords: 'github repos stars calendar 绿点 仓库' },
  { href: '/guestbook/', title: '聊聊 · 熟人近况与留言区', meta: '频道', keywords: 'guestbook chat 聊天 留言 熟人' },
  { href: '/books/美与浪漫集.pdf', title: '下载《美与浪漫集》整本排版 PDF', meta: 'PDF', keywords: 'pdf book 下载 美与浪漫集', external: true },
];

function parseJsonAttr<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

function buildSnippet(body: string, keyword: string): string {
  if (!body) return '';
  const idx = body.toLowerCase().indexOf(keyword);
  if (idx < 0) return body.slice(0, 56) + (body.length > 56 ? '…' : '');
  const start = Math.max(0, idx - 18);
  const end = Math.min(body.length, start + 64);
  return `${start > 0 ? '…' : ''}${body.slice(start, end)}${end < body.length ? '…' : ''}`;
}

export function initCompass() {
  const dialog = document.getElementById('compass-dialog') as HTMLDialogElement | null;
  if (!dialog || dialog.dataset.compassBound === 'true') return;
  dialog.dataset.compassBound = 'true';

  const openBtn = document.getElementById('compass-open-btn');
  const closeBtn = document.getElementById('compass-close-btn');
  const queryInput = document.getElementById('compass-query') as HTMLInputElement | null;
  const resultsEl = document.getElementById('compass-results') as HTMLUListElement | null;
  const groupLabelEl = document.getElementById('compass-group-label');
  const emptyEl = document.getElementById('compass-empty') as HTMLParagraphElement | null;
  const quoteLink = document.getElementById('compass-quote-link') as HTMLAnchorElement | null;
  const quoteText = document.getElementById('compass-quote-text');
  const quoteSource = document.getElementById('compass-quote-source');
  const nextQuoteBtn = document.getElementById('compass-quote-next');
  const randomPostBtn = document.getElementById('compass-random-post') as HTMLButtonElement | null;
  const randomPhotoBtn = document.getElementById('compass-random-photo') as HTMLButtonElement | null;
  const themeButtons = Array.from(dialog.querySelectorAll<HTMLButtonElement>('[data-compass-theme]'));

  const photos = parseJsonAttr<PhotoRef[]>(dialog.dataset.photos, []);
  const quotes = parseJsonAttr<QuoteItem[]>(dialog.dataset.quotes, []);

  let articleCache: GardenIndexItem[] | null = null;
  let articlePromise: Promise<GardenIndexItem[]> | null = null;
  let quoteIndex = 0;
  let activeIndex = 0;

  async function loadArticles(): Promise<GardenIndexItem[]> {
    if (articleCache) return articleCache;
    if (!articlePromise) {
      articlePromise = fetch('/garden-index.json')
        .then((res) => (res.ok ? (res.json() as Promise<GardenIndexItem[]>) : []))
        .catch(() => [])
        .then((items) => {
          articleCache = Array.isArray(items) ? items : [];
          return articleCache;
        });
    }
    return articlePromise;
  }

  function syncThemes() {
    const current = window.__ripplesheTheme?.getMode?.() || 'auto';
    themeButtons.forEach((btn) => {
      btn.setAttribute('aria-pressed', btn.dataset.compassTheme === current ? 'true' : 'false');
    });
  }

  function renderQuote(index: number) {
    if (!quotes.length || !quoteLink || !quoteText || !quoteSource) return;
    quoteIndex = ((index % quotes.length) + quotes.length) % quotes.length;
    const item = quotes[quoteIndex];
    quoteLink.href = item.href;
    quoteText.textContent = `“${item.text}”`;
    quoteSource.textContent = item.source;
  }

  function setActiveResult(nextIndex: number) {
    if (!resultsEl) return;
    const items = Array.from(resultsEl.querySelectorAll<HTMLAnchorElement>('.compass-result'));
    if (!items.length) {
      activeIndex = -1;
      return;
    }
    activeIndex = ((nextIndex % items.length) + items.length) % items.length;
    items.forEach((el, idx) => {
      el.dataset.active = idx === activeIndex ? 'true' : 'false';
    });
  }

  function createResultRow(item: { href: string; title: string; meta: string; snippet?: string; external?: boolean }) {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'compass-result';
    a.href = item.href;
    if (item.external) {
      a.target = '_blank';
      a.rel = 'noreferrer';
    }
    const left = document.createElement('div');
    const title = document.createElement('span');
    title.className = 'compass-result-title';
    title.textContent = item.title;
    left.append(title);

    if (item.snippet) {
      const snippet = document.createElement('span');
      snippet.className = 'compass-result-snippet';
      snippet.textContent = item.snippet;
      left.append(snippet);
    }

    const meta = document.createElement('span');
    meta.className = 'compass-result-meta';
    meta.textContent = item.meta;

    a.append(left, meta);
    a.addEventListener('click', () => {
      if (!item.external) dialog?.close();
    });
    li.append(a);
    return li;
  }

  async function renderResults() {
    if (!resultsEl || !queryInput) return;
    const raw = queryInput.value.trim();
    const keyword = raw.toLowerCase();

    if (!keyword) {
      if (groupLabelEl) groupLabelEl.textContent = '栏目直达';
      if (emptyEl) emptyEl.hidden = true;
      resultsEl.replaceChildren(...ROOMS.map((room) => createResultRow(room)));
      setActiveResult(0);
      return;
    }

    const matchingRooms = ROOMS.filter((room) =>
      `${room.title} ${room.meta} ${room.keywords}`.toLowerCase().includes(keyword),
    );

    if (!articleCache) {
      resultsEl.replaceChildren(...matchingRooms.map((room) => createResultRow(room)));
      await loadArticles();
      if (queryInput.value.trim().toLowerCase() !== keyword) return;
    }

    const articles = articleCache ?? [];
    const matchingArticles = articles
      .filter((entry) =>
        `${entry.title} ${entry.category} ${entry.tags.join(' ')} ${entry.body}`
          .toLowerCase()
          .includes(keyword),
      )
      .slice(0, 8)
      .map((entry) => ({
        href: entry.href,
        title: entry.title,
        meta: `${entry.kind || entry.category} · ${entry.date}`,
        snippet: buildSnippet(entry.body, keyword),
      }));

    const combined = [...matchingRooms, ...matchingArticles];
    if (groupLabelEl) {
      groupLabelEl.textContent = combined.length
        ? `匹配结果（${combined.length}）`
        : '检索结果';
    }
    if (emptyEl) emptyEl.hidden = combined.length > 0;
    resultsEl.replaceChildren(...combined.map((item) => createResultRow(item)));
    setActiveResult(0);
  }

  function openCompass() {
    if (dialog?.open || document.querySelector('dialog[open]')) return;
    syncThemes();
    if (quotes.length) {
      renderQuote(Math.floor(Math.random() * quotes.length));
    }
    if (queryInput) queryInput.value = '';
    void renderResults();
    void loadArticles();
    dialog?.showModal();
    document.body.classList.add('dialog-open');
    setTimeout(() => queryInput?.focus(), 30);
  }

  function closeCompass() {
    if (dialog?.open) dialog.close();
  }

  openBtn?.addEventListener('click', openCompass);
  closeBtn?.addEventListener('click', closeCompass);

  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) closeCompass();
  });

  dialog.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
  });

  queryInput?.addEventListener('input', () => {
    void renderResults();
  });

  queryInput?.addEventListener('keydown', (event) => {
    if (!resultsEl) return;
    const links = Array.from(resultsEl.querySelectorAll<HTMLAnchorElement>('.compass-result'));
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveResult(activeIndex + 1);
      links[activeIndex]?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveResult(activeIndex - 1);
      links[activeIndex]?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Enter' && links.length) {
      event.preventDefault();
      const target = links[Math.max(0, activeIndex)] || links[0];
      target?.click();
    }
  });

  nextQuoteBtn?.addEventListener('click', () => {
    renderQuote(quoteIndex + 1);
  });

  randomPostBtn?.addEventListener('click', async () => {
    const articles = await loadArticles();
    if (!articles.length) {
      closeCompass();
      window.location.href = '/garden/';
      return;
    }
    const candidates = articles.filter((item) => item.href !== window.location.pathname);
    const pool = candidates.length ? candidates : articles;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    closeCompass();
    window.location.href = picked.href;
  });

  randomPhotoBtn?.addEventListener('click', () => {
    if (!photos.length) {
      closeCompass();
      window.location.href = '/collection/';
      return;
    }
    const picked = photos[Math.floor(Math.random() * photos.length)];
    closeCompass();
    window.location.href = `/collection/?frame=${encodeURIComponent(picked.id)}`;
  });

  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.compassTheme as ThemeMode | undefined;
      if (!mode) return;
      window.__ripplesheTheme?.setMode?.(mode);
      syncThemes();
    });
  });

  window.addEventListener('rippleshe:timechange', syncThemes);

  document.addEventListener('keydown', (event) => {
    if (isEditableElement(event.target)) return;
    const isSlash = event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey;
    const isCmdK = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
    if (!isSlash && !isCmdK) return;
    event.preventDefault();
    if (dialog?.open) closeCompass();
    else openCompass();
  });
}

initCompass();
