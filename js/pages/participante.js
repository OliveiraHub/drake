// Página do participante (pages/participante.html): login, abas e carga inicial.
// Cada aba tem sua parte em js/pages/participante/.
import "../services/firebase-backend.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth } from "../config/firebase.js";
import { irParaLogin, marcarLinkAtivo, iniciarSessao } from "../core/session.js";
import { buscarUsuario, listarUsuarios } from "../services/usuarios.js";
import { atualizarPendentes } from "./participante/avisos.js";
import { loadBonus, renderBonus, renderRegrasBonus } from "./participante/bonus.js";
import { showGlobalMessage, estado } from "./participante/comum.js";
import { loadMeusPalpites, loadJogosEDias } from "./participante/palpites.js";
import { atualizarTopoPerfil, loadPerfis } from "./participante/perfil.js";
import { carregarRanking } from "./participante/ranking.js";

const userInfo = document.getElementById("userInfo");
const logoutBtn = document.getElementById("logoutBtn");

// ---------- Auth guard ----------
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    irParaLogin();
    return;
  }

  estado.currentUser = user;

  let nomeExibido = user.email;
  try {
    const userData = await buscarUsuario(user.uid);
    if (userData) {
      if (userData.nome) {
        nomeExibido = userData.nome;
      }
      if (userData.role === "admin") {
        document.getElementById("mainNav").style.display = "flex";
      }
    }
  } catch (err) {
    console.error(err);
  }
  userInfo.textContent = nomeExibido;
  atualizarTopoPerfil(nomeExibido);
  marcarLinkAtivo();

  try {
    estado.participantesNomes = await loadParticipantesNomes();
    await loadPerfis();
    await Promise.all([loadMeusPalpites(), loadBonus()]);
    await loadJogosEDias();
  } catch (err) {
    console.error(err);
    showGlobalMessage("Erro ao carregar os jogos: " + err.message, "error");
  }

  renderBonus();
  renderRegrasBonus();
  atualizarPendentes();

  try {
    await carregarRanking();
  } catch (err) {
    console.error(err);
    const rankingEmptyMsg = document.getElementById("rankingEmptyMsg");
    rankingEmptyMsg.style.display = "block";
    rankingEmptyMsg.textContent = "Erro ao carregar o ranking: " + err.message;
  }
});

// Botão Sair + saída automática após 1 hora sem uso (js/core/session.js)
iniciarSessao(logoutBtn);

// ---------- Tabs ----------
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById("panel-" + btn.dataset.tab).classList.add("active");
  });
});

// ---------- Participantes (nomes por uid) ----------
async function loadParticipantesNomes() {
  estado.usuariosDocs = await listarUsuarios();
  const map = new Map();
  estado.usuariosDocs.forEach(({ data }) => {
    if (data.uid) {
      map.set(data.uid, data.nome || data.email || "Participante");
    }
  });
  return map;
}
