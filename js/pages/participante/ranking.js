// Participante: aba Ranking (classificação, WhatsApp e histórico de um participante).
import { lerResumoRanking, decodificarResumo } from "../../services/resumo.js";
import { respostasDaPergunta } from "../../services/bonus.js";
import { palpitesDoJogo } from "../../services/palpites.js";
import { montarRanking } from "../../features/ranking.js";
import { ROTAS } from "../../config/constants.js";
import { getDataHoraMs } from "../../core/date.js";
import { badgeCategoria } from "../../features/scoring.js";
import { escapeHtml } from "../../core/dom.js";
import { bonusFechado } from "./bonus.js";
import { iconePodio, estado } from "./comum.js";
import { avatarHtml, nomeComCadastroHtml, timeCoracaoHtml } from "./perfil.js";
import { categoriaDe } from "./regras.js";

// ---------- Ranking ----------
let rankingExibido = [];
const rankingFiltro = document.getElementById("rankingFiltro");

export async function carregarRanking() {
  const usuarios = new Map();
  estado.usuariosDocs.forEach(({ id, data }) => {
    usuarios.set(id, { nome: estado.participantesNomes.get(id) || data.nome || data.email || "Participante" });
  });
  const jogosFinalizadosIds = estado.allJogos.filter((j) => j.data.finalizado).map((j) => j.id);

  // 1º: ranking pronto, gravado pelo admin (1 leitura só).
  let resumo = null;
  try {
    resumo = await lerResumoRanking();
  } catch (err) {
    console.warn("Ranking pronto indisponível, calculando pelo jeito antigo:", err);
  }

  if (resumo) {
    const { palpites, palpitesPorJogo, respostasBonus, perguntasNoResumo } = decodificarResumo(resumo);
    estado.palpitesResumoPorJogo = palpitesPorJogo;
    // Pergunta que encerrou depois do último cálculo: busca só ela.
    const faltando = estado.bonusPerguntas.filter((q) => bonusFechado(q) && !perguntasNoResumo.has(q.id));
    const extras = await Promise.all(faltando.map((q) => respostasDaPergunta(q.id).catch(() => [])));
    extras.forEach((lista) => respostasBonus.push(...lista));

    estado.dadosRanking = { usuarios, palpites, respostasBonus };
    preencherFiltroRanking();
    renderStats(usuarios.size, jogosFinalizadosIds.length, calcularRanking("geral"));
    renderRankingAtual();
    return;
  }

  // 2º (reserva): sem ranking pronto, busca os palpites jogo a jogo.
  estado.palpitesResumoPorJogo = null;

  // As regras do Firestore não deixam o participante listar a coleção
  // "palpites" inteira (ele não pode ver palpites de jogos ainda abertos).
  // Por isso buscamos os palpites jogo a jogo, só dos jogos finalizados —
  // que são os únicos que valem pontos.
  const palpites = (await Promise.all(jogosFinalizadosIds.map((gameId) => palpitesDoJogo(gameId)))).flat();

  // Bônus: só perguntas com prazo encerrado (antes disso as respostas são secretas).
  const respostasBonus = (await Promise.all(
    estado.bonusPerguntas.filter(bonusFechado).map((p) =>
      respostasDaPergunta(p.id).catch((err) => { console.error(err); return []; })
    )
  )).flat();

  estado.dadosRanking = { usuarios, palpites, respostasBonus };

  preencherFiltroRanking();
  renderStats(usuarios.size, jogosFinalizadosIds.length, calcularRanking("geral"));
  renderRankingAtual();
}

// filtro: "geral" ou o número da rodada (como texto)
export function calcularRanking(filtro) {
  return montarRanking({
    ...estado.dadosRanking,
    jogos: new Map(estado.allJogos.map((j) => [j.id, j.data])),
    filtro
  });
}

function preencherFiltroRanking() {
  const atual = rankingFiltro.value || "geral";
  const rodadas = [...new Set(
    estado.allJogos.filter((j) => j.data.finalizado && j.data.rodada).map((j) => Number(j.data.rodada))
  )].sort((a, b) => a - b);
  rankingFiltro.innerHTML =
    `<option value="geral">Geral</option>` +
    rodadas.map((r) => `<option value="${r}">Rodada ${r}</option>`).join("");
  rankingFiltro.value = [...rankingFiltro.options].some((o) => o.value === atual) ? atual : "geral";
}

