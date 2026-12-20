// Documento "resumo/ranking": ranking pronto, gravado pelo admin, para os
// participantes lerem 1 documento só em vez de milhares de palpites
// (limite de 50 mil leituras/dia do plano gratuito).
//
// Formato (versao 2):
//   palpites: { gameId: { uid: [placarCasa, placarFora, pontos, categoria] } }
//   bonus:    { perguntaId: { uid: [resposta, pontos ou null] } }
import { lerUm } from "./backend.js";
import { CATEGORIAS_EXATAS, CATEGORIAS_RESULTADO } from "../features/scoring.js";

export function lerResumoRanking() {
  return lerUm("resumo", "ranking");
}

// Transforma o resumo no formato usado pelo ranking e pelo histórico.
export function decodificarResumo(resumo) {
  const palpites = [];
  const palpitesPorJogo = new Map();
  Object.entries(resumo?.palpites || {}).forEach(([gameId, porUsuario]) => {
    const lista = [];
    Object.entries(porUsuario || {}).forEach(([userId, v]) => {
      const [placarCasa, placarFora, pontos, cat] = v;
      // cat 2 / 1: formato antigo (2 = exato, 1 = resultado)
      const palpite = { userId, gameId, placarCasa, placarFora, pontos,
        acertoExato: cat === 2 || CATEGORIAS_EXATAS.includes(cat),
        acertoResultado: cat === 1 || CATEGORIAS_RESULTADO.includes(cat) };
      palpites.push(palpite);
      lista.push(palpite);
    });
    palpitesPorJogo.set(gameId, lista);
  });

  const respostasBonus = [];
  Object.entries(resumo?.bonus || {}).forEach(([perguntaId, porUsuario]) => {
    Object.entries(porUsuario || {}).forEach(([userId, [resposta, pontos]]) => {
      respostasBonus.push({ userId, perguntaId, resposta, ...(typeof pontos === "number" ? { pontos } : {}) });
    });
  });

  return {
    palpites,
    palpitesPorJogo,
    respostasBonus,
    perguntasNoResumo: new Set(Object.keys(resumo?.bonus || {}))
  };
}
