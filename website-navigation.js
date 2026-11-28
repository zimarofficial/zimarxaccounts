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

setupScrollAnimations();
setupStudyTicker();
