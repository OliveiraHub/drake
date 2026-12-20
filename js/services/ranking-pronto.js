// Ranking pronto (documento resumo/ranking): CÁLCULO e ATUALIZAÇÃO AUTOMÁTICA.
// Só o admin grava este documento (regras do Firestore). Os participantes
// leem só ele, em vez de milhares de palpites (limite de 50 mil leituras/dia).
//
// Como funciona a atualização automática:
//   1. Toda gravação em jogos, palpites, bônus ou participantes avisa este serviço.
//   2. Ele espera 2 segundos (várias gravações seguidas viram um recálculo só).
//   3. Relê tudo, recalcula e grava resumo/ranking.
//   Se chegar outro aviso no meio de um recálculo, faz mais um no final.
import { colecao, lerVarios, gravar, atualizar, agora, aoGravar } from "./backend.js";
import { calcularPontuacaoPalpite } from "../features/scoring.js";
import { dataHoraMs } from "../core/date.js";

export const COLECOES_DO_RANKING = ["jogos", "palpites", "bonusPerguntas", "bonusRespostas", "users"];

// "palpites/u1_j1" afeta o ranking? E "pagamentos/u1"? (não)
export function afetaRanking(caminho) {
  const c = String(caminho || "");
  return COLECOES_DO_RANKING.some((nome) => c === nome || c.startsWith(nome + "/"));
}

// Cálculo puro (sem banco), fácil de testar.
// jogos: Map id -> dados; palpites/perguntas/respostas: [{ id, data }]
// perguntas/respostas = null quando o bônus não pôde ser lido.
// Devolve { palpites, bonus, correcoes: [{ id, dados }] }.
export function montarResumo({ jogos, palpites, perguntas = null, respostas = null, agoraMs = Date.now() }) {
  // palpites: { gameId: { uid: [placarCasa, placarFora, pontos, categoria] } }
  // Só jogos finalizados: os palpites de jogos abertos continuam secretos.
  // Aproveita para corrigir palpites com pontos fora da regra atual
  // (ex.: jogos encerrados antes de uma mudança na pontuação).
  const resumoPalpites = {};
  const correcoes = [];
  palpites.forEach(({ id, data: p }) => {
    const jogo = jogos.get(p.gameId);
    if (!jogo?.finalizado || !p.userId) return;
    const certo = calcularPontuacaoPalpite(
      { casa: jogo.placarCasa, fora: jogo.placarFora },
      { casa: p.placarCasa, fora: p.placarFora }
    );
    if (p.pontos !== certo.pontos || p.categoria !== certo.categoria ||
        !!p.acertoExato !== certo.acertoExato || !!p.acertoResultado !== certo.acertoResultado) {
      correcoes.push({ id, dados: certo });
    }
    (resumoPalpites[p.gameId] ??= {})[p.userId] = [
      Number(p.placarCasa), Number(p.placarFora), certo.pontos, certo.categoria
    ];
  });

  // bonus: { perguntaId: { uid: [resposta, pontos ou null] } } — só perguntas com prazo encerrado.
  const bonus = {};
  if (perguntas && respostas) {
    const encerradas = new Set(perguntas.filter(({ data }) => dataHoraMs(data.prazo) <= agoraMs).map(({ id }) => id));
    respostas.forEach(({ data: r }) => {
      if (!encerradas.has(r.perguntaId) || !r.userId) return;
      (bonus[r.perguntaId] ??= {})[r.userId] = [
        String(r.resposta ?? ""), typeof r.pontos === "number" ? r.pontos : null
      ];
    });
  }
  return { palpites: resumoPalpites, bonus, correcoes };
}

// Relê tudo, corrige pontos desatualizados e grava resumo/ranking.
// Devolve { atualizadoEm, correcoes } (correcoes = quantos palpites foram corrigidos).
export async function recalcularRankingPronto() {
  const [jogosLista, palpites] = await Promise.all([
    lerVarios(colecao("jogos")),
    lerVarios(colecao("palpites"))
  ]);
  let perguntas = null, respostas = null;
  try {
    [perguntas, respostas] = await Promise.all([
      lerVarios(colecao("bonusPerguntas")),
      lerVarios(colecao("bonusRespostas"))
    ]);
  } catch (err) {
    console.warn("Bônus fora do ranking pronto:", err);
  }

  const jogos = new Map(jogosLista.map(({ id, data }) => [id, data]));
  const resumo = montarResumo({ jogos, palpites, perguntas, respostas });

  // Silencioso: as correções não disparam outro recálculo.
  await Promise.all(resumo.correcoes.map(({ id, dados }) => atualizar("palpites", id, dados, { silencioso: true })));
  if (resumo.correcoes.length) console.info(`${resumo.correcoes.length} palpite(s) recalculado(s) com a regra atual.`);

  const atualizadoEm = agora();
  await gravar("resumo", "ranking", { versao: 2, atualizadoEm, palpites: resumo.palpites, bonus: resumo.bonus }, { silencioso: true });
  return { atualizadoEm, correcoes: resumo.correcoes.length };
}

// Liga a atualização automática. Os avisos servem para a tela mostrar o andamento:
//   aoAgendar()            — chegou alteração, vai recalcular em 2 s
//   aoIniciar()            — começou a recalcular
//   aoTerminar(resultado)  — terminou ({ atualizadoEm, correcoes })
//   aoFalhar(erro)
//   aoFinalizar()          — terminou, com ou sem erro
// Devolve { agendar, executarAgora, desligar }.
export function iniciarRecalculoAutomatico({
  atrasoMs = 2000,
  recalcular = recalcularRankingPronto,
  aoAgendar = () => {}, aoIniciar = () => {}, aoTerminar = () => {},
  aoFalhar = (err) => console.error(err), aoFinalizar = () => {}
} = {}) {
  let timer = null;
  let emAndamento = false;
  let pendente = false;

  async function executarAgora() {
    clearTimeout(timer);
    timer = null;
    if (emAndamento) { pendente = true; return; }
    emAndamento = true;
    aoIniciar();
    try {
      aoTerminar(await recalcular());
    } catch (err) {
      aoFalhar(err);
    } finally {
      emAndamento = false;
      aoFinalizar();
      if (pendente) { pendente = false; agendar(); }
    }
  }

  function agendar() {
    clearTimeout(timer);
    aoAgendar();
    timer = setTimeout(executarAgora, atrasoMs);
  }

  const desligarOuvinte = aoGravar((caminho) => {
    if (afetaRanking(caminho)) agendar();
  });

  return {
    agendar,
    executarAgora,
    desligar() { clearTimeout(timer); desligarOuvinte(); }
  };
}
