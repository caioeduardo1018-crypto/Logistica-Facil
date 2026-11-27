/* Biblioteca pessoal — editor local com IndexedDB */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const api = window.LogisticaNotes;
  const mediaApi = window.LFOperations;
  const fields = {
    title: $('document-title'), category: $('document-category'), status: $('document-status'),
    tags: $('document-tags'), content: $('document-content')
  };
  const list = $('document-list'), statusLine = $('library-status'), saveState = $('save-state');
  const previewBox = $('document-preview'), previewContent = $('preview-content');
  let documents = [], currentId = null, currentFavorite = false, autosaveTimer = null, saveChain = Promise.resolve(), isNew = false, isDirty = false;
  let previewMediaUrls = [], pickerMediaUrls = [], selectedMediaId = null, pickerRows = [];
  const clearObjectUrls = list => { list.forEach(url => URL.revokeObjectURL(url)); list.length = 0; };

  const uid = () => (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : `doc-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeFilename = value => String(value || 'documento').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '').slice(0, 70) || 'documento';
  function slugTags(value) { return [...new Set(String(value || '').split(',').map(x => x.trim()).filter(Boolean).map(x => x.slice(0, 40)))].slice(0, 20); }
  function markdownToHtml(source) {
    const escaped = escapeHtml(source);
    const codeBlocks = [];
    let text = escaped.replace(/```([\s\S]*?)```/g, (_, code) => { const key = `@@CODE${codeBlocks.length}@@`; codeBlocks.push(`<pre><code>${code.replace(/^\n|\n$/g, '')}</code></pre>`); return key; });
    const lines = text.split(/\r?\n/); const out = []; let inList = false;
    const inline = line => line.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');
    const mediaLine = line => {
      const match = line.match(/^!\[([^\]]*)\]\(lf-media:([A-Za-z0-9_-]+)(?:\s+&quot;(.*?)&quot;)?\)$/);
      if (!match) return null;
      return `<figure class="document-media"><img data-media-id="${match[2]}" alt="${match[1]}" src="about:blank"><figcaption>${match[3] || ''}</figcaption></figure>`;
    };
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { if (inList) { out.push('</ul>'); inList = false; } continue; }
      const item = line.match(/^[-*]\s+(.+)$/);
      if (item) { if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${inline(item[1])}</li>`); continue; }
      if (inList) { out.push('</ul>'); inList = false; }
      if (/^@@CODE\d+@@$/.test(line)) { out.push(line); continue; }
      const heading = line.match(/^(#{1,3})\s+(.+)$/);
      const media = mediaLine(line);
      if (heading) { const level = heading[1].length; out.push(`<h${level}>${inline(heading[2])}</h${level}>`); }
      else if (media) out.push(media);
      else if (line.startsWith('&gt; ')) out.push(`<blockquote>${inline(line.slice(5))}</blockquote>`);
      else out.push(`<p>${inline(line)}</p>`);
    }
    if (inList) out.push('</ul>');
    let html = out.join('\n');
    codeBlocks.forEach((block, i) => { html = html.replace(`@@CODE${i}@@`, block); });
    return html;
  }
  function referencedMediaIds(markdown) {
    return [...new Set([...String(markdown || '').matchAll(/!\[[^\]]*\]\(lf-media:([A-Za-z0-9_-]+)/g)].map(match => match[1]))];
  }
  async function syncDocumentMedia(doc) {
    if (!mediaApi || !doc?.id) return;
    await mediaApi.setEntityMedia('document', doc.id, referencedMediaIds(doc.content));
  }
  async function renderHtmlWithEmbeddedImages(markdown) {
    const holder = document.createElement('div'); holder.innerHTML = markdownToHtml(markdown);
    for (const img of holder.querySelectorAll('img[data-media-id]')) {
      const blob = await mediaApi?.getMediaBlob(img.dataset.mediaId);
      if (!blob) { img.replaceWith(document.createTextNode('[Imagem indisponível na biblioteca local]')); continue; }
      img.src = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error); reader.readAsDataURL(blob); });
      img.removeAttribute('data-media-id');
    }
    return holder.innerHTML;
  }
  async function hydratePreviewImages() {
    clearObjectUrls(previewMediaUrls);
    for (const img of previewContent.querySelectorAll('img[data-media-id]')) {
      const blob = await mediaApi?.getMediaBlob(img.dataset.mediaId);
      if (!blob) { img.alt = `${img.alt} (imagem indisponível)`; continue; }
      const url = URL.createObjectURL(blob); previewMediaUrls.push(url); img.src = url;
    }
  }
  async function showPreview() {
    previewContent.innerHTML = markdownToHtml(fields.content.value);
    await hydratePreviewImages();
  }
  function setStatus(message, kind = '') { statusLine.textContent = message; statusLine.dataset.state = kind; }
  function collect() {
    const now = new Date().toISOString();
    const existing = documents.find(doc => doc.id === currentId);
    return {
      id: currentId || uid(), title: fields.title.value.trim(), category: fields.category.value,
      status: fields.status.value, tags: slugTags(fields.tags.value), content: fields.content.value,
      favorite: currentFavorite, createdAt: existing?.createdAt || now, updatedAt: now
    };
  }
  function setEditor(doc) {
    currentId = doc?.id || null; isNew = !doc; isDirty = false; currentFavorite = Boolean(doc?.favorite);
    fields.title.value = doc?.title || ''; fields.category.value = doc?.category || 'Anotações';
    fields.status.value = doc?.status || 'rascunho'; fields.tags.value = (doc?.tags || []).join(', '); fields.content.value = doc?.content || '';
    $('favorite-document').disabled = !doc; $('delete-document').disabled = !doc;
    $('favorite-document').textContent = currentFavorite ? '★ Favorito' : '☆ Favoritar';
    ['download-markdown','download-html','print-document'].forEach(id => $(id).disabled = !doc);
    previewBox.hidden = true; clearObjectUrls(previewMediaUrls); $('toggle-preview').textContent = 'Visualizar';
    saveState.textContent = doc ? `Última alteração: ${new Date(doc.updatedAt).toLocaleString('pt-BR')}` : 'Novo documento · ainda não salvo';
    renderList();
    if (doc) { const url = new URL(location.href); url.searchParams.set('doc', doc.id); history.replaceState({}, '', url); }
    else { const url = new URL(location.href); url.searchParams.delete('doc'); history.replaceState({}, '', url); }
  }
  function renderList() {
    const term = $('library-filter').value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const category = $('library-category-filter').value; const favoritesOnly = $('favorites-only').checked;
    const filtered = documents.filter(doc => {
      const haystack = `${doc.title} ${doc.content} ${(doc.tags || []).join(' ')}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      return (!term || haystack.includes(term)) && (category === 'all' || doc.category === category) && (!favoritesOnly || doc.favorite);
    });
    $('document-count').textContent = String(filtered.length);
    list.replaceChildren();
    if (!filtered.length) { const empty = document.createElement('p'); empty.className = 'small-muted'; empty.textContent = documents.length ? 'Nenhum documento corresponde aos filtros.' : 'Sua biblioteca está vazia. Crie seu primeiro documento.'; list.appendChild(empty); return; }
    const frag = document.createDocumentFragment();
    for (const doc of filtered) {
      const card = document.createElement('article'); card.className = `document-list-card${doc.id === currentId ? ' is-active' : ''}`;
      const open = document.createElement('button'); open.type = 'button'; open.className = 'document-open';
      const title = document.createElement('strong'); title.textContent = doc.title || 'Sem título';
      const meta = document.createElement('span'); meta.textContent = `${doc.category} · ${doc.status === 'publicado' ? 'Finalizado' : 'Rascunho'}`;
      const date = document.createElement('small'); date.textContent = new Date(doc.updatedAt).toLocaleDateString('pt-BR');
      open.append(title, meta, date); open.addEventListener('click', async () => { const match = documents.find(x => x.id === doc.id); if (!match || match.id === currentId) return; if (!(await flushChanges())) { setStatus('Não foi possível salvar as alterações. Verifique o espaço disponível e tente novamente.', 'error'); return; } setEditor(match); });
      const star = document.createElement('button'); star.type = 'button'; star.className = 'document-star'; star.textContent = doc.favorite ? '★' : '☆'; star.setAttribute('aria-label', doc.favorite ? 'Remover dos favoritos' : 'Adicionar aos favoritos');
      star.addEventListener('click', async () => { try { doc.favorite = !doc.favorite; doc.updatedAt = new Date().toISOString(); await api.save(doc); documents = await api.getAll(); if (currentId === doc.id) { currentFavorite = doc.favorite; $('favorite-document').textContent = currentFavorite ? '★ Favorito' : '☆ Favoritar'; } renderList(); setStatus('Favorito atualizado.', 'success'); } catch (error) { setStatus(error.message, 'error'); } });
      card.append(open, star); frag.appendChild(card);
    }
    list.appendChild(frag);
  }
  async function refresh() { documents = await api.getAll(); renderList(); }
  async function persist(force = false) {
    const doc = collect();
    if (!doc.title && !doc.content.trim() && !currentId) { if (force) setStatus('Adicione um título ou conteúdo antes de salvar.', 'error'); return null; }
    if (force && !doc.title) { setStatus('Informe um título para salvar o documento.', 'error'); fields.title.focus(); return null; }
    if (!currentId) { currentId = doc.id; isNew = false; }
    doc.id = currentId;
    saveChain = saveChain.catch(() => {}).then(() => api.save(doc));
    try {
      await saveChain;
      await syncDocumentMedia(doc);
      documents = await api.getAll();
      isDirty = false; saveState.textContent = `Salvo em ${new Date(doc.updatedAt).toLocaleTimeString('pt-BR')}`;
      $('favorite-document').disabled = false; $('delete-document').disabled = false;
      ['download-markdown','download-html','print-document'].forEach(id => $(id).disabled = false);
      renderList();
      if (force) setStatus('Documento salvo na biblioteca deste navegador.', 'success');
      const url = new URL(location.href); url.searchParams.set('doc', currentId); history.replaceState({}, '', url);
      return doc;
    } catch (error) {
      setStatus(`Não foi possível salvar: ${error.message}. Exporte seus textos ou libere espaço no navegador.`, 'error');
      return null;
    }
  }
  function scheduleAutosave() {
    isDirty = true; saveState.textContent = 'Alterações pendentes...';
    clearTimeout(autosaveTimer); autosaveTimer = setTimeout(() => persist(false), 900);
  }
  async function flushChanges() {
    clearTimeout(autosaveTimer);
    if (!isDirty) return true;
    const hasText = Boolean(fields.title.value.trim() || fields.content.value.trim() || currentId);
    const saved = await persist(false);
    return Boolean(saved) || !hasText;
  }
  function blobDownload(content, type, filename) {
    const blob = new Blob([content], { type }); window.LogisticaCore.downloadBlob(blob, filename);
  }
  function currentDoc() { return collect(); }
  async function printCurrent() {
    const doc = currentDoc(); if (!doc.title) { setStatus('Informe um título antes de imprimir.', 'error'); return; }
    const win = window.open('', '_blank'); if (!win) { setStatus('Permita pop-ups para gerar a impressão/PDF.', 'error'); return; }
    try {
      const body = await renderHtmlWithEmbeddedImages(doc.content);
      win.document.open(); win.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title><style>body{font:15px/1.65 Arial,sans-serif;max-width:850px;margin:40px auto;color:#26384a}h1{color:#102b4e;border-bottom:3px solid #078b83;padding-bottom:12px}.meta{color:#69798a;font-size:12px;margin-bottom:24px}pre{white-space:pre-wrap;background:#f3f6f8;padding:12px}blockquote{border-left:4px solid #078b83;padding-left:14px;color:#516476}.document-media img{max-width:100%;max-height:620px;object-fit:contain}.document-media figcaption{text-align:center;color:#617284;font-size:12px}@media print{body{margin:16mm}}</style></head><body><h1>${escapeHtml(doc.title)}</h1><p class="meta">${escapeHtml(doc.category)} · ${escapeHtml(doc.tags.join(', '))} · ${new Date().toLocaleString('pt-BR')}</p>${body}<script>window.addEventListener('load',()=>setTimeout(()=>window.print(),200));<\/script></body></html>`); win.document.close();
    } catch (error) { win.close(); setStatus(`Não foi possível preparar as imagens para impressão: ${error.message}`, 'error'); }
  }
  $('new-document').addEventListener('click', async () => { if (!(await flushChanges())) { setStatus('Não foi possível salvar as alterações. O documento atual permanece aberto.', 'error'); return; } setEditor(null); fields.title.focus(); setStatus('Novo documento. As alterações serão salvas automaticamente como rascunho.'); });
  $('document-form').addEventListener('submit', async event => { event.preventDefault(); clearTimeout(autosaveTimer); const doc = await persist(true); if (doc) saveState.textContent = `Salvo em ${new Date(doc.updatedAt).toLocaleString('pt-BR')}`; });
  [fields.title, fields.category, fields.status, fields.tags, fields.content].forEach(el => el.addEventListener('input', scheduleAutosave));
  $('favorite-document').addEventListener('click', async () => { if (!currentId) return; currentFavorite = !currentFavorite; await persist(false); $('favorite-document').textContent = currentFavorite ? '★ Favorito' : '☆ Favoritar'; });
  $('delete-document').addEventListener('click', async () => {
    if (!currentId || !confirm('Excluir este documento permanentemente deste navegador?')) return;
    clearTimeout(autosaveTimer); try { await saveChain.catch(() => {}); await api.remove(currentId); await mediaApi?.setEntityMedia('document', currentId, []); await refresh(); setEditor(null); setStatus('Documento excluído.', 'success'); } catch (error) { setStatus(error.message, 'error'); }
  });
  $('toggle-preview').addEventListener('click', async () => { previewBox.hidden = !previewBox.hidden; if (!previewBox.hidden) await showPreview(); else clearObjectUrls(previewMediaUrls); $('toggle-preview').textContent = previewBox.hidden ? 'Visualizar' : 'Ocultar visualização'; });
  function applyFormat(type) {
    const area = fields.content; const value = area.value; const start = area.selectionStart; const end = area.selectionEnd;
    const selected = value.slice(start, end); let before = value.slice(0, start); let after = value.slice(end); let replacement = selected;
    if (type === 'bold' || type === 'italic' || type === 'code') { const marks = type === 'bold' ? ['**','**'] : type === 'italic' ? ['*','*'] : ['`','`']; replacement = `${marks[0]}${selected || 'texto'}${marks[1]}`; area.value = before + replacement + after; area.setSelectionRange(start + marks[0].length, start + marks[0].length + (selected || 'texto').length); }
    else { const lineStart = value.lastIndexOf('\n', start - 1) + 1; const lineEndRaw = value.indexOf('\n', end); const lineEnd = lineEndRaw < 0 ? value.length : lineEndRaw; const block = value.slice(lineStart, lineEnd); const prefix = type === 'heading' ? '## ' : type === 'list' ? '- ' : '> '; const changed = block.split('\n').map(line => prefix + line).join('\n'); area.value = value.slice(0, lineStart) + changed + value.slice(lineEnd); area.setSelectionRange(lineStart, lineStart + changed.length); }
    area.focus(); area.dispatchEvent(new Event('input', { bubbles: true }));
  }
  document.querySelectorAll('[data-format]').forEach(button => button.addEventListener('click', () => applyFormat(button.dataset.format)));
  $('download-markdown').addEventListener('click', () => { const doc = currentDoc(); if (!doc.title) return; if (referencedMediaIds(doc.content).length && !confirm('Este arquivo Markdown terá referências aos identificadores da Biblioteca de imagens local, não os arquivos de imagem. Para exportar um documento independente com imagens incorporadas, use Exportar HTML. Continuar?')) return; blobDownload(`# ${doc.title}\n\n${doc.content}\n`, 'text/markdown;charset=utf-8', `${safeFilename(doc.title)}.md`); });
  $('download-html').addEventListener('click', async () => { const doc = currentDoc(); if (!doc.title) return; try { const body = await renderHtmlWithEmbeddedImages(doc.content); const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title><style>body{font:16px/1.65 Arial,sans-serif;max-width:850px;margin:40px auto;color:#203044}h1{color:#102b4e}pre{white-space:pre-wrap;background:#f3f6f8;padding:12px}blockquote{border-left:4px solid #078b83;padding-left:14px}.document-media img{max-width:100%;max-height:620px;object-fit:contain}.document-media figcaption{text-align:center;color:#617284;font-size:12px}</style></head><body><h1>${escapeHtml(doc.title)}</h1><p>${escapeHtml(doc.category)} · ${escapeHtml(doc.tags.join(', '))}</p>${body}</body></html>`; blobDownload(html, 'text/html;charset=utf-8', `${safeFilename(doc.title)}.html`); } catch (error) { setStatus(`Falha ao exportar HTML: ${error.message}`, 'error'); } });
  $('print-document').addEventListener('click', printCurrent);
  ['library-filter','library-category-filter','favorites-only'].forEach(id => $(id).addEventListener('input', renderList));
  $('export-library').addEventListener('click', async () => { try { const documents = await api.getAll(); const mediaIds = [...new Set(documents.flatMap(doc => referencedMediaIds(doc.content)))]; if (mediaIds.length && !mediaApi) throw new Error('A Biblioteca de imagens não está carregada; não é possível criar um backup completo.'); const mediaBundle = mediaApi ? await mediaApi.exportMediaBundle(mediaIds) : { version: 1, media: [], media_blobs: [] }; const payload = { application: 'Logística Fácil', formatVersion: 2, exportedAt: new Date().toISOString(), documents, mediaBundle }; blobDownload(JSON.stringify(payload), 'application/json;charset=utf-8', `logistica-facil-documentos-e-imagens-${new Date().toISOString().slice(0,10)}.json`); setStatus(`${documents.length} documento(s) e ${mediaIds.length} imagem(ns) incluídos no backup.`, 'success'); } catch (error) { setStatus(error.message, 'error'); } });
  $('import-library').addEventListener('change', async event => { const file = event.target.files?.[0]; if (!file) return; try { const payload = JSON.parse(await file.text()); if (payload.formatVersion >= 2 && payload.mediaBundle) { if (!mediaApi) throw new Error('A Biblioteca de imagens não está carregada. Atualize o portal antes de restaurar este arquivo.'); await mediaApi.importMediaBundle(payload.mediaBundle); } const amount = await api.import(payload); const importedDocuments = await api.getAll(); for (const doc of importedDocuments) await syncDocumentMedia(doc); await refresh(); setStatus(`${amount} documento(s) importado(s) e vínculos de imagem verificados.`, 'success'); } catch (error) { setStatus(`Falha na importação: ${error.message}`, 'error'); } finally { event.target.value = ''; } });

  async function refreshMediaPicker() {
    clearObjectUrls(pickerMediaUrls); selectedMediaId = null; const term = $('media-picker-search').value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const rows = await mediaApi.listMedia(); pickerRows = rows.filter(item => `${item.name} ${item.description} ${item.category} ${(item.tags || []).join(' ')}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(term));
    $('confirm-insert-media').disabled = true;
    $('media-picker-list').innerHTML = '';
    if (!pickerRows.length) { $('media-picker-list').innerHTML = '<p class="small-muted">Nenhuma imagem disponível. Cadastre imagens na Base Operacional.</p>'; return; }
    for (const item of pickerRows) {
      const blob = await mediaApi.getMediaBlob(item.id); const url = blob ? URL.createObjectURL(blob) : ''; if (url) pickerMediaUrls.push(url);
      const label = document.createElement('label'); label.className = 'media-picker-item';
      const radio = document.createElement('input'); radio.type = 'radio'; radio.name = 'picked-media'; radio.value = item.id;
      radio.addEventListener('change', () => { selectedMediaId = item.id; $('confirm-insert-media').disabled = false; });
      const img = document.createElement('img'); img.src = url; img.alt = item.alt || item.name;
      const details = document.createElement('span'); details.innerHTML = `<strong>${escapeHtml(item.name)}</strong><small>${escapeHtml(item.category)}${item.caption ? ` · ${escapeHtml(item.caption)}` : ''}</small>`;
      label.append(radio, img, details); $('media-picker-list').appendChild(label);
    }
  }
  $('insert-media').addEventListener('click', async () => {
    if (!mediaApi) { setStatus('A biblioteca de imagens não está disponível. Abra o portal pela versão atualizada.', 'error'); return; }
    try { $('media-picker-search').value = ''; await refreshMediaPicker(); $('media-picker-dialog').showModal(); } catch (error) { setStatus(error.message, 'error'); }
  });
  $('close-media-picker').addEventListener('click', () => { $('media-picker-dialog').close(); clearObjectUrls(pickerMediaUrls); });
  $('media-picker-search').addEventListener('input', () => refreshMediaPicker().catch(error => setStatus(error.message, 'error')));
  $('confirm-insert-media').addEventListener('click', () => {
    const item = pickerRows.find(media => media.id === selectedMediaId); if (!item) return;
    const alt = item.alt || item.name; const safeAlt = alt.replaceAll('[', '').replaceAll(']', ''); const safeCaption = String(item.caption || '').replaceAll('\"', ''); const marker = `![${safeAlt}](lf-media:${item.id}${safeCaption ? ` "${safeCaption}"` : ''})`;
    const area = fields.content; const start = area.selectionStart; const end = area.selectionEnd; area.setRangeText(`${marker}\n`, start, end, 'end'); area.focus(); area.dispatchEvent(new Event('input', { bubbles: true }));
    $('media-picker-dialog').close(); clearObjectUrls(pickerMediaUrls); setStatus('Referência da imagem inserida. Salve o documento para manter o vínculo com a biblioteca.', 'success');
  });

  async function init() {
    try {
      await api.ready(); await refresh();
      const wanted = new URLSearchParams(location.search).get('doc');
      const found = wanted ? documents.find(doc => doc.id === wanted) : null;
      setEditor(found || null);
      setStatus(`${documents.length} documento(s) na biblioteca local.`, 'success');
    } catch (error) {
      setStatus(`Biblioteca indisponível: ${error.message}. Utilize um navegador com IndexedDB e abra o portal por Live Server ou HTTPS.`, 'error');
      list.innerHTML = '<p class="small-muted">Não foi possível iniciar o armazenamento local.</p>';
    }
  }
  init();
})();
