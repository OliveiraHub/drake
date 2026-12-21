// Participante: aba Palpites (dias, calendário, quadros de placar e palpites dos outros).
import { meusPalpites as lerMeusPalpites, buscarPalpite, salvarPalpite, palpitesDoJogo } from "../../services/palpites.js";
import { listarJogos } from "../../services/jogos.js";
import { escapeHtml } from "../../core/dom.js";
import { getDataHoraMs, formatHora } from "../../core/date.js";
import { UMA_HORA_MS } from "../../config/constants.js";
import { escudoHtml } from "../../features/teams.js";
import { badgeCategoria } from "../../features/scoring.js";
import { atualizarPendentes } from "./avisos.js";
import { getDataKey, MESES, formatDiaLabel, jogoAindaAberto, formatDuracao, showGlobalMessage, estado } from "./comum.js";
import { fecharPerfil, avatarHtml } from "./perfil.js";
import { fecharHistorico } from "./ranking.js";
import { categoriaDe } from "./regras.js";

// ---------- Palpites por jogo ----------
// Todos os palpites do usuário logado numa única consulta (em vez de um por jogo).
export async function loadMeusPalpites() {
  try {
    estado.meusPalpites = await lerMeusPalpites(estado.currentUser.uid);
    estado.meusPalpitesCarregados = true;
  } catch (err) {
    console.error(err);
    estado.meusPalpitesCarregados = false;
  }
}

async function getPalpite(gameId) {
  if (estado.meusPalpitesCarregados) return estado.meusPalpites.get(gameId) || null;
  try {
    return await buscarPalpite(estado.currentUser.uid, gameId);
  } catch (err) {
    // Se a leitura falhar, mostra o jogo com os campos vazios em vez de
    // deixar a lista do dia inteira em branco.
    console.error(err);
    return null;
  }
}

// ---------- Dias ----------
const prevDiaBtn = document.getElementById("prevDiaBtn");
const nextDiaBtn = document.getElementById("nextDiaBtn");
const seletorDataWrapper = document.getElementById("seletorDataWrapper");
const seletorDataBtn = document.getElementById("seletorDataBtn");
const calendarioPopover = document.getElementById("calendarioPopover");
const prevMesBtn = document.getElementById("prevMesBtn");
const nextMesBtn = document.getElementById("nextMesBtn");
const calendarioMesLabel = document.getElementById("calendarioMesLabel");
const calendarioGrid = document.getElementById("calendarioGrid");
const listaJogosDia = document.getElementById("listaJogosDia");
const diaEmptyMsg = document.getElementById("diaEmptyMsg");

function abrirCalendarioPopover() {
  calendarioPopover.style.display = "block";
}

function fecharCalendarioPopover() {
  calendarioPopover.style.display = "none";
}

seletorDataBtn.addEventListener("click", () => {
  const aberto = calendarioPopover.style.display !== "none";
  if (aberto) {
    fecharCalendarioPopover();
  } else {
    if (estado.diasDisponiveis[estado.currentDiaIndex]) {
      const [ano, mes] = estado.diasDisponiveis[estado.currentDiaIndex].split("-").map(Number);
      estado.calendarioAnoMes = { ano, mes: mes - 1 };
      renderCalendario();
    }
    abrirCalendarioPopover();
  }
});

document.addEventListener("click", (e) => {
  if (!seletorDataWrapper.contains(e.target)) {
    fecharCalendarioPopover();
  }
});

