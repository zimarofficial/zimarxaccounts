function toggleMenu() {
  const open = document.getElementById('mobileMenu').classList.toggle('open');
  const menuButton = document.querySelector('.hamburger');
  menuButton.setAttribute('aria-expanded', String(open));
  if (open) document.querySelector('.mobile-close').focus();
  else menuButton.focus();
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.getElementById('mobileMenu').classList.contains('open')) toggleMenu();
});

function setupScrollAnimations() {
  if (!('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('entered-view');
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.1 });

  const selector = '.section-title, .fade-up, .time-card, .ach-card, .fb-card';
  const main = document.querySelector('main');
  main.querySelectorAll(selector).forEach(element => observer.observe(element));
  const dynamicSections = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        observer.unobserve(node);
        node.querySelectorAll(selector).forEach(element => observer.unobserve(element));
      }
      for (const node of record.addedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (node.matches(selector)) observer.observe(node);
        node.querySelectorAll(selector).forEach(element => observer.observe(element));
      }
    }
  });
  for (const section of main.querySelectorAll('.time-grid, #results-grid, #fb-grid')) {
    dynamicSections.observe(section, { childList: true, subtree: true });
  }
}

function setupStudyTicker() {
  const ticker = document.querySelector('.study-ticker');
  if (!ticker) return;

  const button = ticker.querySelector('.ticker-toggle');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let paused = false;

  function updateTicker() {
    ticker.classList.toggle('ticker-ready', !reducedMotion.matches);
    ticker.classList.toggle('ticker-paused', paused);
    button.hidden = reducedMotion.matches;
    button.textContent = paused ? 'Play' : 'Pause';
    button.setAttribute('aria-label', (paused ? 'Resume' : 'Pause') + ' scrolling class topics');
  }

  button.addEventListener('click', () => {
    paused = !paused;
    updateTicker();
  });
  reducedMotion.addEventListener('change', updateTicker);
  updateTicker();
}

async function setupHeroGallery() {
  const gallery = document.querySelector('.hero-visual');
  if (!gallery) return;

  const [first, ...extras] = gallery.querySelectorAll('.hero-photos img');
  if (!extras.length) return;

  const decoded = await Promise.allSettled(extras.map(photo => photo.decode()));
  const photos = [first, ...extras.filter((photo, index) => decoded[index].status === 'fulfilled')];
  if (photos.length < 2) return;

  const controls = gallery.querySelector('.hero-photo-controls');
  const count = controls.querySelector('.hero-photo-count');
  const pauseButton = controls.querySelector('[data-photo="pause"]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0;
  let paused = reducedMotion.matches;
  let pointerInside = false;
  let explicitlyPlaying = false;
  let timer;

  function show(index) {
    active = (index + photos.length) % photos.length;
    photos.forEach((photo, position) => {
      photo.classList.toggle('is-current', position === active);
      photo.setAttribute('aria-hidden', String(position !== active));
    });
    count.textContent = (active + 1) + ' / ' + photos.length;
  }

  function updateTimer() {
    clearTimeout(timer);
    const interacting = pointerInside || controls.contains(document.activeElement);
    const rotating = !paused && !document.hidden && (explicitlyPlaying || !interacting);
    gallery.classList.toggle('hero-gallery-playing', !paused && !document.hidden);
    count.setAttribute('aria-live', rotating ? 'off' : 'polite');
    pauseButton.textContent = paused ? 'Play' : 'Pause';
    pauseButton.setAttribute('aria-label', paused ? 'Play photo slideshow' : 'Pause photo slideshow');
    if (rotating) {
      timer = setTimeout(() => {
        show(active + 1);
        updateTimer();
      }, 3000);
    }
  }

  controls.addEventListener('click', event => {
    const action = event.target.closest('button')?.dataset.photo;
    if (!action) return;
    if (action === 'pause') {
      paused = !paused;
      explicitlyPlaying = !paused;
    } else {
      explicitlyPlaying = false;
      show(active + (action === 'next' ? 1 : -1));
    }
    updateTimer();
  });
  controls.addEventListener('focusin', updateTimer);
  controls.addEventListener('focusout', () => setTimeout(updateTimer));
  gallery.addEventListener('pointerenter', event => {
    pointerInside = event.pointerType === 'mouse';
    if (pointerInside) explicitlyPlaying = false;
    updateTimer();
  });
  gallery.addEventListener('pointerleave', () => { pointerInside = false; updateTimer(); });
  document.addEventListener('visibilitychange', updateTimer);
  reducedMotion.addEventListener('change', event => { paused = event.matches; updateTimer(); });

  controls.hidden = false;
  show(0);
  updateTimer();
}

setupScrollAnimations();
setupStudyTicker();
void setupHeroGallery();
