(() => {
  const root = document.documentElement;
  if (getComputedStyle(root).getPropertyValue("--christmas-season").trim() !== "on") return;

  const snow = document.createElement("div");
  snow.className = "christmas-snow";
  snow.setAttribute("aria-hidden", "true");

  document.querySelectorAll(".christmas-tree").forEach(tree => { tree.hidden = false; });
  document.body.append(snow);
})();
