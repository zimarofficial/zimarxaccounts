import { loadRegistrationForm } from "./website-registration-fields.js";

const registration = document.getElementById("student-registration");
const status = document.getElementById("student-registration-status");
const container = document.getElementById("student-registration-fields");
const submit = registration.querySelector('[type="submit"]');
const autocomplete = { studentName: "name", town: "address-level2", phone: "tel", email: "email" };

function buildField(field) {
  const group = document.createElement("div");
  group.className = "form-group";
  const label = document.createElement("label");
  const control = document.createElement(field.type === "candidate" ? "select" : field.type === "textarea" ? "textarea" : "input");
  control.id = "registration-" + field.id;
  control.name = field.id;
  control.required = field.required;
  label.htmlFor = control.id;
  label.textContent = field.label + (field.required ? " *" : " (optional)");
  if (field.type === "candidate") {
    control.add(new Option("Select candidate type", ""));
    for (const candidate of ["School candidate", "Private candidate"]) control.add(new Option(candidate));
  } else if (field.type === "textarea") {
    control.rows = 3;
    control.maxLength = 300;
  } else {
    control.type = ["email", "tel"].includes(field.type) ? field.type : "text";
    control.maxLength = { email: 254, tel: 25, batch: 4 }[field.type] ?? 120;
    if (field.type === "batch") {
      control.inputMode = "numeric";
      control.pattern = "2[0-9]{3}";
      control.placeholder = "e.g. 2028";
      control.title = "Enter your A/L exam year as four digits";
    }
    if (Object.hasOwn(autocomplete, field.id)) control.autocomplete = autocomplete[field.id];
  }
  group.append(label, control);
  return group;
}

async function setupRegistration() {
  try {
    const { fields } = await loadRegistrationForm();
    container.replaceChildren(...fields.map(buildField));
    status.textContent = "";
    submit.disabled = false;
    registration.addEventListener("input", event => event.target.setCustomValidity?.(""));
    registration.addEventListener("submit", event => {
      event.preventDefault();
      const message = ["*Accounting With Zimar*", "*New Student Registration*", ""];
      for (const field of fields) {
        const input = registration.elements.namedItem(field.id);
        const value = input.value.trim();
        const invalidNumber = value && input.type === "tel" &&
          (!/^\+?[0-9 ()-]+$/.test(value) || !/^\d{7,15}$/.test(value.replace(/\D/g, "")));
        if ((field.required && !value) || invalidNumber) {
          input.setCustomValidity(invalidNumber ? "Enter a valid phone number." : "Please fill in this field.");
          input.reportValidity();
          return;
        }
        if (value) message.push(field.label + ": " + value);
      }
      window.open("https://wa.me/94767273183?text=" + encodeURIComponent(message.join("\n")), "_blank", "noopener,noreferrer");
    });
  } catch {
    status.textContent = "The registration form could not load. Refresh this page to try again.";
  }
}

void setupRegistration();
