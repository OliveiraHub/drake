// Service worker do Boteco do Francis: guarda uma cópia do site no aparelho.
//
// Regras (pensadas para NUNCA prender ninguém numa versão antiga):
// - Páginas, código (.js), estilo (.css) e manifest: busca SEMPRE na internet
//   primeiro (pedindo ao servidor para conferir se mudou); a cópia guardada só
//   é usada quando não há conexão.
// - Imagens (logo, ícones, escudos): usa a cópia guardada na hora e atualiza
//   em segundo plano.
// - Biblioteca do Firebase e da planilha (endereços com versão fixa, nunca
//   mudam): guarda e reaproveita.
// - Firebase (login e banco de dados) e qualquer outro site: não mexe em nada.
//
// Ao mudar ESTE arquivo, aumente a VERSAO (as cópias antigas são apagadas).
// Para desligar tudo em caso de problema, veja "Funcionar sem internet" no README.
const VERSAO = "v1";
const CACHE = `boteco-${VERSAO}`;
const PAGINA_OFFLINE = new URL("offline.html", self.registration.scope).href;
const GUARDAR_NA_INSTALACAO = [PAGINA_OFFLINE];
const BIBLIOTECAS_FIXAS = [
  "https://www.gstatic.com/firebasejs/10.12.2/",
  "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(GUARDAR_NA_INSTALACAO)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const nome of await caches.keys()) if (nome.startsWith("boteco-") && nome !== CACHE) await caches.delete(nome);
    await self.clients.claim();
  })());
});

async function guardar(request, resposta) {
  if (resposta?.ok && (resposta.type === "basic" || resposta.type === "cors")) {
    const c = await caches.open(CACHE);
    await c.put(request, resposta.clone());
  }
  return resposta;
}

// Internet primeiro; sem conexão, a cópia guardada (ou a página "sem conexão").
async function internetPrimeiro(event) {
  const req = event.request;
  try {
    const resposta = await fetch(req, { cache: "no-cache" });
    if (resposta.ok) await guardar(req, resposta);
    return resposta;
  } catch (err) {
    // Página aberta com "?algo" no endereço usa a cópia da mesma página sem o "?algo".
    const copia = await caches.match(req, { ignoreSearch: req.mode === "navigate" });
    if (copia) return copia;
    if (req.mode === "navigate") return (await caches.match(PAGINA_OFFLINE)) || Response.error();
    throw err;
  }
}

// Cópia guardada na hora; atualiza em segundo plano.
async function copiaPrimeiro(event) {
  const req = event.request;
  const copia = await caches.match(req);
  const daInternet = fetch(req).then((r) => guardar(req, r)).catch(() => null);
  if (copia) { event.waitUntil(daInternet); return copia; }
  return (await daInternet) || Response.error();
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (BIBLIOTECAS_FIXAS.some((b) => req.url.startsWith(b))) {
    event.respondWith(caches.match(req).then((c) => c || fetch(req).then((r) => guardar(req, r))));
    return;
  }
  if (url.origin !== self.location.origin) return; // Firebase, fontes, etc.: não mexe
  if (!url.href.startsWith(self.registration.scope)) return;

  if (/\.(png|jpe?g|webp|svg|ico)$/i.test(url.pathname)) { event.respondWith(copiaPrimeiro(event)); return; }
  if (req.mode === "navigate" || /\.(html|js|css|json)$/i.test(url.pathname) || url.pathname.endsWith("/")) {
    event.respondWith(internetPrimeiro(event));
  }
  // demais arquivos (planilhas, PDFs): não mexe
});
