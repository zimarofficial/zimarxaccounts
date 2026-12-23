import { setupBrandingEditor } from "./website-admin-branding.js?v=branding-save-3";
import { setupRegistrationEditor } from "./website-admin-registration.js";
import { app, db } from "./website-firebase.js";
import { defaultSchedule, getWebsiteItems, saveWebsiteItem, safePosterImage, parseYouTubeLink, getWebsiteAnnouncements, saveWebsiteAnnouncement } from "./website-content.js?v=announcements-1";
import {
  getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { doc, getDocFromServer } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const auth = getAuth(app);
const login = document.getElementById("login");
const editor = document.getElementById("editor");
const signOutButton = document.getElementById("sign-out");
const status = document.getElementById("auth-status");
let activeUid = "";
let sessionVersion = 0;

async function preparePoster(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 10 * 1024 * 1024) {
    throw new Error("Choose a JPG, PNG or WebP file up to 10 MB.");
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Could not open this image. Try another image file.");
  }
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    for (const [maxSide, quality] of [[1200, .82], [1050, .74], [900, .65], [750, .58], [600, .42]]) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const image = canvas.toDataURL("image/jpeg", quality);
      if (safePosterImage(image)) return image;
    }
    throw new Error("This poster could not be resized. Try a smaller image.");
  } finally {
    bitmap.close();
  }
}

function setupPanel(panel) {
  const form = document.getElementById(panel + "-form");
  const fields = form.querySelector("fieldset");
  const list = document.getElementById(panel + "-list");
  const message = document.getElementById(panel + "-message");
  const saveButton = form.querySelector('[type="submit"]');
  const cancel = form.querySelector("[data-cancel]");
  const isSchedule = panel === "schedule";
  const isAnnouncement = panel === "announcements";
  const isVideo = panel === "motivation";
  const isResult = panel === "results";
  const isFeedback = panel === "feedback";
  const settings = {
    schedule: ["class", ["title", "day", "time", "note"]],
    announcements: ["announcement", ["title", "note"]],
    motivation: ["video", ["title", "caption"]],
    results: ["result", ["title", "batch", "grade", "score", "rank", "district"]],
    feedback: ["feedback", ["title", "batch", "stars", "comment"]]
  };
  const [noun, names] = settings[panel];
  let items = [];
  let editing;
  let busy = false;

  function setBusy(value) {
    busy = value;
    fields.disabled = value || !activeUid;
    for (const button of list.querySelectorAll("button")) button.disabled = fields.disabled;
  }

  function clearForm() {
    editing = undefined;
    form.reset();
    saveButton.textContent = "Add " + noun;
    cancel.hidden = true;
    if (isAnnouncement) form.elements.namedItem("removeImage").parentElement.hidden = true;
  }

  function renderList() {
    list.replaceChildren();
    const ordered = isResult || isFeedback ? [...items].sort((a, b) => b.batch.localeCompare(a.batch)) : items;
    for (const item of ordered) {
      const row = document.createElement("li");
      if (isAnnouncement && item.image) {
        const thumb = new Image();
        thumb.src = item.image;
        thumb.alt = "";
        row.append(thumb);
      }
      const label = document.createElement("span");
      const details = isSchedule ? [item.day, item.time, item.note]
        : isResult ? [item.batch, item.grade]
        : isFeedback ? [item.batch, item.stars + " stars"] : [];
      label.textContent = [item.title, ...details].filter(Boolean).join(" · ");
      row.append(label);
      for (const action of ["edit", "delete"]) {
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.action = action;
        button.dataset.item = item.id;
        button.disabled = busy;
        button.textContent = action === "edit" ? "Edit" : "Delete";
        button.setAttribute("aria-label", button.textContent + " " + item.title);
        row.append(button);
      }
      list.append(row);
    }
  }

  async function save(previous, buildFields) {
    if (busy || !activeUid) return;
    const version = sessionVersion;
    setBusy(true);
    message.textContent = "Saving…";
    try {
      const data = buildFields ? await buildFields() : null;
      if (version !== sessionVersion) return;
      const id = previous?.id ?? crypto.randomUUID();
      let nextItems;
      if (isAnnouncement) {
        await saveWebsiteAnnouncement(id, data, previous);
        if (version !== sessionVersion) return;
        nextItems = await getWebsiteAnnouncements();
      } else {
        nextItems = await saveWebsiteItem(panel, id, data, previous, items);
      }
      if (version !== sessionVersion) return;
      items = nextItems;
      clearForm();
      renderList();
      message.textContent = data ? "Saved to the website." : "Removed from the website.";
    } catch (error) {
      if (version === sessionVersion) message.textContent = error.code
        ? "Could not save. Check your connection and the published Firebase rules."
        : error.message;
    } finally {
      if (version === sessionVersion) setBusy(false);
    }
  }

  list.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");
    if (!button || busy || !activeUid) return;
    const item = items.find(value => value.id === button.dataset.item);
    if (!item) return;
    if (button.dataset.action === "delete") {
      if (confirm("Remove " + item.title + " from the website?")) void save(item);
      return;
    }
    clearForm();
    editing = item;
    for (const name of names) form.elements.namedItem(name).value = item[name];
    if (isAnnouncement) form.elements.namedItem("removeImage").parentElement.hidden = !item.image;
    if (isVideo) form.elements.namedItem("videoUrl").value = "https://www.youtube.com/watch?v=" + item.videoId;
    saveButton.textContent = "Save changes";
    cancel.hidden = false;
    message.textContent = "Editing " + item.title;
    form.elements.namedItem("title").focus();
  });

  cancel.addEventListener("click", () => {
    clearForm();
    message.textContent = "";
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    const data = Object.fromEntries(names.map(name => [name, form.elements.namedItem(name).value.trim()]));
    if (!data.title || (isSchedule && (!data.day || !data.time))) {
      message.textContent = isSchedule ? "Enter the class title, day and time." : "Enter a " + noun + " title.";
      return;
    }
    if (isVideo) {
      data.videoId = parseYouTubeLink(form.elements.namedItem("videoUrl").value.trim());
      if (!data.videoId || !data.caption) {
        message.textContent = "Enter a valid YouTube video link and a caption.";
        return;
      }
    }
    if ((isResult || isFeedback) && !/^20[0-9]{2}$/.test(data.batch)) {
      message.textContent = "Enter a four-digit batch year, such as 2026.";
      return;
    }
    if (isResult && (!data.grade || !/^(-?[0-9]{1,2}([.][0-9]{1,6})?)?$/.test(data.score)
      || !/^([1-9][0-9]{0,5})?$/.test(data.rank))) {
      message.textContent = "Choose a grade and check the optional Z-Score and district rank.";
      return;
    }
    if (isFeedback && !data.comment) {
      message.textContent = "Enter the student's feedback.";
      return;
    }
    const previous = editing;
    const file = isAnnouncement ? form.elements.namedItem("image").files[0] : null;
    const removeImage = isAnnouncement && form.elements.namedItem("removeImage").checked;
    if (isAnnouncement && !file && (removeImage || !previous?.image) && !data.note) {
      message.textContent = "Enter announcement details or choose a poster.";
      return;
    }
    void save(previous, async () => {
      if (isAnnouncement) data.image = file ? await preparePoster(file) : removeImage ? "" : (previous?.image ?? "");
      return data;
    });
  });

  return async function load(enabled, version) {
    items = [];
    clearForm();
    list.replaceChildren();
    message.textContent = enabled ? "Loading…" : "";
    setBusy(true);
    if (!enabled) return;
    try {
      const remoteItems = await (isAnnouncement ? getWebsiteAnnouncements() : getWebsiteItems(panel));
      if (version !== sessionVersion) return;
      items = remoteItems ?? (isSchedule ? defaultSchedule : []);
      renderList();
      message.textContent = "";
      setBusy(false);
    } catch {
      if (version === sessionVersion) message.textContent = "Could not load this section. Publish the website Firebase rules, then refresh.";
    }
  };
}

