// Conexão com o Firebase (projeto "bolao-drake"), usada por todas as páginas.
// Estes dados não são secretos: identificam o projeto no navegador. Quem protege
// os dados são as regras do Firestore (firestore.rules).
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDMuZb6L2HjddNtvJQHrqADlTuTHnwJ2M8",
  authDomain: "bolao-drake.firebaseapp.com",
  projectId: "bolao-drake",
  storageBucket: "bolao-drake.firebasestorage.app",
  messagingSenderId: "832605376091",
  appId: "1:832605376091:web:d7644b2ba92ab896f1797e"
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = "pt-BR"; // e-mails do Firebase (ex.: redefinir senha) em português
export const db = getFirestore(app);