export async function loadJogosEDias() {
  estado.allJogos = await listarJogos();

  estado.diasDisponiveis = Array.from(
    new Set(estado.allJogos.map((j) => getDataKey(j.data.dataHora)).filter((k) => k !== null))
  ).sort();

  if (estado.diasDisponiveis.length === 0) {
    listaJogosDia.innerHTML = "";
    diaEmptyMsg.style.display = "block";
    diaEmptyMsg.textContent = "Nenhum jogo cadastrado ainda.";
    seletorDataBtn.textContent = "Sem jogos";
    prevDiaBtn.disabled = true;
    nextDiaBtn.disabled = true;
    const hoje = new Date();
    estado.calendarioAnoMes = { ano: hoje.getFullYear(), mes: hoje.getMonth() };
    renderCalendario();
    return;
  }

  if (estado.currentDiaIndex === -1) {
    estado.currentDiaIndex = encontrarDiaAtual();
  } else {
    estado.currentDiaIndex = Math.min(estado.currentDiaIndex, estado.diasDisponiveis.length - 1);
  }

  await renderDiaAtual();
}

function encontrarDiaAtual() {
  for (let i = 0; i < estado.diasDisponiveis.length; i++) {
    const jogosDoDia = estado.allJogos.filter((j) => getDataKey(j.data.dataHora) === estado.diasDisponiveis[i]);
    const todasFinalizadas = jogosDoDia.length > 0 && jogosDoDia.every((j) => j.data.finalizado);
    if (!todasFinalizadas) return i;
  }
  return estado.diasDisponiveis.length - 1;
}

prevMesBtn.addEventListener("click", () => {
  if (!estado.calendarioAnoMes) return;
  estado.calendarioAnoMes.mes--;
  if (estado.calendarioAnoMes.mes < 0) {
    estado.calendarioAnoMes.mes = 11;
    estado.calendarioAnoMes.ano--;
  }
  renderCalendario();
});

nextMesBtn.addEventListener("click", () => {
  if (!estado.calendarioAnoMes) return;
  estado.calendarioAnoMes.mes++;
  if (estado.calendarioAnoMes.mes > 11) {
    estado.calendarioAnoMes.mes = 0;
    estado.calendarioAnoMes.ano++;
  }
  renderCalendario();
});

function renderCalendario() {
  if (!estado.calendarioAnoMes) return;
  const { ano, mes } = estado.calendarioAnoMes;
  calendarioMesLabel.textContent = `${MESES[mes]} ${ano}`;

  const diaSelecionadoKey = estado.diasDisponiveis[estado.currentDiaIndex] || null;
  const hojeKey = getDataKey(new Date());
  const primeiroDiaSemana = new Date(ano, mes, 1).getDay();
  const totalDiasMes = new Date(ano, mes + 1, 0).getDate();

  let html = "";
  for (let i = 0; i < primeiroDiaSemana; i++) {
    html += `<span class="calendario-dia vazio"></span>`;
  }
  for (let dia = 1; dia <= totalDiasMes; dia++) {
    const key = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    const temJogo = estado.diasDisponiveis.includes(key);
    const classes = ["calendario-dia"];
    if (temJogo) classes.push("tem-jogo");
    if (key === diaSelecionadoKey) classes.push("selecionado");
    if (key === hojeKey) classes.push("hoje");
    html += `<button type="button" class="${classes.join(" ")}" data-key="${key}" ${temJogo ? "" : "disabled"}>${dia}</button>`;
  }
  calendarioGrid.innerHTML = html;

  calendarioGrid.querySelectorAll(".calendario-dia.tem-jogo").forEach((btn) => {
    btn.addEventListener("click", () => {
      const idx = estado.diasDisponiveis.indexOf(btn.dataset.key);
      if (idx !== -1) {
        estado.currentDiaIndex = idx;
        renderDiaAtual();
        fecharCalendarioPopover();
      }
    });
  });
}

prevDiaBtn.addEventListener("click", () => {
  if (estado.currentDiaIndex > 0) {
    estado.currentDiaIndex--;
    renderDiaAtual();
  }
});

nextDiaBtn.addEventListener("click", () => {
  if (estado.currentDiaIndex < estado.diasDisponiveis.length - 1) {
    estado.currentDiaIndex++;
    renderDiaAtual();
  }
});