function tituloRanking(filtro) {
  return filtro === "geral" ? "Classificação geral" : `Rodada ${filtro}`;
}

export function renderRankingAtual() {
  if (!estado.dadosRanking) return;
  const filtro = rankingFiltro.value || "geral";
  document.getElementById("rankingTitulo").textContent = tituloRanking(filtro);
  rankingExibido = calcularRanking(filtro);
  renderRanking(rankingExibido);
}

rankingFiltro.addEventListener("change", renderRankingAtual);

export function renderStats(totalParticipantes, totalJogosFinalizados, ranking) {
  document.getElementById("statParticipantes").textContent = totalParticipantes;
  document.getElementById("statJogosFinalizados").textContent = totalJogosFinalizados;

  const lideres = ranking.filter((r) => r.posicao === 1 && r.pontos > 0);
  if (lideres.length > 0) {
    let nomeLider;
    if (lideres.length === 1) nomeLider = lideres[0].nome;
    else if (lideres.length === 2) nomeLider = `${lideres[0].nome} e ${lideres[1].nome}`;
    else nomeLider = `${lideres.length} empatados`;
    document.getElementById("statLiderNome").textContent = nomeLider;
    document.getElementById("statLiderPontos").textContent = `${lideres[0].pontos} pontos`;
  } else {
    document.getElementById("statLiderNome").textContent = "-";
    document.getElementById("statLiderPontos").textContent = "";
  }
}

function renderRanking(ranking) {
  const lista = document.getElementById("listaRanking");
  const emptyMsg = document.getElementById("rankingEmptyMsg");

  lista.innerHTML = "";
  emptyMsg.style.display = ranking.length === 0 ? "block" : "none";
  emptyMsg.textContent = "Nenhum participante cadastrado ainda.";

  const maxPontos = Math.max(1, ...ranking.map((r) => r.pontos));

  ranking.forEach((r) => {
    const posicao = r.posicao;
    // Medalha só para quem já tem pontos (antes do 1º resultado todos empatam em 0).
    const temMedalha = posicao <= 3 && r.pontos > 0;
    const tr = document.createElement("tr");
    if (temMedalha) tr.classList.add(`posicao-${posicao}`);
    if (r.uid === estado.currentUser.uid) tr.classList.add("linha-usuario");

    const posicaoTexto = temMedalha ? iconePodio(posicao) : `${posicao}º`;
    const larguraBarra = Math.round((r.pontos / maxPontos) * 100);
    const bonusTexto = r.pontosBonus > 0 ? `<span class="pontos-bonus">(+${r.pontosBonus} bônus)</span>` : "";

    tr.innerHTML = `
      <td class="posicao-cel">${posicaoTexto}</td>
      <td class="nome-participante"><button type="button" class="nome-btn">${avatarHtml(r.uid, r.nome)}${nomeComCadastroHtml(r.uid, r.nome)}${timeCoracaoHtml(r.uid)}</button></td>
      <td class="pontos-col">
        <div class="pontos-valor">${r.pontos} pts${bonusTexto}</div>
        <div class="barra-bg"><div class="barra-fill" style="width:${larguraBarra}%"></div></div>
      </td>
      <td class="acertos-num">${r.acertosExatos}</td>
      <td class="acertos-num">${r.acertosResultado}</td>
    `;
    tr.querySelector(".nome-btn").addEventListener("click", () => abrirHistorico(r.uid));
    lista.appendChild(tr);
  });
}

// ---------- Compartilhar no WhatsApp ----------
document.getElementById("whatsappBtn").addEventListener("click", () => {
  if (!rankingExibido.length) return;
  const filtro = rankingFiltro.value || "geral";
  // Só caracteres simples: emojis "grandes" (medalhas, troféu) chegam
  // quebrados (�) pelo link do WhatsApp em alguns aparelhos.
  // *texto* = negrito e _texto_ = itálico no WhatsApp.
  const linhas = rankingExibido.map((r) => {
    const pts = `${r.pontos} pt${r.pontos === 1 ? "" : "s"}`;
    return r.posicao <= 3 && r.pontos > 0
      ? `*${r.posicao}º  ${r.nome}*  ·  ${pts}`
      : `${r.posicao}º  ${r.nome}  ·  ${pts}`;
  });
  const link = ROTAS.login;
  const texto =
    `*BOTECO DO FRANCIS*\n_${tituloRanking(filtro)}_\n\n` +
    linhas.join("\n") +
    `\n\n──────────\nFaça seus palpites:\n${link}`;
  window.open("https://wa.me/?text=" + encodeURIComponent(texto), "_blank", "noopener");
});

