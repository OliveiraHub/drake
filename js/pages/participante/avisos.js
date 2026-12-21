// Participante: aviso de palpites pendentes e relógio dos prazos.
import { getDataHoraMs } from "../../core/date.js";
import { UMA_HORA_MS, DIAS_AVISO_PENDENTES } from "../../config/constants.js";
import { escapeHtml } from "../../core/dom.js";
import { bonusFechado, renderBonus } from "./bonus.js";
import { jogoAindaAberto, formatDuracao, getDataKey, estado } from "./comum.js";
import { renderDiaAtual } from "./palpites.js";

// ---------- Aviso de palpites pendentes ----------
let proximoPendente = null;

export function atualizarPendentes() {
  const aviso = document.getElementById("avisoPendentes");
  const badgePalpites = document.getElementById("badgePalpites");
  const badgeBonus = document.getElementById("badgeBonus");

  // Só cobra os jogos que começam nos próximos DIAS_AVISO_PENDENTES dias.
  const limiteMs = Date.now() + DIAS_AVISO_PENDENTES * 24 * UMA_HORA_MS;
  const jogosPendentes = estado.meusPalpitesCarregados
    ? estado.allJogos
        .filter((j) => !j.data.finalizado && jogoAindaAberto(j.data) && !estado.meusPalpites.has(j.id) &&
          getDataHoraMs(j.data.dataHora) <= limiteMs)
        .sort((a, b) => getDataHoraMs(a.data.dataHora) - getDataHoraMs(b.data.dataHora))
    : [];
  const bonusPendentes = estado.bonusPerguntas.filter((p) => !bonusFechado(p) && !estado.minhasRespostas.has(p.id));

  badgePalpites.hidden = jogosPendentes.length === 0;
  badgePalpites.textContent = jogosPendentes.length;
  badgeBonus.hidden = bonusPendentes.length === 0;
  badgeBonus.textContent = bonusPendentes.length;

  if (jogosPendentes.length === 0 && bonusPendentes.length === 0) {
    aviso.hidden = true;
    proximoPendente = null;
    return;
  }

  const partes = [];
  if (jogosPendentes.length > 0) {
    proximoPendente = jogosPendentes[0];
    const resta = getDataHoraMs(proximoPendente.data.dataHora) - UMA_HORA_MS - Date.now();
    partes.push(
      `Você ainda não palpitou em <strong>${jogosPendentes.length} jogo${jogosPendentes.length > 1 ? "s" : ""}</strong> dos próximos ${DIAS_AVISO_PENDENTES} dias. ` +
      `O próximo (${escapeHtml(proximoPendente.data.timeCasa)} x ${escapeHtml(proximoPendente.data.timeFora)}) fecha em <strong>${formatDuracao(resta)}</strong>.`
    );
  } else {
    proximoPendente = null;
  }
  if (bonusPendentes.length > 0) {
    partes.push(
      `${partes.length ? "Também há" : "Há"} <strong>${bonusPendentes.length} pergunta${bonusPendentes.length > 1 ? "s" : ""} bônus</strong> sem resposta.`
    );
  }

  document.getElementById("avisoPendentesTexto").innerHTML = partes.join(" ");
  document.getElementById("irProximoPendenteBtn").hidden = !proximoPendente;
  document.getElementById("irBonusBtn").hidden = bonusPendentes.length === 0;
  aviso.hidden = false;
}

document.getElementById("irProximoPendenteBtn").addEventListener("click", () => {
  if (!proximoPendente) return;
  const idx = estado.diasDisponiveis.indexOf(getDataKey(proximoPendente.data.dataHora));
  if (idx !== -1) {
    estado.currentDiaIndex = idx;
    renderDiaAtual();
  }
});

document.getElementById("irBonusBtn").addEventListener("click", () => {
  document.querySelector('.tab-btn[data-tab="bonus"]').click();
});

// ---------- Relógio do prazo ----------
// A cada 30 s atualiza o "fecha em..." dos jogos abertos. Quando um prazo
// termina, redesenha o dia para o jogo aparecer como fechado.
setInterval(() => {
  let algumExpirou = false;
  document.querySelectorAll(".jogo-prazo[data-fecha]").forEach((el) => {
    const resta = Number(el.dataset.fecha) - Date.now();
    if (resta <= 0) {
      algumExpirou = true;
    } else {
      el.textContent = formatDuracao(resta);
      el.classList.toggle("urgente", resta < 3 * UMA_HORA_MS);
    }
  });
  if (algumExpirou && estado.diasDisponiveis.length > 0) renderDiaAtual();
  const algumBonusExpirou = estado.bonusPerguntas.some(
    (p) => p.prazoMs <= Date.now() && p.prazoMs > Date.now() - 30000
  );
  if (algumBonusExpirou) renderBonus();
  if (estado.currentUser) atualizarPendentes();
}, 30000);
