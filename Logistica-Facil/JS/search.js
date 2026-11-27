/* Pesquisa global — páginas do portal + biblioteca pessoal */
(() => {
  'use strict';
  const script = document.currentScript;
  const root = script?.src ? new URL('../', script.src) : new URL('../', location.href);
  const $ = id => document.getElementById(id);
  const form = $('portal-search-form');
  const input = $('portal-search-input');
  const filter = $('search-category');
  const results = $('search-results');
  const status = $('search-status');
  const count = $('search-count');
  let index = [];
  let notes = [];

  function normalize(value) {
    return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function score(item, terms) {
    const title = normalize(item.title), description = normalize(item.description), keywords = normalize((item.keywords || []).join(' ')), content = normalize(item.content);
    let points = 0;
    for (const term of terms) {
      const found = title.includes(term) || description.includes(term) || keywords.includes(term) || content.includes(term);
      if (!found) return 0;
      if (title === term) points += 30;
      else if (title.includes(term)) points += 18;
      if (keywords.includes(term)) points += 9;
      if (description.includes(term)) points += 6;
      if (content.includes(term)) points += 2;
    }
    return points;
  }
  function excerpt(item, query) {
    const full = String(item.content || item.description || '').replace(/\s+/g, ' ').trim();
    if (!full) return item.description || '';
    const normalized = normalize(full), q = normalize(query).split(' ')[0];
    const pos = q ? normalized.indexOf(q) : -1;
    if (pos < 0) return full.slice(0, 220) + (full.length > 220 ? '…' : '');
    const start = Math.max(0, Math.min(full.length - 220, pos - 70));
    return (start ? '…' : '') + full.slice(start, start + 220) + (start + 220 < full.length ? '…' : '');
  }
  function card(item, query) {
    const article = document.createElement('article'); article.className = 'search-result-card';
    const badge = document.createElement('span'); badge.className = 'search-result-category'; badge.textContent = item.category || 'Conteúdo';
    const title = document.createElement('h3');
    const link = document.createElement('a'); link.href = item.url; link.textContent = item.title; title.appendChild(link);
    const description = document.createElement('p'); description.textContent = item.description || '';
    const snippet = document.createElement('p'); snippet.className = 'search-result-snippet'; snippet.textContent = excerpt(item, query);
    article.append(badge, title, description, snippet);
    return article;
  }
  function render() {
    const query = input.value.trim();
    const terms = normalize(query).split(' ').filter(Boolean);
    const selected = filter.value;
    results.replaceChildren();
    if (!terms.length) {
      status.hidden = false; status.textContent = 'Digite um termo para pesquisar em conteúdos, ferramentas e documentos pessoais.';
      count.textContent = `${index.length} páginas e ferramentas indexadas`;
      return;
    }
    const all = [...index];
    for (const note of notes) {
      all.push({
        id: `note-${note.id}`, title: note.title, category: 'Meu conteúdo',
        description: `${note.category || 'Anotações'} · ${(note.tags || []).join(', ')} · ${note.status === 'publicado' ? 'Finalizado' : 'Rascunho'}`,
        keywords: [note.category, ...(note.tags || [])], content: note.content,
        url: new URL(`meu-conteudo/index.html?doc=${encodeURIComponent(note.id)}`, root).href
      });
    }
    const ranked = all.map(item => ({ item, score: score(item, terms) }))
      .filter(row => row.score > 0 && (selected === 'all' || row.item.category === selected))
      .sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title, 'pt-BR'));
    status.hidden = true;
    count.textContent = `${ranked.length} resultado(s)`;
    if (!ranked.length) {
      status.hidden = false; status.textContent = 'Nenhum resultado encontrado. Tente outras palavras ou selecione outra área.';
      return;
    }
    const fragment = document.createDocumentFragment();
    ranked.slice(0, 80).forEach(row => fragment.appendChild(card(row.item, query)));
    results.appendChild(fragment);
    if (ranked.length > 80) {
      const more = document.createElement('p'); more.className = 'small-muted'; more.textContent = `Exibindo os primeiros 80 de ${ranked.length} resultados.`; results.appendChild(more);
    }
  }
  async function load() {
    try {
      const response = await fetch(new URL('search-index.json', root));
      if (!response.ok) throw new Error(`Índice indisponível (${response.status}).`);
      const data = await response.json(); index = Array.isArray(data.items) ? data.items : [];
      if (window.LogisticaNotes) {
        try { await window.LogisticaNotes.ready(); notes = await window.LogisticaNotes.getAll(); }
        catch (error) { console.warn('Biblioteca pessoal indisponível na pesquisa:', error); }
      }
      status.hidden = false; status.textContent = 'Pesquisa pronta. Os documentos pessoais são consultados neste navegador.';
      count.textContent = `${index.length} páginas e ferramentas indexadas`;
      const params = new URLSearchParams(location.search);
      input.value = params.get('q') || '';
      render();
    } catch (error) {
      status.hidden = false; status.textContent = `${error.message} Execute o projeto por Live Server ou HTTPS.`;
    }
  }
  form.addEventListener('submit', event => { event.preventDefault(); const params = new URLSearchParams(); if (input.value.trim()) params.set('q', input.value.trim()); history.replaceState({}, '', `${location.pathname}${params.size ? `?${params}` : ''}`); render(); });
  input.addEventListener('input', render);
  filter.addEventListener('change', render);
  window.addEventListener('focus', async () => { if (window.LogisticaNotes) { try { notes = await window.LogisticaNotes.getAll(); render(); } catch (_) {} } });
  load();
})();
