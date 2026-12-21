// Liga o service worker (sw.js, na raiz do site) e mostra uma faixa quando o
// aparelho fica sem internet. Carregado à parte em todas as páginas, sem depender
// do Firebase: assim a faixa aparece mesmo quando nada mais consegue carregar.

const SW = new URL("../../sw.js", import.meta.url);

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(SW, { scope: new URL("./", SW).pathname })
      .catch((err) => console.warn("Service worker não registrado:", err));
  });
}

// ---------- Faixa "sem internet" ----------
const estilo = document.createElement("style");
estilo.textContent = `
  .faixa-offline { position: fixed; left: 0; right: 0; bottom: 0; z-index: 9999;
    background: #222226; color: #fff; text-align: center; padding: 10px 16px;
    font: 600 14px/1.4 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    box-shadow: 0 -2px 8px rgba(0,0,0,.2); }
  .faixa-offline[hidden] { display: none; }
`;
document.head.appendChild(estilo);

const faixa = document.createElement("div");
faixa.className = "faixa-offline";
faixa.setAttribute("role", "status");
faixa.hidden = true;
faixa.textContent = "Sem internet: nada é salvo até a conexão voltar.";

function atualizarFaixa() { faixa.hidden = navigator.onLine !== false; }
function prepararFaixa() { document.body.appendChild(faixa); atualizarFaixa(); }
if (document.body) prepararFaixa(); else document.addEventListener("DOMContentLoaded", prepararFaixa);
window.addEventListener("online", atualizarFaixa);
window.addEventListener("offline", atualizarFaixa);
