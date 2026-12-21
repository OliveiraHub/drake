// Gaveta "palpites": um documento por pessoa por jogo, com o código "<uid>_<jogo>".
// As regras do Firestore só aceitam placares inteiros de 0 a 99 e só até
// 1 hora antes do jogo; e só deixam ver palpites dos outros depois que o
// palpite fecha. "Listar todos", corrigir e excluir são só do admin (no fim do arquivo).
import { lerUm, lerVarios, colecao, filtro, gravar, atualizar, excluir } from "./backend.js";
import { calcularPontuacaoPalpite } from "../features/scoring.js";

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

// ================= Admin =================
// (as regras do Firestore só deixam o admin listar todos, corrigir e excluir)

// Todos os palpites: [{ id, data }]
export function listarTodosPalpites() {
  return lerVarios(colecao("palpites"));
}

// Corrige o placar de um palpite. Se o jogo já tem resultado, recalcula os pontos.
// jogo: dados do jogo ({ finalizado, placarCasa, placarFora }) ou null.
export async function corrigirPalpite(id, placarCasa, placarFora, jogo = null) {
  if (!placarValido(placarCasa) || !placarValido(placarFora)) {
    throw new Error("Placar inválido: use números inteiros de 0 a 99.");
  }
  const dados = { placarCasa, placarFora };
  if (jogo?.finalizado) {
    Object.assign(dados, calcularPontuacaoPalpite(
      { casa: jogo.placarCasa, fora: jogo.placarFora },
      { casa: placarCasa, fora: placarFora }
    ));
  }
  await atualizar("palpites", id, dados);
  return dados;
}

export function excluirPalpite(id) {
  return excluir("palpites", id);
}
