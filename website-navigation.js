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

  document.querySelectorAll('main .section-title, main .fade-up').forEach(element => observer.observe(element));
}

setupScrollAnimations();
