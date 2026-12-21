// Participante: aba Bônus (perguntas e respostas).
import { listarPerguntas, minhasRespostas as lerMinhasRespostas, salvarResposta, respostasDaPergunta } from "../../services/bonus.js";
import { escapeHtml } from "../../core/dom.js";
import { atualizarPendentes } from "./avisos.js";
import { showGlobalMessage, estado } from "./comum.js";

// ---------- Bônus ----------
export function bonusFechado(p) {
  return !(p.prazoMs > Date.now());
}

export async function loadBonus() {
  try {
    estado.bonusPerguntas = (await listarPerguntas())
      // Abertas primeiro (prazo mais próximo no topo), depois as encerradas (mais recentes no topo).
      .sort((a, b) => {
        const fa = bonusFechado(a), fb = bonusFechado(b);
        if (fa !== fb) return fa ? 1 : -1;
        return fa ? b.prazoMs - a.prazoMs : a.prazoMs - b.prazoMs;
      });

    estado.minhasRespostas = await lerMinhasRespostas(estado.currentUser.uid);
    estado.bonusDisponivel = true;
  } catch (err) {
    // Provavelmente as regras novas do Firestore ainda não foram publicadas.
    console.error(err);
    estado.bonusPerguntas = [];
    estado.bonusDisponivel = false;
  }
}

