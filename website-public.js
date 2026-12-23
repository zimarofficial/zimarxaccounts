import { getWebsiteItems, getWebsiteAnnouncements, safePosterImage, defaultSchedule } from "./website-content.js?v=announcements-1";

function textElement(tag, className, value) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}

function replaceSchedule(items) {
  const grid = document.querySelector("#classes2 .time-grid");
  grid.replaceChildren();
  if (!items.length) grid.append(textElement("p", "", "Class times will be announced here."));
  for (const item of items) {
    const card = textElement("div", "time-card", "");
    card.append(textElement("div", "time-name", item.title), textElement("div", "time-day", item.day),
      textElement("div", "time-slot", item.time));
    if (item.note) card.append(textElement("p", "time-note", item.note));
    grid.append(card);
  }
}

function replaceSlides(schedule, posters) {
  const list = document.querySelector(".class-slides");
  const scheduleSlides = schedule === null ? [...list.children] : schedule.map(item => {
    const slide = textElement("li", "class-slide", "");
    if (item.note) slide.append(textElement("p", "poster-kicker", item.note));
    slide.append(textElement("h2", "", item.title), textElement("p", "poster-day", item.day),
      textElement("p", "poster-time", item.time));
    return slide;
  });
  const posterSlides = posters.filter(item => safePosterImage(item.image)).map(item => {
    const slide = textElement("li", "class-slide uploaded-poster", "");
    const image = new Image();
    image.src = item.image;
    image.alt = "";
    slide.append(image, textElement("h2", "", item.title));
    return slide;
  });

  list.replaceChildren(...posterSlides, ...scheduleSlides);
  list.dispatchEvent(new Event("class-slides-updated"));
}

function replaceMotivationVideos(items) {
  const section = document.getElementById("motivation");
  const grid = document.getElementById("motivation-grid");
  grid.replaceChildren();

  for (const item of items) {
    const card = textElement("article", "vid-card", "");
    const video = textElement("div", "vid-thumb", "");
    const play = textElement("button", "motivation-play", "▶ Play video");
    play.type = "button";
    play.setAttribute("aria-label", "Play " + item.title);
    play.addEventListener("click", () => {
      const iframe = document.createElement("iframe");
      iframe.src = "https://www.youtube-nocookie.com/embed/" + item.videoId + "?autoplay=1&playsinline=1&rel=0";
      iframe.title = item.title;
      iframe.allow = "autoplay; encrypted-media; picture-in-picture";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      video.replaceChildren(iframe);
      iframe.focus();
    });
    video.append(play);
    const info = textElement("div", "vid-info", "");
    info.append(textElement("h3", "vid-title", item.title), textElement("p", "motivation-caption", item.caption));
    card.append(video, info);
    grid.append(card);
  }
  section.hidden = !items.length;
}

const batchesOf = items => [...new Set(items.map(item => item.batch))].sort((a, b) => Number(b) - Number(a));

function resultCard(item, preview) {
  const card = textElement("article", "ach-card", "");
  card.append(textElement(preview ? "h3" : "h4", "ach-name", item.title),
    textElement("p", "ach-result", "Result: " + item.grade));
  const details = [
    ...(preview ? [["Batch", item.batch]] : []),
    ["Z-Score", item.score],
    ["District Rank", item.rank && "#" + item.rank],
    ["District", item.district],
  ];
  for (const [label, value] of details) {
    if (!value) continue;
    const row = textElement("div", "ach-row", "");
    row.append(textElement("span", "label", label), textElement("span", "val", value));
    card.append(row);
  }
  return card;
}

function feedbackCard(item) {
  const card = textElement("article", "fb-card", "");
  const stars = textElement("p", "fb-stars", "★".repeat(Number(item.stars)));
  stars.setAttribute("role", "img");
  stars.setAttribute("aria-label", item.stars + " out of 5 stars");
  const attribution = textElement("div", "fb-footer", "");
  attribution.append(textElement("span", "fb-name", item.title),
    textElement("span", "fb-batch", item.batch + " Batch"));
  card.append(stars, textElement("blockquote", "fb-comment", item.comment), attribution);
  return card;
}

