import { db } from "./website-firebase.js";
import { applyHeroPhotos, readBranding, replaceBrandingImage } from "./shared-branding.js?v=photos-1";

const count = new Intl.NumberFormat("en-LK");
void readBranding(db).then(branding => {
  for (const node of document.querySelectorAll("[data-branding-text]")) {
    const value = branding[node.dataset.brandingText];
    node.textContent = typeof value === "number" ? count.format(value) + "+" : value;
  }

  void applyHeroPhotos(document.querySelectorAll(".hero-photos img"), branding);
  void replaceBrandingImage(document.getElementById("lecturer-portrait"), branding.portrait, branding.name);
  void replaceBrandingImage(document.getElementById("lecturer-signature"), branding.signature, "Signature of " + branding.name);
}).catch(() => {
  // The homepage keeps the original text and bundled images while offline.
});
