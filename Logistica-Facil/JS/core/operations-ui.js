(() => {
  'use strict';
  const api = window.LFOperations; if (!api) return;
  const $ = selector => document.querySelector(selector);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const fmt = value => Number(value || 0).toLocaleString('pt-BR', { maximumFractionDigits: 4 });
  const money = value => value == null ? 'Incompleto' : Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const formObj = form => Object.fromEntries(new FormData(form).entries());
  let previewRows = null; let previewKind = null; let previewFileName = '';
  let productUrls = []; let mediaUrls = []; let editUrls = [];
  const clearUrls = pool => { pool.forEach(url => URL.revokeObjectURL(url)); pool.length = 0; };
  const objectUrl = (blob, pool) => { if (!blob) return ''; const url = URL.createObjectURL(blob); pool.push(url); return url; };
  const toast = (message, error = false) => { const element = $('#operations-toast'); element.textContent = message; element.dataset.error = error ? 'true' : 'false'; element.classList.add('show'); window.setTimeout(() => element.classList.remove('show'), 5000); };
  function showTab(name) {
    document.querySelectorAll('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== name; });
    document.querySelectorAll('[data-tab]').forEach(button => button.classList.toggle('is-active', button.dataset.tab === name));
    if (name === 'stock' || name === 'overview' || name === 'movements' || name === 'products' || name === 'warehouses' || name === 'suppliers') refresh().catch(error => toast(error.message, true));
    if (name === 'media') renderMediaLibrary().catch(error => toast(error.message, true));
  }
  document.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => showTab(button.dataset.tab)));
  document.querySelectorAll('[data-go-tab]').forEach(button => button.addEventListener('click', event => { event.preventDefault(); showTab(button.dataset.goTab); }));
  function safeCsvCell(value) {
    let text = String(value ?? '');
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }
  async function renderProducts(products, mediaRows) {
    clearUrls(productUrls);
    const mediaMap = new Map(mediaRows.map(item => [item.id, item]));
    const records = await Promise.all(products.map(async product => {
      const media = mediaMap.get(product.primaryMediaId);
      const blob = media ? await api.getMediaBlob(media.id) : null;
      const url = blob ? objectUrl(blob, productUrls) : '';
      return `<tr><td>${url ? `<img class="product-thumb" src="${url}" alt="${esc(media.alt || product.description)}">` : '<span class="media-placeholder">Sem imagem</span>'}</td><td><strong>${esc(product.sku)}</strong></td><td>${esc(product.description)}</td><td>${esc(product.category || '—')}</td><td>${esc(product.unit)}</td><td>${product.active ? 'Ativo' : 'Inativo'}</td><td><button class="table-action" data-edit-product="${esc(product.id)}">Editar</button> <button class="table-action" data-toggle-product="${esc(product.id)}">${product.active ? 'Inativar' : 'Ativar'}</button></td></tr>`;
    }));
    $('#products-table').innerHTML = `<table class="data-table"><thead><tr><th>Imagem</th><th>SKU</th><th>Descrição</th><th>Categoria</th><th>Unidade</th><th>Status</th><th></th></tr></thead><tbody>${records.join('') || '<tr><td colspan="7">Nenhum produto cadastrado.</td></tr>'}</tbody></table>`;
    $('#product-count').textContent = `${products.length} produto(s)`;
    $('#products-table').querySelectorAll('[data-edit-product]').forEach(button => button.addEventListener('click', () => editProduct(products.find(item => item.id === button.dataset.editProduct))));
    $('#products-table').querySelectorAll('[data-toggle-product]').forEach(button => button.addEventListener('click', async () => {
      const product = products.find(item => item.id === button.dataset.toggleProduct); if (!product) return;
      try { await api.saveProduct({ ...product, active: !product.active }); toast('Situação do produto atualizada.'); await refresh(); } catch (error) { toast(error.message, true); }
    }));
  }
  function updateMediaSelects(mediaRows) {
    const primary = $('#product-primary-image'); const gallery = $('#product-media-ids');
    const previousPrimary = primary.value; const selectedGallery = new Set([...gallery.selectedOptions].map(option => option.value));
    const options = mediaRows.map(item => `<option value="${esc(item.id)}">${esc(item.name)} · ${esc(item.category)}</option>`).join('');
    primary.innerHTML = '<option value="">Sem imagem principal</option>' + options;
    gallery.innerHTML = options;
    if (mediaRows.some(item => item.id === previousPrimary)) primary.value = previousPrimary;
    [...gallery.options].forEach(option => { option.selected = selectedGallery.has(option.value); });
  }
  async function refresh() {
    const [products, suppliers, warehouses, locations, movements, balances, mediaRows] = await Promise.all([
      api.all('products'), api.all('suppliers'), api.all('warehouses'), api.all('locations'), api.all('movements'), api.balanceRows(), api.listMedia()
    ]);
    $('#kpi-products').textContent = products.filter(item => item.active).length;
    $('#kpi-locations').textContent = locations.filter(item => item.active).length;
    $('#kpi-stock').textContent = new Set(balances.filter(item => item.available > 0).map(item => item.sku)).size;
    $('#kpi-movements').textContent = movements.length;
    const locationMap = new Map(locations.map(item => [item.id, item])); const warehouseMap = new Map(warehouses.map(item => [item.id, item]));
    await renderProducts(products, mediaRows);
    $('#suppliers-list').innerHTML = `<table class="data-table"><thead><tr><th>Código</th><th>Fornecedor</th><th>Documento</th><th>Status</th></tr></thead><tbody>${suppliers.map(item => `<tr><td>${esc(item.code || '—')}</td><td>${esc(item.name)}</td><td>${esc(item.document || '—')}</td><td>${item.active ? 'Ativo' : 'Inativo'}</td></tr>`).join('') || '<tr><td colspan="4">Nenhum fornecedor cadastrado.</td></tr>'}</tbody></table>`;
    $('#warehouses-list').innerHTML = warehouses.map(item => `<p class="compact-record"><strong>${esc(item.code)}</strong> · ${esc(item.name)} ${item.active ? '' : '(inativo)'}</p>`).join('') || '<p class="small-muted">Nenhum armazém.</p>';
    $('#locations-list').innerHTML = locations.map(item => `<p class="compact-record"><strong>${esc(item.code)}</strong> · ${esc(warehouseMap.get(item.warehouseId)?.code || '')} · ${esc(item.type)} ${item.active ? '' : '(inativo)'}</p>`).join('') || '<p class="small-muted">Nenhum endereço.</p>';
    $('#product-supplier').innerHTML = '<option value="">Não definido</option>' + suppliers.filter(item => item.active).map(item => `<option value="${esc(item.id)}">${esc(item.name)}</option>`).join('');
    $('#location-warehouse').innerHTML = warehouses.filter(item => item.active).map(item => `<option value="${esc(item.id)}">${esc(item.code)} — ${esc(item.name)}</option>`).join('');
    const locationOptions = locations.filter(item => item.active && warehouseMap.get(item.warehouseId)?.active).map(item => `<option value="${esc(item.id)}">${esc(warehouseMap.get(item.warehouseId)?.code || '')} / ${esc(item.code)}</option>`).join('');
    $('#movement-from').innerHTML = '<option value="">Não aplicável</option>' + locationOptions; $('#movement-to').innerHTML = '<option value="">Não aplicável</option>' + locationOptions;
    $('#movement-sku').innerHTML = products.filter(item => item.active).map(item => `<option value="${esc(item.sku)}">${esc(item.sku)} — ${esc(item.description)}</option>`).join('');
    updateMediaSelects(mediaRows);
    const stockRows = balances.filter(item => item.quantity > 0).filter(item => $('#stock-status').value === 'all' || item.stockStatus === $('#stock-status').value);
    $('#stock-table').innerHTML = `<table class="data-table"><thead><tr><th>SKU</th><th>Produto</th><th>Armazém</th><th>Endereço</th><th>Status</th><th>Saldo</th><th>Custo médio ref.</th><th>Valor estimado</th></tr></thead><tbody>${stockRows.map(item => `<tr><td>${esc(item.sku)}</td><td>${esc(item.product?.description || '')}</td><td>${esc(item.warehouse?.code || '')}</td><td>${esc(item.location?.code || '')}</td><td>${esc(item.stockStatus)}</td><td>${fmt(item.quantity)} ${esc(item.product?.unit || '')}</td><td>${money(item.averageCost)}</td><td>${money(item.inventoryValue)}</td></tr>`).join('') || '<tr><td colspan="8">Nenhum saldo registrado.</td></tr>'}</tbody></table>`;
    const sorted = [...movements].sort((a, b) => b.effectiveAt.localeCompare(a.effectiveAt));
    const movementHtml = sorted.map(item => `<tr><td>${new Date(item.effectiveAt).toLocaleString('pt-BR')}</td><td>${esc(item.type)}</td><td>${esc(item.sku)}</td><td>${fmt(item.quantity)}</td><td>${esc(locationMap.get(item.fromLocationId)?.code || '—')}</td><td>${esc(locationMap.get(item.toLocationId)?.code || '—')}</td><td>${money(item.unitCost)}</td><td>${esc(item.source)}</td><td>${item.reversedBy ? 'Estornada' : !item.reversesMovementId ? `<button class="table-action" data-reverse="${esc(item.id)}">Estornar</button>` : 'Estorno'}</td></tr>`).join('');
    const table = `<table class="data-table"><thead><tr><th>Data</th><th>Tipo</th><th>SKU</th><th>Qtd.</th><th>Origem</th><th>Destino</th><th>Custo unit.</th><th>Origem do registro</th><th>Ação</th></tr></thead><tbody>${movementHtml || '<tr><td colspan="9">Nenhuma movimentação registrada.</td></tr>'}</tbody></table>`;
    $('#movements-table').innerHTML = table;
    $('#recent-movements').innerHTML = `<table class="data-table"><thead><tr><th>Data</th><th>Tipo</th><th>SKU</th><th>Quantidade</th></tr></thead><tbody>${sorted.slice(0, 6).map(item => `<tr><td>${new Date(item.effectiveAt).toLocaleString('pt-BR')}</td><td>${esc(item.type)}</td><td>${esc(item.sku)}</td><td>${fmt(item.quantity)}</td></tr>`).join('') || '<tr><td colspan="4">Sem movimentações. Cadastre produtos e endereços para começar.</td></tr>'}</tbody></table>`;
    $('#movements-table').querySelectorAll('[data-reverse]').forEach(button => button.addEventListener('click', async () => { const reason = prompt('Motivo do estorno:'); if (!reason) return; try { await api.reverseMovement(button.dataset.reverse, reason); toast('Estorno registrado.'); await refresh(); } catch (error) { toast(error.message, true); } }));
  }
  function editProduct(product) {
    const form = $('#product-form'); form.hidden = false; form.reset();
    for (const [key, value] of Object.entries(product || {})) { if (form.elements[key] && !['mediaIds', 'primaryMediaId'].includes(key)) form.elements[key].value = value ?? ''; }
    $('#product-primary-image').value = product?.primaryMediaId || '';
    const galleryIds = new Set(product?.mediaIds || []); [...$('#product-media-ids').options].forEach(option => { option.selected = galleryIds.has(option.value); });
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $('#new-product').addEventListener('click', () => { $('#product-form').reset(); $('#product-form').hidden = false; $('#product-form').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  $('#cancel-product').addEventListener('click', () => { $('#product-form').hidden = true; $('#product-form').reset(); });
  $('#product-form').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; const data = formObj(form); const uploadedFiles = [...form.elements.productImages.files];
    data.mediaIds = [...$('#product-media-ids').selectedOptions].map(option => option.value); data.primaryMediaId = $('#product-primary-image').value || null; delete data.productImages;
    const button = form.querySelector('button[type="submit"]'); button.disabled = true; const createdMediaIds = [];
    try {
      for (const file of uploadedFiles) { const media = await api.createMedia(file, { category: 'produto' }); createdMediaIds.push(media.id); data.mediaIds.push(media.id); if (!data.primaryMediaId) data.primaryMediaId = media.id; }
      data.mediaIds = [...new Set(data.mediaIds)];
      if (!data.primaryMediaId) throw new Error('Selecione uma imagem principal ou envie uma imagem nova para o produto.');
      await api.saveProduct(data); form.reset(); form.hidden = true; toast('Produto salvo com suas imagens.'); await refresh();
    } catch (error) {
      for (const mediaId of createdMediaIds) { try { if (!(await api.getMediaUsage(mediaId)).length) await api.deleteMedia(mediaId); } catch {} }
      toast(error.message, true);
    } finally { button.disabled = false; }
  });
  $('#supplier-form').addEventListener('submit', async event => { event.preventDefault(); try { await api.saveSupplier(formObj(event.currentTarget)); event.currentTarget.reset(); toast('Fornecedor salvo.'); await refresh(); } catch (error) { toast(error.message, true); } });
  $('#warehouse-form').addEventListener('submit', async event => { event.preventDefault(); try { await api.saveWarehouse(formObj(event.currentTarget)); event.currentTarget.reset(); toast('Armazém cadastrado.'); await refresh(); } catch (error) { toast(error.message, true); } });
  $('#location-form').addEventListener('submit', async event => { event.preventDefault(); try { await api.saveLocation(formObj(event.currentTarget)); event.currentTarget.reset(); toast('Endereço cadastrado.'); await refresh(); } catch (error) { toast(error.message, true); } });
  $('#movement-form').addEventListener('submit', async event => { event.preventDefault(); const button = event.currentTarget.querySelector('button[type="submit"]'); button.disabled = true; try { await api.createMovement(formObj(event.currentTarget)); event.currentTarget.reset(); toast('Movimentação registrada.'); await refresh(); } catch (error) { toast(error.message, true); } finally { button.disabled = false; } });
  $('#product-filter').addEventListener('input', () => { const term = $('#product-filter').value.toLocaleLowerCase('pt-BR'); $('#products-table').querySelectorAll('tbody tr').forEach(row => { row.hidden = !row.textContent.toLocaleLowerCase('pt-BR').includes(term); }); });
  $('#stock-filter').addEventListener('input', () => { const term = $('#stock-filter').value.toLocaleLowerCase('pt-BR'); $('#stock-table').querySelectorAll('tbody tr').forEach(row => { row.hidden = !row.textContent.toLocaleLowerCase('pt-BR').includes(term); }); });
  $('#stock-status').addEventListener('change', () => refresh().catch(error => toast(error.message, true)));
  $('#movement-filter').addEventListener('input', () => { const term = $('#movement-filter').value.toLocaleLowerCase('pt-BR'); $('#movements-table').querySelectorAll('tbody tr').forEach(row => { row.hidden = !row.textContent.toLocaleLowerCase('pt-BR').includes(term); }); });
  $('#backup-export').addEventListener('click', async () => {
    if (!confirm('O backup completo inclui cadastros, movimentos e todos os arquivos de imagem. O JSON pode ficar grande. Continuar?')) return;
    try { const payload = await api.exportBackup(); const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' }); window.LogisticaCore.downloadBlob(blob, `logistica-facil-backup-completo-${new Date().toISOString().slice(0, 10)}.json`); toast(`Backup completo gerado (${(blob.size / 1024 / 1024).toFixed(1)} MB).`); }
    catch (error) { toast(error.message, true); }
  });
  $('#backup-file').addEventListener('change', async event => {
    const file = event.target.files?.[0]; if (!file) return;
    if (!confirm(`A restauração substituirá os dados da Base Operacional e a biblioteca de imagens. Arquivo: ${file.name} (${(file.size / 1024 / 1024).toFixed(1)} MB). Continuar?`)) { event.target.value = ''; return; }
    try { const payload = JSON.parse(await file.text()); await api.restoreBackup(payload); toast('Backup restaurado.'); await refresh(); await renderMediaLibrary(); }
    catch (error) { toast(error.message, true); }
    finally { event.target.value = ''; }
  });
  $('#stock-export').addEventListener('click', async () => {
    try { const rows = await api.balanceRows(); const csv = ['SKU;Produto;Armazem;Endereco;Status;Quantidade;Unidade;Custo medio ref.;Valor estimado', ...rows.map(row => [row.sku, row.product?.description, row.warehouse?.code, row.location?.code, row.stockStatus, row.quantity, row.product?.unit, row.averageCost, row.inventoryValue].map(safeCsvCell).join(';'))].join('\r\n');
      window.LogisticaCore.downloadBlob(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), 'estoque-por-endereco.csv'); toast('CSV exportado com neutralização de fórmulas.'); }
    catch (error) { toast(error.message, true); }
  });
  $('#import-form').addEventListener('submit', async event => {
    event.preventDefault(); const file = event.currentTarget.elements.file.files?.[0]; if (!file) return;
    try {
      const rows = await LFFileImport.readFile(file); if (!rows.length) throw new Error('O arquivo não contém linhas de dados.');
      previewRows = rows; previewKind = event.currentTarget.elements.kind.value; previewFileName = file.name;
      const headers = Object.keys(rows[0]);
      $('#import-preview').innerHTML = `<div class="import-summary"><strong>${rows.length} linhas encontradas · ${esc(previewKind)}</strong><p>Prévia de até 8 linhas. Confira os cabeçalhos, datas, custos e códigos antes de confirmar.</p><div class="table-wrap"><table class="data-table"><thead><tr>${headers.map(header => `<th>${esc(header)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 8).map(row => `<tr>${headers.map(header => `<td>${esc(row[header])}</td>`).join('')}</tr>`).join('')}</tbody></table></div><button class="btn btn-primary" id="confirm-import" type="button">Confirmar importação</button> <button class="btn btn-outline" id="cancel-import" type="button">Cancelar</button></div>`;
      $('#confirm-import').addEventListener('click', async () => {
        const button = $('#confirm-import'); button.disabled = true;
        try { const result = await api.importRows(previewKind, previewRows, { sourceName: previewFileName });
          const errors = result.errors.length ? `<ul>${result.errors.slice(0, 40).map(item => `<li>Linha ${item.line}: ${esc(item.message)}</li>`).join('')}</ul>` : '';
          $('#import-log').innerHTML = `<div class="operations-notice"><strong>${result.errors.length ? 'Importação concluída com ressalvas.' : 'Importação concluída.'}</strong><p>${result.imported} importados · ${result.duplicates} duplicados ignorados · ${result.errors.length} erro(s) de ${result.total} linhas.</p>${errors}</div>`;
          toast(`${result.imported} registros importados; ${result.duplicates} duplicados ignorados${result.errors.length ? `; ${result.errors.length} erros` : ''}.`);
          previewRows = null; $('#import-preview').innerHTML = ''; await refresh();
        } catch (error) { button.disabled = false; toast(error.message, true); }
      });
      $('#cancel-import').addEventListener('click', () => { $('#import-preview').innerHTML = ''; previewRows = null; });
    } catch (error) { toast(error.message, true); }
  });
  async function renderMediaLibrary() {
    clearUrls(mediaUrls); const rows = await api.listMedia(); const term = ($('#media-filter')?.value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    const filtered = rows.filter(item => `${item.name} ${item.description} ${item.caption} ${item.category} ${(item.tags || []).join(' ')}`.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(term));
    $('#media-count').textContent = `${filtered.length} de ${rows.length} imagem(ns)`;
    const cards = await Promise.all(filtered.map(async item => {
      const blob = await api.getMediaBlob(item.id); const src = objectUrl(blob, mediaUrls); const usage = await api.getMediaUsage(item.id);
      return `<article class="media-card"><img src="${src}" alt="${esc(item.alt || item.name)}" loading="lazy"><div class="media-card-body"><strong>${esc(item.name)}</strong><span class="media-meta">${esc(item.category)} · ${fmt(item.size / 1024)} KB${item.width && item.height ? ` · ${item.width} × ${item.height}` : ''}</span>${item.caption ? `<p>${esc(item.caption)}</p>` : ''}<span class="small-muted">${usage.length} vínculo(s) · ${(item.tags || []).map(esc).join(', ')}</span><div class="media-card-actions"><button class="table-action" data-media-edit="${esc(item.id)}">Editar</button><button class="table-action" data-media-delete="${esc(item.id)}">Excluir</button></div></div></article>`;
    }));
    $('#media-grid').innerHTML = cards.join('') || '<p class="empty-state">Nenhuma imagem encontrada. Adicione arquivos no formulário acima.</p>';
    $('#media-grid').querySelectorAll('[data-media-edit]').forEach(button => button.addEventListener('click', () => openMediaEditor(rows.find(item => item.id === button.dataset.mediaEdit))));
    $('#media-grid').querySelectorAll('[data-media-delete]').forEach(button => button.addEventListener('click', async () => {
      try { const usage = await api.getMediaUsage(button.dataset.mediaDelete); if (usage.length) throw new Error(`Esta imagem está vinculada a ${usage.length} registro(s). Remova a imagem dos produtos/documentos antes de excluí-la.`); if (!confirm('Excluir esta imagem da biblioteca?')) return; await api.deleteMedia(button.dataset.mediaDelete); toast('Imagem excluída.'); await renderMediaLibrary(); await refresh(); }
      catch (error) { toast(error.message, true); }
    }));
  }
  $('#media-form').addEventListener('submit', async event => {
    event.preventDefault(); const form = event.currentTarget; const files = [...form.elements.files.files]; if (!files.length) return;
    const button = form.querySelector('button[type="submit"]'); button.disabled = true; let success = 0; const failures = [];
    try {
      const data = formObj(form);
      for (const file of files) { try { await api.createMedia(file, data); success++; } catch (error) { failures.push(`${file.name}: ${error.message}`); } }
      form.reset(); toast(`${success} imagem(ns) adicionada(s)${failures.length ? `; ${failures.length} falha(s)` : ''}.`, failures.length > 0);
      if (failures.length) $('#import-log').textContent = failures.join(' | ');
      await renderMediaLibrary(); await refresh();
    } catch (error) { toast(error.message, true); } finally { button.disabled = false; }
  });
  $('#media-filter').addEventListener('input', () => renderMediaLibrary().catch(error => toast(error.message, true)));
  async function openMediaEditor(item) {
    if (!item) return; clearUrls(editUrls); const blob = await api.getMediaBlob(item.id); const src = objectUrl(blob, editUrls);
    $('#media-edit-preview').innerHTML = src ? `<img src="${src}" alt="${esc(item.alt || item.name)}">` : '';
    const form = $('#media-edit-form'); form.elements.id.value = item.id; form.elements.name.value = item.name; form.elements.category.value = item.category; form.elements.description.value = item.description || ''; form.elements.caption.value = item.caption || ''; form.elements.alt.value = item.alt || ''; form.elements.tags.value = (item.tags || []).join(', ');
    $('#media-edit-dialog').showModal();
  }
  $('#cancel-media-edit').addEventListener('click', () => $('#media-edit-dialog').close());
  $('#media-edit-form').addEventListener('submit', async event => {
    event.preventDefault(); const data = formObj(event.currentTarget); try { await api.updateMedia(data.id, data); $('#media-edit-dialog').close(); clearUrls(editUrls); toast('Metadados da imagem atualizados.'); await renderMediaLibrary(); await refresh(); } catch (error) { toast(error.message, true); }
  });
  refresh().catch(error => toast(error.message, true));
})();
