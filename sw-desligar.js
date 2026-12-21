// BOTÃO DE EMERGÊNCIA do service worker. Este arquivo NÃO é usado normalmente.
//
// Se um dia o site ficar estranho por causa da cópia guardada nos aparelhos:
// copie TODO o conteúdo deste arquivo para dentro de sw.js e publique.
// Na próxima vez que cada pessoa abrir o site, o aparelho apaga as cópias
// guardadas e desliga o service worker; o site volta a funcionar só pela internet.
// (Para religar depois, publique de novo o sw.js original com uma VERSAO nova.)
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const nome of await caches.keys()) if (nome.startsWith("boteco-")) await caches.delete(nome);
    await self.registration.unregister();
  })());
});
// Sem "fetch": nada é interceptado, tudo vem direto da internet.
