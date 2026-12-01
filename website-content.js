import { db } from "./website-firebase.js";
import { initialResults, initialFeedback } from "./website-legacy-content.js";
import { collection, doc, getDocFromServer, getDocsFromServer, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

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

const entryCollections = { results: "websiteResults", feedback: "websiteFeedback" };

function defaultEntries(panel) {
  return panel === "results" ? initialResults : initialFeedback;
}

function validPublicEntry(item, panel) {
  if (typeof item?.title !== "string" || typeof item.batch !== "string" || !/^20[0-9]{2}$/.test(item.batch)) return false;
  return panel === "results" ? ["A", "B", "C", "S", "F"].includes(item.grade)
    && ["score", "rank", "district"].every(key => typeof item[key] === "string")
    : typeof item.stars === "string" && /^[1-5]$/.test(item.stars) && typeof item.comment === "string";
}

async function getPublicEntries(panel) {
  const entries = new Map(defaultEntries(panel).map(entry => [entry.id, entry]));
  const snapshots = await getDocsFromServer(collection(db, entryCollections[panel]));
  for (const snapshot of snapshots.docs) {
    const item = snapshot.data();
    if (item.hidden === true) entries.delete(snapshot.id);
    else if (validPublicEntry(item, panel)) entries.set(snapshot.id, { ...item, id: snapshot.id });
  }
  return [...entries.values()];
}

function checkConcurrentChange(current, previous) {
  if (previous && (!current || Object.keys(previous).some(key => previous[key] !== current[key]))) {
    throw new Error("This item changed in another tab. Refresh this page and try again.");
  }
  if (!previous && current) throw new Error("This item already exists. Refresh this page.");
}

async function savePublicEntry(panel, id, fields, previous, currentItems) {
  const ref = doc(db, entryCollections[panel], id);
  const original = defaultEntries(panel).find(item => item.id === id);
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    const stored = snapshot.exists() ? snapshot.data() : null;
    const current = stored ? (stored.hidden ? null : { ...stored, id }) : original;
    checkConcurrentChange(current, previous);
    if (fields) transaction.set(ref, fields);
    else if (original) transaction.set(ref, { hidden: true });
    else transaction.delete(ref);
  });

  if (!fields) return currentItems.filter(item => item.id !== id);
  if (previous) return currentItems.map(item => item.id === id ? { id, ...fields } : item);
  return [{ id, ...fields }, ...currentItems];
}

export async function getWebsiteItems(panel) {
  if (entryCollections[panel]) return getPublicEntries(panel);
  return readItems(await getDocFromServer(doc(db, "websiteContent", panel)), panel);
}

export function saveWebsiteItem(panel, id, fields, previous, currentItems) {
  if (entryCollections[panel]) return savePublicEntry(panel, id, fields, previous, currentItems);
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

export async function getWebsiteAnnouncements() {
  const [stored, legacy] = await Promise.all([
    getDocsFromServer(collection(db, "websiteAnnouncements")),
    getWebsiteItems("posters")
  ]);
  const current = stored.docs.map(snapshot => {
    const { title, note, image, createdAt } = snapshot.data();
    return { id: snapshot.id, title, note, image, createdAt: createdAt?.toMillis() ?? 0, legacy: false };
  }).sort((a, b) => b.createdAt - a.createdAt || a.id.localeCompare(b.id));
  return [...current, ...(legacy ?? []).map(item => ({ ...item, note: "", legacy: true }))];
}

export async function saveWebsiteAnnouncement(id, fields, previous) {
  const ref = doc(db, "websiteAnnouncements", id);
  const legacyRef = doc(db, "websiteContent", "posters");
  await runTransaction(db, async transaction => {
    if (previous?.legacy) {
      const legacy = readItems(await transaction.get(legacyRef), "posters") ?? [];
      const current = legacy.find(item => item.id === id);
      checkConcurrentChange(current, { id, title: previous.title, image: previous.image });
      if (fields) checkConcurrentChange((await transaction.get(ref)).data(), null);
      transaction.set(legacyRef, { items: legacy.filter(item => item.id !== id) });
      if (fields) transaction.set(ref, { ...fields, createdAt: serverTimestamp() });
      return;
    }

    const snapshot = await transaction.get(ref);
    const current = snapshot.data();
    const comparable = current && {
      id, title: current.title, note: current.note, image: current.image,
      createdAt: current.createdAt.toMillis(), legacy: false
    };
    checkConcurrentChange(comparable, previous);
    if (fields) transaction.set(ref, { ...fields, createdAt: current?.createdAt ?? serverTimestamp() });
    else transaction.delete(ref);
  });
}
