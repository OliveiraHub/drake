// Participante: aba Regras (tabela de pontuação com exemplos).
import { CATEGORIAS, badgeCategoria, categoriaDoPalpite } from "../../features/scoring.js";

// ---------- Pontuação ----------
// Categorias mutuamente exclusivas: em cada jogo vale só a mais alta.
// (Mesmo código em admin.html e participante.html — mantenha os dois iguais.)
// Exemplos da aba Regras: [placar do jogo, palpite]
const EXEMPLOS_CATEGORIA = {
  especial: [[5, 1], [5, 1]], exato: [[2, 1], [2, 1]], vencedor_gols: [[2, 1], [2, 0]],
  vencedor_dif: [[2, 1], [3, 2]], empate: [[1, 1], [0, 0]], vencedor_perd: [[2, 1], [3, 1]],
  vencedor: [[2, 1], [4, 2]], dif_gols: [[2, 1], [2, 3]], diferenca: [[2, 1], [1, 2]],
  gols_time: [[2, 1], [1, 1]], errou: [[2, 1], [0, 3]]
};

function renderRegrasPontuacao() {
  document.getElementById("regrasPontuacaoBody").innerHTML = Object.entries(CATEGORIAS).map(([chave, c]) => {
    const [jogo, palpite] = EXEMPLOS_CATEGORIA[chave];
    return `<tr>
      <td>${badgeCategoria(chave)}<div class="regras-desc">${c.desc}</div></td>
      <td><strong>${c.pontos}</strong></td>
      <td class="regras-exemplo">Jogo ${jogo[0]} x ${jogo[1]}<br>Palpite ${palpite[0]} x ${palpite[1]}</td>
    </tr>`;
  }).join("");
}
renderRegrasPontuacao();

// Categoria de um palpite de jogo encerrado (calculada pelo placar).
export function categoriaDe(palpite, jogo) {
  if (!palpite || !jogo?.finalizado) return null;
  return categoriaDoPalpite({ casa: jogo.placarCasa, fora: jogo.placarFora }, { casa: palpite.placarCasa, fora: palpite.placarFora });
}
