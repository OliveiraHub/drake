// Testes do serviço de participantes e da separação dos e-mails.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { configurarBackend } from "../js/services/backend.js";
import { criarBancoDeMentira } from "./banco-de-mentira.mjs";
import { listarUsuariosComEmail, cadastrarParticipante, renomearUsuario, excluirParticipante,
         contarEmailsNaFicha, moverEmailsParaContatos } from "../js/services/usuarios.js";

const inicial = () => ({
  users: {
    adm: { nome: "Francis", role: "admin", email: "francis@exemplo.com" },
    u2: { nome: "Ana", role: "participante", uid: "u2", email: "ana@exemplo.com" },
    u3: { nome: "Bruno", role: "participante", uid: "u3" }
  },
  contatos: { u3: { email: "bruno@exemplo.com" } },
  palpites: { u2_j1: { userId: "u2", gameId: "j1" }, u3_j1: { userId: "u3", gameId: "j1" } },
  bonusRespostas: { u2_b1: { userId: "u2", perguntaId: "b1" } },
  pagamentos: { u2: { pago: true } },
  perfis: { u2: { apelido: "Aninha" } }
});
let banco;
beforeEach(() => { banco = criarBancoDeMentira(inicial()); configurarBackend(banco); });

test("lista com e-mail: junta ficha e contatos e marca quem falta mover", async () => {
  const lista = await listarUsuariosComEmail();
  const porId = Object.fromEntries(lista.map((u) => [u.id, u]));
  assert.equal(porId.u2.data.email, "ana@exemplo.com");
  assert.equal(porId.u3.data.email, "bruno@exemplo.com");
  assert.deepEqual(lista.filter((u) => u.emailNaFicha).map((u) => u.id).sort(), ["adm", "u2"]);
});

test("lista com e-mail: sem acesso a contatos (regras antigas), usa a ficha", async () => {
  banco = criarBancoDeMentira(inicial(), { proibidas: ["contatos"] });
  configurarBackend(banco);
  const porId = Object.fromEntries((await listarUsuariosComEmail()).map((u) => [u.id, u.data.email]));
  assert.deepEqual(porId, { adm: "francis@exemplo.com", u2: "ana@exemplo.com", u3: "" });
});

test("cadastrar: e-mail vai para contatos, NÃO para a ficha", async () => {
  await cadastrarParticipante({ uid: "u9", nome: " Carla ", email: " Carla@Exemplo.com " });
  assert.deepEqual(banco.colecoes.users.get("u9"), { nome: "Carla", role: "participante", uid: "u9", precisaTrocarSenha: true });
  assert.deepEqual(banco.colecoes.contatos.get("u9"), { email: "carla@exemplo.com" });
});

test("cadastrar com regras antigas: e-mail fica na ficha (não se perde)", async () => {
  banco = criarBancoDeMentira(inicial(), { proibidas: ["contatos"] });
  configurarBackend(banco);
  await cadastrarParticipante({ uid: "u9", nome: "Carla", email: "carla@exemplo.com" });
  assert.equal(banco.colecoes.users.get("u9").email, "carla@exemplo.com");
});

test("cadastrar: sem nome ou e-mail não grava nada", async () => {
  await assert.rejects(cadastrarParticipante({ uid: "u9", nome: "", email: "x@y.com" }));
  await assert.rejects(cadastrarParticipante({ uid: "u9", nome: "X", email: "" }));
  assert.equal(banco.gravacoes.length, 0);
});

test("renomear", async () => {
  await renomearUsuario("u2", "  Ana Souza ");
  assert.equal(banco.colecoes.users.get("u2").nome, "Ana Souza");
  await assert.rejects(renomearUsuario("u2", "  "));
});

test("excluir: apaga tudo do participante e nada dos outros", async () => {
  await excluirParticipante("u2");
  for (const g of ["users", "pagamentos", "perfis", "contatos"]) assert.ok(!banco.colecoes[g]?.has("u2"), g);
  assert.deepEqual([...banco.colecoes.palpites.keys()], ["u3_j1"]);
  assert.equal(banco.colecoes.bonusRespostas.size, 0);
  assert.ok(banco.colecoes.users.has("u3"));
  assert.ok(banco.colecoes.contatos.has("u3"));
});

test("mover e-mails: copia para contatos e apaga da ficha", async () => {
  assert.equal(await contarEmailsNaFicha(), 2);
  assert.equal(await moverEmailsParaContatos(), 2);
  assert.equal(await contarEmailsNaFicha(), 0);
  for (const [, u] of banco.colecoes.users) assert.ok(!("email" in u), "ficha ainda tem e-mail");
  assert.deepEqual(Object.fromEntries([...banco.colecoes.contatos].map(([id, d]) => [id, d.email])),
    { u3: "bruno@exemplo.com", adm: "francis@exemplo.com", u2: "ana@exemplo.com" });
  assert.equal(banco.colecoes.users.get("u2").nome, "Ana", "o resto da ficha fica igual");
});

test("mover e-mails: repetir não estraga nada", async () => {
  await moverEmailsParaContatos();
  const antes = JSON.stringify([...banco.colecoes.contatos]);
  assert.equal(await moverEmailsParaContatos(), 0);
  assert.equal(JSON.stringify([...banco.colecoes.contatos]), antes);
});

test("mover e-mails: se já houver e-mail em contatos, ele é mantido", async () => {
  banco.colecoes.users.get("u3").email = "bruno-antigo@exemplo.com";
  await moverEmailsParaContatos();
  assert.equal(banco.colecoes.contatos.get("u3").email, "bruno@exemplo.com");
  assert.ok(!("email" in banco.colecoes.users.get("u3")));
});

test("mover e-mails sem regras novas: falha ANTES de apagar qualquer e-mail", async () => {
  banco = criarBancoDeMentira(inicial(), { proibidas: ["contatos"] });
  configurarBackend(banco);
  await assert.rejects(moverEmailsParaContatos(), (e) => e.code === "permission-denied");
  assert.equal(banco.colecoes.users.get("u2").email, "ana@exemplo.com");
  assert.equal(banco.colecoes.users.get("adm").email, "francis@exemplo.com");
});
