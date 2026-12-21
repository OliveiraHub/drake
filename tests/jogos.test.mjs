// Testes do serviço de jogos (cadastro, resultado, exclusão).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { configurarBackend, aoGravar } from "../js/services/backend.js";
import { criarBancoDeMentira } from "./banco-de-mentira.mjs";
import { listarJogos, cadastrarJogo, importarJogos, salvarJogo, excluirJogo, excluirJogos, excluirTodosJogos } from "../js/services/jogos.js";

const data = (iso) => ({ toDate: () => new Date(iso) });
let banco;
beforeEach(() => {
  banco = criarBancoDeMentira({
    jogos: {
      j1: { timeCasa: "Palmeiras", timeFora: "Santos", dataHora: data("2027-01-18T19:00:00Z"), rodada: 1, finalizado: false, placarCasa: null, placarFora: null },
      j2: { timeCasa: "Guarani", timeFora: "Mirassol", dataHora: data("2027-01-19T19:00:00Z"), rodada: 1, finalizado: false, placarCasa: null, placarFora: null }
    },
    palpites: {
      a_j1: { userId: "a", gameId: "j1", placarCasa: 2, placarFora: 1 },
      b_j1: { userId: "b", gameId: "j1", placarCasa: 0, placarFora: 0 },
      a_j2: { userId: "a", gameId: "j2", placarCasa: 1, placarFora: 1 }
    }
  });
  configurarBackend(banco);
});
const jogo = (id) => banco.colecoes.jogos.get(id);
const palpite = (id) => banco.colecoes.palpites.get(id);
const quandoMuda = new Date("2027-02-01T19:00:00Z");

test("cadastrar: grava o jogo aberto, com data no formato do Firestore", async () => {
  const id = await cadastrarJogo({ timeCasa: " Santos ", timeFora: "Corinthians", dataHora: quandoMuda, rodada: 3 });
  assert.deepEqual({ ...jogo(id), dataHora: jogo(id).dataHora.iso }, {
    timeCasa: "Santos", timeFora: "Corinthians", dataHora: "2027-02-01T19:00:00.000Z",
    rodada: 3, placarCasa: null, placarFora: null, finalizado: false
  });
});

test("cadastrar: rodada vazia fica null; dados inválidos não gravam nada", async () => {
  const id = await cadastrarJogo({ timeCasa: "A", timeFora: "B", dataHora: quandoMuda, rodada: null });
  assert.equal(jogo(id).rodada, null);
  const antes = banco.gravacoes.length;
  await assert.rejects(cadastrarJogo({ timeCasa: "", timeFora: "B", dataHora: quandoMuda }), /dois times/);
  await assert.rejects(cadastrarJogo({ timeCasa: "A", timeFora: "B", dataHora: new Date("xx") }), /Data/);
  await assert.rejects(cadastrarJogo({ timeCasa: "A", timeFora: "B", dataHora: quandoMuda, rodada: 100 }), /Rodada/);
  assert.equal(banco.gravacoes.length, antes);
});

test("importar: um inválido na lista impede todos (nada pela metade)", async () => {
  await assert.rejects(importarJogos([
    { timeCasa: "A", timeFora: "B", dataHora: quandoMuda, rodada: 1 },
    { timeCasa: "C", timeFora: "", dataHora: quandoMuda, rodada: 1 }
  ]));
  assert.equal(banco.gravacoes.length, 0);
  const ids = await importarJogos([
    { timeCasa: "A", timeFora: "B", dataHora: quandoMuda, rodada: 1 },
    { timeCasa: "C", timeFora: "D", dataHora: quandoMuda, rodada: null }
  ]);
  assert.equal(ids.length, 2);
});

test("listar: em ordem de data", async () => {
  await cadastrarJogo({ timeCasa: "X", timeFora: "Y", dataHora: new Date("2027-01-01T10:00:00Z"), rodada: null });
  assert.deepEqual((await listarJogos()).map((j) => j.data.timeCasa), ["X", "Palmeiras", "Guarani"]);
});

test("salvar sem placar: edita o jogo e não mexe nos palpites", async () => {
  await salvarJogo("j1", { timeCasa: "Palmeiras", timeFora: "Santos", dataHora: quandoMuda, rodada: 2, placarCasa: null, placarFora: null });
  assert.equal(jogo("j1").rodada, 2);
  assert.equal(jogo("j1").finalizado, false);
  assert.equal(palpite("a_j1").pontos, undefined);
});

test("lançar resultado: finaliza o jogo e pontua os palpites SÓ desse jogo", async () => {
  await salvarJogo("j1", { timeCasa: "Palmeiras", timeFora: "Santos", dataHora: quandoMuda, rodada: 1, placarCasa: 2, placarFora: 1 });
  assert.equal(jogo("j1").finalizado, true);
  assert.deepEqual([jogo("j1").placarCasa, jogo("j1").placarFora], [2, 1]);
  assert.equal(palpite("a_j1").pontos, 35);
  assert.equal(palpite("a_j1").categoria, "exato");
  assert.equal(palpite("b_j1").pontos, 0);
  assert.equal(palpite("a_j2").pontos, undefined, "palpite de outro jogo não pode mudar");
});

test("lançar resultado: placar inválido não grava nada", async () => {
  await assert.rejects(salvarJogo("j1", { timeCasa: "A", timeFora: "B", dataHora: quandoMuda, rodada: 1, placarCasa: 100, placarFora: 0 }), /Placar/);
  assert.equal(banco.gravacoes.length, 0);
});

test("toda gravação de jogos avisa o recálculo do ranking", async () => {
  const avisos = [];
  const desligar = aoGravar((c) => avisos.push(c));
  await salvarJogo("j1", { timeCasa: "Palmeiras", timeFora: "Santos", dataHora: quandoMuda, rodada: 1, placarCasa: 1, placarFora: 0 });
  desligar();
  assert.deepEqual(avisos.sort(), ["jogos/j1", "palpites/a_j1", "palpites/b_j1"]);
});

test("excluir um jogo: leva junto só os palpites dele", async () => {
  await excluirJogo("j1");
  assert.deepEqual([...banco.colecoes.jogos.keys()], ["j2"]);
  assert.deepEqual([...banco.colecoes.palpites.keys()], ["a_j2"]);
});

test("excluir vários e excluir todos", async () => {
  await excluirJogos(["j2"]);
  assert.deepEqual([...banco.colecoes.palpites.keys()].sort(), ["a_j1", "b_j1"]);
  assert.equal(await excluirTodosJogos(), 1);
  assert.equal(banco.colecoes.jogos.size, 0);
  assert.equal(banco.colecoes.palpites.size, 0);
  assert.equal(await excluirTodosJogos(), 0);
});
