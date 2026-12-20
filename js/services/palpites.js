// Gaveta "palpites": um documento por pessoa por jogo, com o código "<uid>_<jogo>".
// As regras do Firestore só aceitam placares inteiros de 0 a 99 e só até
// 1 hora antes do jogo; e só deixam ver palpites dos outros depois que o
// palpite fecha. Por isso não existe "listar todos os palpites" aqui.
import { lerUm, lerVarios, filtro, gravar } from "./backend.js";

export function idPalpite(uid, gameId) {
  return `${uid}_${gameId}`;
}

export function placarValido(n) {
  return Number.isInteger(n) && n >= 0 && n <= 99;
}

// Todos os palpites do usuário numa consulta só: Map gameId -> { placarCasa, placarFora }
export async function meusPalpites(uid) {
  const lista = await lerVarios(filtro("palpites", "userId", uid));
  return new Map(lista.map(({ data }) => [data.gameId, { placarCasa: data.placarCasa, placarFora: data.placarFora }]));
}

export function buscarPalpite(uid, gameId) {
  return lerUm("palpites", idPalpite(uid, gameId));
}

// Palpites de todos num jogo (só funciona depois que o palpite do jogo fecha).
export async function palpitesDoJogo(gameId) {
  const lista = await lerVarios(filtro("palpites", "gameId", gameId));
  return lista.map(({ data }) => data);
}

export async function salvarPalpite(uid, gameId, placarCasa, placarFora) {
  if (!placarValido(placarCasa) || !placarValido(placarFora)) {
    throw new Error("Placar inválido: use números inteiros de 0 a 99.");
  }
  const dados = { userId: uid, gameId, placarCasa, placarFora };
  await gravar("palpites", idPalpite(uid, gameId), dados);
  return dados;
}
