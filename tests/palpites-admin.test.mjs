// Testes dos palpites no lado do admin (listar, corrigir, excluir).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { configurarBackend, aoGravar } from "../js/services/backend.js";
import { criarBancoDeMentira } from "./banco-de-mentira.mjs";
import { listarTodosPalpites, corrigirPalpite, excluirPalpite } from "../js/services/palpites.js";

let banco;
beforeEach(() => {
  banco = criarBancoDeMentira({
    palpites: {
      a_j1: { userId: "a", gameId: "j1", placarCasa: 1, placarFora: 0, pontos: 20, categoria: "vencedor_dif" },
      b_j2: { userId: "b", gameId: "j2", placarCasa: 0, placarFora: 0 }
    }
  });
  configurarBackend(banco);
});
const p = (id) => banco.colecoes.palpites.get(id);

test("listar todos", async () => {
  assert.deepEqual((await listarTodosPalpites()).map((x) => x.id).sort(), ["a_j1", "b_j2"]);
});

test("corrigir em jogo com resultado: recalcula os pontos", async () => {
  await corrigirPalpite("a_j1", 2, 1, { finalizado: true, placarCasa: 2, placarFora: 1 });
  assert.deepEqual(p("a_j1"), { userId: "a", gameId: "j1", placarCasa: 2, placarFora: 1,
    pontos: 35, categoria: "exato", acertoExato: true, acertoResultado: false });
});

test("corrigir em jogo sem resultado: só muda o placar", async () => {
  await corrigirPalpite("b_j2", 3, 1, { finalizado: false });
  assert.deepEqual(p("b_j2"), { userId: "b", gameId: "j2", placarCasa: 3, placarFora: 1 });
  await corrigirPalpite("b_j2", 0, 2, null); // jogo excluído
  assert.equal(p("b_j2").placarFora, 2);
});

test("corrigir com placar inválido não grava", async () => {
  await assert.rejects(corrigirPalpite("a_j1", 100, 0, null), /Placar/);
  await assert.rejects(corrigirPalpite("a_j1", "2", 0, null), /Placar/);
  assert.equal(banco.gravacoes.length, 0);
});

test("corrigir e excluir avisam o ranking", async () => {
  const avisos = [];
  const desligar = aoGravar((c) => avisos.push(c));
  await corrigirPalpite("a_j1", 2, 1, { finalizado: true, placarCasa: 2, placarFora: 1 });
  await excluirPalpite("b_j2");
  desligar();
  assert.deepEqual(avisos, ["palpites/a_j1", "palpites/b_j2"]);
  assert.ok(!banco.colecoes.palpites.has("b_j2"));
});
