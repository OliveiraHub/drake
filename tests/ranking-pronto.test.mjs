// Testes do ranking pronto (resumo/ranking) e da atualização automática.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { configurarBackend, gravar, avisarGravacao } from "../js/services/backend.js";
import { criarBancoDeMentira } from "./banco-de-mentira.mjs";
import { afetaRanking, montarResumo, recalcularRankingPronto, iniciarRecalculoAutomatico } from "../js/services/ranking-pronto.js";
import { decodificarResumo } from "../js/services/resumo.js";

const data = (iso) => ({ toDate: () => new Date(iso) });
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
let banco;
beforeEach(() => {
  banco = criarBancoDeMentira({
    jogos: {
      j1: { finalizado: true, placarCasa: 2, placarFora: 1 },
      j2: { finalizado: false }
    },
    palpites: {
      // pontos já certos
      a_j1: { userId: "a", gameId: "j1", placarCasa: 2, placarFora: 1, pontos: 35, categoria: "exato", acertoExato: true, acertoResultado: false },
      // pontos desatualizados (regra antiga): devem ser corrigidos
      b_j1: { userId: "b", gameId: "j1", placarCasa: 1, placarFora: 0, pontos: 3, categoria: "x" },
      // jogo aberto: não pode aparecer no resumo (palpite secreto)
      a_j2: { userId: "a", gameId: "j2", placarCasa: 9, placarFora: 9 }
    },
    bonusPerguntas: {
      fechada: { prazo: data("2020-01-01T00:00:00Z") },
      aberta: { prazo: data("2999-01-01T00:00:00Z") }
    },
    bonusRespostas: {
      a_fechada: { userId: "a", perguntaId: "fechada", resposta: "Santos", pontos: 50 },
      b_fechada: { userId: "b", perguntaId: "fechada", resposta: "Palmeiras" },
      a_aberta: { userId: "a", perguntaId: "aberta", resposta: "segredo" }
    }
  });
  configurarBackend(banco);
});

test("o que afeta o ranking", () => {
  for (const c of ["jogos", "jogos/j1", "palpites/a_j1", "bonusPerguntas/x", "bonusRespostas/y", "users/u1"]) assert.ok(afetaRanking(c), c);
  for (const c of ["pagamentos/u1", "perfis/u1", "resumo/ranking", "jogosAntigos/x", "", undefined]) assert.ok(!afetaRanking(c), String(c));
});

test("montarResumo: só jogos finalizados e só bônus encerrado", () => {
  const r = montarResumo({
    jogos: new Map([["j1", { finalizado: true, placarCasa: 2, placarFora: 1 }], ["j2", { finalizado: false }]]),
    palpites: [{ id: "a_j1", data: { userId: "a", gameId: "j1", placarCasa: 2, placarFora: 1 } },
               { id: "a_j2", data: { userId: "a", gameId: "j2", placarCasa: 1, placarFora: 1 } }],
    perguntas: [{ id: "f", data: { prazo: data("2020-01-01T00:00:00Z") } }, { id: "ab", data: { prazo: data("2999-01-01T00:00:00Z") } }],
    respostas: [{ id: "1", data: { userId: "a", perguntaId: "f", resposta: "X", pontos: 10 } },
                { id: "2", data: { userId: "a", perguntaId: "ab", resposta: "Y" } }]
  });
  assert.deepEqual(r.palpites, { j1: { a: [2, 1, 35, "exato"] } });
  assert.deepEqual(r.bonus, { f: { a: ["X", 10] } });
});

test("montarResumo: sem acesso ao bônus, o resumo sai só com palpites", () => {
  const r = montarResumo({ jogos: new Map(), palpites: [], perguntas: null, respostas: null });
  assert.deepEqual(r.bonus, {});
});

