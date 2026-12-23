const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

export function setupStudentCardScroll(container, label) {
  const cards = [...container.children];
  if (cards.length < 2) return () => {};

  const nav = document.createElement("div");
  nav.className = "student-card-scroll-controls";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.textContent = "Pause scrolling";
  toggle.hidden = true;
  nav.append(toggle);

  const viewport = document.createElement("div");
  viewport.className = "student-card-scroll";
  viewport.tabIndex = 0;
  viewport.setAttribute("role", "region");
  viewport.setAttribute("aria-label", label);

  const track = document.createElement("div");
  track.className = "student-card-track";
  const group = document.createElement("div");
  group.className = "student-card-group";
  group.append(...cards);
  track.append(group);
  viewport.append(track);
  container.classList.add("student-card-row");
  container.append(nav, viewport);

  let copyCount = 0;
  function update() {
    const width = group.getBoundingClientRect().width;
    const canMove = !reducedMotion.matches && width > 0 && viewport.clientWidth > 0;
    const needed = canMove ? Math.ceil(viewport.clientWidth / width) : 0;

    if (copyCount !== needed) {
      track.querySelectorAll("[data-scroll-copy]").forEach(copy => copy.remove());
      for (let i = 0; i < needed; i++) {
        const copy = group.cloneNode(true);
        copy.dataset.scrollCopy = "";
        copy.inert = true;
        copy.setAttribute("aria-hidden", "true");
        track.append(copy);
      }
      copyCount = needed;
    }
    viewport.style.setProperty("--student-scroll-distance", -width + "px");
    viewport.style.setProperty("--student-scroll-time", Math.max(12, width / 39) + "s");
    viewport.classList.toggle("is-scrolling", canMove);
    toggle.hidden = !canMove;
  }

  toggle.addEventListener("click", () => {
    const paused = viewport.toggleAttribute("data-paused");
    toggle.textContent = paused ? "Resume scrolling" : "Pause scrolling";
  });

  const observer = new ResizeObserver(update);
  observer.observe(viewport);
  observer.observe(group);
  reducedMotion.addEventListener("change", update);
  update();

  return () => {
    observer.disconnect();
    reducedMotion.removeEventListener("change", update);
    container.classList.remove("student-card-row");
  };
}