function renderStudentEntries(root, panel, items) {
  const results = panel === "results";
  const renderCard = results ? resultCard : feedbackCard;
  const listClass = results ? "ach-grid" : "fb-grid";
  const byRank = (a, b) => (Number(a.rank) || Infinity) - (Number(b.rank) || Infinity);
  const batches = batchesOf(items);
  const grouped = new Map(batches.map(batch => [batch, []]));
  for (const item of items) grouped.get(item.batch).push(item);
  if (results) for (const group of grouped.values()) group.sort(byRank);

  root.replaceChildren();
  if (!items.length) {
    root.append(textElement("p", "", (results ? "Results" : "Student feedback") + " will be published here."));
    return;
  }

  const limit = Number(root.dataset.previewLimit);
  if (limit > 0) {
    const grid = textElement("div", listClass, "");
    const featured = batches.flatMap(batch => grouped.get(batch)).slice(0, limit);
    grid.append(...featured.map(item => renderCard(item, true)));
    root.append(grid);
    return;
  }

  const filter = document.getElementById(panel + "-batch-filter");
  function showBatch(batch) {
    const sections = (batch ? [batch] : batches).map(year => {
      const section = textElement("section", "results-batch", "");
      const entries = grouped.get(year);
      const grid = textElement("div", listClass, "");
      grid.append(...entries.map(item => renderCard(item, false)));
      section.append(textElement("h2", "student-batch-heading", year + " Batch"), grid);
      return section;
    });
    root.replaceChildren(...sections);
  }
  if (filter) {
    filter.replaceChildren(new Option("All batches", ""),
      ...batches.map(batch => new Option(batch + " Batch", batch)));
    filter.disabled = false;
    filter.addEventListener("change", () => showBatch(filter.value));
  }
  showBatch("");
}

function loadStudentEntries(panel) {
  const root = document.getElementById(panel === "results" ? "results-grid" : "fb-grid");
  if (!root) return;
  void getWebsiteItems(panel).then(items => renderStudentEntries(root, panel, items)).catch(() => {
    root.textContent = (panel === "results" ? "Results" : "Feedback") + " could not load. Refresh the page to try again.";
  });
}

async function updateClassSchedule() {
  const [schedule, posters] = await Promise.all([
    getWebsiteItems("schedule").catch(() => null),
    getWebsiteAnnouncements().catch(() => getWebsiteItems("posters").catch(() => null))
  ]);
  if (schedule) replaceSchedule(schedule);
  if (posters?.length || schedule) replaceSlides(schedule, (posters ?? []).filter(item => item.image).slice(0, 5));
}

loadStudentEntries("results");
loadStudentEntries("feedback");
if (document.querySelector("#classes2 .time-grid")) void updateClassSchedule();

if (document.getElementById("motivation-grid")) {
  void getWebsiteItems("motivation").then(replaceMotivationVideos).catch(() => {});
}

async function showAnnouncements(list) {
  const status = document.getElementById("public-announcements-status");
  const schedule = document.getElementById("public-announcements-schedule");
  const [posts, times] = await Promise.allSettled([getWebsiteAnnouncements(), getWebsiteItems("schedule")]);
  if (posts.status === "fulfilled") {
    status.textContent = posts.value.length ? "" : "No announcements have been posted yet.";
    for (const item of posts.value) {
      const card = textElement("article", "public-announcement", "");
      card.append(textElement("h2", "", item.title));
      if (safePosterImage(item.image)) {
        const link = document.createElement("a");
        link.href = item.image;
        link.download = "class-poster.jpg";
        link.setAttribute("aria-label", "Download poster for " + item.title);
        const image = new Image();
        image.src = item.image;
        image.alt = "Class poster for " + item.title;
        image.loading = "lazy";
        link.append(image);
        card.append(link);
      }
      if (item.note) card.append(textElement("p", "announcement-note", item.note));
      list.append(card);
    }
  } else {
    status.textContent = "Announcements could not load. Refresh the page to try again.";
  }
  const classes = times.status === "fulfilled" ? (times.value ?? defaultSchedule) : [];
  for (const item of classes) {
    const card = textElement("article", "public-announcement", "");
    card.append(textElement("h3", "", item.title), textElement("p", "", item.day + " · " + item.time));
    if (item.note) card.append(textElement("p", "", item.note));
    schedule.append(card);
  }
  document.getElementById("public-timetable").hidden = !classes.length;
}

const publicAnnouncements = document.getElementById("public-announcements");
if (publicAnnouncements) void showAnnouncements(publicAnnouncements);
