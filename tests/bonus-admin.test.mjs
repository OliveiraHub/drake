// Testes do bônus no lado do admin (perguntas e correção).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { configurarBackend, aoGravar } from "../js/services/backend.js";
import { criarBancoDeMentira } from "./banco-de-mentira.mjs";
import { normalizarResposta, respostasIguais, lerPontosBonus, cadastrarPergunta, editarPergunta,
         excluirPergunta, salvarCorrecao, listarRespostas } from "../js/services/bonus.js";

const prazo = new Date("2027-03-01T15:00:00Z");
let banco;
beforeEach(() => {
  banco = criarBancoDeMentira({
    bonusPerguntas: { b1: { texto: "Artilheiro?", tipo: "texto", pontos: 30 }, b2: { texto: "Campeão?", tipo: "time", pontos: 50 } },
    bonusRespostas: {
      a_b1: { userId: "a", perguntaId: "b1", resposta: "Flaco López", acertou: true, pontos: 30 },
      b_b1: { userId: "b", perguntaId: "b1", resposta: "Yuri Alberto", acertou: false, pontos: 0 },
      c_b1: { userId: "c", perguntaId: "b1", resposta: "flaco lopez" },
      a_b2: { userId: "a", perguntaId: "b2", resposta: "Santos" }
    }
  });
  configurarBackend(banco);
});
const resp = (id) => banco.colecoes.bonusRespostas.get(id);

test("comparar respostas ignora acento, maiúscula e espaços", () => {
  assert.equal(normalizarResposta("  Flaco   LÓPEZ "), "flaco lopez");
  const lista = [{ id: "1", resposta: "Flaco López" }, { id: "2", resposta: "flaco lopez" }, { id: "3", resposta: "Yuri" }];
  assert.deepEqual([...respostasIguais(lista, "FLACO LOPEZ")], ["1", "2"]);
  assert.equal(respostasIguais(lista, "   ").size, 0);
});

test("pontos do bônus: inteiro de 1 a 500", () => {
  assert.equal(lerPontosBonus("50"), 50);
  for (const v of [0, 501, 2.5, "abc", ""]) assert.equal(lerPontosBonus(v), null, String(v));
});

test("cadastrar pergunta", async () => {
  const id = await cadastrarPergunta({ texto: " Quem cai? ", tipo: "time", pontos: 40, prazo });
  const p = banco.colecoes.bonusPerguntas.get(id);
  assert.deepEqual({ ...p, prazo: p.prazo.iso }, { texto: "Quem cai?", tipo: "time", pontos: 40, prazo: "2027-03-01T15:00:00.000Z" });
});

test("cadastrar pergunta inválida não grava", async () => {
  await assert.rejects(cadastrarPergunta({ texto: "", tipo: "time", pontos: 40, prazo }), /pergunta/);
  await assert.rejects(cadastrarPergunta({ texto: "X", tipo: "time", pontos: 0, prazo }), /Pontos/);
  await assert.rejects(cadastrarPergunta({ texto: "X", tipo: "time", pontos: 10, prazo: new Date("x") }), /prazo/);
  assert.equal(banco.gravacoes.length, 0);
});

test("editar pontos: quem já acertou passa a valer o novo valor; quem errou continua 0", async () => {
  await editarPergunta("b1", { texto: "Artilheiro?", tipo: "texto", pontos: 45, prazo });
  assert.equal(banco.colecoes.bonusPerguntas.get("b1").pontos, 45);
  assert.equal(resp("a_b1").pontos, 45);
  assert.equal(resp("b_b1").pontos, 0);
  assert.equal(resp("c_b1").pontos, undefined);
});

test("corrigir: acertou ganha os pontos, errou fica com 0", async () => {
  await salvarCorrecao(30, new Map([["a_b1", true], ["b_b1", false], ["c_b1", true]]));
  assert.deepEqual([resp("a_b1"), resp("b_b1"), resp("c_b1")].map((r) => [r.acertou, r.pontos]),
    [[true, 30], [false, 0], [true, 30]]);
  assert.equal(resp("c_b1").resposta, "flaco lopez", "a resposta em si nunca muda");
});

test("corrigir só grava acertou/pontos (o que as regras permitem ao admin)", async () => {
  await salvarCorrecao(30, new Map([["c_b1", true]]));
  const g = banco.gravacoes.at(-1);
  assert.deepEqual(Object.keys(g.dados).sort(), ["acertou", "pontos"]);
});

test("corrigir e editar avisam o ranking", async () => {
  const avisos = [];
  const desligar = aoGravar((c) => avisos.push(c));
  await salvarCorrecao(30, new Map([["c_b1", true]]));
  desligar();
  assert.deepEqual(avisos, ["bonusRespostas/c_b1"]);
});

test("excluir pergunta leva só as respostas dela", async () => {
  await excluirPergunta("b1");
  assert.ok(!banco.colecoes.bonusPerguntas.has("b1"));
  assert.deepEqual((await listarRespostas()).map((r) => r.id), ["a_b2"]);
});
