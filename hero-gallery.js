const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

for (const gallery of document.querySelectorAll(".hero-photos,.login-photos")) {
  const images = [...gallery.querySelectorAll("img")];
  if (!images.length) continue;

  const visual = gallery.closest(".hero-visual,.login-visual");
  const playingClass = gallery.matches(".hero-photos") ? "hero-gallery-playing" : "is-playing";
  let photos = images;
  let active = 0;
  let timer;

  function show() {
    for (const image of images) {
      const selected = image === photos[active];
      image.classList.toggle("is-current", selected);
      image.setAttribute("aria-hidden", String(!selected));
    }
  }

  function schedule() {
    clearTimeout(timer);
    const playing = !reducedMotion.matches && !document.hidden;
    visual?.classList.toggle(playingClass, playing);
    // Orbit motion also runs when only one photo is selected.
    if (!playing || photos.length < 2) return;
    timer = setTimeout(() => {
      active = (active + 1) % photos.length;
      show();
      schedule();
    }, 3000);
  }

  function refresh() {
    const uploaded = images.filter(image => image.hasAttribute("data-custom-hero"));
    photos = uploaded.length ? uploaded : images;
    active = 0;
    show();
    schedule();
  }

  gallery.addEventListener("branding-photos-ready", refresh);
  reducedMotion.addEventListener("change", schedule);
  document.addEventListener("visibilitychange", schedule);
  refresh();
}
