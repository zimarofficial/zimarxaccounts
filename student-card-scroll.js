const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const dwellMs = 3200;
const slideMs = 780;
const easing = "cubic-bezier(0.22, 0.75, 0.24, 1)";

export function setupStudentCardScroll(container, label) {
  const cards = [...container.children];
  if (cards.length < 2) return () => {};

  const controls = document.createElement("div");
  controls.className = "student-card-scroll-controls";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.textContent = "Pause scrolling";
  toggle.hidden = true;
  controls.append(toggle);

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
  container.append(controls, viewport);

  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  let width = 0;
  let offsets = [];
  let copies = 0;
  let index = 0;
  let timer;
  let sliding = null;
  let enabled = false;
  let paused = false;
  let hovering = false;
  let focusing = false;

  function position(offset) {
    return `translate3d(${-offset}px, 0, 0)`;
  }

  function schedule() {
    clearTimeout(timer);
    if (enabled && !sliding && !paused && !hovering && !focusing && !document.hidden) {
      timer = setTimeout(advance, dwellMs);
    }
  }

  function advance() {
    const next = index + 1;
    const out = next === cards.length;
    const to = out ? width : offsets[next];
    const animation = track.animate(
      [{ transform: position(offsets[index]) }, { transform: position(to) }],
      { duration: slideMs, easing, fill: "forwards" },
    );
    sliding = animation;
    animation.finished.then(() => {
      if (sliding !== animation) return;
      index = out ? 0 : next;
      track.style.transform = position(offsets[index]);
      sliding = null;
      animation.cancel();
      schedule();
    }, () => {});
  }

  function update() {
    const measuredWidth = group.getBoundingClientRect().width;
    const canMove = !reducedMotion.matches && measuredWidth > 0
      && viewport.clientWidth > 0 && typeof track.animate === "function";
    const needed = canMove ? Math.ceil(viewport.clientWidth / measuredWidth) : 0;
    const firstLeft = cards[0].getBoundingClientRect().left;
    const newOffsets = cards.map(card => Math.round(card.getBoundingClientRect().left - firstLeft));
    if (enabled === canMove && copies === needed && width === measuredWidth
        && newOffsets.every((value, i) => value === offsets[i])) return;

    sliding?.cancel();
    sliding = null;
    width = measuredWidth;
    offsets = newOffsets;
    enabled = canMove;
    track.style.transform = enabled ? position(offsets[index]) : "";
    if (enabled) viewport.scrollLeft = 0;
    if (copies !== needed) {
      track.querySelectorAll("[data-scroll-copy]").forEach(copy => copy.remove());
      for (let i = 0; i < needed; i++) {
        const copy = group.cloneNode(true);
        copy.dataset.scrollCopy = "";
        copy.inert = true;
        copy.setAttribute("aria-hidden", "true");
        track.append(copy);
      }
      copies = needed;
    }
    viewport.classList.toggle("is-scrolling", enabled);
    toggle.hidden = !enabled;
    schedule();
  }

  toggle.addEventListener("click", () => {
    paused = !paused;
    toggle.textContent = paused ? "Resume scrolling" : "Pause scrolling";
    schedule();
  }, options);

  viewport.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") { hovering = true; schedule(); }
  }, options);
  viewport.addEventListener("pointerleave", () => { hovering = false; schedule(); }, options);
  viewport.addEventListener("focusin", () => { focusing = true; schedule(); }, options);
  viewport.addEventListener("focusout", event => {
    focusing = viewport.contains(event.relatedTarget);
    schedule();
  }, options);
  document.addEventListener("visibilitychange", schedule, options);
  reducedMotion.addEventListener("change", update, options);

  const observer = new ResizeObserver(update);
  observer.observe(viewport);
  observer.observe(group);
  update();

  return () => {
    clearTimeout(timer);
    sliding?.cancel();
    sliding = null;
    observer.disconnect();
    listeners.abort();
    container.classList.remove("student-card-row");
  };
}
