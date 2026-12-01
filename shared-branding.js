import { doc, getDocFromServer } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const photoPattern = /^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/;
export const brandingPhotoFields = ["hero1", "hero2", "hero3", "portrait", "signature"];
export const maxBrandingImageLength = 160000;
export const defaultBranding = {
  name: "Mohammedu Zimar",
  title: "Accounting Lecturer & Educator",
  caption: "Accounting Lecturer",
  bio: "Passionate about making accounting simple and exam-ready. Structured theory, intensive paper practice, and dedicated revision — the goal is your success.",
  qualification: "BSc (Hons) Business Information Systems — University of Sri Jayewardenepura",
  certification: "AAT Qualified",
  subscribers: 950,
  sessions: 102,
  hero1: "",
  hero2: "",
  hero3: "",
  portrait: "",
  signature: ""
};

export function brandingRef(db) {
  return doc(db, "websiteBranding", "public");
}

export async function readBranding(db) {
  const snapshot = await getDocFromServer(brandingRef(db));
  return { ...defaultBranding, revision: 0, ...snapshot.data() };
}

export function isBrandingImage(value) {
  return typeof value === "string" && value.length <= maxBrandingImageLength && photoPattern.test(value);
}

export async function replaceBrandingImage(element, source, alt) {
  if (!element || !isBrandingImage(source)) return;
  const loaded = new Image();
  loaded.src = source;
  try {
    await Promise.all([loaded.decode(), element.decode().catch(() => {})]);
    element.src = source;
    element.alt = alt;
  } catch {
    // Keep the bundled image if the uploaded file cannot be decoded.
  }
}

export function applyHeroPhotos(photos, branding) {
  return Promise.all(["hero1", "hero2", "hero3"].map((key, index) =>
    replaceBrandingImage(photos[index], branding[key], branding.name + ", Accounting Lecturer")));
}
