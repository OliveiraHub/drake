import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TIMES_DO_CORACAO, slugTime, iniciaisTime, corTime, arquivoEscudo, urlEscudo } from "../js/features/teams.js";

test("nome do arquivo do escudo", () => {
  assert.equal(slugTime("São Paulo"), "sao-paulo");
  assert.equal(slugTime("Botafogo-SP"), "botafogo-sp");
  assert.equal(slugTime("Atlético-MG"), "atletico-mg");
  assert.equal(slugTime("  Grêmio "), "gremio");
  assert.equal(arquivoEscudo("Ferroviária"), "assets/escudos/ferroviaria.png");
});

test("iniciais do time (quando não há escudo)", () => {
  assert.equal(iniciaisTime("São Paulo"), "SP");
  assert.equal(iniciaisTime("Santos"), "SAN");
  assert.equal(iniciaisTime("São Bernardo FC"), "SB");
  assert.equal(iniciaisTime(""), "?");
});

test("cor do time é sempre a mesma para o mesmo nome", () => {
  assert.equal(corTime("Palmeiras"), corTime("Palmeiras"));
  assert.match(corTime("Palmeiras"), /^hsl\(\d+, 55%, 45%\)$/);
});

test("todo time da lista do perfil tem escudo na pasta assets/escudos/", () => {
  const faltando = TIMES_DO_CORACAO.filter((t) => !existsSync(fileURLToPath(urlEscudo(t))));
  assert.deepEqual(faltando, []);
});

test("lista do perfil sem nomes repetidos", () => {
  assert.equal(new Set(TIMES_DO_CORACAO.map(slugTime)).size, TIMES_DO_CORACAO.length);
});
