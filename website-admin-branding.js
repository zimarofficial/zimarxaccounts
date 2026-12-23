import { db } from "./website-firebase.js";
import { brandingPhotoFields, brandingRef, defaultBranding, isBrandingImage, readBranding } from "./shared-branding.js";
import { runTransaction } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const bundledPhotos = {
  hero1: "zimar-portrait.jpg",
  hero2: "zimar-hero-02.jpg",
  hero3: "zimar-hero-03.jpg",
  portrait: "zimar-portrait.jpg",
  signature: "zimar-signature.png"
};

async function prepareBrandingPhoto(file, preserveTransparency) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("Choose a JPG, PNG or WebP image up to 10 MB.");
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This image could not be opened. Try a different file.");
  }
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    for (const [maxSide, quality] of [[1400, .86], [1220, .78], [1060, .70], [900, .61], [700, .51], [475, .43], [320, .40]]) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      if (!preserveTransparency) {
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL(preserveTransparency ? "image/webp" : "image/jpeg", quality);
      if (isBrandingImage(data)) return data;
    }
    throw new Error("This image could not be resized. Try a smaller image.");
  } finally {
    bitmap.close();
  }
}

export function setupBrandingEditor() {
  const form = document.getElementById("branding-form");
  const controls = form.querySelector("fieldset");
  const status = document.getElementById("branding-message");
  const details = Object.keys(defaultBranding).filter(key => !brandingPhotoFields.includes(key));
  let session;
  let current;

  function render() {
    form.reset();
    for (const key of details) form.elements.namedItem(key).value = current[key];
    for (const key of brandingPhotoFields) {
      form.querySelector('[data-branding-preview="' + key + '"]').src = current[key] || bundledPhotos[key];
      form.elements.namedItem(key + "Reset").closest("label").hidden = !current[key];
    }
  }

  form.addEventListener("invalid", event => {
    const field = event.target;
    const label = field.labels?.[0]?.textContent.trim() || "This field";
    status.textContent = field.type === "number"
      ? `${label}: enter a whole number from 0 to 999999999 using digits only.`
      : `${label}: ${field.validationMessage}`;
  }, true);

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const request = session;
    if (!request || controls.disabled) return;
    const draft = Object.fromEntries(details.map(key => {
      const field = form.elements.namedItem(key);
      return [key, field.type === "number" ? field.valueAsNumber : field.value.trim()];
    }));
    if (details.some(key => draft[key] === "" || (typeof draft[key] === "number" && !Number.isSafeInteger(draft[key])))) {
      status.textContent = "Enter the lecturer details and whole numbers for the counts.";
      return;
    }

    controls.disabled = true;
    status.textContent = "Saving website and LMS settings…";
    try {
      for (const key of brandingPhotoFields) {
        const file = form.elements.namedItem(key).files[0];
        draft[key] = file ? await prepareBrandingPhoto(file, key === "signature")
          : form.elements.namedItem(key + "Reset").checked ? "" : current[key];
        if (session !== request) return;
      }
      const revision = current.revision;
      const ref = brandingRef(db);
      await runTransaction(db, async transaction => {
        const saved = await transaction.get(ref);
        if (session !== request) throw new Error("Your admin session ended. Sign in again before saving.");
        if ((saved.data()?.revision ?? 0) !== revision) {
          throw new Error("These settings changed in another tab. Refresh to load the latest version.");
        }
        transaction.set(ref, { ...draft, revision: revision + 1 });
      });
      if (session !== request) return;
      current = { ...draft, revision: revision + 1 };
      render();
      const heroCount = ["hero1", "hero2", "hero3"].filter(key => isBrandingImage(current[key])).length;
      const galleryStatus = heroCount > 1
        ? `${heroCount} uploaded hero photos will rotate.`
        : heroCount === 1
          ? "One uploaded hero photo will stay visible with the animated rings."
          : "Hero uses the lecturer portrait if uploaded, or the original gallery.";
      status.textContent = "Saved to Firebase. " + galleryStatus;
    } catch (error) {
      if (session === request) {
        if (error.code === "permission-denied") {
          status.textContent = "Save denied. Confirm this account has active admin access in Firebase.";
        } else if (error.code === "unavailable" || error.code === "deadline-exceeded") {
          status.textContent = "Firebase could not be reached. Check your connection and try Save again.";
        } else {
          status.textContent = error.message || "Could not save the settings. Try again.";
        }
      }
    } finally {
      if (session === request) controls.disabled = false;
    }
  });

  return async function load(enabled) {
    const request = {};
    session = enabled ? request : null;
    controls.disabled = true;
    status.textContent = enabled ? "Loading website settings…" : "";
    if (!enabled) return;
    try {
      const saved = await readBranding(db);
      if (session !== request) return;
      current = saved;
      render();
      controls.disabled = false;
      status.textContent = "";
    } catch {
      if (session === request) status.textContent = "Could not load website settings. Publish the latest Firestore rules and refresh.";
    }
  };
}
