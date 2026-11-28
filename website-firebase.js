import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBxFXKZ17tE4reNZZlRHj6kki9kPX8-nYQ",
  authDomain: "zimar-lms-70197.firebaseapp.com",
  projectId: "zimar-lms-70197",
  storageBucket: "zimar-lms-70197.firebasestorage.app",
  messagingSenderId: "109317105533",
  appId: "1:109317105533:web:c88158f6bcd6820d1d8e14",
  measurementId: "G-8C6PDGKKT4"
};

export const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
