// Constantes e endereços usados por mais de uma página.

// Os palpites fecham 1 hora antes do início do jogo (mesma regra do firestore.rules).
export const UMA_HORA_MS = 60 * 60 * 1000;
export const PRAZO_PALPITE_MS = UMA_HORA_MS;

// Aviso de "jogos sem palpite" (página do participante): só conta os jogos que
// começam dentro deste período, para não cobrar jogos muito distantes.
export const DIAS_AVISO_PENDENTES = 7;

// Perguntas bônus
export const BONUS_PONTOS_PADRAO = 50;
export const BONUS_PONTOS_MAX = 500;

// Endereços das páginas, calculados a partir deste arquivo (js/config/), então
// funcionam tanto na raiz do site quanto dentro de pages/.
const raiz = new URL("../../", import.meta.url);
export const ROTAS = {
  login: new URL("index.html", raiz).href,
  admin: new URL("pages/admin.html", raiz).href,
  participante: new URL("pages/participante.html", raiz).href
};
