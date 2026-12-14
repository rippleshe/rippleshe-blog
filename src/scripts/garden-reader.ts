/** Reading progress, bookmark resume, font scale, zen mode, and TOC scrollspy on article pages. */
export function mountGardenReader() {
  const article = document.getElementById('reading-article');
  const prose = document.getElementById('article-prose');
  const bar = document.getElementById('reading-progress-bar');
  if (!article || !prose) return;

  const articleEl = article;
  const proseEl = prose;
  const bmKey = `rippleshe:ratio:${location.pathname}`;
  let ticking = false;

  function currentRatio() {
    const total = Math.max(1, articleEl.offsetHeight - window.innerHeight * 0.5);
    const passed = window.scrollY - articleEl.offsetTop;
    return Math.min(1, Math.max(0, passed / total));
  }

  function updateProgress() {
    const ratio = currentRatio();
    if (bar) bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    try {
      if (ratio > 0.08 && ratio < 0.92) {
        localStorage.setItem(bmKey, ratio.toFixed(3));
      } else if (ratio >= 0.92) {
        localStorage.removeItem(bmKey);
      }
    } catch {}
    ticking = false;
  }

  window.addEventListener('scroll', () => {
    if (!ticking) {
      requestAnimationFrame(updateProgress);
      ticking = true;
    }
  }, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  updateProgress();

  const resumeBtn = document.getElementById('resume-reading-btn');
  const resumePct = document.getElementById('resume-percent');
  try {
    const savedRatio = Number(localStorage.getItem(bmKey) || '0');
    if (savedRatio > 0.08 && savedRatio < 0.92 && resumeBtn && resumePct) {
      resumePct.textContent = `${Math.round(savedRatio * 100)}%`;
      resumeBtn.hidden = false;
      resumeBtn.addEventListener('click', () => {
        const total = Math.max(1, articleEl.offsetHeight - window.innerHeight * 0.5);
        window.scrollTo({ top: articleEl.offsetTop + total * savedRatio, behavior: 'smooth' });
        resumeBtn.hidden = true;
      });
    }
  } catch {}

  const toast = document.getElementById('reading-toast');
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  function showToast(message: string) {
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 2200);
  }

  document.getElementById('copy-article-link')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('已复制文章链接');
    } catch {
      showToast('未能读取剪贴板');
    }
  });

  const scaleBtn = document.getElementById('font-size-toggle');
  const SCALE_KEY = 'rippleshe:fontScale';
  function applyScale(mode: 'large' | 'standard') {
    const isLarge = mode === 'large';
    proseEl.style.setProperty('--font-scale', isLarge ? '1.14' : '1');
    if (scaleBtn) scaleBtn.textContent = isLarge ? '字号：舒展' : '字号：标准';
  }
  try {
    applyScale(localStorage.getItem(SCALE_KEY) === 'large' ? 'large' : 'standard');
  } catch {}
  scaleBtn?.addEventListener('click', () => {
    const current = proseEl.style.getPropertyValue('--font-scale') === '1.14' ? 'large' : 'standard';
    const next = current === 'large' ? 'standard' : 'large';
    applyScale(next);
    try { localStorage.setItem(SCALE_KEY, next); } catch {}
    showToast(next === 'large' ? '已切换至舒展字号' : '已恢复标准字号');
  });

  const zenBtn = document.getElementById('zen-toggle-btn');
  const zenExitPill = document.getElementById('zen-exit-pill');
  function setZen(active: boolean) {
    document.body.classList.toggle('zen-mode', active);
    if (zenBtn) zenBtn.setAttribute('aria-pressed', String(active));
    if (zenExitPill) zenExitPill.hidden = !active;
  }
  zenBtn?.addEventListener('click', () => setZen(!document.body.classList.contains('zen-mode')));
  zenExitPill?.addEventListener('click', () => setZen(false));
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('zen-mode')) {
      setZen(false);
    }
  });

  proseEl.querySelectorAll('pre').forEach((pre) => {
    if (pre.querySelector('.code-copy-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-btn';
    btn.textContent = '复制';
    btn.addEventListener('click', async () => {
      const text = pre.querySelector('code')?.textContent || pre.textContent || '';
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = '已复制';
        setTimeout(() => { btn.textContent = '复制'; }, 1800);
      } catch {}
    });
    pre.appendChild(btn);
  });

  proseEl.querySelectorAll('img').forEach((img) => {
    img.setAttribute('data-lightbox', 'true');
  });

  const tocLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('.reading-toc-sticky a[data-toc-target]'));
  if (tocLinks.length > 0) {
    const targets = tocLinks
      .map((link) => document.getElementById(link.getAttribute('data-toc-target') || ''))
      .filter((el): el is HTMLElement => el instanceof HTMLElement);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            tocLinks.forEach((link) => {
              link.classList.toggle('is-active', link.getAttribute('data-toc-target') === id);
            });
          }
        }
      },
      { rootMargin: '-12% 0px -65% 0px' },
    );
    targets.forEach((el) => observer.observe(el));
  }
}

mountGardenReader();