const loadPanels = ["schedule", "announcements", "motivation", "results", "feedback"].map(setupPanel);

loadPanels.push(setupRegistrationEditor(), setupBrandingEditor());

onAuthStateChanged(auth, async user => {
  const version = ++sessionVersion;
  activeUid = "";
  editor.hidden = true;
  signOutButton.hidden = !user;
  login.hidden = Boolean(user);
  status.textContent = user ? "Checking admin access…" : "";
  loadPanels.forEach(load => { void load(false, version); });
  if (!user) return;

  try {
    const profile = (await getDocFromServer(doc(db, "users", user.uid))).data();
    if (version !== sessionVersion) return;
    if (profile?.role !== "admin" || profile.status !== "active") {
      status.textContent = "This page requires an active LMS administrator account.";
      return;
    }
    activeUid = user.uid;
    editor.hidden = false;
    status.textContent = "";
    await Promise.all(loadPanels.map(load => load(true, version)));
  } catch {
    if (version === sessionVersion) status.textContent = "Could not check your account. Refresh the page and try again.";
  }
});

document.getElementById("login-form").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector("button");
  button.disabled = true;
  status.textContent = "Signing in…";
  try {
    await signInWithEmailAndPassword(auth, form.elements.email.value.trim(), form.elements.password.value);
    form.reset();
  } catch {
    status.textContent = "Could not sign in. Check your admin email and password.";
  } finally {
    button.disabled = false;
  }
});

signOutButton.addEventListener("click", async () => {
  try {
    await signOut(auth);
  } catch {
    status.textContent = "Sign-out failed. Try again.";
  }
});
