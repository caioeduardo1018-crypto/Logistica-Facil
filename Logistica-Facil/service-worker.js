const CACHE_NAME = 'logistica-facil-v1-7-20261117';
const PRECACHE_URLS = [
  './','./index.html','./buscar.html','./meu-conteudo/index.html','./search-index.json','./manifest.json','./CSS/style.css','./JS/app.js','./JS/search.js','./JS/my-content.js','./JS/ferramentas.js','./JS/math-engine.js','./JS/calculator.js','./JS/graph.js','./JS/spreadsheet.js','./JS/tools/advanced.js','./JS/history-page.js',
  './img/logistica-facil-logo.png','./img/pwa-icon-192.png','./img/pwa-icon-512.png','./img/ilustracao-original-sustentabilidade.jpg','./img/infografico-armazenagem.svg','./img/infografico-curva-abc.svg','./img/infografico-fluxo-logistico.svg','./img/infografico-roteirizacao.svg',
  './base-operacional/index.html','./JS/core/operations-db.js','./JS/core/file-import.js','./JS/core/operations-ui.js','./ferramentas/index.html','./ferramentas/estoque.html','./ferramentas/cubagem.html','./ferramentas/indicadores.html','./ferramentas/curva-abc.html','./ferramentas/roteirizador.html','./ferramentas/frete.html','./ferramentas/slotting.html',
  './ferramentas/navegador/index.html','./ferramentas/navegador/plano-cartesiano.html','./ferramentas/navegador/calculadora.html','./ferramentas/navegador/planilha.html',
  './produtividade/historico.html','./consulta/glossario.html',
  './conteudos/tecnologia.html','./conteudos/sustentabilidade.html','./conteudos/operacoes/armazenagem.html','./conteudos/operacoes/estoque.html','./conteudos/operacoes/pedidos.html','./conteudos/operacoes/transportes.html','./conteudos/gestao/custos.html','./conteudos/gestao/indicadores.html','./conteudos/gestao/planejamento.html'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE_URLS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).then(response => {
      const copy=response.clone(); caches.open(CACHE_NAME).then(cache=>cache.put(request,copy)); return response;
    }).catch(() => caches.match(request).then(hit => hit || caches.match('./index.html'))));
    return;
  }
  event.respondWith(caches.match(request).then(hit => hit || fetch(request).then(response => {
    if(response && response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(request,copy));}return response;
  })));
});
