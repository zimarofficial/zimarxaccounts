import { db } from "./website-firebase.js";
import { doc, getDocFromServer, runTransaction } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

export const defaultSchedule = [
  {id: "theory", title: "2027 Theory Class", day: "Saturday & Sunday", time: "8:00 PM – 10:00 PM", note: ""},
  {id: "revision", title: "2027 Revision Class", day: "Thursday", time: "7:00 PM – 10:00 PM", note: ""},
  {id: "paper", title: "2027 Paper Class", day: "Friday", time: "8:00 PM – 10:00 PM", note: "Optional"}
];

export function safePosterImage(image) {
  return typeof image === "string" && image.length <= 150000
    && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(image);
}

function validVideoId(value) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{11}$/.test(value);
}

export function parseYouTubeLink(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || url.port || url.username || url.password) return null;

  const parts = url.pathname.replace(/\/$/, "").split("/");
  let id;
  if (url.hostname === "youtu.be" && parts.length === 2) {
    id = parts[1];
  } else if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(url.hostname)) {
    if (url.pathname === "/watch" && url.searchParams.getAll("v").length === 1) id = url.searchParams.get("v");
    else if (parts.length === 3 && ["shorts", "live", "embed"].includes(parts[1])) id = parts[2];
  }
  return validVideoId(id) ? id : null;
}

function panelLimit(panel) {
  return panel === "posters" ? 5 : 8;
}

function readItems(snapshot, panel) {
  if (!snapshot.exists()) return null;
  const { items } = snapshot.data();
  if (!Array.isArray(items)) return [];
  return items.slice(0, panelLimit(panel)).filter(item => {
    if (typeof item?.id !== "string" || typeof item.title !== "string") return false;
    if (panel === "schedule") return ["day", "time", "note"].every(key => typeof item[key] === "string");
    if (panel === "posters") return safePosterImage(item.image);
    return validVideoId(item.videoId) && typeof item.caption === "string";
  });
}

export async function getWebsiteItems(panel) {
  return readItems(await getDocFromServer(doc(db, "websiteContent", panel)), panel);
}

export function saveWebsiteItem(panel, id, fields, previous) {
  const ref = doc(db, "websiteContent", panel);
  return runTransaction(db, async transaction => {
    const existing = readItems(await transaction.get(ref), panel);
    const items = (existing ?? (panel === "schedule" ? defaultSchedule : [])).slice();
    const index = items.findIndex(item => item.id === id);

    if (previous) {
      if (index < 0 || Object.keys(previous).some(key => previous[key] !== items[index][key])) {
        throw new Error("This item changed in another tab. Refresh this page and try again.");
      }
      if (fields) items[index] = { id, ...fields };
      else items.splice(index, 1);
    } else {
      if (index >= 0) throw new Error("This item already exists. Refresh this page.");
      if (items.length >= panelLimit(panel)) throw new Error("This section is full. Remove an item before adding another.");
      items.push({ id, ...fields });
    }

    transaction.set(ref, { items });
    return items;
  });
}
