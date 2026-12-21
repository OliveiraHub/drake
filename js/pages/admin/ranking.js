// Admin: ranking pronto (recálculo automático de resumo/ranking).
import { formatDataHora } from "../../core/date.js";
import { iniciarRecalculoAutomatico } from "../../services/ranking-pronto.js";
import { lerResumoRanking } from "../../services/resumo.js";
import { showGlobalMessage } from "./comum.js";

const rankingStatus = document.getElementById("rankingStatus");
const recalcularRankingBtn = document.getElementById("recalcularRankingBtn");

function mostrarStatusRanking(ts) {
  rankingStatus.textContent = ts ? `Ranking atualizado em ${formatDataHora(ts)}` : "Ranking ainda não gerado";
}

// Recálculo automático: espera 2 s depois da última alteração e grava resumo/ranking.
const recalculoRanking = iniciarRecalculoAutomatico({
  aoAgendar: () => { rankingStatus.textContent = "Ranking: atualizando…"; },
  aoIniciar: () => { recalcularRankingBtn.disabled = true; },
  aoTerminar: ({ atualizadoEm }) => mostrarStatusRanking(atualizadoEm),
  aoFalhar: (err) => {
    console.error(err);
    rankingStatus.textContent = "Erro ao atualizar o ranking: " + err.message;
  },
  aoFinalizar: () => { recalcularRankingBtn.disabled = false; }
});

export async function verificarResumoRanking() {
  try {
    const resumo = await lerResumoRanking();
    if (resumo) mostrarStatusRanking(resumo.atualizadoEm);
    else await recalculoRanking.executarAgora();
  } catch (err) {
    console.error(err);
    rankingStatus.textContent = "Ranking pronto indisponível: publique as regras novas do Firestore.";
  }
}

recalcularRankingBtn.addEventListener("click", async () => {
  await recalculoRanking.executarAgora();
  if (!rankingStatus.textContent.startsWith("Erro")) showGlobalMessage("Ranking atualizado para os participantes.", "success");
});
