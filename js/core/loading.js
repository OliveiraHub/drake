// "Carregando…" em botões: enquanto uma ação demora (importar planilha,
// baixar backup…), o botão fica desativado, mostra uma rodinha e um texto,
// e volta ao normal no fim — mesmo se der erro.
//
// Uso: await comCarregando(botao, async () => { ... }, "Importando…");

let estiloInserido = false;
function inserirEstilo() {
  if (estiloInserido) return;
  estiloInserido = true;
  const css = document.createElement("style");
  css.textContent = `
    .carregando-rodinha {
      display: inline-block; width: 0.9em; height: 0.9em; margin-right: 0.45em;
      vertical-align: -0.12em; border: 2px solid currentColor; border-right-color: transparent;
      border-radius: 50%; animation: carregando-girar 0.7s linear infinite;
    }
    @keyframes carregando-girar { to { transform: rotate(360deg); } }
    [aria-busy="true"] { cursor: progress !important; }
  `;
  document.head.appendChild(css);
}

// Liga o "carregando" e devolve a função que desliga.
// Uso: const parar = mostrarCarregando(botao, "Importando…");
//      try { ... } finally { parar(); }
export function mostrarCarregando(botao, texto = "Aguarde…") {
  if (!botao) return () => {};
  inserirEstilo();
  const conteudoOriginal = botao.innerHTML;
  botao.disabled = true;
  botao.setAttribute("aria-busy", "true");
  botao.innerHTML = `<span class="carregando-rodinha" aria-hidden="true"></span>`;
  botao.append(document.createTextNode(texto));
  let parado = false;
  return function pararCarregando() {
    if (parado) return;
    parado = true;
    botao.innerHTML = conteudoOriginal;
    botao.disabled = false;
    botao.removeAttribute("aria-busy");
  };
}

// Versão "tudo em um": liga, executa a ação e desliga no fim.
export async function comCarregando(botao, acao, texto = "Aguarde…") {
  if (botao?.getAttribute("aria-busy") === "true") return undefined; // evita clique duplo
  const parar = mostrarCarregando(botao, texto);
  try {
    return await acao();
  } finally {
    parar();
  }
}
