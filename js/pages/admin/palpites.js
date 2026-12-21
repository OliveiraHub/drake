// Admin: aba Palpites (ver, corrigir e excluir palpites).
import { listarTodosPalpites, excluirPalpite, corrigirPalpite } from "../../services/palpites.js";
import { listarUsuarios } from "../../services/usuarios.js";
import { listarJogos } from "../../services/jogos.js";
import { escapeHtml } from "../../core/dom.js";
import { dataHoraMs, formatDataHora } from "../../core/date.js";
import { badgeCategoria, categoriaDoPalpite } from "../../features/scoring.js";
import { showGlobalMessage, lerPlacar } from "./comum.js";

// ---------- Palpites ----------
const listaPalpites = document.getElementById("listaPalpites");
const palpitesEmptyMsg = document.getElementById("palpitesEmptyMsg");
const filtroPalpitesParticipante = document.getElementById("filtroPalpitesParticipante");
const filtroPalpitesJogo = document.getElementById("filtroPalpitesJogo");
const atualizarPalpitesBtn = document.getElementById("atualizarPalpitesBtn");

let palpitesCache = [];
let participantesMap = {};
let jogosMap = {};

export async function loadPalpites() {
  const [palpites, usuarios, jogos] = await Promise.all([
    listarTodosPalpites(),
    listarUsuarios(),
    listarJogos()
  ]);

  participantesMap = {};
  usuarios.forEach(({ id, data }) => {
    participantesMap[id] = data.nome || data.email || id;
  });

  jogosMap = {};
  jogos.forEach(({ id, data }) => {
    jogosMap[id] = data;
  });

  palpitesCache = palpites;

  preencherFiltrosPalpites();
  renderPalpites();
}

function preencherFiltrosPalpites() {
  const participanteAtual = filtroPalpitesParticipante.value;
  const jogoAtual = filtroPalpitesJogo.value;

  const participantesOrdenados = Object.entries(participantesMap).sort(
    (a, b) => a[1].localeCompare(b[1], "pt-BR")
  );
  filtroPalpitesParticipante.innerHTML =
    '<option value="">Todos os participantes</option>' +
    participantesOrdenados.map(([uid, nome]) => `<option value="${uid}">${escapeHtml(nome)}</option>`).join("");
  filtroPalpitesParticipante.value = participanteAtual;

  const jogosOrdenados = Object.entries(jogosMap).sort(
    (a, b) => dataHoraMs(b[1].dataHora) - dataHoraMs(a[1].dataHora)
  );
  filtroPalpitesJogo.innerHTML =
    '<option value="">Todos os jogos</option>' +
    jogosOrdenados
      .map(
        ([id, jogo]) =>
          `<option value="${id}">${escapeHtml(jogo.timeCasa)} x ${escapeHtml(jogo.timeFora)} — ${formatDataHora(jogo.dataHora)}</option>`
      )
      .join("");
  filtroPalpitesJogo.value = jogoAtual;
}

