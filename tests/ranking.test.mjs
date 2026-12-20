import { test } from "node:test";
import assert from "node:assert/strict";
import { montarRanking, ordenarRanking } from "../js/features/ranking.js";

const usuarios = new Map([["a", { nome: "Ana" }], ["b", { nome: "Bruno" }], ["c", { nome: "Carla" }], ["d", { nome: "Diego" }]]);
const jogos = new Map([
  ["j1", { finalizado: true, rodada: 1 }],
  ["j2", { finalizado: true, rodada: 2 }],
  ["j3", { finalizado: false, rodada: 2 }]
]);
const palpites = [
  { userId: "a", gameId: "j1", pontos: 35, acertoExato: true },
  { userId: "b", gameId: "j1", pontos: 25, acertoResultado: true },
  { userId: "b", gameId: "j2", pontos: 10, acertoResultado: true },
  { userId: "c", gameId: "j2", pontos: 35, acertoExato: true },
  { userId: "d", gameId: "j3", pontos: 50 } // jogo não finalizado: não conta
];

test("ranking geral soma jogos finalizados e bônus", () => {
  const r = montarRanking({ usuarios, palpites, respostasBonus: [{ userId: "d", pontos: 50 }], jogos });
  assert.deepEqual(r.map((x) => [x.posicao, x.nome, x.pontos]),
    [[1, "Diego", 50], [2, "Ana", 35], [2, "Carla", 35], [4, "Bruno", 35]]);
  assert.equal(r[0].pontosBonus, 50);
});

test("empate em pontos: desempata por acertos exatos, depois por resultados", () => {
  const r = montarRanking({ usuarios, palpites, jogos });
  // Ana e Carla: 35 pts e 1 exato cada → mesma posição. Bruno: 35 pts, 0 exato → atrás.
  assert.deepEqual(r.map((x) => [x.posicao, x.nome]), [[1, "Ana"], [1, "Carla"], [3, "Bruno"], [4, "Diego"]]);
});

test("ranking da rodada ignora outras rodadas e o bônus", () => {
  const r = montarRanking({ usuarios, palpites, respostasBonus: [{ userId: "d", pontos: 50 }], jogos, filtro: "2" });
  assert.deepEqual(r.map((x) => [x.posicao, x.nome, x.pontos]),
    [[1, "Carla", 35], [2, "Bruno", 10], [3, "Ana", 0], [3, "Diego", 0]]);
});

test("palpite ou resposta de quem não está na lista é ignorado", () => {
  const r = montarRanking({ usuarios, palpites: [{ userId: "x", gameId: "j1", pontos: 99 }],
    respostasBonus: [{ userId: "x", pontos: 99 }], jogos });
  assert.equal(r.length, 4);
  assert.ok(r.every((x) => x.pontos === 0));
});

test("ordenarRanking: empate total divide a posição (1º, 1º, 3º)", () => {
  const r = ordenarRanking([
    { nome: "B", pontos: 10, acertosExatos: 1, acertosResultado: 0 },
    { nome: "A", pontos: 10, acertosExatos: 1, acertosResultado: 0 },
    { nome: "C", pontos: 5, acertosExatos: 0, acertosResultado: 1 }
  ]);
  assert.deepEqual(r.map((x) => `${x.posicao}º ${x.nome}`), ["1º A", "1º B", "3º C"]);
});
