// Gaveta "jogos" (leitura). Quem cadastra e corrige jogos é o admin.
import { lerVarios, colecao } from "./backend.js";
import { getDataHoraMs } from "../core/date.js";

// [{ id, data }] em ordem de data/hora
export async function listarJogos() {
  const lista = await lerVarios(colecao("jogos"));
  return lista.sort((a, b) => getDataHoraMs(a.data.dataHora) - getDataHoraMs(b.data.dataHora));
}
