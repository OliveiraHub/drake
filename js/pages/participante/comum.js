// Participante: dados compartilhados (estado) e funções pequenas usadas por várias partes.
import { criarMensagemGlobal } from "../../core/notifications.js";
import { getDataHoraMs } from "../../core/date.js";
import { UMA_HORA_MS } from "../../config/constants.js";

// Dados compartilhados entre as partes da página (lidos e alterados por várias delas).
export const estado = {
  currentUser: null,
  participantesNomes: new Map(), // uid -> nome
  allJogos: [],
  diasDisponiveis: [],
  currentDiaIndex: -1,
  calendarioAnoMes: null, // { ano, mes } do mês exibido no calendário (mes é 0-based)
  renderDiaToken: 0, // evita misturar cards de dias diferentes ao clicar rápido nas setas
  meusPalpites: new Map(), // gameId -> { placarCasa, placarFora } do usuário logado
  meusPalpitesCarregados: false,
  bonusPerguntas: [], // [{ id, texto, tipo, pontos, prazoMs }]
  minhasRespostas: new Map(), // perguntaId -> resposta do usuário logado
  bonusDisponivel: true, // false se as regras do Firestore ainda não liberam o bônus
  usuariosDocs: [], // [{ id, data }] — lido uma vez e reaproveitado pelo ranking
  // Os dados são carregados uma vez e reaproveitados pelo ranking geral, pelo
  // ranking da rodada, pelo histórico de cada participante e pelo WhatsApp.
  dadosRanking: null, // { usuarios: Map uid->{nome}, palpites: [], respostasBonus: [] }
  // Palpites de jogos finalizados vindos do ranking pronto: gameId -> [palpite, ...]
  palpitesResumoPorJogo: null,
};
const globalMessage = document.getElementById("globalMessage");

export const showGlobalMessage = criarMensagemGlobal(globalMessage, 4000);

// "3d 4h", "5h 20m" ou "45 min"
export function formatDuracao(ms) {
  const totalMin = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  return `${m} min`;
}

export function jogoAindaAberto(data) {
  const dataHoraMs = getDataHoraMs(data.dataHora);
  return !isNaN(dataHoraMs) && (dataHoraMs - Date.now()) > UMA_HORA_MS;
}

// Pódio no ranking: o número da posição maior, colorido (ouro, prata, bronze)
// e sublinhado.
export function iconePodio(posicao) {
  return `<span class="numero-podio" title="${posicao}º lugar">${posicao}º</span>`;
}
const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
export const MESES = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
];

export function getDataKey(value) {
  const dt = typeof value?.toDate === "function" ? value.toDate() : new Date(value);
  if (isNaN(dt.getTime())) return null;
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDiaLabel(dataKey) {
  const [y, m, d] = dataKey.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dd = String(d).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return `${DIAS_SEMANA[dt.getDay()]} ${dd}/${mm}`;
}
