import { db } from "./website-firebase.js";
import { applyHeroPhotos, readBranding, replaceBrandingImage } from "./shared-branding.js?v=photos-1";

const count = new Intl.NumberFormat("en-LK");
const brandingFields = document.querySelectorAll("[data-branding-text]");

async function showLecturerImage(id, source, alt) {
  const image = document.getElementById(id);
  if (!image) return;
  const uploaded = await replaceBrandingImage(image, source, alt);
  if (!uploaded && image.dataset.brandingFallback) {
    image.src = image.dataset.brandingFallback;
  }
  image.removeAttribute("data-branding-loading");
}

async function updatePublicBranding() {
  try {
    const branding = await readBranding(db);
    for (const node of brandingFields) {
      const value = branding[node.dataset.brandingText];
      if (typeof value === "number") {
        if (branding.revision > 0) node.textContent = count.format(value) + "+";
      } else if (typeof value === "string") {
        node.textContent = value;
      }
    }

    await Promise.allSettled([
      applyHeroPhotos(document.querySelectorAll(".hero-photos img"), branding),
      showLecturerImage("lecturer-portrait", branding.portrait, branding.name),
      showLecturerImage("lecturer-signature", branding.signature, "Signature of " + branding.name),
    ]);
  } catch {
    // Keep neutral counts, and use the bundled photos only after a failed read.
    await Promise.allSettled([
      showLecturerImage("lecturer-portrait"),
      showLecturerImage("lecturer-signature"),
    ]);
  } finally {
    for (const image of document.querySelectorAll("[data-branding-loading]")) {
      image.removeAttribute("data-branding-loading");
    }
  }
}

void updatePublicBranding();
