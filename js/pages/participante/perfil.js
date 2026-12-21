// Participante: perfil (apelido, foto, time do coração) e avatares.
import { listarPerfis, salvarPerfil } from "../../services/perfis.js";
import { escapeHtml } from "../../core/dom.js";
import { corTime, escudoHtml, TIMES_DO_CORACAO } from "../../features/teams.js";
import { showGlobalMessage, estado } from "./comum.js";
import { renderStats, calcularRanking, renderRankingAtual } from "./ranking.js";

// ---------- Perfis (apelido, foto, time do coração) ----------
let perfis = new Map(); // uid -> { apelido, time, foto }

function nomeOriginal(uid) {
  const u = estado.usuariosDocs.find((x) => x.id === uid)?.data;
  return u?.nome || u?.email || "Participante";
}

export async function loadPerfis() {
  try {
    perfis = await listarPerfis();
  } catch (err) {
    // Regras novas ainda não publicadas: segue sem perfis.
    console.warn("Perfis indisponíveis:", err);
  }
  perfis.forEach((pf, uid) => {
    if (pf.apelido) estado.participantesNomes.set(uid, pf.apelido);
  });
  if (estado.currentUser) atualizarTopoPerfil(estado.participantesNomes.get(estado.currentUser.uid) || nomeOriginal(estado.currentUser.uid));
}

export function avatarHtml(uid, nome, classeExtra = "") {
  const foto = perfis.get(uid)?.foto;
  if (foto && foto.startsWith("data:image/jpeg;base64,")) {
    return `<span class="avatar ${classeExtra}"><img src="${escapeHtml(foto)}" alt=""></span>`;
  }
  const iniciais = String(nome || "?").trim().split(/\s+/).slice(0, 2).map((p) => p[0] || "").join("").toUpperCase() || "?";
  return `<span class="avatar ${classeExtra}" style="background:${corTime(nome)}" aria-hidden="true">${escapeHtml(iniciais)}</span>`;
}

// Apelido em destaque e, embaixo em letra menor, o nome cadastrado pelo admin
// (só quando a pessoa escolheu um apelido diferente do nome).
export function nomeComCadastroHtml(uid, nomeMostrado) {
  const cadastro = nomeOriginal(uid);
  const apelido = perfis.get(uid)?.apelido;
  const mostrarCadastro = apelido && cadastro !== "Participante" &&
    cadastro.trim().toLowerCase() !== String(nomeMostrado).trim().toLowerCase();
  return `<span class="nome-bloco"><span>${escapeHtml(nomeMostrado)}</span>` +
    (mostrarCadastro ? `<small class="nome-cadastro">${escapeHtml(cadastro)}</small>` : "") +
    `</span>`;
}

export function timeCoracaoHtml(uid) {
  const time = perfis.get(uid)?.time;
  return time ? `<span title="Torce para ${escapeHtml(time)}">${escudoHtml(time)}</span>` : "";
}

export function atualizarTopoPerfil(nome) {
  if (!estado.currentUser) return;
  document.getElementById("userInfo").textContent = nome;
  document.getElementById("perfilAvatarTopo").innerHTML = avatarHtml(estado.currentUser.uid, nome);
}

