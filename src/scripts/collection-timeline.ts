/** Interactive horizontal timeline track and view toggle on /collection/. */
export function mountCollectionTimeline() {
  const modeBtns = Array.from(document.querySelectorAll<HTMLElement>('[data-photo-mode]'));
  const tlView = document.getElementById('photo-timeline-view');
  const gridView = document.getElementById('photo-grid-view');
  const track = document.getElementById('timeline-track');
  const cards = Array.from(document.querySelectorAll<HTMLElement>('[data-tl-card]'));
  const ticks = Array.from(document.querySelectorAll<HTMLElement>('[data-tick-idx]'));
  const rulerIndex = document.getElementById('ruler-index');
  const rulerTitle = document.getElementById('ruler-title');
  const rulerDate = document.getElementById('ruler-date');
  const prevBtn = document.getElementById('tl-prev-btn');
  const nextBtn = document.getElementById('tl-next-btn');

  let currentIdx = 0;

  function setMode(mode: string) {
    const isGrid = mode === 'grid';
    if (tlView) tlView.hidden = isGrid;
    if (gridView) gridView.hidden = !isGrid;
    modeBtns.forEach((b) => {
      const active = b.getAttribute('data-photo-mode') === mode;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }

  modeBtns.forEach((b) => {
    b.addEventListener('click', () => setMode(b.getAttribute('data-photo-mode') || 'timeline'));
  });

  function setActive(idx: number) {
    if (idx < 0 || idx >= cards.length) return;
    currentIdx = idx;
    cards.forEach((c, i) => c.classList.toggle('is-current', i === idx));
    ticks.forEach((t, i) => t.classList.toggle('is-active', i === idx));
    const card = cards[idx];
    if (rulerIndex) rulerIndex.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(cards.length).padStart(2, '0')}`;
    if (rulerTitle) rulerTitle.textContent = card.getAttribute('data-title') || '';
    if (rulerDate) rulerDate.textContent = card.getAttribute('data-date') || '';
  }

  function scrollToCard(idx: number) {
    if (!track || idx < 0 || idx >= cards.length) return;
    setActive(idx);
    const card = cards[idx];
    const targetLeft = card.offsetLeft - Math.max(0, (track.clientWidth - card.clientWidth) / 2);
    track.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
  }

  ticks.forEach((t) => {
    t.addEventListener('click', () => {
      scrollToCard(Number(t.getAttribute('data-tick-idx')));
    });
  });

  prevBtn?.addEventListener('click', () => scrollToCard(Math.max(0, currentIdx - 1)));
  nextBtn?.addEventListener('click', () => scrollToCard(Math.min(cards.length - 1, currentIdx + 1)));

  if (track && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        if (window.innerWidth <= 760) return;
        let best: IntersectionObserverEntry | null = null;
        for (const entry of entries) {
          if (entry.isIntersecting && (!best || entry.intersectionRatio > best.intersectionRatio)) {
            best = entry;
          }
        }
        if (best) {
          const idx = Number(best.target.getAttribute('data-tl-card'));
          if (Number.isFinite(idx)) setActive(idx);
        }
      },
      { root: track, threshold: [0.45, 0.7] },
    );
    cards.forEach((c) => io.observe(c));
  }

  if (track) {
    let down = false;
    let moved = false;
    let startX = 0;
    let startScroll = 0;

    track.addEventListener('pointerdown', (e) => {
      if (window.innerWidth <= 760 || e.button !== 0) return;
      down = true;
      moved = false;
      startX = e.clientX;
      startScroll = track.scrollLeft;
      track.classList.add('is-grabbing');
    });

    window.addEventListener('pointermove', (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) moved = true;
      track.scrollLeft = startScroll - dx;
    });

    window.addEventListener('pointerup', () => {
      if (!down) return;
      down = false;
      track.classList.remove('is-grabbing');
    });

    track.addEventListener(
      'click',
      (e) => {
        if (moved) {
          e.preventDefault();
          e.stopPropagation();
          moved = false;
        }
      },
      true,
    );
  }

  document.getElementById('start-slideshow-btn')?.addEventListener('click', () => {
    const selector = gridView && !gridView.hidden
      ? '[data-lightbox-group="collection-grid"]'
      : '[data-lightbox-group="collection"]';
    const first = document.querySelector(selector);
    if (first instanceof HTMLElement) first.click();
  });
}

mountCollectionTimeline();
