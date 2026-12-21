// Participantes: gaveta "users" (nome, role, uid, precisaTrocarSenha) e
// gaveta "contatos" (e-mail). Os e-mails ficam separados porque todos os
// participantes leem "users" para mostrar os nomes; "contatos" só o admin lê.
// O login (e-mail + senha) fica no Firebase Authentication, não aqui.
import { lerUm, lerVarios, colecao, filtro, gravar, atualizar, excluir, apagarCampo } from "./backend.js";

export function buscarUsuario(uid) {
  return lerUm("users", uid);
}

// [{ id, data }]
export function listarUsuarios() {
  return lerVarios(colecao("users"));
}

// Só admin. [{ id, data }] com data.email vindo de "contatos"
// (ou ainda da ficha, para quem não foi migrado). Se "contatos" não puder ser
// lido (regras antigas), usa o que estiver na ficha.
export async function listarUsuariosComEmail() {
  const [usuarios, contatos] = await Promise.all([
    listarUsuarios(),
    lerVarios(colecao("contatos")).catch((err) => { console.warn("Contatos indisponíveis:", err); return []; })
  ]);
  const emails = new Map(contatos.map(({ id, data }) => [id, data.email]));
  // emailNaFicha: o e-mail ainda está na ficha (visível aos participantes) e precisa ser movido.
  return usuarios.map(({ id, data }) => ({
    id,
    data: { ...data, email: emails.get(id) ?? data.email ?? "" },
    emailNaFicha: "email" in data
  }));
}

// Só admin. Depois de criar o login no Authentication (uid), grava a ficha e o e-mail.
export async function cadastrarParticipante({ uid, nome, email }) {
  const n = String(nome ?? "").trim();
  const e = String(email ?? "").trim().toLowerCase();
  if (!uid || !n || !e) throw new Error("Informe nome e e-mail.");
  await gravar("users", uid, { nome: n, role: "participante", uid, precisaTrocarSenha: true });
  try {
    await gravar("contatos", uid, { email: e });
  } catch (err) {
    // Regras sem a gaveta "contatos" ainda: guarda na ficha para não perder o
    // e-mail; o botão "Mover e-mails" do painel leva depois.
    console.warn("Contatos indisponíveis, e-mail guardado na ficha:", err);
    await atualizar("users", uid, { email: e });
  }
}

export async function renomearUsuario(uid, nome) {
  const n = String(nome ?? "").trim();
  if (!n) throw new Error("Preencha o nome.");
  await atualizar("users", uid, { nome: n });
}

// Só admin. Apaga o participante e tudo dele (palpites, bônus, pagamento,
// perfil, e-mail). O login no Authentication continua existindo.
export async function excluirParticipante(uid) {
  const palpites = await lerVarios(filtro("palpites", "userId", uid));
  await Promise.all(palpites.map((p) => excluir("palpites", p.id)));
  try {
    const respostas = await lerVarios(filtro("bonusRespostas", "userId", uid));
    await Promise.all(respostas.map((r) => excluir("bonusRespostas", r.id)));
    await excluir("pagamentos", uid);
    await excluir("perfis", uid);
    await excluir("contatos", uid);
  } catch (err) {
    console.warn("Não foi possível limpar bônus/pagamento/perfil/e-mail:", err);
  }
  await excluir("users", uid);
}

// Só admin. Quantas fichas ainda têm o e-mail dentro (visível aos participantes).
export async function contarEmailsNaFicha() {
  return (await listarUsuarios()).filter(({ data }) => "email" in data).length;
}

// Só admin. Copia o e-mail de cada ficha para "contatos" e apaga da ficha.
// Pode ser repetido sem problema: quem já foi movido é pulado.
// Se já houver e-mail em "contatos", ele é mantido (é o mais recente).
export async function moverEmailsParaContatos() {
  const [usuarios, contatos] = await Promise.all([listarUsuarios(), lerVarios(colecao("contatos"))]);
  const jaTem = new Set(contatos.filter(({ data }) => data.email).map(({ id }) => id));
  const pendentes = usuarios.filter(({ data }) => "email" in data);
  for (const { id, data } of pendentes) {
    // Primeiro copia, depois apaga: se algo falhar no meio, o e-mail não se perde.
    if (!jaTem.has(id) && data.email) await gravar("contatos", id, { email: String(data.email).trim().toLowerCase() });
    await atualizar("users", id, { email: apagarCampo() });
  }
  return pendentes.length;
}
