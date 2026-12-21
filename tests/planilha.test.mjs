// Testes da leitura da planilha de jogos (js/features/planilha.js).
// As datas são montadas com o fuso do computador (new Date(ano, mes, dia, h, m)),
// igual ao que o SheetJS entrega com cellDates:true — então valem em qualquer fuso.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lerRodada, excelDataParaPartes, excelHoraParaPartes, linhasParaJogos } from "../js/features/planilha.js";

const quando = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

test("rodada: vazio, número, 'Rodada N' e inválidos", () => {
  assert.equal(lerRodada(""), null);
  assert.equal(lerRodada(null), null);
  assert.equal(lerRodada(undefined), null);
  assert.equal(lerRodada("3"), 3);
  assert.equal(lerRodada(5), 5);
  assert.equal(lerRodada(" 7 "), 7);
  assert.equal(lerRodada("Rodada 3"), 3);
  assert.equal(lerRodada("rodada12"), 12);
  assert.equal(lerRodada("0"), undefined);
  assert.equal(lerRodada("100"), undefined);
  assert.equal(lerRodada("abc"), undefined);
  assert.equal(lerRodada("3ª"), undefined);
});

test("data: célula de data do Excel e texto dd/mm/aaaa", () => {
  assert.deepEqual(excelDataParaPartes(new Date(2027, 0, 10)), { ano: 2027, mes: 0, dia: 10 });
  assert.deepEqual(excelDataParaPartes("10/01/2027"), { ano: 2027, mes: 0, dia: 10 });
  assert.deepEqual(excelDataParaPartes(" 1/2/27 "), { ano: 2027, mes: 1, dia: 1 });
  // formatos não aceitos
  assert.equal(excelDataParaPartes("2027-01-10"), null);
  assert.equal(excelDataParaPartes("10-01-2027"), null);
  assert.equal(excelDataParaPartes(46397), null); // número de série do Excel (só vem assim sem cellDates)
  assert.equal(excelDataParaPartes(""), null);
});

test("hora: célula de hora do Excel (Date ou fração do dia) e texto hh:mm", () => {
  assert.deepEqual(excelHoraParaPartes(new Date(1899, 11, 30, 19, 30)), { hora: 19, minuto: 30 });
  assert.deepEqual(excelHoraParaPartes(0.5), { hora: 12, minuto: 0 });
  assert.deepEqual(excelHoraParaPartes(19 / 24), { hora: 19, minuto: 0 });
  assert.deepEqual(excelHoraParaPartes(0.6875), { hora: 16, minuto: 30 });
  assert.deepEqual(excelHoraParaPartes("16:00"), { hora: 16, minuto: 0 });
  assert.deepEqual(excelHoraParaPartes("9:05"), { hora: 9, minuto: 5 });
  assert.deepEqual(excelHoraParaPartes("21:30:00"), { hora: 21, minuto: 30 });
  assert.equal(excelHoraParaPartes("16h"), null);
  assert.equal(excelHoraParaPartes(""), null);
});

test("linhas completas viram jogos, na ordem da planilha", () => {
  const { jogos, ignoradas } = linhasParaJogos([
    { Casa: "Palmeiras", Visitante: "Santos", Data: new Date(2027, 0, 10), Hora: new Date(1899, 11, 30, 16, 0), Rodada: 1 },
    { Casa: "Corinthians", Visitante: "São Paulo", Data: "11/01/2027", Hora: "18:30", Rodada: "Rodada 2" },
    { Casa: "Guarani", Visitante: "Ponte Preta", Data: "12/01/2027", Hora: 0.8125, Rodada: "" }
  ]);
  assert.deepEqual(ignoradas, []);
  assert.deepEqual(jogos.map((j) => [j.timeCasa, j.timeFora, quando(j.dataHora), j.rodada]), [
    ["Palmeiras", "Santos", "2027-01-10 16:00", 1],
    ["Corinthians", "São Paulo", "2027-01-11 18:30", 2],
    ["Guarani", "Ponte Preta", "2027-01-12 19:30", null]
  ]);
});

test("cabeçalhos com maiúsculas e espaços, colunas a mais e nomes com espaços sobrando", () => {
  const { jogos } = linhasParaJogos([
    { " CASA ": "  Bahia ", "visitante": "Vitória  ", " Data": "05/02/2027", "HORA ": "20:00", "Estádio": "Fonte Nova" }
  ]);
  assert.equal(jogos.length, 1);
  assert.deepEqual([jogos[0].timeCasa, jogos[0].timeFora, quando(jogos[0].dataHora)], ["Bahia", "Vitória", "2027-02-05 20:00"]);
});

test("linhas incompletas ou com data inválida são puladas e informadas pelo nº da linha no Excel", () => {
  const { jogos, ignoradas } = linhasParaJogos([
    { Casa: "Palmeiras", Visitante: "Santos", Data: "10/01/2027", Hora: "16:00" }, // linha 2: ok
    { Casa: "Corinthians", Visitante: "", Data: "10/01/2027", Hora: "16:00" },     // linha 3: sem visitante
    { Casa: "", Visitante: "", Data: "", Hora: "" },                                // linha 4: vazia
    { Casa: "Bahia", Visitante: "Vitória", Data: "2027-01-10", Hora: "16:00" },     // linha 5: data em outro formato
    { Casa: "Santos", Visitante: "Mirassol", Data: "", Hora: "16:00" },             // linha 6: sem data
    { Casa: "Mirassol", Visitante: "Novorizontino", Data: "15/01/2027" }            // linha 7: ok (sem hora)
  ]);
  assert.deepEqual(jogos.map((j) => j.timeCasa), ["Palmeiras", "Mirassol"]);
  assert.deepEqual(ignoradas, [3, 4, 5, 6]);
});

test("sem hora, ou hora num formato não reconhecido: o jogo entra à meia-noite (comportamento atual)", () => {
  const { jogos } = linhasParaJogos([
    { Casa: "A", Visitante: "B", Data: "10/01/2027", Hora: "" },
    { Casa: "C", Visitante: "D", Data: "10/01/2027", Hora: "16h" }
  ]);
  assert.deepEqual(jogos.map((j) => quando(j.dataHora)), ["2027-01-10 00:00", "2027-01-10 00:00"]);
});

test("rodada inválida na planilha não impede o jogo: fica sem rodada", () => {
  const { jogos } = linhasParaJogos([
    { Casa: "A", Visitante: "B", Data: "10/01/2027", Rodada: "abc" },
    { Casa: "C", Visitante: "D", Data: "10/01/2027", Rodada: 0 },
    { Casa: "E", Visitante: "F", Data: "10/01/2027", Rodada: "Rodada 4" }
  ]);
  assert.deepEqual(jogos.map((j) => j.rodada), [null, null, 4]);
});

test("planilha vazia", () => {
  assert.deepEqual(linhasParaJogos([]), { jogos: [], ignoradas: [] });
});