export async function renderDiaAtual() {
  const diaKey = estado.diasDisponiveis[estado.currentDiaIndex];
  const [anoSelecionado, mesSelecionado] = diaKey.split("-").map(Number);
  estado.calendarioAnoMes = { ano: anoSelecionado, mes: mesSelecionado - 1 };
  renderCalendario();
  seletorDataBtn.textContent = formatDiaLabel(diaKey);
  prevDiaBtn.disabled = estado.currentDiaIndex <= 0;
  nextDiaBtn.disabled = estado.currentDiaIndex >= estado.diasDisponiveis.length - 1;

  const jogosDoDia = estado.allJogos.filter((j) => getDataKey(j.data.dataHora) === diaKey);
  const token = ++estado.renderDiaToken;

  const cards = await Promise.all(jogosDoDia.map((jogoDoc) => criarJogoCard(jogoDoc)));
  // Se o usuário trocou de dia enquanto carregava, descarta este resultado.
  if (token !== estado.renderDiaToken) return;

  listaJogosDia.innerHTML = "";
  diaEmptyMsg.style.display = jogosDoDia.length === 0 ? "block" : "none";
  diaEmptyMsg.textContent = "Nenhum jogo cadastrado nesse dia.";
  // Cabeçalho "Rodada N" antes do primeiro jogo de cada rodada do dia.
  let rodadaAnterior = null;
  cards.forEach((card, i) => {
    const rodada = jogosDoDia[i].data.rodada || null;
    if (rodada && rodada !== rodadaAnterior) {
      const titulo = document.createElement("div");
      titulo.className = "rodada-titulo";
      titulo.textContent = `Rodada ${rodada}`;
      listaJogosDia.appendChild(titulo);
    }
    rodadaAnterior = rodada;
    listaJogosDia.appendChild(card);
  });
}

// ===== Pulo automático entre os quadros de placar =====
// Placar quase sempre tem 1 dígito: ao digitar, o cursor vai para o próximo
// quadro (casa → visitante → casa do jogo seguinte). Só pula se o quadro
// estava vazio ao ser tocado ou se o cursor chegou nele pelo próprio pulo.
// Assim, para fazer 10 x 2, basta tocar de volta no "1" e digitar o "0".
function aoFocarPlacar(e) {
  const input = e.target;
  const chegouPorPulo = input.dataset.porPulo === "1";
  delete input.dataset.porPulo;
  input.dataset.pula = chegouPorPulo || input.value === "" ? "1" : "0";
  input.dataset.substituir = chegouPorPulo && input.value !== "" ? "1" : "0";
}

function pularAoDigitar(input) {
  // Chegou por pulo num quadro já preenchido: o número digitado substitui o antigo.
  if (input.dataset.substituir === "1") {
    input.dataset.substituir = "0";
    if (input.value.length > 1) input.value = input.value.slice(-1);
  }
  if (input.value.length > 2) input.value = input.value.slice(0, 2); // placar vai até 99
  // Apagou o quadro: volta a pular quando digitar de novo.
  if (input.value === "") { input.dataset.pula = "1"; return; }
  if (input.dataset.pula !== "1" || !/^\d$/.test(input.value)) return;
  input.dataset.pula = "0";
  const quadros = [...listaJogosDia.querySelectorAll(".placar-input:not(:disabled)")];
  const proximo = quadros[quadros.indexOf(input) + 1];
  if (!proximo) return;
  proximo.dataset.porPulo = "1";
  proximo.focus();
  try { proximo.select(); } catch (_) { /* alguns navegadores não deixam selecionar campo numérico */ }
}

