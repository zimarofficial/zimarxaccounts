(() => {
  const root = document.documentElement;
  if (getComputedStyle(root).getPropertyValue("--christmas-season").trim() !== "on") return;

  const loader = document.createElement("div");
  loader.className = "christmas-loading";
  loader.innerHTML = `
    <div class="christmas-loading-card">
      <div class="christmas-loading-stage" aria-hidden="true">
        <div class="greeting-santa christmas-loading-santa">
          <span class="santa-leg santa-leg-back"></span>
          <span class="santa-leg santa-leg-front"></span>
          <span class="santa-coat"></span>
          <span class="santa-arm"></span>
          <span class="santa-head">
            <span class="santa-hat"></span>
            <span class="santa-beard"></span>
            <span class="santa-face"></span>
            <span class="santa-nose"></span>
            <span class="santa-mouth"></span>
            <span class="santa-moustache"></span>
          </span>
        </div>
      </div>
      <p class="christmas-loading-text" role="status">Christmas Loading…</p>
    </div>`;
  document.body.append(loader);

  let observer;
  const safetyLimit = setTimeout(dismiss, 5000);

  function dismiss() {
    clearTimeout(safetyLimit);
    observer?.disconnect();
    window.removeEventListener("load", dismiss);
    window.removeEventListener("pageshow", dismissOnRestore);
    document.removeEventListener("focusin", dismiss);
    loader.remove();
  }

  function dismissOnRestore(event) {
    if (event.persisted) dismiss();
  }

  window.addEventListener("pageshow", dismissOnRestore);
  document.addEventListener("focusin", dismiss, { once: true });

  document.addEventListener("DOMContentLoaded", () => {
    const snow = document.createElement("div");
    snow.className = "christmas-snow";
    snow.setAttribute("aria-hidden", "true");
    document.querySelectorAll(".christmas-tree").forEach(tree => { tree.hidden = false; });
    document.body.append(snow);

    if (!loader.isConnected) return;

    const status = document.querySelector("#access-status, #login-message, #auth-status");
    if (status) {
      const waiting = new Set([
        "Checking your account…",
        "Checking admin access…",
        "Connecting to sign-in…",
        "Connecting to Firebase…",
      ]);
      const checkReady = () => {
        if (status.hidden || !waiting.has(status.textContent.trim())) dismiss();
      };
      observer = new MutationObserver(checkReady);
      observer.observe(status, { attributes: true, attributeFilter: ["hidden"], childList: true, characterData: true, subtree: true });
      checkReady();
    } else if (document.readyState === "complete") {
      dismiss();
    } else {
      window.addEventListener("load", dismiss, { once: true });
    }
  }, { once: true });
})();
