// Classificação do bolão — usada no ranking do participante e na aba
// "Ranking" do backup em Excel do admin.
//
// Desempate: pontos → acertos exatos → acertos de resultado → nome.
// Quem empata em tudo (menos no nome) divide a mesma posição (1º, 1º, 3º).

// usuarios:       Map uid -> { nome }
// palpites:       [{ userId, gameId, pontos, acertoExato, acertoResultado }]
// respostasBonus: [{ userId, pontos }]
// jogos:          Map gameId -> { finalizado, rodada }
// filtro:         "geral" ou o número da rodada (texto). Bônus só conta no geral.
export function montarRanking({ usuarios, palpites, respostasBonus = [], jogos, filtro = "geral" }) {
  const stats = new Map();
  usuarios.forEach((u, uid) => {
    stats.set(uid, { uid, nome: u.nome, pontos: 0, pontosBonus: 0, acertosExatos: 0, acertosResultado: 0 });
  });

  palpites.forEach((p) => {
    const s = stats.get(p.userId);
    const jogo = jogos.get(p.gameId);
    if (!s || !jogo || !jogo.finalizado) return;
    if (filtro !== "geral" && String(jogo.rodada) !== String(filtro)) return;
    s.pontos += Number(p.pontos) || 0;
    if (p.acertoExato) s.acertosExatos += 1;
    if (p.acertoResultado) s.acertosResultado += 1;
  });

  if (filtro === "geral") {
    respostasBonus.forEach((r) => {
      const s = stats.get(r.userId);
      if (!s) return;
      const pts = Number(r.pontos) || 0;
      s.pontos += pts;
      s.pontosBonus += pts;
    });
  }

  return ordenarRanking([...stats.values()]);
}

// Ordena e preenche "posicao". Cada item: { nome, pontos, acertosExatos, acertosResultado }.
export function ordenarRanking(lista) {
  const ranking = [...lista].sort((a, b) =>
    b.pontos - a.pontos ||
    b.acertosExatos - a.acertosExatos ||
    b.acertosResultado - a.acertosResultado ||
    String(a.nome).localeCompare(String(b.nome), "pt-BR")
  );
  ranking.forEach((r, i) => {
    const ant = ranking[i - 1];
    const empatado = ant &&
      ant.pontos === r.pontos &&
      ant.acertosExatos === r.acertosExatos &&
      ant.acertosResultado === r.acertosResultado;
    r.posicao = empatado ? ant.posicao : i + 1;
  });
  return ranking;
}
