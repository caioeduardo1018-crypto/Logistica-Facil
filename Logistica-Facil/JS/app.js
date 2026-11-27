/* Logística Fácil — núcleo compartilhado v1.5 */
(() => {
  'use strict';
  const appScript = document.currentScript;
  const projectBase = appScript?.src ? new URL('../', appScript.src) : new URL('./', location.href);
  const HISTORY_KEY = 'lf-operation-history-v1';
  const THEME_KEY = 'lf-theme-v1';
  const NOTES_DB = 'lf-personal-library-v1';
  const NOTES_STORE = 'documents';
  const MAX_HISTORY = 250;
  let deferredInstallPrompt = null;
  let notesDbPromise = null;

  function readHistory() {
    try { const value = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); return Array.isArray(value) ? value : []; }
    catch (_) { return []; }
  }
  function record(type, title, inputs, results, notes = '') {
    const entry = { id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, type, title, createdAt: new Date().toISOString(), inputs, results, notes };
    const items = readHistory(); items.unshift(entry);
    try { localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, MAX_HISTORY))); } catch (_) { /* não bloqueia a calculadora */ }
    return entry;
  }
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
  }
  function esc(value) { return String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
  function printReport(title, summary, metadata = {}) {
    const printable = value => value !== null && typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value ?? '');
    const rows = Object.entries(summary || {}).map(([key, value]) => `<tr><th>${esc(key)}</th><td>${esc(printable(value))}</td></tr>`).join('');
    const meta = Object.entries(metadata || {}).map(([key, value]) => `<span><b>${esc(key)}:</b> ${esc(printable(value))}</span>`).join(' · ');
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} — Logística Fácil</title><style>body{font:14px Arial,sans-serif;color:#203044;margin:32px}header{border-bottom:4px solid #078b83;padding-bottom:16px;margin-bottom:22px}h1{color:#102b4e;margin:0 0 6px}.brand{color:#078b83;font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:12px}p{color:#617286}table{width:100%;border-collapse:collapse;margin:18px 0}th,td{padding:11px;border:1px solid #dce5ed;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere}th{width:38%;background:#f2f6f9;color:#173d67}.meta{font-size:12px;color:#617286}.note{border-left:4px solid #078b83;padding:10px 14px;background:#f2f8f8}@media print{body{margin:16mm}.no-print{display:none}}</style></head><body><header><div class="brand">Logística Fácil · Relatório</div><h1>${esc(title)}</h1><div class="meta">${meta || 'Documento gerado localmente no navegador'}</div></header><p>Resumo dos dados utilizados e resultados calculados.</p><table>${rows}</table><div class="note">Este relatório registra uma simulação. Valide os parâmetros, as premissas operacionais e as regras aplicáveis antes de tomar decisões.</div><p class="meta">Gerado em ${new Date().toLocaleString('pt-BR')}.</p><button class="no-print" onclick="window.print()">Imprimir / Salvar em PDF</button><script>window.addEventListener('load',()=>setTimeout(()=>window.print(),250));</script></body></html>`;
    const win = window.open('', '_blank');
    if (!win) { alert('O navegador bloqueou a janela do relatório. Permita pop-ups para este site e tente novamente.'); return; }
    win.document.open(); win.document.write(html); win.document.close();
  }

  // Biblioteca pessoal: IndexedDB mantém textos maiores e estrutura por documento.
  function openNotesDB() {
    if (notesDbPromise) return notesDbPromise;
    notesDbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('Este navegador não oferece IndexedDB.')); return; }
      const request = indexedDB.open(NOTES_DB, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(NOTES_STORE)) {
          const store = db.createObjectStore(NOTES_STORE, { keyPath: 'id' });
          store.createIndex('updatedAt', 'updatedAt', { unique: false });
          store.createIndex('category', 'category', { unique: false });
          store.createIndex('favorite', 'favorite', { unique: false });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Não foi possível abrir a biblioteca pessoal.'));
      request.onblocked = () => reject(new Error('Feche outras abas do Logística Fácil e tente novamente.'));
    });
    return notesDbPromise;
  }
  async function notesRequest(mode, method, value) {
    const db = await openNotesDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(NOTES_STORE, mode);
      const store = tx.objectStore(NOTES_STORE);
      let request;
      try { request = value === undefined ? store[method]() : store[method](value); }
      catch (error) { reject(error); return; }
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Falha ao acessar um documento.'));
      tx.onabort = () => reject(tx.error || new Error('A operação foi cancelada.'));
    });
  }
  const notesApi = {
    ready: () => openNotesDB(),
    getAll: async () => (await notesRequest('readonly', 'getAll')).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))),
    get: id => notesRequest('readonly', 'get', id),
    save: doc => notesRequest('readwrite', 'put', doc),
    remove: id => notesRequest('readwrite', 'delete', id),
    clear: () => notesRequest('readwrite', 'clear'),
    import: async payload => {
      const list = Array.isArray(payload) ? payload : payload?.documents;
      if (!Array.isArray(list)) throw new Error('O arquivo não contém uma lista de documentos válida.');
      if (list.length > 1000) throw new Error('O backup excede o limite de 1.000 documentos por importação.');
      let imported = 0;
      for (const item of list) {
        if (!item || typeof item.title !== 'string' || typeof item.content !== 'string') continue;
        const doc = {
          id: typeof item.id === 'string' && item.id.length < 150 ? item.id : `doc-${Date.now()}-${Math.random().toString(16).slice(2)}`,
          title: item.title.slice(0, 180), content: item.content.slice(0, 500000),
          category: typeof item.category === 'string' ? item.category.slice(0, 60) : 'Outros',
          tags: Array.isArray(item.tags) ? item.tags.filter(x => typeof x === 'string').slice(0, 20).map(x => x.slice(0, 40)) : [],
          favorite: Boolean(item.favorite), status: item.status === 'publicado' ? 'publicado' : 'rascunho',
          createdAt: item.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString()
        };
        await notesApi.save(doc); imported++;
      }
      return imported;
    }
  };
  window.LogisticaCore = { readHistory, record, downloadBlob, printReport, HISTORY_KEY, THEME_KEY };
  window.LogisticaNotes = notesApi;

  function pageRelativePath() {
    const root = projectBase.pathname.endsWith('/') ? projectBase.pathname : `${projectBase.pathname}/`;
    return location.pathname.startsWith(root) ? location.pathname.slice(root.length) : location.pathname.replace(/^\//, '');
  }
  function activeNavigationKey(path) {
    if (path === 'index.html' || path === '') return 'home';
    if (path.startsWith('conteudos/')) return 'reference';
    if (path.endsWith('ferramentas/navegador/planilha.html')) return 'sheet';
    if (path.endsWith('ferramentas/navegador/calculadora.html')) return 'calculator';
    if (path.endsWith('ferramentas/navegador/plano-cartesiano.html')) return 'graph';
    if (path.startsWith('ferramentas/navegador/')) return 'lab';
    if (path === 'ferramentas/index.html') return 'tools';
    if (path.startsWith('base-operacional/')) return 'operations';
    if (path.startsWith('ferramentas/estoque')) return 'stock';
    if (path.startsWith('ferramentas/cubagem')) return 'cubage';
    if (path.startsWith('ferramentas/indicadores')) return 'indicators';
    if (path.startsWith('ferramentas/curva-abc')) return 'abc';
    if (path.startsWith('ferramentas/roteirizador')) return 'routing';
    if (path.startsWith('ferramentas/frete')) return 'freight';
    if (path.startsWith('ferramentas/slotting')) return 'slotting';
    if (path.startsWith('meu-conteudo/')) return 'library';
    if (path === 'buscar.html') return 'search';
    if (path.startsWith('consulta/')) return 'glossary';
    if (path.startsWith('produtividade/')) return 'history';
    return '';
  }

  function sidebarLink(key, label, path, symbol, active) {
    return `<a class="sidebar-link${active === key ? ' is-active' : ''}" href="${new URL(path, projectBase).href}"${active === key ? ' aria-current="page"' : ''} title="${esc(label)}"><span class="sidebar-icon" aria-hidden="true">${symbol}</span><span class="sidebar-label">${label}</span></a>`;
  }

  function buildSidebar(active) {
    const brand = `<a class="sidebar-brand" href="${new URL('index.html', projectBase).href}"><img src="${new URL('img/logistica-facil-logo.png', projectBase).href}" alt=""><span><strong>Logística Fácil</strong><small>Ferramentas para Logística</small></span></a>`;
    const groups = `
      <div class="sidebar-primary">${sidebarLink('home','Visão geral','index.html','⌂',active)}</div>
      <details class="sidebar-group" open>
        <summary><span class="sidebar-group-icon">▦</span><span class="sidebar-label">Operações logísticas</span></summary>
        <div class="sidebar-group-links">
          ${sidebarLink('tools','Central de ferramentas','ferramentas/index.html','▤',active)}
          ${sidebarLink('operations','Base Operacional','base-operacional/index.html','▣',active)}
          ${sidebarLink('stock','Gestão de estoque','ferramentas/estoque.html','▥',active)}
          ${sidebarLink('cubage','Cubagem','ferramentas/cubagem.html','▧',active)}
          ${sidebarLink('abc','Curva ABC','ferramentas/curva-abc.html','◫',active)}
          ${sidebarLink('indicators','Indicadores','ferramentas/indicadores.html','▥',active)}
          ${sidebarLink('routing','Roteirização','ferramentas/roteirizador.html','⌁',active)}
          ${sidebarLink('freight','Simulador de frete','ferramentas/frete.html','R$',active)}
          ${sidebarLink('slotting','Slotting de armazém','ferramentas/slotting.html','▦',active)}
        </div>
      </details>
      <details class="sidebar-group" open>
        <summary><span class="sidebar-group-icon">∑</span><span class="sidebar-label">Laboratório</span></summary>
        <div class="sidebar-group-links">
          ${sidebarLink('lab','Visão geral','ferramentas/navegador/index.html','⌘',active)}
          ${sidebarLink('sheet','Planilha','ferramentas/navegador/planilha.html','▦',active)}
          ${sidebarLink('calculator','Calculadora científica','ferramentas/navegador/calculadora.html','∑',active)}
          ${sidebarLink('graph','Plano cartesiano','ferramentas/navegador/plano-cartesiano.html','x²',active)}
        </div>
      </details>
      <div class="sidebar-section-label">PRODUTIVIDADE</div>
      ${sidebarLink('library','Meu conteúdo','meu-conteudo/index.html','▤',active)}
      ${sidebarLink('history','Histórico de operações','produtividade/historico.html','◷',active)}
      <div class="sidebar-section-label">REFERÊNCIA TÉCNICA</div>
      ${sidebarLink('reference','Guias operacionais','index.html#referencia-tecnica','i',active)}
      ${sidebarLink('glossary','Glossário logístico','consulta/glossario.html','A',active)}
      ${sidebarLink('search','Pesquisar no portal','buscar.html','⌕',active)}`;
    return `${brand}<nav class="sidebar-navigation" aria-label="Navegação principal">${groups}</nav><div class="sidebar-bottom"><span class="sidebar-bottom-mark">LF</span><span class="sidebar-label"><strong>Central profissional</strong><small>Apoio à operação logística</small></span></div>`;
  }

  function createApplicationShell() {
    if (document.body.classList.contains('lf-shell-ready')) return;
    const oldHeader = document.querySelector('.site-header');
    if (!oldHeader) return;

    const active = activeNavigationKey(pageRelativePath());
    const pageTitle = (document.title || 'Logística Fácil').replace(/\s*[|—-]\s*Logística Fácil.*$/i, '').trim() || 'Logística Fácil';
    const shell = document.createElement('div'); shell.className = 'lf-app-shell';
    const sidebar = document.createElement('aside'); sidebar.className = 'lf-sidebar'; sidebar.id = 'lf-sidebar';
    sidebar.innerHTML = buildSidebar(active);
    const backdrop = document.createElement('button'); backdrop.type = 'button'; backdrop.className = 'lf-sidebar-backdrop'; backdrop.setAttribute('aria-label','Fechar menu');
    const mainColumn = document.createElement('div'); mainColumn.className = 'lf-main-column';
    const topbar = document.createElement('header'); topbar.className = 'lf-topbar site-header';
    topbar.innerHTML = `<div class="header-inner lf-topbar-inner">
      <button class="lf-sidebar-toggle mobile-menu" id="lf-sidebar-toggle" type="button" aria-label="Abrir menu" aria-controls="lf-sidebar" aria-expanded="false"><span aria-hidden="true">☰</span></button>
      <button class="lf-collapse-toggle" id="lf-collapse-toggle" type="button" aria-label="Recolher menu lateral" title="Recolher menu lateral"><span aria-hidden="true">◧</span></button>
      <div class="lf-page-context"><span>LOGÍSTICA FÁCIL</span><strong>${esc(pageTitle)}</strong></div>
      <form class="global-search-form lf-topbar-search" action="${new URL('buscar.html', projectBase).href}" method="get" role="search"><label class="visually-hidden" for="global-site-search">Pesquisar ferramentas, operações e referências</label><input id="global-site-search" name="q" type="search" placeholder="Pesquisar ferramentas e informações..." autocomplete="off"><button type="submit" aria-label="Pesquisar">⌕</button></form>
      <div class="lf-topbar-actions"><button id="theme-toggle" class="theme-toggle" type="button" aria-label="Alternar tema claro e escuro">Tema escuro</button><span class="connection-status" id="lf-connection-status" role="status" aria-live="polite">Online</span></div>
    </div>`;
    const content = document.createElement('div'); content.className = 'lf-page-content';
    const scripts = [];
    for (const node of Array.from(document.body.childNodes)) {
      if (node === oldHeader) continue;
      if (node.nodeType === 1 && node.tagName === 'SCRIPT') { scripts.push(node); continue; }
      content.appendChild(node);
    }
    oldHeader.remove();
    mainColumn.append(topbar, content);
    shell.append(sidebar, mainColumn);
    document.body.insertBefore(shell, document.body.firstChild);
    document.body.appendChild(backdrop);
    scripts.forEach(script => document.body.appendChild(script));
    document.body.classList.add('lf-shell-ready');

    const mobileToggle = document.getElementById('lf-sidebar-toggle');
    const collapseToggle = document.getElementById('lf-collapse-toggle');
    const closeMobile = () => { document.body.classList.remove('lf-sidebar-open'); mobileToggle?.setAttribute('aria-expanded','false'); mobileToggle?.setAttribute('aria-label','Abrir menu'); };
    mobileToggle?.addEventListener('click', () => {
      if (window.matchMedia('(max-width: 900px)').matches) {
        const open = document.body.classList.toggle('lf-sidebar-open'); mobileToggle.setAttribute('aria-expanded', String(open)); mobileToggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
      } else {
        const collapsed = document.body.classList.toggle('lf-sidebar-collapsed');
        collapseToggle?.setAttribute('aria-label', collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral');
        collapseToggle?.setAttribute('title', collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral');
        try { localStorage.setItem('lf-sidebar-collapsed-v1', collapsed ? '1' : '0'); } catch (_) {}
      }
    });
    collapseToggle?.addEventListener('click', () => {
      const collapsed = document.body.classList.toggle('lf-sidebar-collapsed');
      collapseToggle.setAttribute('aria-label', collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral');
      collapseToggle.setAttribute('title', collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral');
      try { localStorage.setItem('lf-sidebar-collapsed-v1', collapsed ? '1' : '0'); } catch (_) {}
    });
    backdrop.addEventListener('click', closeMobile);
    sidebar.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMobile));
    try { if (localStorage.getItem('lf-sidebar-collapsed-v1') === '1' && window.innerWidth > 900) { document.body.classList.add('lf-sidebar-collapsed'); collapseToggle?.setAttribute('aria-label','Expandir menu lateral'); collapseToggle?.setAttribute('title','Expandir menu lateral'); } } catch (_) {}
  }

  function buildGlobalFooter(footer) {
    footer.innerHTML = `<div class="footer-inner"><div class="footer-brand"><strong>Logística Fácil</strong><p>Ferramentas e recursos de apoio à rotina do profissional de Logística.</p><p>Os resultados apoiam análises e não substituem procedimentos internos, validação operacional ou fontes regulamentares.</p></div><div class="footer-column"><b>Operações</b><a href="${new URL('ferramentas/index.html', projectBase).href}">Central de ferramentas</a><a href="${new URL('ferramentas/frete.html', projectBase).href}">Simulador de frete</a><a href="${new URL('ferramentas/roteirizador.html', projectBase).href}">Roteirização</a></div><div class="footer-column"><b>Produtividade</b><a href="${new URL('ferramentas/navegador/planilha.html', projectBase).href}">Planilha</a><a href="${new URL('meu-conteudo/index.html', projectBase).href}">Meu conteúdo</a><a href="${new URL('produtividade/historico.html', projectBase).href}">Histórico</a></div></div><p class="footer-copy">© <span data-current-year>${new Date().getFullYear()}</span> Logística Fácil · Dados pessoais armazenados localmente neste navegador.</p>`;
  }

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); deferredInstallPrompt = event;
    const header = document.querySelector('.header-inner');
    if (header && !document.getElementById('install-app')) {
      const install = document.createElement('button'); install.id = 'install-app'; install.type = 'button'; install.className = 'theme-toggle'; install.textContent = 'Instalar';
      install.addEventListener('click', async () => { if (!deferredInstallPrompt) return; deferredInstallPrompt.prompt(); await deferredInstallPrompt.userChoice; deferredInstallPrompt = null; install.remove(); });
      header.appendChild(install);
    }
  });
  window.addEventListener('appinstalled', () => { deferredInstallPrompt = null; document.getElementById('install-app')?.remove(); });

  document.addEventListener('DOMContentLoaded', () => {
    createApplicationShell();
    document.querySelectorAll('[data-current-year]').forEach(el => el.textContent = new Date().getFullYear());
    document.querySelectorAll('[data-search-filter]').forEach(input => {
      const target = document.querySelector(input.dataset.searchFilter); if (!target) return;
      input.addEventListener('input', () => { const term = input.value.trim().toLocaleLowerCase('pt-BR'); target.querySelectorAll('[data-search-item]').forEach(item => { item.hidden = !item.textContent.toLocaleLowerCase('pt-BR').includes(term); }); });
    });
    let savedTheme = null; try { savedTheme = localStorage.getItem(THEME_KEY); } catch (_) { /* armazenamento pode estar bloqueado */ }
    if (savedTheme === 'dark' || savedTheme === 'light') document.documentElement.dataset.theme = savedTheme;
    const manifest = document.querySelector('link[rel=manifest]') || document.createElement('link');
    manifest.rel = 'manifest'; manifest.href = new URL('manifest.json', projectBase).href; if (!manifest.parentNode) document.head.appendChild(manifest);
    const header = document.querySelector('.header-inner');
    if (header) {
      let button = document.getElementById('theme-toggle');
      if (!button) { button = document.createElement('button'); button.id = 'theme-toggle'; button.className = 'theme-toggle'; button.type = 'button'; header.appendChild(button); }
      const syncThemeButton = () => { button.textContent = document.documentElement.dataset.theme === 'dark' ? 'Tema claro' : 'Tema escuro'; };
      button.setAttribute('aria-label', 'Alternar tema claro e escuro'); syncThemeButton();
      button.addEventListener('click', () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next; try { localStorage.setItem(THEME_KEY, next); } catch (_) {} syncThemeButton();
      });
    }
    if (header) {
      const status = document.createElement('span'); status.className = 'connection-status'; status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
      const updateStatus = () => { status.textContent = navigator.onLine ? 'Online' : 'Offline'; status.dataset.state = navigator.onLine ? 'online' : 'offline'; status.title = 'Estado de rede informado pelo navegador'; };
      updateStatus(); const targetStatus = document.getElementById('lf-connection-status'); if (targetStatus) { targetStatus.textContent = status.textContent; targetStatus.dataset.state = status.dataset.state; targetStatus.title = status.title; } else header.appendChild(status); window.addEventListener('online', () => { updateStatus(); if (targetStatus) { targetStatus.textContent = status.textContent; targetStatus.dataset.state = status.dataset.state; } }); window.addEventListener('offline', () => { updateStatus(); if (targetStatus) { targetStatus.textContent = status.textContent; targetStatus.dataset.state = status.dataset.state; } });
    }
    const footer = document.querySelector('.site-footer'); if (footer) buildGlobalFooter(footer);
    document.addEventListener('keydown', event => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'k') return;
      const search = document.getElementById('global-site-search');
      if (search) { event.preventDefault(); search.focus(); }
    });
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register(new URL('service-worker.js', projectBase)).catch(() => {});
    }
  });
})();