function criarLinhaPalpite(palpiteId, data, editing) {
  const jogo = jogosMap[data.gameId];
  const nomeParticipante = participantesMap[data.userId] || "(participante removido)";
  const descJogo = jogo ? `${escapeHtml(jogo.timeCasa)} x ${escapeHtml(jogo.timeFora)}` : "(jogo removido)";
  const dataJogo = jogo ? formatDataHora(jogo.dataHora) : "-";
  const pontos = typeof data.pontos === "number" ? data.pontos : "-";

  const tr = document.createElement("tr");

  if (!editing) {
    tr.innerHTML = `
      <td>${escapeHtml(nomeParticipante)}</td>
      <td>${descJogo}</td>
      <td>${dataJogo}</td>
      <td>${escapeHtml(data.placarCasa)} x ${escapeHtml(data.placarFora)}</td>
      <td>${escapeHtml(pontos)}${jogo?.finalizado && typeof data.pontos === "number" ? badgeCategoria(categoriaDoPalpite({ casa: jogo.placarCasa, fora: jogo.placarFora }, { casa: data.placarCasa, fora: data.placarFora })) : ""}</td>
      <td>
        <button type="button" class="edit-palpite-btn">Editar</button>
        <button type="button" class="delete-palpite-btn">Excluir</button>
      </td>
    `;

    tr.querySelector(".edit-palpite-btn").addEventListener("click", () => {
      tr.replaceWith(criarLinhaPalpite(palpiteId, data, true));
    });

    const deleteBtn = tr.querySelector(".delete-palpite-btn");
    deleteBtn.addEventListener("click", async () => {
      const confirmado = confirm(
        `Excluir o palpite de ${nomeParticipante} para ${descJogo}? Essa ação não pode ser desfeita.`
      );
      if (!confirmado) return;

      deleteBtn.disabled = true;
      try {
        await excluirPalpite(palpiteId);
        showGlobalMessage("Palpite excluído com sucesso.", "success");
        palpitesCache = palpitesCache.filter((p) => p.id !== palpiteId);
        renderPalpites();
      } catch (err) {
        console.error(err);
        showGlobalMessage("Erro ao excluir palpite: " + err.message, "error");
        deleteBtn.disabled = false;
      }
    });

    return tr;
  }

  tr.innerHTML = `
    <td>${escapeHtml(nomeParticipante)}</td>
    <td>${descJogo}</td>
    <td>${dataJogo}</td>
    <td>
      <input type="number" min="0" max="99" step="1" class="placar-input" data-placar-casa value="${escapeHtml(data.placarCasa)}">
      x
      <input type="number" min="0" max="99" step="1" class="placar-input" data-placar-fora value="${escapeHtml(data.placarFora)}">
    </td>
    <td>${escapeHtml(pontos)}</td>
    <td>
      <button type="button" class="save-edit-btn">Salvar</button>
      <button type="button" class="cancel-edit-btn">Cancelar</button>
    </td>
  `;

  const inputPlacarCasa = tr.querySelector("[data-placar-casa]");
  const inputPlacarFora = tr.querySelector("[data-placar-fora]");
  const saveBtn = tr.querySelector(".save-edit-btn");
  const cancelBtn = tr.querySelector(".cancel-edit-btn");

  cancelBtn.addEventListener("click", () => {
    tr.replaceWith(criarLinhaPalpite(palpiteId, data, false));
  });

  saveBtn.addEventListener("click", async () => {
    const placarCasa = lerPlacar(inputPlacarCasa.value);
    const placarFora = lerPlacar(inputPlacarFora.value);

    if (placarCasa === null || placarFora === null) {
      showGlobalMessage("Preencha o placar dos dois times com números inteiros de 0 a 99.", "error");
      return;
    }

    saveBtn.disabled = true;
    try {
      // Se o jogo já tem resultado, o serviço recalcula os pontos com o novo placar.
      await corrigirPalpite(palpiteId, placarCasa, placarFora, jogo);
      showGlobalMessage("Palpite atualizado com sucesso.", "success");
      loadPalpites();
    } catch (err) {
      console.error(err);
      showGlobalMessage("Erro ao atualizar palpite: " + err.message, "error");
      saveBtn.disabled = false;
    }
  });

  return tr;
}

function renderPalpites() {
  const participanteFiltro = filtroPalpitesParticipante.value;
  const jogoFiltro = filtroPalpitesJogo.value;

  const filtrados = palpitesCache.filter(({ data }) => {
    if (participanteFiltro && data.userId !== participanteFiltro) return false;
    if (jogoFiltro && data.gameId !== jogoFiltro) return false;
    return true;
  });

  filtrados.sort((a, b) => {
    const jogoA = jogosMap[a.data.gameId];
    const jogoB = jogosMap[b.data.gameId];
    return dataHoraMs(jogoB && jogoB.dataHora) - dataHoraMs(jogoA && jogoA.dataHora);
  });

  listaPalpites.innerHTML = "";
  palpitesEmptyMsg.style.display = filtrados.length === 0 ? "block" : "none";

  filtrados.forEach(({ id, data }) => {
    listaPalpites.appendChild(criarLinhaPalpite(id, data));
  });
}

filtroPalpitesParticipante.addEventListener("change", renderPalpites);
filtroPalpitesJogo.addEventListener("change", renderPalpites);
atualizarPalpitesBtn.addEventListener("click", () => {
  atualizarPalpitesBtn.disabled = true;
  loadPalpites().finally(() => {
    atualizarPalpitesBtn.disabled = false;
  });
});