test("recalcular: grava resumo/ranking e corrige pontos desatualizados", async () => {
  const resultado = await recalcularRankingPronto();
  assert.deepEqual(resultado, { atualizadoEm: "AGORA", correcoes: 1 });

  const correcao = banco.gravacoes.find((g) => g.caminho === "palpites/b_j1");
  assert.deepEqual(correcao.dados, { categoria: "vencedor_dif", pontos: 20, acertoExato: false, acertoResultado: true });

  const resumo = banco.colecoes.resumo.get("ranking");
  assert.equal(resumo.versao, 2);
  assert.deepEqual(resumo.palpites, { j1: { a: [2, 1, 35, "exato"], b: [1, 0, 20, "vencedor_dif"] } });
  assert.deepEqual(resumo.bonus, { fechada: { a: ["Santos", 50], b: ["Palmeiras", null] } });
  assert.ok(!JSON.stringify(resumo).includes("segredo"), "resposta de pergunta aberta vazou");
  assert.ok(!("j2" in resumo.palpites), "palpite de jogo aberto vazou");
});

test("recalcular: o participante lê de volta o mesmo ranking", async () => {
  await recalcularRankingPronto();
  const lido = decodificarResumo(banco.colecoes.resumo.get("ranking"));
  assert.equal(lido.palpites.find((p) => p.userId === "b").pontos, 20);
  assert.equal(lido.respostasBonus.length, 2);
});

test("automático: várias gravações seguidas viram UM recálculo", async () => {
  let vezes = 0;
  const eventos = [];
  const auto = iniciarRecalculoAutomatico({
    atrasoMs: 30,
    recalcular: async () => { vezes++; return { atualizadoEm: "T" }; },
    aoAgendar: () => eventos.push("agendou"),
    aoTerminar: () => eventos.push("terminou")
  });
  await gravar("palpites", "x_j1", { a: 1 });
  await gravar("jogos", "j1", { b: 1 });
  avisarGravacao("bonusRespostas/z");
  await esperar(80);
  assert.equal(vezes, 1);
  assert.deepEqual(eventos, ["agendou", "agendou", "agendou", "terminou"]);
  auto.desligar();
});

test("automático: gravação fora do ranking não recalcula", async () => {
  let vezes = 0;
  const auto = iniciarRecalculoAutomatico({ atrasoMs: 10, recalcular: async () => { vezes++; return {}; } });
  await gravar("pagamentos", "u1", { pago: true });
  avisarGravacao("perfis/u1");
  await esperar(40);
  assert.equal(vezes, 0);
  auto.desligar();
});

test("automático: alteração no meio de um recálculo gera mais um no final", async () => {
  let vezes = 0;
  const auto = iniciarRecalculoAutomatico({
    atrasoMs: 10,
    recalcular: async () => { vezes++; await esperar(40); return {}; }
  });
  avisarGravacao("jogos/j1");
  await esperar(20);              // recálculo 1 em andamento
  avisarGravacao("palpites/a_j1"); // chega no meio
  await esperar(120);
  assert.equal(vezes, 2);
  auto.desligar();
});

test("automático: o próprio recálculo não dispara outro (gravações silenciosas)", async () => {
  let vezes = 0;
  const auto = iniciarRecalculoAutomatico({
    atrasoMs: 10,
    recalcular: async () => { vezes++; return recalcularRankingPronto(); }
  });
  await auto.executarAgora();      // corrige b_j1 e grava resumo
  await esperar(50);
  assert.equal(vezes, 1);
  auto.desligar();
});

test("automático: erro no recálculo avisa e libera para o próximo", async () => {
  const eventos = [];
  let falhar = true;
  const auto = iniciarRecalculoAutomatico({
    recalcular: async () => { if (falhar) throw new Error("sem rede"); return { atualizadoEm: "T" }; },
    aoFalhar: (e) => eventos.push("falhou: " + e.message),
    aoTerminar: () => eventos.push("ok"),
    aoFinalizar: () => eventos.push("fim")
  });
  await auto.executarAgora();
  falhar = false;
  await auto.executarAgora();
  assert.deepEqual(eventos, ["falhou: sem rede", "fim", "ok", "fim"]);
  auto.desligar();
});
