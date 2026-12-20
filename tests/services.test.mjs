// Testes dos serviços (js/services/) com o banco de mentira.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { configurarBackend } from "../js/services/backend.js";
import { criarBancoDeMentira } from "./banco-de-mentira.mjs";
import { buscarUsuario, listarUsuarios } from "../js/services/usuarios.js";
import { listarPerfis, salvarPerfil } from "../js/services/perfis.js";
import { idPalpite, meusPalpites, buscarPalpite, palpitesDoJogo, salvarPalpite } from "../js/services/palpites.js";
import { listarJogos } from "../js/services/jogos.js";
import { listarPerguntas, minhasRespostas, respostasDaPergunta, salvarResposta } from "../js/services/bonus.js";
import { lerResumoRanking, decodificarResumo } from "../js/services/resumo.js";

const data = (iso) => ({ toDate: () => new Date(iso) });
let banco;
beforeEach(() => {
  banco = criarBancoDeMentira({
    users: { u1: { nome: "Ana", role: "admin", uid: "u1" }, u2: { nome: "Bruno", role: "participante", uid: "u2" } },
    perfis: { u1: { apelido: "Aninha", time: "Palmeiras", foto: "" } },
    jogos: {
      j2: { timeCasa: "Santos", timeFora: "Guarani", dataHora: data("2027-01-20T18:00:00Z") },
      j1: { timeCasa: "Palmeiras", timeFora: "Mirassol", dataHora: data("2027-01-18T16:00:00Z"), finalizado: true }
    },
    palpites: {
      u1_j1: { userId: "u1", gameId: "j1", placarCasa: 2, placarFora: 0 },
      u2_j1: { userId: "u2", gameId: "j1", placarCasa: 1, placarFora: 1 },
      u2_j2: { userId: "u2", gameId: "j2", placarCasa: 3, placarFora: 0 }
    },
    bonusPerguntas: { b1: { texto: "Campeão?", tipo: "time", pontos: 50, prazo: data("2027-02-01T12:00:00Z") } },
    bonusRespostas: { u2_b1: { userId: "u2", perguntaId: "b1", resposta: "Santos" } },
    resumo: { ranking: { versao: 2, palpites: { j1: { u1: [2, 0, 35, "exato"], u2: [1, 1, 0, "errou"] } },
                         bonus: { b9: { u1: ["Yuri", 30], u2: ["Flaco", null] } } } }
  });
  configurarBackend(banco);
});

test("usuários: busca um e lista todos", async () => {
  assert.equal((await buscarUsuario("u2")).nome, "Bruno");
  assert.equal(await buscarUsuario("nao-existe"), null);
  assert.deepEqual((await listarUsuarios()).map((u) => u.id), ["u1", "u2"]);
});

test("perfis: lista e salva respeitando os limites das regras", async () => {
  assert.equal((await listarPerfis()).get("u1").apelido, "Aninha");
  const salvo = await salvarPerfil("u2", { apelido: "  Um apelido comprido demais aqui  ", time: "Santos" });
  assert.equal(salvo.apelido, "Um apelido comprido ");
  assert.equal(salvo.apelido.length, 20);
  assert.deepEqual(banco.gravacoes.at(-1), { caminho: "perfis/u2", dados: { apelido: "Um apelido comprido ", time: "Santos", foto: "" } });
});

test("perfis: recusa foto que não é JPEG (as regras também recusariam)", async () => {
  await assert.rejects(salvarPerfil("u2", { foto: "data:image/png;base64,AAAA" }));
  assert.equal(banco.gravacoes.length, 0);
});

test("palpites: código do documento é <uid>_<jogo>", () => {
  assert.equal(idPalpite("u2", "j1"), "u2_j1");
});

test("palpites: os meus numa consulta só", async () => {
  const meus = await meusPalpites("u2");
  assert.deepEqual([...meus.keys()].sort(), ["j1", "j2"]);
  assert.deepEqual(meus.get("j2"), { placarCasa: 3, placarFora: 0 });
  assert.deepEqual(banco.leituras, ["palpites userId==u2"]);
});

test("palpites: busca um e lista os de um jogo", async () => {
  assert.equal((await buscarPalpite("u1", "j1")).placarCasa, 2);
  assert.equal(await buscarPalpite("u1", "j2"), null);
  assert.deepEqual((await palpitesDoJogo("j1")).map((p) => p.userId).sort(), ["u1", "u2"]);
});

test("palpites: grava só os 4 campos que as regras aceitam", async () => {
  await salvarPalpite("u1", "j2", 1, 0);
  assert.deepEqual(banco.gravacoes, [{ caminho: "palpites/u1_j2", dados: { userId: "u1", gameId: "j2", placarCasa: 1, placarFora: 0 } }]);
});

test("palpites: recusa placar inválido sem gravar nada", async () => {
  for (const [c, f] of [[-1, 0], [100, 0], [1.5, 0], ["2", 1], [null, 1]]) {
    await assert.rejects(salvarPalpite("u1", "j2", c, f), /Placar inválido/);
  }
  assert.equal(banco.gravacoes.length, 0);
});

test("jogos: vêm em ordem de data", async () => {
  assert.deepEqual((await listarJogos()).map((j) => j.id), ["j1", "j2"]);
});

test("bônus: perguntas com prazo em milissegundos", async () => {
  const [p] = await listarPerguntas();
  assert.equal(p.id, "b1");
  assert.equal(p.prazoMs, Date.parse("2027-02-01T12:00:00Z"));
});

test("bônus: minhas respostas, respostas de uma pergunta e salvar", async () => {
  assert.equal((await minhasRespostas("u2")).get("b1").resposta, "Santos");
  assert.equal((await respostasDaPergunta("b1")).length, 1);
  await salvarResposta("u1", "b1", "  Palmeiras ");
  assert.deepEqual(banco.gravacoes.at(-1), { caminho: "bonusRespostas/u1_b1", dados: { userId: "u1", perguntaId: "b1", resposta: "Palmeiras" } });
  await assert.rejects(salvarResposta("u1", "b1", "   "));
});

test("ranking pronto: lê e decodifica", async () => {
  const r = decodificarResumo(await lerResumoRanking());
  assert.equal(r.palpites.length, 2);
  const ana = r.palpitesPorJogo.get("j1").find((p) => p.userId === "u1");
  assert.deepEqual(ana, { userId: "u1", gameId: "j1", placarCasa: 2, placarFora: 0, pontos: 35, acertoExato: true, acertoResultado: false });
  assert.deepEqual(r.respostasBonus, [
    { userId: "u1", perguntaId: "b9", resposta: "Yuri", pontos: 30 },
    { userId: "u2", perguntaId: "b9", resposta: "Flaco" }
  ]);
  assert.deepEqual([...r.perguntasNoResumo], ["b9"]);
});

test("ranking pronto: entende o formato antigo (2 = exato, 1 = resultado)", () => {
  const r = decodificarResumo({ palpites: { j1: { a: [1, 0, 3, 2], b: [2, 1, 1, 1] } } });
  assert.deepEqual(r.palpites.map((p) => [p.acertoExato, p.acertoResultado]), [[true, false], [false, true]]);
});

test("ranking pronto: resumo vazio não quebra", () => {
  const r = decodificarResumo(null);
  assert.equal(r.palpites.length, 0);
  assert.equal(r.respostasBonus.length, 0);
});
