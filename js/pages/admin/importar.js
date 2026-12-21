// Admin: importar jogos de uma planilha Excel.
import { mostrarCarregando } from "../../core/loading.js";
import { importarJogos, cadastrarJogo } from "../../services/jogos.js";
import { showGlobalMessage } from "./comum.js";
import { lerRodada, loadJogos, formJogo } from "./jogos.js";

// ---------- Importar jogos via Excel ----------
const importJogosInput = document.getElementById("importJogosInput");
const importJogosBtn = document.getElementById("importJogosBtn");

function excelDataParaPartes(valor) {
  if (valor instanceof Date) {
    // O SheetJS (cellDates:true) gera o Date já ajustado para ser lido
    // com os getters locais (não UTC) — usar getUTC* aqui causa um
    // desvio de fuso horário (ex.: 19h virando 22h06 no fuso de SP).
    return { ano: valor.getFullYear(), mes: valor.getMonth(), dia: valor.getDate() };
  }
  if (typeof valor === "string") {
    const m = valor.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (m) {
      let ano = parseInt(m[3], 10);
      if (ano < 100) ano += 2000;
      return { ano, mes: parseInt(m[2], 10) - 1, dia: parseInt(m[1], 10) };
    }
  }
  return null;
}

function excelHoraParaPartes(valor) {
  if (valor instanceof Date) {
    // Mesmo motivo do excelDataParaPartes: usar getters locais, não UTC.
    return { hora: valor.getHours(), minuto: valor.getMinutes() };
  }
  if (typeof valor === "number") {
    const totalMin = Math.round(valor * 24 * 60);
    return { hora: Math.floor(totalMin / 60) % 24, minuto: totalMin % 60 };
  }
  if (typeof valor === "string") {
    const m = valor.trim().match(/^(\d{1,2}):(\d{2})/);
    if (m) {
      return { hora: parseInt(m[1], 10), minuto: parseInt(m[2], 10) };
    }
  }
  return null;
}

async function lerPlanilhaJogos(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const primeiraAba = workbook.SheetNames[0];
  const linhas = XLSX.utils.sheet_to_json(workbook.Sheets[primeiraAba], { defval: "" });

  const jogos = [];
  const ignoradas = [];

  linhas.forEach((linha, idx) => {
    const chaves = Object.keys(linha).reduce((acc, k) => {
      acc[k.trim().toLowerCase()] = linha[k];
      return acc;
    }, {});

    const timeCasa = String(chaves["casa"] ?? "").trim();
    const timeFora = String(chaves["visitante"] ?? "").trim();
    const dataValor = chaves["data"];
    const horaValor = chaves["hora"];

    if (!timeCasa || !timeFora || dataValor === undefined || dataValor === "") {
      ignoradas.push(idx + 2);
      return;
    }

    const dataPartes = excelDataParaPartes(dataValor);
    if (!dataPartes) {
      ignoradas.push(idx + 2);
      return;
    }

    let hora = 0, minuto = 0;
    if (horaValor !== undefined && horaValor !== "") {
      const horaPartes = excelHoraParaPartes(horaValor);
      if (horaPartes) {
        hora = horaPartes.hora;
        minuto = horaPartes.minuto;
      }
    }

    const dataHora = new Date(dataPartes.ano, dataPartes.mes, dataPartes.dia, hora, minuto);
    if (isNaN(dataHora.getTime())) {
      ignoradas.push(idx + 2);
      return;
    }

    // Rodada é opcional; valor inválido na planilha é simplesmente ignorado.
    const rodada = lerRodada(chaves["rodada"]) ?? null;

    jogos.push({ timeCasa, timeFora, dataHora, rodada });
  });

  return { jogos, ignoradas };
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

formJogo.addEventListener("submit", async (e) => {
  e.preventDefault();
  const timeCasa = document.getElementById("jogoTimeCasa").value.trim();
  const timeFora = document.getElementById("jogoTimeFora").value.trim();
  const dataHora = document.getElementById("jogoDataHora").value;
  const rodada = lerRodada(document.getElementById("jogoRodada").value);

  if (!timeCasa || !timeFora || !dataHora) return;
  if (rodada === undefined) {
    showGlobalMessage("Rodada inválida: use um número de 1 a 99 ou deixe em branco.", "error");
    return;
  }

  const dataHoraDate = new Date(dataHora);
  if (isNaN(dataHoraDate.getTime())) {
    showGlobalMessage("Data/hora inválida.", "error");
    return;
  }

  try {
    await cadastrarJogo({ timeCasa, timeFora, dataHora: dataHoraDate, rodada });
    formJogo.reset();
    showGlobalMessage("Jogo cadastrado com sucesso.", "success");
    loadJogos();
  } catch (err) {
    console.error(err);
    showGlobalMessage("Erro ao cadastrar jogo: " + err.message, "error");
  }
});