function nomesDosTimes() {
  const nomes = new Set();
  estado.allJogos.forEach((j) => { nomes.add(j.data.timeCasa); nomes.add(j.data.timeFora); });
  return [...nomes].filter(Boolean).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

function formatPrazoBonus(p) {
  const dt = new Date(p.prazoMs);
  if (isNaN(dt.getTime())) return "sem prazo definido";
  return dt.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

export function renderBonus() {
  const lista = document.getElementById("listaBonus");
  const vazio = document.getElementById("bonusEmptyMsg");
  lista.innerHTML = "";

  if (!estado.bonusDisponivel) {
    vazio.style.display = "block";
    vazio.textContent = "As perguntas bônus ainda não estão disponíveis.";
    return;
  }
  vazio.style.display = estado.bonusPerguntas.length === 0 ? "block" : "none";
  vazio.textContent = "Nenhuma pergunta bônus cadastrada ainda.";

  const times = nomesDosTimes();

  estado.bonusPerguntas.forEach((p) => {
    const minha = estado.minhasRespostas.get(p.id);
    const fechada = bonusFechado(p);
    const card = document.createElement("div");
    card.className = "bonus-card" + (!fechada && !minha ? " pendente" : "");

    let corpo;
    if (!fechada) {
      const usarLista = p.tipo === "time" && times.length > 0;
      const campo = usarLista
        ? `<select data-resposta><option value="">Escolha um time…</option>${times
            .map((t) => `<option value="${escapeHtml(t)}" ${minha?.resposta === t ? "selected" : ""}>${escapeHtml(t)}</option>`)
            .join("")}</select>`
        : `<input type="text" data-resposta maxlength="60" placeholder="Sua resposta" value="${escapeHtml(minha?.resposta ?? "")}">`;
      corpo = `
        <div class="bonus-form">${campo}<button type="button" data-salvar>Salvar</button></div>
        <div class="bonus-status" data-status>${minha ? `Resposta salva: <strong>${escapeHtml(minha.resposta)}</strong>` : "Você ainda não respondeu."}</div>
      `;
    } else {
      let resultado = "";
      if (minha && typeof minha.pontos === "number") {
        resultado = minha.pontos > 0
          ? ` <span class="bonus-acertou">✓ +${minha.pontos} pts</span>`
          : ` <span class="bonus-errou">✗ 0 pts</span>`;
      } else if (minha) {
        resultado = " (aguardando correção)";
      }
      corpo = `
        <div class="bonus-status">Sua resposta: ${minha ? `<strong>${escapeHtml(minha.resposta)}</strong>${resultado}` : "não respondeu"}</div>
        <button type="button" class="link-btn" data-ver-todas>Ver respostas de todos</button>
        <div class="bonus-todas" data-todas></div>
      `;
    }

    card.innerHTML = `
      <div class="bonus-topo">
        <span class="bonus-texto">${escapeHtml(p.texto)}</span>
        <span class="bonus-pontos">+${escapeHtml(p.pontos)} pts</span>
      </div>
      <div class="bonus-prazo">${fechada ? "Respostas encerradas em " : "Responda até "}${formatPrazoBonus(p)}</div>
      ${corpo}
    `;

    if (!fechada) {
      const campo = card.querySelector("[data-resposta]");
      const botao = card.querySelector("[data-salvar]");
      const status = card.querySelector("[data-status]");
      botao.addEventListener("click", async () => {
        const resposta = campo.value.trim();
        if (!resposta) {
          showGlobalMessage("Preencha a resposta antes de salvar.", "error");
          return;
        }
        if (bonusFechado(p)) {
          showGlobalMessage("O prazo dessa pergunta encerrou.", "error");
          renderBonus();
          return;
        }
        botao.disabled = true;
        try {
          const dados = await salvarResposta(estado.currentUser.uid, p.id, resposta);
          estado.minhasRespostas.set(p.id, dados);
          status.innerHTML = `Resposta salva: <strong>${escapeHtml(resposta)}</strong>`;
          card.classList.remove("pendente");
          atualizarPendentes();
          showGlobalMessage("Resposta do bônus salva.", "success");
        } catch (err) {
          console.error(err);
          if (err.code === "permission-denied") {
            showGlobalMessage("Não foi possível salvar: o prazo dessa pergunta pode ter encerrado.", "error");
          } else {
            showGlobalMessage("Erro ao salvar resposta: " + err.message, "error");
          }
        } finally {
          botao.disabled = false;
        }
      });
    } else {
      const botao = card.querySelector("[data-ver-todas]");
      const destino = card.querySelector("[data-todas]");
      botao.addEventListener("click", async () => {
        botao.disabled = true;
        destino.textContent = "Carregando...";
        try {
          const linhas = await respostasDaPergunta(p.id);
          linhas.sort((a, b) =>
            (estado.participantesNomes.get(a.userId) || "").localeCompare(estado.participantesNomes.get(b.userId) || "", "pt-BR"));
          destino.innerHTML = linhas.length === 0
            ? "Ninguém respondeu essa pergunta."
            : `<ul>${linhas.map((r) => {
                const marca = typeof r.pontos === "number" ? (r.pontos > 0 ? " <span class=\"bonus-acertou\">✓</span>" : "") : "";
                return `<li><strong>${escapeHtml(estado.participantesNomes.get(r.userId) || "Participante")}:</strong> ${escapeHtml(r.resposta)}${marca}</li>`;
              }).join("")}</ul>`;
          botao.hidden = true;
        } catch (err) {
          console.error(err);
          destino.textContent = "Erro ao carregar as respostas.";
          botao.disabled = false;
        }
      });
    }

    lista.appendChild(card);
  });
}

export function renderRegrasBonus() {
  const destino = document.getElementById("regrasBonus");
  if (!estado.bonusDisponivel || estado.bonusPerguntas.length === 0) {
    destino.innerHTML = `<p class="texto-intro">Nenhuma pergunta bônus cadastrada ainda. Quando houver, elas aparecem na aba <strong>Bônus</strong> com o prazo e os pontos de cada uma.</p>`;
    return;
  }
  destino.innerHTML = `
    <ul>
      <li>Cada pergunta tem um prazo para resposta. Depois dele, a resposta fica travada e as respostas de todos ficam visíveis.</li>
      <li>Quando o resultado sair, o administrador corrige e os pontos entram no ranking geral.</li>
    </ul>
    <table class="regras-tabela" style="margin-top:10px;">
      <thead><tr><th>Pergunta</th><th>Pontos</th><th>Prazo</th></tr></thead>
      <tbody>
        ${estado.bonusPerguntas.map((p) => `<tr><td>${escapeHtml(p.texto)}</td><td><strong>${escapeHtml(p.pontos)}</strong></td><td>${formatPrazoBonus(p)}</td></tr>`).join("")}
      </tbody>
    </table>
  `;
}
