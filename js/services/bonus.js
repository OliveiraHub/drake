// Gavetas "bonusPerguntas" e "bonusRespostas" (resposta: "<uid>_<pergunta>").
// As respostas dos outros só podem ser lidas depois do prazo da pergunta.
import { lerVarios, colecao, filtro, gravar } from "./backend.js";
import { getDataHoraMs } from "../core/date.js";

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
