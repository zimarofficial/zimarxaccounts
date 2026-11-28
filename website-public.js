import { getWebsiteItems, safePosterImage } from "./website-content.js";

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

function replaceSlides(items, posters) {
  const list = document.querySelector(".class-slides");
  list.replaceChildren();
  for (const [index, item] of items.entries()) {
    const slide = textElement("li", "class-slide" + (index === 0 ? " active" : ""), "");
    slide.setAttribute("aria-hidden", String(index !== 0));
    if (posters && safePosterImage(item.image)) {
      slide.classList.add("uploaded-poster");
      const image = new Image();
      image.src = item.image;
      image.alt = "";
      slide.append(image, textElement("h2", "", item.title));
    } else {
      slide.append(textElement("h2", "", item.title), textElement("p", "poster-day", item.day),
        textElement("p", "poster-time", item.time));
      if (item.note) slide.append(textElement("p", "poster-kicker", item.note));
    }
    list.append(slide);
  }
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

async function updateWebsiteContent() {
  const [schedule, posters, motivation] = await Promise.all([
    getWebsiteItems("schedule").catch(() => null),
    getWebsiteItems("posters").catch(() => null),
    getWebsiteItems("motivation").catch(() => null)
  ]);
  if (motivation) replaceMotivationVideos(motivation);
  if (schedule) replaceSchedule(schedule);
  if (posters?.length) replaceSlides(posters, true);
  else if (schedule) replaceSlides(schedule, false);
}

void updateWebsiteContent();
