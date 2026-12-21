// Testes do controle de pagamento (só o admin usa).
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { configurarBackend, aoGravar } from "../js/services/backend.js";
import { criarBancoDeMentira } from "./banco-de-mentira.mjs";
import { listarPagamentos, marcarPagamento } from "../js/services/pagamentos.js";

let banco;
beforeEach(() => {
  banco = criarBancoDeMentira({
    pagamentos: { a: { pago: true }, b: { pago: false }, c: { pago: "sim" } }
  });
  configurarBackend(banco);
});

test("listar: só 'true' conta como pago", async () => {
  assert.deepEqual([...(await listarPagamentos())], [["a", true], ["b", false], ["c", false]]);
});

test("marcar e desmarcar gravam com a hora", async () => {
  await marcarPagamento("d", true);
  assert.deepEqual(banco.colecoes.pagamentos.get("d"), { pago: true, atualizadoEm: "AGORA" });
  await marcarPagamento("a", false);
  assert.deepEqual(banco.colecoes.pagamentos.get("a"), { pago: false, atualizadoEm: "AGORA" });
});

test("sem participante não grava", async () => {
  assert.throws(() => marcarPagamento("", true), /Participante/);
  assert.equal(banco.gravacoes.length, 0);
});

test("sem permissão: o erro chega a quem chamou", async () => {
  configurarBackend(criarBancoDeMentira({}, { proibidas: ["pagamentos"] }));
  await assert.rejects(listarPagamentos(), { code: "permission-denied" });
});

test("pagamento não dispara o ranking à toa (o serviço ignora)", async () => {
  const avisos = [];
  const desligar = aoGravar((c) => avisos.push(c));
  await marcarPagamento("a", true);
  desligar();
  assert.deepEqual(avisos, ["pagamentos/a"]); // avisa, mas afetaRanking("pagamentos/a") é falso
  const { afetaRanking } = await import("../js/services/ranking-pronto.js");
  assert.equal(afetaRanking("pagamentos/a"), false);
});
