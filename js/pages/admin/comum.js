// Admin: dados compartilhados (estado) e funções pequenas usadas por várias partes.
import { criarMensagemGlobal } from "../../core/notifications.js";

// Dados compartilhados entre as partes da página (lidos e alterados por várias delas).
export const estado = {
  currentUid: null,
  // Pagamentos ficam numa coleção só do admin ("pagamentos/{uid}"),
  // para que os participantes não vejam quem pagou ou não.
  pagamentos: new Map(), // uid -> true/false
  pagamentosDisponivel: true,
};
const globalMessage = document.getElementById("globalMessage");

export const showGlobalMessage = criarMensagemGlobal(globalMessage, 9000);

// Placar válido = inteiro de 0 a 99 (mesma regra do Firestore). Retorna null se inválido.
export function lerPlacar(valor) {
  const v = String(valor).trim();
  return /^\d{1,2}$/.test(v) ? parseInt(v, 10) : null;
}
