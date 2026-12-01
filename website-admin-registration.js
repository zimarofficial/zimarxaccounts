import {
  loadRegistrationForm, maxRegistrationFields, registrationTypes, saveRegistrationForm
} from "./website-registration-fields.js";

export function setupRegistrationEditor() {
  const form = document.getElementById("registration-editor");
  const controls = form.querySelector("fieldset");
  const list = document.getElementById("registration-fields-list");
  const add = document.getElementById("add-registration-field");
  const message = document.getElementById("registration-editor-message");
  let revision = 0;
  let session;

  function labeled(title, control) {
    const label = document.createElement("label");
    label.append(title, control);
    return label;
  }

  function updateButtons() {
    add.disabled = list.children.length >= maxRegistrationFields;
    Array.from(list.children).forEach((row, index, rows) => {
      row.querySelector("[data-move='up']").disabled = index === 0;
      row.querySelector("[data-move='down']").disabled = index === rows.length - 1;
      row.querySelector("[data-remove]").disabled = rows.length <= 1;
    });
  }

  function action(text, fn) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = text;
    button.addEventListener("click", fn);
    return button;
  }

  function appendField(field) {
    const row = document.createElement("li");
    row.dataset.fieldId = field.id;
    row.className = "registration-field-row";
    const name = document.createElement("input");
    name.dataset.label = "";
    name.value = field.label;
    name.placeholder = "e.g. Address or NIC number";
    name.required = true;
    name.maxLength = 80;
    const type = document.createElement("select");
    type.dataset.type = "";
    for (const [value, label] of Object.entries(registrationTypes)) type.add(new Option(label, value));
    type.value = field.type;
    const required = document.createElement("select");
    required.dataset.required = "";
    required.add(new Option("Optional", "false"));
    required.add(new Option("Required", "true"));
    required.value = String(field.required);

    const buttons = document.createElement("div");
    buttons.className = "actions";
    const up = action("Move up", () => {
      const previous = row.previousElementSibling;
      if (previous) list.insertBefore(row, previous);
      updateButtons();
      name.focus();
    });
    up.dataset.move = "up";
    const down = action("Move down", () => {
      const next = row.nextElementSibling;
      if (next) list.insertBefore(next, row);
      updateButtons();
      name.focus();
    });
    down.dataset.move = "down";
    const remove = action("Remove field", () => {
      if (list.children.length <= 1) return;
      const focus = row.nextElementSibling ?? row.previousElementSibling;
      row.remove();
      updateButtons();
      focus?.querySelector("[data-label]").focus();
    });
    remove.dataset.remove = "";
    buttons.append(up, down, remove);
    row.append(labeled("Field name", name), labeled("Field type", type), labeled("Answer", required), buttons);
    list.append(row);
    updateButtons();
    return name;
  }

  add.addEventListener("click", () => {
    if (controls.disabled || add.disabled) return;
    appendField({ id: crypto.randomUUID(), label: "", type: "text", required: false }).focus();
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const current = session;
    if (!current || controls.disabled) return;
    const fields = Array.from(list.children, row => ({
      id: row.dataset.fieldId,
      label: row.querySelector("[data-label]").value.trim(),
      type: row.querySelector("[data-type]").value,
      required: row.querySelector("[data-required]").value === "true"
    }));
    if (fields.some(field => !field.label)) {
      message.textContent = "Enter a name for every field.";
      return;
    }
    controls.disabled = true;
    message.textContent = "Publishing registration form…";
    try {
      const savedRevision = await saveRegistrationForm(fields, revision);
      if (session !== current) return;
      revision = savedRevision;
      message.textContent = "Registration form updated.";
    } catch (error) {
      if (session === current) message.textContent = error.code ? "Could not publish the form. Check the Firestore rules and try again." : error.message;
    } finally {
      if (session === current) controls.disabled = false;
    }
  });

  return async function load(enabled) {
    const current = {};
    session = enabled ? current : null;
    list.replaceChildren();
    controls.disabled = true;
    message.textContent = enabled ? "Loading registration form…" : "";
    if (!enabled) return;
    try {
      const config = await loadRegistrationForm();
      if (session !== current) return;
      revision = config.revision;
      for (const field of config.fields) appendField(field);
      controls.disabled = false;
      message.textContent = "";
    } catch {
      if (session === current) message.textContent = "Could not load the registration form. Check the Firestore rules and refresh.";
    }
  };
}