// ---------- Histórico de um participante ----------
const historicoOverlay = document.getElementById("historicoModalOverlay");

export function fecharHistorico() {
  historicoOverlay.classList.remove("active");
}
document.getElementById("historicoCloseBtn").addEventListener("click", fecharHistorico);
historicoOverlay.addEventListener("click", (e) => {
  if (e.target === historicoOverlay) fecharHistorico();
});

function abrirHistorico(uid) {
  if (!estado.dadosRanking) return;
  const { usuarios, palpites, respostasBonus } = estado.dadosRanking;
  const geral = calcularRanking("geral").find((r) => r.uid === uid);
  const nomeHist = usuarios.get(uid)?.nome || "Participante";
  document.getElementById("historicoNome").innerHTML =
    `<span class="nome-com-avatar">${avatarHtml(uid, nomeHist)}${nomeComCadastroHtml(uid, nomeHist)}${timeCoracaoHtml(uid)}</span>`;
  document.getElementById("historicoTotal").textContent = geral ? `${geral.pontos} pts` : "";

  const finalizados = estado.allJogos
    .filter((j) => j.data.finalizado)
    .sort((a, b) => getDataHoraMs(b.data.dataHora) - getDataHoraMs(a.data.dataHora));
  const palpitesDoUsuario = new Map(
    palpites.filter((p) => p.userId === uid).map((p) => [p.gameId, p])
  );

  const corpo = document.getElementById("historicoTableBody");
  if (finalizados.length === 0) {
    corpo.innerHTML = `<tr><td colspan="4" class="empty-msg">Nenhum jogo encerrado ainda.</td></tr>`;
  } else {
    corpo.innerHTML = finalizados.map((j) => {
      const d = j.data;
      const p = palpitesDoUsuario.get(j.id);
      const tipo = p ? badgeCategoria(categoriaDe(p, d)) : "";
      const dt = typeof d.dataHora?.toDate === "function" ? d.dataHora.toDate() : new Date(d.dataHora);
      const dataTexto = dt.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
      return `
        <tr>
          <td>${dataTexto}${d.rodada ? `<div class="historico-placar">R${escapeHtml(d.rodada)}</div>` : ""}</td>
          <td>${escapeHtml(d.timeCasa)} x ${escapeHtml(d.timeFora)}
            <div class="historico-placar">Resultado: ${escapeHtml(d.placarCasa)} x ${escapeHtml(d.placarFora)}</div></td>
          <td>${p ? `${escapeHtml(p.placarCasa)} x ${escapeHtml(p.placarFora)}` : `<span class="historico-placar">sem palpite</span>`}</td>
          <td>${p ? `${Number(p.pontos) || 0} ${tipo}` : "0"}</td>
        </tr>
      `;
    }).join("");
  }

  const bonusDiv = document.getElementById("historicoBonus");
  const fechadas = estado.bonusPerguntas.filter(bonusFechado);
  if (fechadas.length === 0) {
    bonusDiv.innerHTML = "";
  } else {
    bonusDiv.innerHTML = `
      <h3>Bônus</h3>
      <div class="table-scroll">
        <table class="modal-table">
          <thead><tr><th>Pergunta</th><th>Resposta</th><th>Pts</th></tr></thead>
          <tbody>
            ${fechadas.map((pq) => {
              const r = respostasBonus.find((x) => x.userId === uid && x.perguntaId === pq.id);
              const pts = r && typeof r.pontos === "number" ? r.pontos : "-";
              return `<tr><td>${escapeHtml(pq.texto)}</td><td>${r ? escapeHtml(r.resposta) : `<span class="historico-placar">sem resposta</span>`}</td><td>${pts}</td></tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  historicoOverlay.classList.add("active");
}
