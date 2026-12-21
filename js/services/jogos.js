// Gaveta "jogos". Ler: todos. Cadastrar, editar, lançar resultado e excluir: só o admin
// (as regras do Firestore garantem isso).
// Toda gravação daqui avisa o recálculo automático do ranking (ranking-pronto.js).
import { lerVarios, colecao, filtro, adicionar, atualizar, excluir, deData } from "./backend.js";
import { getDataHoraMs } from "../core/date.js";
import { calcularPontuacaoPalpite } from "../features/scoring.js";

// [{ id, data }] em ordem de data/hora
export async function listarJogos() {
  const lista = await lerVarios(colecao("jogos"));
  return lista.sort((a, b) => getDataHoraMs(a.data.dataHora) - getDataHoraMs(b.data.dataHora));
}

function validarRodada(rodada) {
  if (rodada === null || rodada === undefined || rodada === "") return null;
  if (!Number.isInteger(rodada) || rodada < 1 || rodada > 99) throw new Error("Rodada inválida: use um número de 1 a 99.");
  return rodada;
}

function validarDados({ timeCasa, timeFora, dataHora, rodada }) {
  const casa = String(timeCasa ?? "").trim();
  const fora = String(timeFora ?? "").trim();
  if (!casa || !fora) throw new Error("Informe os dois times.");
  if (!(dataHora instanceof Date) || isNaN(dataHora.getTime())) throw new Error("Data/hora inválida.");
  return { timeCasa: casa, timeFora: fora, dataHora: deData(dataHora), rodada: validarRodada(rodada) };
}

const placarValido = (n) => Number.isInteger(n) && n >= 0 && n <= 99;

// dataHora: Date. Devolve o código do jogo criado.
export async function cadastrarJogo(dados) {
  return adicionar("jogos", { ...validarDados(dados), placarCasa: null, placarFora: null, finalizado: false });
}

// Valida todos antes de gravar o primeiro: se um estiver errado, nenhum é gravado.
export async function importarJogos(lista) {
  const validos = lista.map((j) => validarDados(j));
  return Promise.all(validos.map((v) => adicionar("jogos", { ...v, placarCasa: null, placarFora: null, finalizado: false })));
}

// Edita o jogo. Com os dois placares preenchidos, lança o resultado:
// marca como finalizado e grava a pontuação de cada palpite do jogo.
// Sem placar (null), o resultado já lançado não é apagado.
export async function salvarJogo(id, { timeCasa, timeFora, dataHora, rodada, placarCasa = null, placarFora = null }) {
  const dados = validarDados({ timeCasa, timeFora, dataHora, rodada });
  const temPlacar = placarCasa !== null && placarFora !== null;
  if (temPlacar) {
    if (!placarValido(placarCasa) || !placarValido(placarFora)) throw new Error("Placar inválido: use números inteiros de 0 a 99.");
    Object.assign(dados, { placarCasa, placarFora, finalizado: true });
  }
  await atualizar("jogos", id, dados);
  if (temPlacar) await pontuarPalpitesDoJogo(id, placarCasa, placarFora);
}

// Grava categoria/pontos/acertos em cada palpite do jogo. Devolve quantos.
export async function pontuarPalpitesDoJogo(gameId, placarCasa, placarFora) {
  const palpites = await lerVarios(filtro("palpites", "gameId", gameId));
  await Promise.all(palpites.map(({ id, data }) => atualizar("palpites", id, calcularPontuacaoPalpite(
    { casa: placarCasa, fora: placarFora },
    { casa: data.placarCasa, fora: data.placarFora }
  ))));
  return palpites.length;
}

// Exclui o jogo e os palpites dele.
export async function excluirJogo(id) {
  const palpites = await lerVarios(filtro("palpites", "gameId", id));
  await Promise.all(palpites.map((p) => excluir("palpites", p.id)));
  await excluir("jogos", id);
}

// Exclui vários jogos e os palpites deles.
export async function excluirJogos(ids) {
  const alvo = new Set(ids);
  const palpites = await lerVarios(colecao("palpites"));
  await Promise.all(palpites.filter((p) => alvo.has(p.data.gameId)).map((p) => excluir("palpites", p.id)));
  await Promise.all(ids.map((id) => excluir("jogos", id)));
}

// Exclui TODOS os jogos e TODOS os palpites. Devolve quantos jogos havia.
export async function excluirTodosJogos() {
  const jogos = await lerVarios(colecao("jogos"));
  if (jogos.length === 0) return 0;
  const palpites = await lerVarios(colecao("palpites"));
  await Promise.all(palpites.map((p) => excluir("palpites", p.id)));
  await Promise.all(jogos.map((j) => excluir("jogos", j.id)));
  return jogos.length;
}
