// Testes da regra de pontuação. Rodar: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIAS, categoriaDoPalpite, calcularPontuacaoPalpite } from "../js/features/scoring.js";

// [jogo real, palpite, categoria esperada, pontos]
const CASOS = [
  ["5x0", "5x0", "especial", 50],       // goleada: diferença de 4+
  ["4x2", "4x2", "especial", 50],       // goleada: 6+ gols no total
  ["3x3", "3x3", "especial", 50],       // empate com 6 gols
  ["2x1", "2x1", "exato", 35],
  ["0x0", "0x0", "exato", 35],
  ["2x1", "2x0", "vencedor_gols", 25],  // acertou os 2 gols do vencedor
  ["1x3", "0x3", "vencedor_gols", 25],  // vencedor visitante
  ["3x1", "2x0", "vencedor_dif", 20],   // mesma diferença (2)
  ["1x1", "2x2", "empate", 20],
  ["0x0", "3x3", "empate", 20],
  ["3x1", "2x1", "vencedor_perd", 15],  // acertou o gol do perdedor
  ["3x0", "1x0", "vencedor_perd", 15],
  ["4x1", "2x0", "vencedor", 10],
  ["0x2", "1x4", "vencedor", 10],
  ["2x0", "2x4", "dif_gols", 10],       // diferença 2 e acertou os 2 gols do mandante
  ["2x1", "0x1", "dif_gols", 10],       // diferença 1 e acertou os gols do visitante
  ["3x1", "1x3", "diferenca", 5],      // errou o resultado, mesma diferença, nenhum gol certo
  ["2x1", "1x2", "diferenca", 5],
  ["1x1", "1x0", "gols_time", 5],
  ["2x0", "0x0", "gols_time", 5],
  ["1x0", "0x3", "errou", 0]
];

const lerPlacar = (t) => { const [casa, fora] = t.split("x").map(Number); return { casa, fora }; };

for (const [real, palpite, categoria, pontos] of CASOS) {
  test(`jogo ${real}, palpite ${palpite} → ${categoria} (${pontos} pts)`, () => {
    assert.equal(categoriaDoPalpite(lerPlacar(real), lerPlacar(palpite)), categoria);
    assert.equal(calcularPontuacaoPalpite(lerPlacar(real), lerPlacar(palpite)).pontos, pontos);
  });
}

test("toda categoria tem nome, pontos, cor e descrição", () => {
  for (const [chave, c] of Object.entries(CATEGORIAS)) {
    assert.ok(c.nome && typeof c.pontos === "number" && c.cor && c.desc, chave);
  }
});

test("todas as 11 categorias aparecem em algum caso de teste", () => {
  const cobertas = new Set(CASOS.map((c) => c[2]));
  assert.deepEqual([...cobertas].sort(), Object.keys(CATEGORIAS).sort());
});

test("marca acerto exato e acerto de resultado (desempate do ranking)", () => {
  assert.deepEqual(calcularPontuacaoPalpite({ casa: 2, fora: 1 }, { casa: 2, fora: 1 }),
    { categoria: "exato", pontos: 35, acertoExato: true, acertoResultado: false });
  assert.deepEqual(calcularPontuacaoPalpite({ casa: 2, fora: 1 }, { casa: 1, fora: 0 }),
    { categoria: "vencedor_dif", pontos: 20, acertoExato: false, acertoResultado: true });
  assert.deepEqual(calcularPontuacaoPalpite({ casa: 2, fora: 1 }, { casa: 0, fora: 3 }),
    { categoria: "errou", pontos: 0, acertoExato: false, acertoResultado: false });
});

test("aceita placares como texto (vindos do formulário)", () => {
  assert.equal(categoriaDoPalpite({ casa: "2", fora: "1" }, { casa: "2", fora: "1" }), "exato");
});
