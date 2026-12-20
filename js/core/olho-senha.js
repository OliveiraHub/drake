// Botão de olho nos campos de senha: mostra/oculta o que foi digitado.
// Basta carregar este arquivo na página: todo <input type="password"> ganha o botão.

const estilo = document.createElement("style");
estilo.textContent = `
  .senha-wrap { position: relative; display: block; }
  .senha-wrap input { width: 100%; padding-right: 42px; box-sizing: border-box; }
  .senha-wrap button.olho-senha {
    position: absolute; top: 50%; right: 6px; transform: translateY(-50%);
    width: 32px; height: 32px; padding: 0; margin: 0;
    display: inline-flex; align-items: center; justify-content: center;
    border: none; border-radius: 6px; background: transparent;
    color: var(--text-muted, #6b7385); cursor: pointer;
  }
  .senha-wrap button.olho-senha:hover { color: var(--primary, #374df5); background: rgba(55, 77, 245, 0.08); }
  .senha-wrap button.olho-senha:focus-visible { outline: 2px solid var(--primary, #374df5); outline-offset: 1px; }
  .senha-wrap button.olho-senha svg { width: 20px; height: 20px; }
`;
document.head.appendChild(estilo);

const OLHO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const OLHO_RISCADO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-2.4 3.4M6.6 6.6C3.7 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><path d="M3 3l18 18"/></svg>';

function ocultar(input, botao) {
  input.type = "password";
  botao.innerHTML = OLHO;
  botao.setAttribute("aria-label", "Mostrar senha");
  botao.title = "Mostrar senha";
  botao.setAttribute("aria-pressed", "false");
}

document.querySelectorAll('input[type="password"]').forEach(function (input) {
  const wrap = document.createElement("span");
  wrap.className = "senha-wrap";
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);

  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "olho-senha";
  wrap.appendChild(botao);
  ocultar(input, botao);

  botao.addEventListener("click", function () {
    if (input.type === "password") {
      input.type = "text";
      botao.innerHTML = OLHO_RISCADO;
      botao.setAttribute("aria-label", "Ocultar senha");
      botao.title = "Ocultar senha";
      botao.setAttribute("aria-pressed", "true");
    } else {
      ocultar(input, botao);
    }
    input.focus();
  });

  // Ao enviar o formulário, a senha volta a ficar escondida.
  if (input.form) input.form.addEventListener("submit", function () { ocultar(input, botao); });
});