// Recorta no centro, reduz para 160x160 e comprime em JPEG (cabe no Firestore).
async function processarFoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error("Não foi possível abrir essa imagem."));
      i.src = url;
    });
    const lado = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 160;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 160, 160);
    ctx.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, 160, 160);
    for (const qualidade of [0.85, 0.7, 0.55, 0.4]) {
      const dataUrl = canvas.toDataURL("image/jpeg", qualidade);
      if (dataUrl.length <= 45000) return dataUrl;
    }
    throw new Error("A imagem ficou grande demais. Tente outra foto.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

const perfilOverlay = document.getElementById("perfilModalOverlay");
const perfilForm = document.getElementById("perfilForm");
const perfilFotoInput = document.getElementById("perfilFotoInput");
let perfilFotoEdicao = "";

function renderPreviewFoto() {
  const nome = document.getElementById("perfilApelido").value.trim() || nomeOriginal(estado.currentUser.uid);
  const anterior = perfis.get(estado.currentUser.uid);
  perfis.set(estado.currentUser.uid, { ...(anterior || {}), foto: perfilFotoEdicao });
  document.getElementById("perfilFotoPreview").innerHTML = avatarHtml(estado.currentUser.uid, nome, "grande");
  if (anterior) perfis.set(estado.currentUser.uid, anterior); else perfis.delete(estado.currentUser.uid);
  document.getElementById("perfilRemoverFotoBtn").hidden = !perfilFotoEdicao;
}

export function fecharPerfil() {
  perfilOverlay.classList.remove("active");
}

document.getElementById("perfilBtn").addEventListener("click", () => {
  if (!estado.currentUser) return;
  const pf = perfis.get(estado.currentUser.uid) || {};
  perfilFotoEdicao = pf.foto || "";
  document.getElementById("perfilApelido").value = pf.apelido || "";

  document.getElementById("perfilNomeOriginal").textContent = `Seu nome no cadastro: ${nomeOriginal(estado.currentUser.uid)}`;
  // Lista fechada: só dá para escolher. Se a pessoa já tinha um time digitado
  // antes que não está na lista, ele continua aparecendo até ela trocar.
  const opcoesTimes = [...TIMES_DO_CORACAO].sort((a, b) => a.localeCompare(b, "pt-BR"));
  if (pf.time && !opcoesTimes.includes(pf.time)) opcoesTimes.unshift(pf.time);
  const selectTime = document.getElementById("perfilTime");
  selectTime.innerHTML = `<option value="">Nenhum</option>` +
    opcoesTimes.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join("");
  selectTime.value = pf.time || "";
  renderPreviewFoto();
  perfilOverlay.classList.add("active");
});

document.getElementById("perfilCloseBtn").addEventListener("click", fecharPerfil);
perfilOverlay.addEventListener("click", (e) => { if (e.target === perfilOverlay) fecharPerfil(); });
document.getElementById("perfilApelido").addEventListener("input", renderPreviewFoto);
document.getElementById("perfilFotoBtn").addEventListener("click", () => perfilFotoInput.click());
document.getElementById("perfilRemoverFotoBtn").addEventListener("click", () => {
  perfilFotoEdicao = "";
  renderPreviewFoto();
});
perfilFotoInput.addEventListener("change", async () => {
  const file = perfilFotoInput.files?.[0];
  perfilFotoInput.value = "";
  if (!file) return;
  try {
    perfilFotoEdicao = await processarFoto(file);
    renderPreviewFoto();
  } catch (err) {
    showGlobalMessage(err.message, "error");
  }
});

perfilForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const apelido = document.getElementById("perfilApelido").value.trim().slice(0, 20);
  const time = document.getElementById("perfilTime").value.trim().slice(0, 30);
  const botao = document.getElementById("perfilSalvarBtn");
  botao.disabled = true;
  try {
    const dados = await salvarPerfil(estado.currentUser.uid, { apelido, time, foto: perfilFotoEdicao });
    perfis.set(estado.currentUser.uid, dados);
    const nome = apelido || nomeOriginal(estado.currentUser.uid);
    estado.participantesNomes.set(estado.currentUser.uid, nome);
    atualizarTopoPerfil(nome);
    if (estado.dadosRanking?.usuarios.has(estado.currentUser.uid)) {
      estado.dadosRanking.usuarios.get(estado.currentUser.uid).nome = nome;
      renderStats(estado.dadosRanking.usuarios.size, estado.allJogos.filter((j) => j.data.finalizado).length, calcularRanking("geral"));
      renderRankingAtual();
    }
    fecharPerfil();
    showGlobalMessage("Perfil salvo.", "success");
  } catch (err) {
    console.error(err);
    showGlobalMessage(
      err.code === "permission-denied"
        ? "Não foi possível salvar o perfil (permissão negada). Avise o administrador."
        : "Erro ao salvar o perfil: " + err.message,
      "error"
    );
  } finally {
    botao.disabled = false;
  }
});