async function criarJogoCard(jogoDoc) {
  const data = jogoDoc.data;
  const gameId = jogoDoc.id;
  const aberto = !data.finalizado && jogoAindaAberto(data);

  const card = document.createElement("div");
  card.className = "jogo-card " + (aberto ? "aberto" : "fechado");

  if (aberto) {
    const meuPalpite = await getPalpite(gameId);

    const inputPlacar = (attr, valor) =>
      `<input type="number" min="0" max="99" step="1" inputmode="numeric" class="placar-input" ${attr}
         aria-label="Gols" value="${valor === undefined || valor === null ? "" : escapeHtml(valor)}">`;

    const pendente = !meuPalpite;
    if (pendente) card.classList.add("pendente");
    const fechaMs = getDataHoraMs(data.dataHora) - UMA_HORA_MS;
    const resta = fechaMs - Date.now();

    card.innerHTML = `
      <div class="jogo-tempo">
        <span class="jogo-hora">${formatHora(data.dataHora)}</span>
        <span class="jogo-status ${pendente ? "pendente" : "aberto"}">${pendente ? "Palpitar" : "Aberto"}</span>
        <span class="jogo-prazo ${resta < 3 * UMA_HORA_MS ? "urgente" : ""}" data-fecha="${fechaMs}"
          title="Tempo que falta para fechar os palpites deste jogo">${formatDuracao(resta)}</span>
      </div>
      <div class="jogo-times">
        <div class="time-linha">
          ${escudoHtml(data.timeCasa)}
          <span class="time-nome">${escapeHtml(data.timeCasa)}</span>
          ${inputPlacar("data-casa", meuPalpite?.placarCasa)}
        </div>
        <div class="time-linha">
          ${escudoHtml(data.timeFora)}
          <span class="time-nome">${escapeHtml(data.timeFora)}</span>
          ${inputPlacar("data-fora", meuPalpite?.placarFora)}
        </div>
      </div>
      <div class="palpite-estado" aria-live="polite"><span class="icone"></span><span class="texto"></span></div>
    `;

    const inputCasa = card.querySelector("[data-casa]");
    const inputFora = card.querySelector("[data-fora]");
    const estadoEl = card.querySelector(".palpite-estado");

    // Mostra ao lado do jogo se o palpite está gravado.
    function mostrarEstado(estado) {
      const textos = {
        salvo: ["✓", "Salvo", "Palpite gravado"],
        salvando: ["", "Salvando", "Gravando o palpite…"],
        incompleto: ["!", "Falta 1 placar", "Preencha os dois placares para gravar"],
        erro: ["!", "Não salvou", "O palpite não foi gravado. Tente de novo."],
        apagado: ["!", "Preencha", "Seu palpite anterior continua gravado até você digitar um novo placar completo"],
        vazio: ["", "", ""]
      };
      const [icone, texto, dica] = textos[estado] || textos.vazio;
      estadoEl.className = "palpite-estado " + estado;
      estadoEl.querySelector(".icone").textContent = icone;
      estadoEl.querySelector(".texto").textContent = texto;
      estadoEl.title = dica;
      card.classList.toggle("salvo", estado === "salvo");
    }

    // Estado conforme o que está digitado agora × o que está gravado.
    function atualizarEstadoDigitado() {
      const c = inputCasa.value.trim(), f = inputFora.value.trim();
      if (c === "" && f === "") mostrarEstado(ultimoSalvo ? "apagado" : "vazio");
      else if (c === "" || f === "") mostrarEstado("incompleto");
      else if (`${lerPlacar(inputCasa)}x${lerPlacar(inputFora)}` === ultimoSalvo) mostrarEstado("salvo");
      else mostrarEstado("salvando");
    }
    let salvando = false;
    let salvarDeNovo = false; // o placar mudou enquanto um salvamento estava em andamento
    let timerDigitacao = null;
    let ultimoSalvo = meuPalpite ? `${meuPalpite.placarCasa}x${meuPalpite.placarFora}` : null;

    // Aceita só inteiros de 0 a 99 (mesma regra do Firestore).
    function lerPlacar(input) {
      const valor = input.value.trim();
      return /^\d{1,2}$/.test(valor) ? parseInt(valor, 10) : null;
    }

    async function salvarPalpiteAutomatico() {
      clearTimeout(timerDigitacao);

      // Revalida o prazo no instante da mudança. A garantia final, à prova de
      // DevTools, vem das Firestore Security Rules — isto é só feedback imediato.
      if (!jogoAindaAberto(data)) {
        showGlobalMessage("O prazo para esse palpite encerrou.", "error");
        renderDiaAtual();
        return;
      }

      // Só salva quando os dois campos estiverem preenchidos.
      if (inputCasa.value.trim() === "" || inputFora.value.trim() === "") {
        atualizarEstadoDigitado();
        return;
      }

      const placarCasa = lerPlacar(inputCasa);
      const placarFora = lerPlacar(inputFora);
      if (placarCasa === null || placarFora === null) {
        showGlobalMessage("O placar deve ser um número inteiro de 0 a 99.", "error");
        mostrarEstado("erro");
        return;
      }

      const chave = `${placarCasa}x${placarFora}`;
      if (chave === ultimoSalvo) {
        mostrarEstado("salvo");
        return;
      }

      if (salvando) {
        salvarDeNovo = true;
        return;
      }
      salvando = true;
      mostrarEstado("salvando");
      try {
        await salvarPalpite(estado.currentUser.uid, gameId, placarCasa, placarFora);
        ultimoSalvo = chave;
        estado.meusPalpites.set(gameId, { placarCasa, placarFora });
        atualizarEstadoDigitado(); // "Salvo", ou "Salvando" se já mudaram de novo
        card.classList.remove("pendente");
        const statusEl = card.querySelector(".jogo-status");
        statusEl.textContent = "Aberto";
        statusEl.className = "jogo-status aberto";
        atualizarPendentes();
        showGlobalMessage(`Palpite salvo: ${data.timeCasa} ${placarCasa} x ${placarFora} ${data.timeFora}.`, "success");
      } catch (err) {
        console.error(err);
        if (err.code === "permission-denied") {
          showGlobalMessage("O prazo para esse palpite encerrou.", "error");
          renderDiaAtual();
        } else {
          showGlobalMessage("Erro ao salvar palpite: " + err.message, "error");
          mostrarEstado("erro");
        }
      } finally {
        salvando = false;
        if (salvarDeNovo) {
          salvarDeNovo = false;
          salvarPalpiteAutomatico();
        }
      }
    }

    // Salva sozinho logo depois que a pessoa para de digitar (sem precisar
    // clicar fora do campo) e também ao sair do campo.
    function agendarSalvamento() {
      clearTimeout(timerDigitacao);
      timerDigitacao = setTimeout(salvarPalpiteAutomatico, 800);
    }

    [inputCasa, inputFora].forEach((input) => {
      input.addEventListener("input", () => {
        pularAoDigitar(input);
        atualizarEstadoDigitado();
        agendarSalvamento();
      });
      input.addEventListener("change", salvarPalpiteAutomatico);
      input.addEventListener("focus", aoFocarPlacar);
    });
    if (ultimoSalvo) mostrarEstado("salvo");
  } else {
    const jaComecou = getDataHoraMs(data.dataHora) <= Date.now();
    let statusTexto;
    if (data.finalizado) statusTexto = "Fim";
    else if (jaComecou) statusTexto = "Em jogo";
    else statusTexto = "Fechado"; // falta 1h ou menos: palpites fechados

    // Vencedor em negrito, perdedor apagado (empate: os dois normais).
    let classeCasa = "", classeFora = "";
    if (data.finalizado) {
      const c = Number(data.placarCasa), f = Number(data.placarFora);
      if (c > f) { classeCasa = "vencedor"; classeFora = "perdedor"; }
      else if (f > c) { classeCasa = "perdedor"; classeFora = "vencedor"; }
    }
    const placarHtml = (valor) => data.finalizado
      ? `<span class="time-placar">${escapeHtml(valor)}</span>`
      : `<span class="time-placar vazio">-</span>`;

    card.innerHTML = `
      <div class="jogo-tempo">
        <span class="jogo-hora">${formatHora(data.dataHora)}</span>
        <span class="jogo-status">${statusTexto}</span>
      </div>
      <div class="jogo-times">
        <div class="time-linha ${classeCasa}">
          ${escudoHtml(data.timeCasa)}
          <span class="time-nome">${escapeHtml(data.timeCasa)}</span>
          ${placarHtml(data.placarCasa)}
        </div>
        <div class="time-linha ${classeFora}">
          ${escudoHtml(data.timeFora)}
          <span class="time-nome">${escapeHtml(data.timeFora)}</span>
          ${placarHtml(data.placarFora)}
        </div>
      </div>
    `;
    card.title = "Ver os palpites deste jogo";

    card.addEventListener("click", () => abrirModalPalpites(gameId, data));
  }

  return card;
}

