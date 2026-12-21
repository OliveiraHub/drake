// Painel do administrador (pages/admin.html): login, abas e carga inicial.
// Cada aba tem sua parte em js/pages/admin/.
import "../services/firebase-backend.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth } from "../config/firebase.js";
import { irParaLogin, marcarLinkAtivo, iniciarSessao } from "../core/session.js";
import { buscarUsuario } from "../services/usuarios.js";
import { loadBonusAdmin } from "./admin/bonus.js";
import { estado } from "./admin/comum.js";
import { atualizarPainelMinhaSenha, meuNomeInput } from "./admin/conta.js";
import { loadJogos } from "./admin/jogos.js";
import { loadPalpites } from "./admin/palpites.js";
import { loadParticipantes } from "./admin/participantes.js";
import { verificarResumoRanking } from "./admin/ranking.js";
import "./admin/importar.js";
import "./admin/backup.js";

const userInfo = document.getElementById("userInfo");
const logoutBtn = document.getElementById("logoutBtn");

// ---------- Pontuação ----------
// A regra fica em js/features/scoring.js (um lugar só para o site inteiro).

// ---------- Auth guard ----------
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    irParaLogin();
    return;
  }

  const meusDados = await buscarUsuario(user.uid);

  if (!meusDados || meusDados.role !== "admin") {
    await signOut(auth);
    irParaLogin();
    return;
  }

  userInfo.textContent = user.email;
  marcarLinkAtivo();
  atualizarPainelMinhaSenha(user);

  estado.currentUid = user.uid;
  meuNomeInput.value = meusDados.nome || "";

  loadParticipantes();
  loadJogos();
  loadPalpites();
  loadBonusAdmin();
  verificarResumoRanking();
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
    if (btn.dataset.tab === "palpites") loadPalpites();
    if (btn.dataset.tab === "bonus") loadBonusAdmin();
  });
});
