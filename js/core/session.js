// Sessão do usuário nas páginas internas (admin e participante):
// botão "Sair", saída automática após 1 hora sem uso e destaque do menu.
import { signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { auth } from "../config/firebase.js";
import { ROTAS } from "../config/constants.js";

export const TEMPO_INATIVIDADE_MS = 60 * 60 * 1000; // 1 hora

// Volta para a tela de login (sem sair da conta).
export function irParaLogin(sessaoExpirada = false) {
  window.location.href = ROTAS.login + (sessaoExpirada ? "?sessaoExpirada=1" : "");
}

// Sai da conta e volta para a tela de login.
export async function sair(sessaoExpirada = false) {
  await signOut(auth);
  irParaLogin(sessaoExpirada);
}

// Destaca no menu (Participante | Admin) o link da página atual.
export function marcarLinkAtivo() {
  document.querySelectorAll(".main-nav a").forEach((a) => {
    if (location.pathname.endsWith(a.getAttribute("href"))) {
      a.classList.add("active");
    }
  });
}

// Liga o botão "Sair" e a saída automática por inatividade.
export function iniciarSessao(botaoSair) {
  botaoSair?.addEventListener("click", () => sair());

  let timer = null;
  const reiniciar = () => {
    clearTimeout(timer);
    timer = setTimeout(() => sair(true), TEMPO_INATIVIDADE_MS);
  };
  ["mousemove", "mousedown", "keydown", "scroll", "touchstart", "click"].forEach((evt) => {
    document.addEventListener(evt, reiniciar, { passive: true });
  });
  reiniciar();
}