// ---------- Modal de palpites do jogo ----------
const modalOverlay = document.getElementById("palpitesModalOverlay");
const modalConfronto = document.getElementById("modalConfronto");
const modalResultado = document.getElementById("modalResultado");
const modalTableBody = document.getElementById("modalTableBody");
const modalCloseBtn = document.getElementById("modalCloseBtn");

function fecharModal() {
  modalOverlay.classList.remove("active");
}

modalCloseBtn.addEventListener("click", fecharModal);
modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) fecharModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    fecharModal();
    fecharHistorico();
    fecharPerfil();
  }
});

async function abrirModalPalpites(gameId, data) {
  modalConfronto.textContent = `${data.timeCasa} × ${data.timeFora}`;
  document.querySelector(".modal-titulo").textContent =
    data.rodada ? `Rodada ${data.rodada} · Palpites do jogo` : "Palpites do jogo";
  modalResultado.textContent = data.finalizado
    ? `${data.placarCasa} – ${data.placarFora}`
    : "Aguardando resultado";

  modalTableBody.innerHTML = `<tr><td colspan="5" class="empty-msg">Carregando...</td></tr>`;
  modalOverlay.classList.add("active");

  const doResumo = data.finalizado && estado.palpitesResumoPorJogo?.get(gameId);
  const docsPalpites = doResumo
    ? doResumo
    : await palpitesDoJogo(gameId);
  const linhas = [];
  docsPalpites.forEach((pd) => {
    linhas.push({
      uid: pd.userId,
      nome: estado.participantesNomes.get(pd.userId) || "Participante",
      placarCasa: pd.placarCasa,
      placarFora: pd.placarFora,
      pontos: Number(pd.pontos) || 0,
      acertoExato: !!pd.acertoExato,
      acertoResultado: !!pd.acertoResultado
    });
  });

  linhas.sort((a, b) => {
    if (data.finalizado && b.pontos !== a.pontos) return b.pontos - a.pontos;
    return a.nome.localeCompare(b.nome, "pt-BR");
  });

  if (linhas.length === 0) {
    modalTableBody.innerHTML = `<tr><td colspan="5" class="empty-msg">Nenhum palpite registrado para esse jogo.</td></tr>`;
    return;
  }

  modalTableBody.innerHTML = linhas
    .map((l, idx) => {
      const isUsuario = l.uid === estado.currentUser.uid;
      let tipoHtml = "-";
      let pontosHtml = "-";

      if (data.finalizado) {
        tipoHtml = badgeCategoria(categoriaDe(l, data));
        pontosHtml = `${l.pontos} pts`;
      }

      return `
        <tr class="${isUsuario ? "linha-usuario" : ""}">
          <td>${idx + 1}</td>
          <td><span class="nome-com-avatar">${avatarHtml(l.uid, l.nome)}${escapeHtml(l.nome)}</span></td>
          <td>${escapeHtml(l.placarCasa)} x ${escapeHtml(l.placarFora)}</td>
          <td>${tipoHtml}</td>
          <td>${pontosHtml}</td>
        </tr>
      `;
    })
    .join("");
}
