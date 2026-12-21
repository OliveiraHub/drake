// Gavetas "bonusPerguntas" e "bonusRespostas" (resposta: "<uid>_<pergunta>").
// As respostas dos outros só podem ser lidas depois do prazo da pergunta.
// Criar/editar/corrigir/excluir perguntas: só o admin (regras do Firestore).
// Toda gravação daqui avisa o recálculo automático do ranking.
import { lerVarios, colecao, filtro, gravar, adicionar, atualizar, excluir, deData } from "./backend.js";
import { getDataHoraMs } from "../core/date.js";
import { BONUS_PONTOS_MAX } from "../config/constants.js";

export function idResposta(uid, perguntaId) {
  return `${uid}_${perguntaId}`;
}

// [{ id, texto, tipo, pontos, prazo, prazoMs }]
export async function listarPerguntas() {
  const lista = await lerVarios(colecao("bonusPerguntas"));
  return lista.map(({ id, data }) => ({ id, ...data, prazoMs: getDataHoraMs(data.prazo) }));
}

// Map perguntaId -> resposta do usuário
export async function minhasRespostas(uid) {
  const lista = await lerVarios(filtro("bonusRespostas", "userId", uid));
  return new Map(lista.map(({ data }) => [data.perguntaId, data]));
}

// Respostas de todos numa pergunta (só depois do prazo): [{ userId, resposta, pontos? }]
export async function respostasDaPergunta(perguntaId) {
  const lista = await lerVarios(filtro("bonusRespostas", "perguntaId", perguntaId));
  return lista.map(({ data }) => data);
}

export async function salvarResposta(uid, perguntaId, resposta) {
  const texto = String(resposta ?? "").trim();
  if (!texto) throw new Error("Resposta vazia.");
  const dados = { userId: uid, perguntaId, resposta: texto };
  await gravar("bonusRespostas", idResposta(uid, perguntaId), dados);
  return dados;
}

// ================= Admin =================

// Todas as respostas de todas as perguntas: [{ id, data }]
export function listarRespostas() {
  return lerVarios(colecao("bonusRespostas"));
}

// Compara respostas ignorando maiúsculas, acentos e espaços extras.
export function normalizarResposta(v) {
  return String(v ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/\s+/g, " ").trim();
}

// Códigos das respostas iguais à resposta certa (para marcar como acerto).
// respostas: [{ id, resposta }]
export function respostasIguais(respostas, certa) {
  const alvo = normalizarResposta(certa);
  if (!alvo) return new Set();
  return new Set(respostas.filter((r) => normalizarResposta(r.resposta) === alvo).map((r) => r.id));
}

// Pontos: inteiro de 1 a 500. Devolve null se inválido.
export function lerPontosBonus(v) {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= BONUS_PONTOS_MAX ? n : null;
}

// { texto, tipo: "time" | "texto", pontos, prazo: Date }
function validarPergunta({ texto, tipo, pontos, prazo }) {
  const t = String(texto ?? "").trim();
  if (!t) throw new Error("Escreva a pergunta.");
  const p = lerPontosBonus(pontos);
  if (p === null) throw new Error(`Pontos deve ser um número inteiro de 1 a ${BONUS_PONTOS_MAX}.`);
  if (!(prazo instanceof Date) || isNaN(prazo.getTime())) throw new Error("Informe o prazo para responder.");
  return { texto: t, tipo: tipo === "texto" ? "texto" : "time", pontos: p, prazo: deData(prazo) };
}

export async function cadastrarPergunta(dados) {
  return adicionar("bonusPerguntas", validarPergunta(dados));
}

// Se os pontos mudarem, quem já foi marcado como acerto passa a valer os pontos novos.
export async function editarPergunta(id, dados) {
  const v = validarPergunta(dados);
  await atualizar("bonusPerguntas", id, v);
  const respostas = await lerVarios(filtro("bonusRespostas", "perguntaId", id));
  await Promise.all(respostas
    .filter(({ data }) => data.acertou === true && data.pontos !== v.pontos)
    .map(({ id: rid }) => atualizar("bonusRespostas", rid, { pontos: v.pontos })));
}

// Exclui a pergunta e todas as respostas dela.
export async function excluirPergunta(id) {
  const respostas = await lerVarios(filtro("bonusRespostas", "perguntaId", id));
  await Promise.all(respostas.map((r) => excluir("bonusRespostas", r.id)));
  await excluir("bonusPerguntas", id);
}

// Grava a correção. acertos: Map respostaId -> true/false.
// Quem acertou ganha os pontos da pergunta; quem errou fica com 0.
export async function salvarCorrecao(pontosPergunta, acertos) {
  const pontos = lerPontosBonus(pontosPergunta) ?? 0;
  await Promise.all([...acertos].map(([rid, acertou]) =>
    atualizar("bonusRespostas", rid, { acertou: !!acertou, pontos: acertou ? pontos : 0 })));
}
