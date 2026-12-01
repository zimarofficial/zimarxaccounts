import { db } from "./website-firebase.js";
import { doc, getDocFromServer, runTransaction } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

export const registrationTypes = {
  text: "Short text",
  textarea: "Long text (e.g. Address)",
  email: "Email",
  tel: "Phone number",
  batch: "Batch year",
  candidate: "School or private candidate"
};
export const maxRegistrationFields = 12;
export const defaultRegistrationFields = [
  { id: "studentName", label: "Student name", type: "text", required: true },
  { id: "batch", label: "Batch", type: "batch", required: true },
  { id: "town", label: "Home town", type: "text", required: true },
  { id: "phone", label: "Phone number", type: "tel", required: true },
  { id: "whatsapp", label: "WhatsApp number", type: "tel", required: true },
  { id: "email", label: "Email", type: "email", required: true },
  { id: "candidate", label: "School or private candidate", type: "candidate", required: true }
];

function registrationRef() {
  return doc(db, "websiteRegistration", "form");
}

function readConfig(snapshot) {
  if (!snapshot.exists()) return { fields: defaultRegistrationFields, revision: 0 };
  const { fields, revision } = snapshot.data();
  const valid = Array.isArray(fields) && fields.length >= 1 && fields.length <= maxRegistrationFields
    && fields.every(field => typeof field?.id === "string" && /^[A-Za-z0-9_-]{1,36}$/.test(field.id)
      && typeof field.label === "string" && field.label.trim() && field.label.length <= 80
      && Object.hasOwn(registrationTypes, field.type) && typeof field.required === "boolean")
    && new Set(fields.map(field => field.id)).size === fields.length;
  if (!valid || !Number.isSafeInteger(revision) || revision < 1) {
    throw new Error("The registration form settings are invalid.");
  }
  return { fields, revision };
}

export async function loadRegistrationForm() {
  return readConfig(await getDocFromServer(registrationRef()));
}

export function saveRegistrationForm(fields, revision) {
  const ref = registrationRef();
  return runTransaction(db, async transaction => {
    const current = readConfig(await transaction.get(ref));
    if (current.revision !== revision) {
      throw new Error("The form changed in another tab. Refresh this page before editing it again.");
    }
    transaction.set(ref, { fields, revision: revision + 1 });
    return revision + 1;
  });
}
