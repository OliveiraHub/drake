// Admin: importar jogos de uma planilha Excel.
// A interpretação das linhas fica em js/features/planilha.js (testada em tests/planilha.test.mjs).
import { mostrarCarregando } from "../../core/loading.js";
import { importarJogos } from "../../services/jogos.js";
import { linhasParaJogos } from "../../features/planilha.js";
import { showGlobalMessage } from "./comum.js";
import { loadJogos } from "./jogos.js";

// ---------- Importar jogos via Excel ----------
const importJogosInput = document.getElementById("importJogosInput");
const importJogosBtn = document.getElementById("importJogosBtn");

async function lerPlanilhaJogos(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const primeiraAba = workbook.SheetNames[0];
  const linhas = XLSX.utils.sheet_to_json(workbook.Sheets[primeiraAba], { defval: "" });
  return linhasParaJogos(linhas);
}

importJogosBtn.addEventListener("click", async () => {
  const file = importJogosInput.files[0];
  if (!file) {
    showGlobalMessage("Selecione um arquivo Excel primeiro.", "error");
    return;
  }

  const pararCarregando = mostrarCarregando(importJogosBtn, "Importando…");
  try {
    const { jogos, ignoradas } = await lerPlanilhaJogos(file);

    if (jogos.length === 0) {
      showGlobalMessage("Nenhum jogo válido encontrado na planilha. Confira os cabeçalhos (Casa, Visitante, Data, Hora).", "error");
      return;
    }

    await importarJogos(jogos);

    let msg = `${jogos.length} jogo(s) importado(s) com sucesso.`;
    if (ignoradas.length > 0) {
      msg += ` ${ignoradas.length} linha(s) ignorada(s) (linhas: ${ignoradas.join(", ")}).`;
    }
    showGlobalMessage(msg, "success");
    importJogosInput.value = "";
    loadJogos();
  } catch (err) {
    console.error(err);
    showGlobalMessage("Erro ao importar planilha: " + err.message, "error");
  } finally {
    pararCarregando();
  }
});
