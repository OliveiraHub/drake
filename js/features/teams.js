// Times e escudos.
// O escudo de cada time é a imagem assets/escudos/<nome-do-time>.png no GitHub.
// Ex.: "São Paulo" → assets/escudos/sao-paulo.png; "Botafogo-SP" → assets/escudos/botafogo-sp.png.
// Sem imagem, aparece um círculo colorido com as iniciais.
import { escapeHtml } from "../core/dom.js";

// Times que podem ser escolhidos como "time do coração" no perfil.
// Para incluir ou tirar um time, edite esta lista. Escreva o nome do mesmo
// jeito do escudo.
export const TIMES_DO_CORACAO = [
  "Athletico", "Atlético-MG", "Bahia", "Botafogo", "Botafogo-SP", "Bragantino",
  "Capivariano", "Corinthians", "Cruzeiro", "Ferroviária", "Flamengo", "Fluminense",
  "Fortaleza", "Grêmio", "Guarani", "Internacional", "Juventude", "Juventus", "Mirassol",
  "Noroeste", "Novorizontino", "Palmeiras", "Portuguesa", "Primavera", "Santos",
  "São Bernardo", "São Paulo", "Sport", "Vasco", "Vila Nova", "Vitória"
];

// Pasta dos escudos, calculada a partir deste arquivo (js/features/), então
// funciona em qualquer página, esteja ela na raiz ou dentro de pages/.
const PASTA_ESCUDOS = new URL("../../assets/escudos/", import.meta.url);

// "São Paulo" → "sao-paulo"
export function slugTime(nome) {
  return String(nome ?? "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// "São Paulo" → "SP"; "Santos" → "SAN"
export function iniciaisTime(nome) {
  const palavras = String(nome ?? "").trim().split(/\s+/)
    .filter((p) => p && !/^(de|da|do|das|dos|e|fc|ec|sc|ac)$/i.test(p));
  if (palavras.length === 0) return "?";
  if (palavras.length === 1) return palavras[0].slice(0, 3).toUpperCase();
  return (palavras[0][0] + palavras[1][0]).toUpperCase();
}

// Cor fixa por time (sempre a mesma para o mesmo nome), usada sem escudo.
export function corTime(nome) {
  let h = 0;
  for (const ch of String(nome ?? "")) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return `hsl(${h}, 55%, 45%)`;
}

// Nome do arquivo, como aparece no GitHub: "assets/escudos/sao-paulo.png"
export function arquivoEscudo(nome) {
  return `assets/escudos/${slugTime(nome)}.png`;
}

// Endereço completo da imagem do escudo.
export function urlEscudo(nome) {
  return new URL(`${slugTime(nome)}.png`, PASTA_ESCUDOS).href;
}

// Círculo com iniciais + imagem por cima (se existir).
export function escudoHtml(nome) {
  const slug = slugTime(nome);
  return `<span class="escudo" style="background:${corTime(nome)}" aria-hidden="true">${escapeHtml(iniciaisTime(nome))}${
    slug ? `<img src="${urlEscudo(nome)}" alt="" loading="lazy" onload="this.parentNode.classList.add('com-imagem')" onerror="this.remove()">` : ""
  }</span>`;
}
