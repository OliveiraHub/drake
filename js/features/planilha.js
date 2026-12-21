// Leitura da planilha de jogos (importação no painel do admin).
// Aqui só ficam as regras de interpretação das linhas — sem tela e sem Excel —
// para poder ser testado sozinho (tests/planilha.test.mjs).
//
// Cabeçalhos aceitos (maiúsculas e espaços não importam):
//   Casa | Visitante | Data | Hora (opcional) | Rodada (opcional)

// Rodada: vazio → null; "3" ou "Rodada 3" → 3; qualquer outra coisa → undefined (inválida).
export function lerRodada(valor) {
  const v = String(valor ?? "").trim();
  if (v === "") return null;
  const m = v.match(/^(?:rodada\s*)?(\d{1,2})$/i);
  if (!m) return undefined;
  const n = parseInt(m[1], 10);
  return n >= 1 ? n : undefined;
}

// Data: célula de data do Excel (Date) ou texto "dd/mm/aaaa" (ou "dd/mm/aa").
export function excelDataParaPartes(valor) {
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

// Hora: célula de hora do Excel (Date ou fração do dia, ex.: 0,5 = 12:00) ou texto "hh:mm".
export function excelHoraParaPartes(valor) {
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

// linhas: o que o SheetJS devolve (uma lista de objetos { "Casa": ..., "Data": ... }).
// Devolve { jogos: [{ timeCasa, timeFora, dataHora (Date), rodada }], ignoradas: [nº da linha no Excel] }.
export function linhasParaJogos(linhas) {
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
