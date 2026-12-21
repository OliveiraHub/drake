// Liga os serviços ao Firestore de verdade. Importar uma vez em cada página.
import {
  doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, addDoc, deleteDoc, deleteField, Timestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { db } from "../config/firebase.js";
import { configurarBackend } from "./backend.js";

configurarBackend({
  db, doc, collection, query, where, getDoc, getDocs, setDoc, updateDoc, addDoc, deleteDoc,
  agora: () => Timestamp.now(),
  deData: (date) => Timestamp.fromDate(date),
  apagarCampo: () => deleteField()
});
