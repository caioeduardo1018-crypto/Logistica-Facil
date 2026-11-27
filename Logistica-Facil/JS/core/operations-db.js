/* Base Operacional — dados, movimentações e biblioteca local de mídia. */
(() => {
  'use strict';
  const DB_NAME = document.documentElement.dataset.lfTest === 'true' ? 'lf-operations-test-v1' : 'lf-operations-v1';
  const DB_VERSION = 2;
  const STORES = ['products', 'suppliers', 'warehouses', 'locations', 'movements', 'imports', 'media', 'media_blobs', 'media_links'];
  const MOVEMENT_TYPES = new Set(['opening', 'entry', 'exit', 'adjustment_in', 'adjustment_out', 'transfer', 'return']);
  const STOCK_STATUSES = new Set(['available', 'blocked', 'quarantine']);
  const MEDIA_CATEGORIES = new Set(['produto', 'fornecedor', 'armazem', 'documento', 'equipamento', 'procedimento', 'outro']);
  const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
  const MAX_IMAGE_PIXELS = 40_000_000;
  let opening;
  const uid = prefix => `${prefix}-${window.crypto?.randomUUID ? window.crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2)}`;
  const requestResult = request => new Promise((resolve, reject) => { request.onsuccess = () => resolve(request.result); request.onerror = () => reject(request.error); });
  const now = () => new Date().toISOString();
  const cleanText = (value, max = 180) => String(value ?? '').trim().slice(0, max);
  const num = (value, label = 'Valor') => {
    let normalized = value;
    if (typeof value !== 'number') {
      normalized = String(value ?? '').replace(/[\s\u00a0]/g, '');
      const comma = normalized.lastIndexOf(','); const dot = normalized.lastIndexOf('.');
      if (comma >= 0 && dot >= 0) {
        const decimal = comma > dot ? ',' : '.'; const grouping = decimal === ',' ? /\./g : /,/g;
        normalized = normalized.replace(grouping, '').replace(decimal, '.');
      } else if (comma >= 0) normalized = normalized.replace(/\./g, '').replace(',', '.');
    }
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) throw new Error(`${label}: informe um número válido.`);
    return parsed;
  };
  const optionalNum = (value, label) => value === '' || value == null ? null : num(value, label);
  function db() {
    if (!opening) opening = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const d = req.result;
        for (const name of STORES) {
          if (d.objectStoreNames.contains(name)) continue;
          const store = d.createObjectStore(name, { keyPath: 'id' });
          if (name === 'products') store.createIndex('sku', 'sku', { unique: true });
          if (name === 'locations') { store.createIndex('warehouseId', 'warehouseId'); store.createIndex('code', 'code'); }
          if (name === 'movements') { store.createIndex('sku', 'sku'); store.createIndex('effectiveAt', 'effectiveAt'); store.createIndex('importId', 'importId'); store.createIndex('sourceKey', 'sourceKey'); }
          if (name === 'media') { store.createIndex('category', 'category'); store.createIndex('createdAt', 'createdAt'); }
          if (name === 'media_blobs') store.createIndex('id', 'id', { unique: true });
          if (name === 'media_links') { store.createIndex('mediaId', 'mediaId'); store.createIndex('entityKey', 'entityKey'); store.createIndex('entityType', 'entityType'); }
        }
      };
      req.onsuccess = () => { const connection = req.result; connection.onversionchange = () => { connection.close(); opening = null; }; resolve(connection); };
      req.onerror = () => { opening = null; reject(req.error || new Error('Não foi possível abrir a Base Operacional.')); };
      req.onblocked = () => reject(new Error('Feche outras abas do Logística Fácil e tente novamente para atualizar a base.'));
    });
    return opening;
  }
  async function all(store) { const d = await db(); return requestResult(d.transaction(store, 'readonly').objectStore(store).getAll()); }
  async function get(store, id) { const d = await db(); return requestResult(d.transaction(store, 'readonly').objectStore(store).get(id)); }
  async function put(store, value) {
    const d = await db(); const tx = d.transaction(store, 'readwrite'); tx.objectStore(store).put(value);
    return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(value); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
  }
  async function remove(store, id) {
    const d = await db(); const tx = d.transaction(store, 'readwrite'); tx.objectStore(store).delete(id);
    return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error); });
  }
  function parseEffectiveAt(value) {
    if (!value) return now();
    const raw = String(value).trim();
    let date;
    const br = raw.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?$/);
    if (br) { const day = Number(br[1]); const month = Number(br[2]); const year = Number(br[3]); const hour = Number(br[4] || 12); const minute = Number(br[5] || 0); date = new Date(year, month - 1, day, hour, minute); if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day || date.getHours() !== hour || date.getMinutes() !== minute) throw new Error('Data efetiva inválida.'); }
    else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) { date = new Date(`${raw}T12:00:00`); if (date.toISOString().slice(0, 10) !== raw) throw new Error('Data efetiva inválida.'); }
    else if (/^\d{4}-\d{2}-\d{2}T/.test(raw)) {
      const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?$/i);
      if (!iso) throw new Error('Data efetiva inválida. Use uma data e hora ISO válida.');
      const [year, month, day, hour, minute, second] = iso.slice(1, 7).map(Number);
      const calendar = new Date(Date.UTC(year, month - 1, day));
      if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day || hour > 23 || minute > 59 || second > 59) throw new Error('Data efetiva inválida.');
      date = new Date(raw);
    } else date = new Date(raw);
    if (!Number.isFinite(date.getTime())) throw new Error('Data efetiva inválida. Use AAAA-MM-DD, DD/MM/AAAA ou data e hora ISO.');
    return date.toISOString();
  }
  function computeBalances(movements, products, locations, warehouses) {
    const quantities = new Map();
    const ledgers = new Map();
    const locationById = new Map(locations.map(item => [item.id, item]));
    const warehouseById = new Map(warehouses.map(item => [item.id, item]));
    const ordered = [...movements].sort((a, b) => String(a.effectiveAt).localeCompare(String(b.effectiveAt)) || String(a.createdAt).localeCompare(String(b.createdAt)));
    const locationKey = (sku, locationId, status) => `${sku}|${locationId}|${status}`;
    const ledgerKey = (sku, warehouseId) => `${sku}|${warehouseId}`;
    const ledgerFor = (sku, warehouseId) => {
      const key = ledgerKey(sku, warehouseId);
      if (!ledgers.has(key)) ledgers.set(key, { sku, warehouseId, quantity: 0, inventoryValue: 0, costIncomplete: false });
      return ledgers.get(key);
    };
    const changeQuantity = (sku, locationId, status, delta) => {
      if (!locationId) return;
      const key = locationKey(sku, locationId, status);
      const row = quantities.get(key) || { sku, locationId, stockStatus: status, quantity: 0 };
      row.quantity += delta;
      if (Math.abs(row.quantity) <= 1e-8) row.quantity = 0;
      if (row.quantity < -1e-8) row.negative = true;
      quantities.set(key, row);
    };
    const addCost = (ledger, amount, rawCost) => {
      const cost = rawCost == null || rawCost === '' ? null : Number(rawCost);
      if (ledger.quantity <= 1e-8 && amount > 0) { ledger.inventoryValue = 0; ledger.costIncomplete = false; }
      if (cost == null || !Number.isFinite(cost)) ledger.costIncomplete = true;
      else if (!ledger.costIncomplete) ledger.inventoryValue += amount * cost;
      ledger.quantity += amount;
    };
    const removeCost = (ledger, amount, rawCost) => {
      let cost = rawCost == null || rawCost === '' ? null : Number(rawCost);
      if (cost == null && !ledger.costIncomplete && ledger.quantity > 1e-8) cost = ledger.inventoryValue / ledger.quantity;
      if (cost == null || !Number.isFinite(cost) || ledger.costIncomplete) ledger.costIncomplete = true;
      else {
        ledger.inventoryValue -= amount * cost;
        if (ledger.inventoryValue < -1e-6) { ledger.inventoryValue = 0; ledger.costIncomplete = true; }
        else ledger.inventoryValue = Math.max(0, ledger.inventoryValue);
      }
      ledger.quantity -= amount;
      if (Math.abs(ledger.quantity) <= 1e-8) { ledger.quantity = 0; ledger.inventoryValue = 0; ledger.costIncomplete = false; }
    };
    for (const movement of ordered) {
      const status = movement.stockStatus || 'available';
      const quantity = Number(movement.quantity) || 0;
      const fromLocation = locationById.get(movement.fromLocationId);
      const toLocation = locationById.get(movement.toLocationId);
      const fromWarehouseId = fromLocation?.warehouseId;
      const toWarehouseId = toLocation?.warehouseId;
      if (movement.type === 'transfer') {
        changeQuantity(movement.sku, movement.fromLocationId, status, -quantity);
        changeQuantity(movement.sku, movement.toLocationId, status, quantity);
        if (fromWarehouseId && toWarehouseId && fromWarehouseId !== toWarehouseId) {
          const sourceLedger = ledgerFor(movement.sku, fromWarehouseId);
          const destinationLedger = ledgerFor(movement.sku, toWarehouseId);
          let transferCost = movement.unitCost;
          if ((transferCost == null || transferCost === '') && !sourceLedger.costIncomplete && sourceLedger.quantity > 1e-8) transferCost = sourceLedger.inventoryValue / sourceLedger.quantity;
          removeCost(sourceLedger, quantity, transferCost);
          addCost(destinationLedger, quantity, transferCost);
        }
      } else if (['opening', 'entry', 'return', 'adjustment_in'].includes(movement.type)) {
        changeQuantity(movement.sku, movement.toLocationId, status, quantity);
        if (toWarehouseId) addCost(ledgerFor(movement.sku, toWarehouseId), quantity, movement.unitCost);
      } else if (['exit', 'adjustment_out'].includes(movement.type)) {
        changeQuantity(movement.sku, movement.fromLocationId, status, -quantity);
        if (fromWarehouseId) removeCost(ledgerFor(movement.sku, fromWarehouseId), quantity, movement.unitCost);
      }
    }
    const productBySku = new Map(products.map(item => [item.sku, item]));
    return [...quantities.values()].filter(row => Math.abs(row.quantity) > 1e-8).map(row => {
      const product = productBySku.get(row.sku);
      const location = locationById.get(row.locationId);
      const warehouse = warehouseById.get(location?.warehouseId);
      const ledger = ledgerFor(row.sku, location?.warehouseId);
      const costComplete = !ledger.costIncomplete && ledger.quantity > 0;
      const averageCost = costComplete ? ledger.inventoryValue / ledger.quantity : null;
      return { ...row, product, location, warehouse, costComplete, averageCost, inventoryValue: costComplete ? row.quantity * averageCost : null, available: row.stockStatus === 'available' ? row.quantity : 0 };
    });
  }
  async function balanceRows() {
    const [movements, products, locations, warehouses] = await Promise.all([all('movements'), all('products'), all('locations'), all('warehouses')]);
    return computeBalances(movements, products, locations, warehouses);
  }
  async function setEntityMedia(entityType, entityId, mediaIds, primaryMediaId = null) {
    const type = cleanText(entityType, 40); const id = cleanText(entityId, 180);
    if (!type || !id) throw new Error('Referência de registro inválida para vincular imagem.');
    const ids = [...new Set((mediaIds || []).filter(Boolean).map(String))];
    if (primaryMediaId && !ids.includes(primaryMediaId)) ids.unshift(primaryMediaId);
    const d = await db(); const tx = d.transaction(['media', 'media_links'], 'readwrite');
    const mediaStore = tx.objectStore('media'); const linkStore = tx.objectStore('media_links');
    const entityKey = `${type}:${id}`; const oldReq = linkStore.index('entityKey').getAll(entityKey); const allReq = mediaStore.getAll();
    let failure = null;
    oldReq.onerror = allReq.onerror = () => { failure = new Error('Não foi possível atualizar os vínculos das imagens.'); try { tx.abort(); } catch {} };
    let oldLinks, mediaRows; let completed = 0;
    const apply = () => {
      if (++completed !== 2 || failure) return;
      const found = new Set(mediaRows.map(item => item.id));
      const missing = ids.filter(mediaId => !found.has(mediaId));
      if (missing.length) { failure = new Error('Uma ou mais imagens selecionadas não existem mais na biblioteca.'); try { tx.abort(); } catch {} return; }
      oldLinks.forEach(link => linkStore.delete(link.id));
      ids.forEach((mediaId, index) => linkStore.put({ id: uid('ml'), mediaId, entityType: type, entityId: id, entityKey, role: mediaId === primaryMediaId ? 'primary' : 'gallery', sortOrder: index, createdAt: now() }));
    };
    oldReq.onsuccess = () => { oldLinks = oldReq.result; apply(); };
    allReq.onsuccess = () => { mediaRows = allReq.result; apply(); };
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(ids);
      tx.onabort = () => reject(failure || tx.error || new Error('Não foi possível vincular as imagens.'));
      tx.onerror = () => reject(failure || tx.error || new Error('Falha ao vincular as imagens.'));
    });
  }
  async function getEntityMedia(entityType, entityId) {
    const key = `${entityType}:${entityId}`;
    const [links, mediaRows] = await Promise.all([all('media_links'), all('media')]);
    const byId = new Map(mediaRows.map(item => [item.id, item]));
    return Promise.all(links.filter(link => link.entityKey === key).sort((a, b) => a.sortOrder - b.sortOrder).map(async link => ({ ...link, media: byId.get(link.mediaId) || null, blob: await getMediaBlob(link.mediaId) })));
  }
  async function saveProduct(input) {
    const sku = cleanText(input.sku, 80).toUpperCase(); if (!sku) throw new Error('SKU é obrigatório.');
    const products = await all('products');
    if (products.some(product => product.sku === sku && product.id !== input.id)) throw new Error(`O SKU ${sku} já está cadastrado.`);
    const description = cleanText(input.description, 180); if (!description) throw new Error('Descrição do produto é obrigatória.');
    const mediaIds = Array.isArray(input.mediaIds) ? input.mediaIds : [];
    const primaryMediaId = input.primaryMediaId || null;
    const weight = optionalNum(input.weight, 'Peso'); const length = optionalNum(input.length, 'Comprimento'); const width = optionalNum(input.width, 'Largura'); const height = optionalNum(input.height, 'Altura'); const leadTimeDays = optionalNum(input.leadTimeDays, 'Prazo de reposição');
    if ([weight, length, width, height, leadTimeDays].some(value => value != null && value < 0)) throw new Error('Peso, dimensões e prazo de reposição não podem ser negativos.');
    const p = {
      id: input.id || uid('prd'), sku, description, category: cleanText(input.category, 100),
      unit: cleanText(input.unit || 'UN', 12).toUpperCase(), barcode: cleanText(input.barcode, 80),
      weight, weightUnit: cleanText(input.weightUnit || 'kg', 8),
      length, width, height, dimensionUnit: cleanText(input.dimensionUnit || 'cm', 8),
      supplierId: input.supplierId || null, leadTimeDays,
      primaryMediaId, mediaIds: [...new Set([...mediaIds, ...(primaryMediaId ? [primaryMediaId] : [])])],
      active: input.active !== false, notes: cleanText(input.notes, 1000), createdAt: input.createdAt || now(), updatedAt: now()
    };
    const d = await db(); const tx = d.transaction(['products', 'media', 'media_links'], 'readwrite');
    const mediaStore = tx.objectStore('media'); const linkStore = tx.objectStore('media_links');
    const entityKey = `product:${p.id}`; const mediaReq = mediaStore.getAll(); const oldReq = linkStore.index('entityKey').getAll(entityKey);
    let readyCount = 0; let mediaRows; let oldLinks; let validationError = null;
    const apply = () => {
      if (++readyCount !== 2 || validationError) return;
      const available = new Set(mediaRows.map(item => item.id));
      if (p.mediaIds.some(mediaId => !available.has(mediaId))) { validationError = new Error('Uma ou mais imagens selecionadas não existem mais na biblioteca.'); try { tx.abort(); } catch {} return; }
      tx.objectStore('products').put(p);
      oldLinks.forEach(link => linkStore.delete(link.id));
      p.mediaIds.forEach((mediaId, index) => linkStore.put({ id: uid('ml'), mediaId, entityType: 'product', entityId: p.id, entityKey, role: mediaId === primaryMediaId ? 'primary' : 'gallery', sortOrder: index, createdAt: now() }));
    };
    mediaReq.onsuccess = () => { mediaRows = mediaReq.result; apply(); };
    oldReq.onsuccess = () => { oldLinks = oldReq.result; apply(); };
    mediaReq.onerror = oldReq.onerror = () => { validationError = new Error('Não foi possível validar as imagens selecionadas.'); try { tx.abort(); } catch {} };
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(validationError || tx.error || new Error('Não foi possível salvar o produto e seus vínculos de imagem.')); tx.onerror = () => reject(validationError || tx.error || new Error('Falha ao salvar produto.')); });
    return p;
  }
  async function saveSupplier(input) {
    const code = cleanText(input.code, 80).toUpperCase(); const name = cleanText(input.name, 180);
    if (!name) throw new Error('Nome do fornecedor é obrigatório.');
    const suppliers = await all('suppliers');
    if (code && suppliers.some(item => item.code === code && item.id !== input.id)) throw new Error('Já existe um fornecedor com esse código.');
    return put('suppliers', { id: input.id || uid('sup'), code, name, document: cleanText(input.document, 40), active: input.active !== false, updatedAt: now() });
  }
  async function saveWarehouse(input) {
    const code = cleanText(input.code, 60).toUpperCase(); const name = cleanText(input.name, 140);
    if (!code || !name) throw new Error('Código e nome do armazém são obrigatórios.');
    const warehouses = await all('warehouses'); if (warehouses.some(item => item.code === code && item.id !== input.id)) throw new Error('Já existe um armazém com esse código.');
    if (input.active === false) {
      const locations = await all('locations'); const balances = await balanceRows(); const ids = new Set(locations.filter(item => item.warehouseId === input.id).map(item => item.id));
      if (balances.some(row => ids.has(row.locationId) && Math.abs(row.quantity) > 1e-8)) throw new Error('Não é possível inativar um armazém que ainda possui estoque.');
    }
    return put('warehouses', { id: input.id || uid('wh'), code, name, location: cleanText(input.location, 180), active: input.active !== false, updatedAt: now() });
  }
  async function saveLocation(input) {
    const warehouseId = input.warehouseId; if (!warehouseId) throw new Error('Selecione o armazém.');
    const wh = await get('warehouses', warehouseId); if (!wh || !wh.active) throw new Error('Armazém não encontrado ou inativo.');
    const code = cleanText(input.code, 100).toUpperCase(); if (!code) throw new Error('Código do endereço é obrigatório.');
    const locations = await all('locations'); if (locations.some(item => item.warehouseId === warehouseId && item.code === code && item.id !== input.id)) throw new Error('Esse endereço já existe no armazém selecionado.');
    if (input.active === false) { const balances = await balanceRows(); if (balances.some(row => row.locationId === input.id && Math.abs(row.quantity) > 1e-8)) throw new Error('Não é possível inativar um endereço que ainda possui saldo.'); }
    return put('locations', { id: input.id || uid('loc'), warehouseId, code, zone: cleanText(input.zone, 60), aisle: cleanText(input.aisle, 60), rack: cleanText(input.rack, 60), level: cleanText(input.level, 30), position: cleanText(input.position, 30), type: cleanText(input.type || 'armazenagem', 40), maxWeight: optionalNum(input.maxWeight, 'Capacidade de peso'), maxVolume: optionalNum(input.maxVolume, 'Capacidade de volume'), active: input.active !== false, notes: cleanText(input.notes, 500), updatedAt: now() });
  }
  async function createMovement(input) {
    const type = input.type; const sku = cleanText(input.sku, 80).toUpperCase(); const quantity = num(input.quantity, 'Quantidade');
    if (!MOVEMENT_TYPES.has(type)) throw new Error('Tipo de movimentação inválido.');
    if (!(quantity > 0)) throw new Error('Quantidade deve ser maior que zero.');
    const stockStatus = cleanText(input.stockStatus || 'available', 30);
    if (!STOCK_STATUSES.has(stockStatus)) throw new Error('Status de estoque inválido.');
    const from = input.fromLocationId || null; const to = input.toLocationId || null;
    const requiresFrom = ['exit', 'adjustment_out', 'transfer'].includes(type);
    const requiresTo = ['opening', 'entry', 'return', 'adjustment_in', 'transfer'].includes(type);
    if (requiresFrom && !from) throw new Error('Selecione o endereço de origem.');
    if (requiresTo && !to) throw new Error('Selecione o endereço de destino.');
    if (!requiresFrom && from) throw new Error('Este tipo de movimentação não aceita endereço de origem.');
    if (!requiresTo && to) throw new Error('Este tipo de movimentação não aceita endereço de destino.');
    const effectiveAt = parseEffectiveAt(input.effectiveAt);
    const cost = optionalNum(input.unitCost, 'Custo unitário'); if (cost != null && cost < 0) throw new Error('Custo não pode ser negativo.');
    if (['adjustment_in', 'adjustment_out'].includes(type) && !cleanText(input.reason, 300)) throw new Error('Ajustes exigem justificativa.');
    if (type === 'transfer' && from === to) throw new Error('Origem e destino devem ser diferentes.');
    const d = await db();
    return new Promise((resolve, reject) => {
      const tx = d.transaction(['movements', 'products', 'locations', 'warehouses'], 'readwrite');
      const movementsReq = tx.objectStore('movements').getAll(); const productsReq = tx.objectStore('products').getAll();
      const locationsReq = tx.objectStore('locations').getAll(); const warehousesReq = tx.objectStore('warehouses').getAll();
      const results = {}; let completed = 0; let failure = null; let created = null;
      const fail = error => { failure = error instanceof Error ? error : new Error(String(error)); try { tx.abort(); } catch {} };
      const onReady = (key, request) => { request.onerror = () => fail(request.error || new Error('Falha ao validar a movimentação.')); request.onsuccess = () => { results[key] = request.result; if (++completed !== 4 || failure) return; try {
        const products = results.products; const locations = results.locations; const warehouses = results.warehouses; const movements = results.movements;
        const product = products.find(item => item.sku === sku && item.active); if (!product) throw new Error('Produto não encontrado ou inativo.');
        const findActiveLocation = id => locations.find(item => item.id === id && item.active && warehouses.some(wh => wh.id === item.warehouseId && wh.active));
        if (['exit', 'adjustment_out', 'transfer'].includes(type) && !findActiveLocation(from)) throw new Error('Endereço de origem inválido ou inativo.');
        if (['opening', 'entry', 'return', 'adjustment_in', 'transfer'].includes(type) && !findActiveLocation(to)) throw new Error('Endereço de destino inválido ou inativo.');
        const latest = movements.filter(item => item.sku === sku).reduce((max, item) => Math.max(max, new Date(item.effectiveAt).getTime() || 0), 0);
        if (new Date(effectiveAt).getTime() < latest) throw new Error('Movimentações retroativas não são aceitas nesta versão. Importe o histórico em ordem cronológica antes dos lançamentos atuais.');
        const balances = computeBalances(movements, products, locations, warehouses);
        const current = balances.filter(row => row.sku === sku && row.locationId === from && row.stockStatus === stockStatus).reduce((sum, row) => sum + row.quantity, 0);
        if (['exit', 'adjustment_out', 'transfer'].includes(type) && current + 1e-8 < quantity) throw new Error(`Saldo insuficiente no endereço de origem. Disponível: ${current}.`);
        let appliedCost = cost; let costMethod = cost == null ? 'unknown' : 'informed';
        if (['exit', 'adjustment_out', 'transfer'].includes(type) && appliedCost == null) {
          const sourceLocation = locations.find(item => item.id === from); const warehouseRows = balances.filter(row => row.sku === sku && row.warehouse?.id === sourceLocation?.warehouseId);
          const totalQty = warehouseRows.reduce((sum, row) => sum + row.quantity, 0);
          const complete = warehouseRows.every(row => row.costComplete);
          const totalValue = warehouseRows.reduce((sum, row) => sum + (row.inventoryValue || 0), 0);
          if (totalQty > 0 && complete) { appliedCost = totalValue / totalQty; costMethod = 'moving-average-warehouse'; }
        }
        const movement = { id: uid('mov'), type, sku, quantity, unit: cleanText(input.unit || product.unit || 'UN', 12), fromLocationId: from, toLocationId: to, stockStatus, effectiveAt, createdAt: now(), source: input.source || 'manual', importId: input.importId || null, sourceKey: input.sourceKey || null, reference: cleanText(input.reference, 120), reason: cleanText(input.reason, 300), notes: cleanText(input.notes, 1000), unitCost: appliedCost, inputUnitCost: cost, costMethod: appliedCost == null ? 'unknown' : costMethod, currency: cleanText(input.currency || 'BRL', 3).toUpperCase(), reversesMovementId: input.reversesMovementId || null };
        if (movement.sourceKey && movements.some(item => item.sourceKey === movement.sourceKey)) throw new Error('DUPLICATE_SOURCE: esta linha já foi importada anteriormente.');
        tx.objectStore('movements').add(movement); created = movement;
      } catch (error) { fail(error); } }; };
      onReady('movements', movementsReq); onReady('products', productsReq); onReady('locations', locationsReq); onReady('warehouses', warehousesReq);
      tx.oncomplete = () => resolve(created);
      tx.onabort = () => reject(failure || tx.error || new Error('Movimentação cancelada.'));
      tx.onerror = () => reject(failure || tx.error || new Error('Falha ao registrar movimentação.'));
    });
  }
  async function reverseMovement(id, reason) {
    const original = await get('movements', id); if (!original) throw new Error('Movimentação não encontrada.');
    if (original.reversedBy) throw new Error('Esta movimentação já foi estornada.');
    if (!cleanText(reason, 300)) throw new Error('Informe o motivo do estorno.');
    const reverseType = ({ opening: 'adjustment_out', entry: 'adjustment_out', return: 'adjustment_out', adjustment_in: 'adjustment_out', exit: 'adjustment_in', adjustment_out: 'adjustment_in', transfer: 'transfer' })[original.type];
    if (!reverseType) throw new Error('Tipo de movimento sem regra de estorno.');
    const reversalLocations = reverseType === 'transfer'
      ? { fromLocationId: original.toLocationId, toLocationId: original.fromLocationId }
      : reverseType === 'adjustment_out'
        ? { fromLocationId: original.toLocationId || original.fromLocationId, toLocationId: null }
        : { fromLocationId: null, toLocationId: original.fromLocationId || original.toLocationId };
    const reversal = await createMovement({ type: reverseType, sku: original.sku, quantity: original.quantity, ...reversalLocations, unit: original.unit, unitCost: original.unitCost, stockStatus: original.stockStatus, reason: `Estorno de ${id}: ${reason}`, reversesMovementId: id, sourceKey: `reversal:${id}` });
    original.reversedBy = reversal.id; await put('movements', original); return reversal;
  }
  async function prepareImageFile(file) {
    if (!(file instanceof Blob) || !file.size) throw new Error('Selecione um arquivo de imagem válido.');
    if (file.size > MAX_IMAGE_BYTES) throw new Error('A imagem original excede 12 MB. Reduza o arquivo antes de enviar.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Formato não suportado. Use JPG, PNG ou WebP.');
    let blob = file; let width = null; let height = null;
    if (typeof createImageBitmap !== 'function') throw new Error('Este navegador não oferece processamento moderno de imagens. Atualize o navegador para adicionar ou substituir imagens.');
    let bitmap;
    try { bitmap = await createImageBitmap(file); } catch { throw new Error('O navegador não conseguiu decodificar essa imagem.'); }
    width = bitmap.width; height = bitmap.height;
    if (!width || !height || width * height > MAX_IMAGE_PIXELS) { bitmap.close?.(); throw new Error('A imagem tem resolução inválida ou excessiva (mais de 40 megapixels).'); }
    const ratio = Math.min(1, 1800 / Math.max(width, height)); const outputWidth = Math.max(1, Math.round(width * ratio)); const outputHeight = Math.max(1, Math.round(height * ratio));
    if (ratio < 1 || file.size > 1_500_000) {
      const canvas = document.createElement('canvas'); canvas.width = outputWidth; canvas.height = outputHeight;
      const context = canvas.getContext('2d', { alpha: true });
      if (!context) { bitmap.close?.(); throw new Error('Não foi possível preparar a imagem neste navegador.'); }
      context.drawImage(bitmap, 0, 0, outputWidth, outputHeight); bitmap.close?.();
      const optimized = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', 0.84));
      if (!optimized || optimized.type !== 'image/webp') throw new Error('Falha ao otimizar a imagem. Tente outro arquivo.');
      blob = optimized;
    } else bitmap.close?.();
    return { blob, width: outputWidth, height: outputHeight };
  }
  async function createMedia(file, metadata = {}) {
    const prepared = await prepareImageFile(file); const blob = prepared.blob;
    const id = uid('med'); const createdAt = now();
    const record = { id, name: cleanText(metadata.name || file.name.replace(/\.[^.]+$/, ''), 140), originalName: cleanText(file.name, 240), description: cleanText(metadata.description, 1000), caption: cleanText(metadata.caption, 300), alt: cleanText(metadata.alt || metadata.name || file.name, 240), category: MEDIA_CATEGORIES.has(metadata.category) ? metadata.category : 'outro', tags: [...new Set((Array.isArray(metadata.tags) ? metadata.tags : String(metadata.tags || '').split(',')).map(tag => cleanText(tag, 40)).filter(Boolean))].slice(0, 20), mimeType: blob.type || file.type, size: blob.size, width: prepared.width, height: prepared.height, createdAt, updatedAt: createdAt };
    const d = await db(); const tx = d.transaction(['media', 'media_blobs'], 'readwrite');
    tx.objectStore('media').add(record); tx.objectStore('media_blobs').add({ id, blob });
    return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(record); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('Não foi possível salvar a imagem.')); });
  }
  async function replaceMedia(id, file) {
    const existing = await get('media', id); if (!existing) throw new Error('Imagem não encontrada.');
    const prepared = await prepareImageFile(file); const d = await db(); const tx = d.transaction(['media', 'media_blobs'], 'readwrite');
    tx.objectStore('media').put({ ...existing, originalName: cleanText(file.name, 240), mimeType: prepared.blob.type || file.type, size: prepared.blob.size, width: prepared.width, height: prepared.height, updatedAt: now() });
    tx.objectStore('media_blobs').put({ id, blob: prepared.blob });
    return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(true); tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('Não foi possível substituir a imagem.')); });
  }
  async function exportMediaBundle(mediaIds) {
    const ids = [...new Set((mediaIds || []).filter(Boolean).map(String))];
    const records = await all('media'); const byId = new Map(records.map(item => [item.id, item]));
    const media = ids.map(id => byId.get(id)).filter(Boolean);
    if (media.length !== ids.length) throw new Error('Um documento referencia uma imagem que não existe mais na biblioteca.');
    const media_blobs = await Promise.all(ids.map(async id => { const blob = await getMediaBlob(id); if (!blob) throw new Error(`Arquivo binário ausente para a imagem ${id}.`); return { id, dataUrl: await blobToDataUrl(blob) }; }));
    return { version: 1, media, media_blobs };
  }
  async function importMediaBundle(bundle) {
    if (!bundle || bundle.version !== 1 || !Array.isArray(bundle.media) || !Array.isArray(bundle.media_blobs)) throw new Error('Pacote de imagens inválido.');
    const ids = new Set(bundle.media.map(item => item.id));
    if (ids.size !== bundle.media.length || bundle.media_blobs.length !== ids.size) throw new Error('O pacote de imagens possui identificadores duplicados ou arquivos ausentes.');
    const blobs = bundle.media_blobs.map(item => ({ id: item.id, blob: dataUrlToBlob(item.dataUrl) }));
    if (blobs.some(item => !ids.has(item.id)) || new Set(blobs.map(item => item.id)).size !== blobs.length) throw new Error('O pacote de imagens possui arquivos sem metadados correspondentes.');
    const allowed = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (blobs.some(item => !allowed.has(item.blob.type))) throw new Error('O pacote contém formato de imagem não suportado.');
    const d = await db(); const tx = d.transaction(['media', 'media_blobs'], 'readwrite');
    for (const item of bundle.media) tx.objectStore('media').put(item);
    for (const item of blobs) tx.objectStore('media_blobs').put(item);
    return new Promise((resolve, reject) => { tx.oncomplete = () => resolve(ids.size); tx.onabort = () => reject(tx.error || new Error('Não foi possível importar as imagens.')); tx.onerror = () => reject(tx.error || new Error('Falha ao importar imagens.')); });
  }
  async function listMedia() { return (await all('media')).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))); }
  async function getMediaBlob(id) { const record = await get('media_blobs', id); return record?.blob || null; }
  async function updateMedia(id, input) {
    const existing = await get('media', id); if (!existing) throw new Error('Imagem não encontrada.');
    return put('media', { ...existing, name: cleanText(input.name ?? existing.name, 140), description: cleanText(input.description ?? existing.description, 1000), caption: cleanText(input.caption ?? existing.caption, 300), alt: cleanText(input.alt ?? existing.alt, 240), category: MEDIA_CATEGORIES.has(input.category) ? input.category : existing.category, tags: Array.isArray(input.tags) ? input.tags.map(tag => cleanText(tag, 40)).filter(Boolean).slice(0, 20) : String(input.tags ?? existing.tags.join(',')).split(',').map(tag => cleanText(tag, 40)).filter(Boolean).slice(0, 20), updatedAt: now() });
  }
  async function getMediaUsage(id) { return (await all('media_links')).filter(link => link.mediaId === id); }
  async function deleteMedia(id) {
    const d = await db(); const tx = d.transaction(['media', 'media_blobs', 'media_links'], 'readwrite');
    const linksReq = tx.objectStore('media_links').index('mediaId').getAll(id); let failure = null;
    linksReq.onsuccess = () => { if (linksReq.result.length) { failure = new Error(`Imagem em uso: está vinculada a ${linksReq.result.length} registro(s). Remova os vínculos antes de excluir.`); try { tx.abort(); } catch {} return; } tx.objectStore('media').delete(id); tx.objectStore('media_blobs').delete(id); };
    return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(failure || tx.error || new Error('Não foi possível excluir a imagem.')); tx.onerror = () => reject(failure || tx.error); });
  }
  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(reader.error || new Error('Falha ao preparar imagem para backup.')); reader.readAsDataURL(blob); });
  }
  function dataUrlToBlob(dataUrl) {
    const match = String(dataUrl).match(/^data:([^;,]+);base64,([\s\S]+)$/); if (!match) throw new Error('Imagem inválida no backup.');
    const binary = atob(match[2]); const bytes = new Uint8Array(binary.length); for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: match[1] });
  }
  async function exportBackup() {
    const payload = { format: 'logistica-facil-operations', version: 2, exportedAt: now(), data: {} };
    for (const store of STORES) payload.data[store] = await all(store);
    payload.data.media_blobs = await Promise.all(payload.data.media_blobs.map(async item => ({ id: item.id, dataUrl: await blobToDataUrl(item.blob) })));
    return payload;
  }
  async function restoreBackup(payload) {
    if (!payload || payload.format !== 'logistica-facil-operations' || ![1, 2].includes(payload.version) || !payload.data) throw new Error('Backup incompatível.');
    const data = {};
    for (const store of STORES) {
      const rows = payload.data[store];
      if (['media', 'media_blobs', 'media_links'].includes(store) && payload.version === 1) { data[store] = []; continue; }
      if (!Array.isArray(rows)) throw new Error(`Backup sem coleção válida: ${store}`);
      data[store] = rows;
    }
    const mediaIds = data.media.map(item => item.id);
    const ids = new Set(mediaIds);
    if (ids.size !== mediaIds.length) throw new Error('Backup contém identificadores de imagem duplicados.');
    if (data.media_links.some(link => !ids.has(link.mediaId))) throw new Error('Backup contém vínculo para uma imagem inexistente.');
    const blobs = data.media_blobs.map(item => ({ id: item.id, blob: dataUrlToBlob(item.dataUrl) }));
    if (blobs.length !== ids.size || blobs.some(item => !ids.has(item.id)) || new Set(blobs.map(item => item.id)).size !== blobs.length) throw new Error('Backup contém arquivos de imagem ausentes, duplicados ou sem metadados correspondentes.');
    for (const product of data.products) {
      const refs = [...new Set([...(product.mediaIds || []), ...(product.primaryMediaId ? [product.primaryMediaId] : [])])];
      if (refs.some(id => !ids.has(id))) throw new Error(`Produto ${product.sku || product.id} referencia uma imagem ausente no backup.`);
      const linked = new Set(data.media_links.filter(link => link.entityType === 'product' && link.entityId === product.id).map(link => link.mediaId));
      if (refs.some(id => !linked.has(id)) || [...linked].some(id => !refs.includes(id))) throw new Error(`Os vínculos de imagens do produto ${product.sku || product.id} estão inconsistentes no backup.`);
    }
    const locationIds = new Set(data.locations.map(item => item.id));
    const productSkus = new Set(data.products.map(item => item.sku));
    for (const movement of data.movements) {
      if (!MOVEMENT_TYPES.has(movement.type) || !(Number(movement.quantity) > 0) || !productSkus.has(movement.sku)) throw new Error('Backup contém movimentação com tipo, quantidade ou SKU inválido.');
      if (['opening', 'entry', 'return', 'adjustment_in', 'transfer'].includes(movement.type) && !locationIds.has(movement.toLocationId)) throw new Error('Backup contém destino de movimentação inexistente.');
      if (['exit', 'adjustment_out', 'transfer'].includes(movement.type) && !locationIds.has(movement.fromLocationId)) throw new Error('Backup contém origem de movimentação inexistente.');
      if (movement.stockStatus && !STOCK_STATUSES.has(movement.stockStatus)) throw new Error('Backup contém status de estoque inválido.');
    }
    data.media_blobs = blobs;
    const d = await db(); const tx = d.transaction(STORES, 'readwrite');
    for (const store of STORES) { const objectStore = tx.objectStore(store); objectStore.clear(); for (const item of data[store]) objectStore.put(item); }
    return new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error('A restauração foi cancelada.')); });
  }
  function normalizeRow(source) {
    return Object.fromEntries(Object.entries(source).map(([key, value]) => [String(key).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s-]+/g, '_'), value]));
  }
  function sourceFingerprint(kind, row, occurrence) { const stableRow = Object.fromEntries(Object.keys(row).sort().map(key => [key, row[key]])); const source = `${kind}|${JSON.stringify(stableRow)}|${occurrence}`; let first = 2166136261; let second = 2246822519; for (let index = 0; index < source.length; index++) { const code = source.charCodeAt(index); first = Math.imul(first ^ code, 16777619); second = Math.imul(second ^ code, 3266489917); } return `import:${kind}:${(first >>> 0).toString(16).padStart(8, '0')}${(second >>> 0).toString(16).padStart(8, '0')}:${source.length}:${occurrence}`; }
  async function importRows(kind, rows, options = {}) {
    if (!Array.isArray(rows) || !rows.length) throw new Error('Nenhum registro válido para importar.');
    if (!['products', 'suppliers', 'warehouses', 'locations', 'movements'].includes(kind)) throw new Error('Tipo de importação não suportado.');
    const importId = uid('imp'); const errors = []; let imported = 0; let duplicates = 0;
    const normalized = rows.map(normalizeRow); const occurrences = new Map();
    const prepared = normalized.map((row, index) => { const canonical = JSON.stringify(row); const count = occurrences.get(canonical) || 0; occurrences.set(canonical, count + 1); return { row, line: index + 2, sourceKey: sourceFingerprint(kind, row, count) }; });
    if (kind === 'movements') prepared.sort((a, b) => { const dateOf = row => { try { return new Date(parseEffectiveAt(row.effectiveat ?? row.effective_at ?? row.data)).getTime(); } catch { return Number.MAX_SAFE_INTEGER; } }; return dateOf(a.row) - dateOf(b.row); });
    for (let index = 0; index < prepared.length; index++) {
      const { row: r, sourceKey, line } = prepared[index];
      try {
        if (kind === 'products') { const sku = cleanText(r.sku ?? r.codigo, 80).toUpperCase(); if ((await all('products')).some(item => item.sku === sku)) { duplicates++; continue; } await saveProduct({ sku, description: r.description ?? r.descricao ?? r.produto, category: r.category ?? r.categoria, unit: r.unit ?? r.unidade, barcode: r.barcode ?? r.codigo_barras ?? r.codigo_de_barras, weight: r.weight ?? r.peso, weightUnit: r.weightunit ?? r.weight_unit ?? r.unidade_peso, length: r.length ?? r.comprimento, width: r.width ?? r.largura, height: r.height ?? r.altura, dimensionUnit: r.dimensionunit ?? r.dimension_unit ?? r.unidade_dimensoes, leadTimeDays: r.leadtimedays ?? r.lead_time_days ?? r.prazo }); }
        else if (kind === 'suppliers') { const code = cleanText(r.code ?? r.codigo, 80); const name = cleanText(r.name ?? r.nome ?? r.fornecedor, 180); if ((await all('suppliers')).some(item => (code && item.code === code.toUpperCase()) || (!code && item.name.toLowerCase() === name.toLowerCase()))) { duplicates++; continue; } await saveSupplier({ code, name, document: r.document ?? r.cnpj }); }
        else if (kind === 'warehouses') { const code = cleanText(r.code ?? r.codigo, 60).toUpperCase(); if ((await all('warehouses')).some(item => item.code === code)) { duplicates++; continue; } await saveWarehouse({ code, name: r.name ?? r.nome, location: r.location ?? r.localizacao }); }
        else if (kind === 'locations') {
          const warehouses = await all('warehouses'); const code = String(r.warehouse ?? r.armazem ?? '').toUpperCase(); const warehouse = warehouses.find(item => item.code === code && item.active);
          if (!warehouse) throw new Error('Armazém não encontrado pelo código.');
          const addressCode = cleanText(r.code ?? r.codigo, 100).toUpperCase(); if ((await all('locations')).some(item => item.warehouseId === warehouse.id && item.code === addressCode)) { duplicates++; continue; }
          await saveLocation({ warehouseId: warehouse.id, code: addressCode, zone: r.zone ?? r.zona, aisle: r.aisle ?? r.corredor, rack: r.rack ?? r.modulo, level: r.level ?? r.nivel, position: r.position ?? r.posicao, type: r.type ?? r.tipo });
        } else if (kind === 'movements') {
          const locations = await all('locations'); const warehouses = await all('warehouses');
          const resolveLocation = (addressRaw, warehouseRaw, label) => {
            const code = String(addressRaw ?? '').toUpperCase(); if (!code) return null;
            const candidates = locations.filter(item => item.code === code && item.active && warehouses.some(wh => wh.id === item.warehouseId && wh.active));
            const warehouseCode = String(warehouseRaw ?? '').toUpperCase(); const filtered = warehouseCode ? candidates.filter(item => warehouses.some(wh => wh.id === item.warehouseId && wh.code === warehouseCode)) : candidates;
            if (!filtered.length) throw new Error(`${label}: endereço ${code} não encontrado.`);
            if (filtered.length > 1) throw new Error(`${label}: o código ${code} existe em mais de um armazém. Informe também o armazém.`);
            return filtered[0].id;
          };
          const from = resolveLocation(r.from ?? r.origem ?? r.endereco_origem, r.fromwarehouse ?? r.armazem_origem ?? r.warehouse_from, 'Origem');
          const to = resolveLocation(r.to ?? r.destino ?? r.endereco_destino, r.towarehouse ?? r.armazem_destino ?? r.warehouse_to, 'Destino');
          const rawType = String(r.type ?? r.tipo ?? 'entry').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[\s-]+/g, '_');
          const typeMap = { entrada: 'entry', recebimento: 'entry', saida: 'exit', expedicao: 'exit', transferencia: 'transfer', ajuste_positivo: 'adjustment_in', ajuste_negativo: 'adjustment_out', abertura: 'opening', saldo_de_abertura: 'opening', devolucao: 'return' };
          await createMovement({ type: typeMap[rawType] || rawType, sku: r.sku ?? r.codigo, quantity: r.quantity ?? r.quantidade, fromLocationId: from, toLocationId: to, unit: r.unit ?? r.unidade, unitCost: r.unitcost ?? r.unit_cost ?? r.custo_unitario, effectiveAt: r.effectiveat ?? r.effective_at ?? r.data, reference: r.reference ?? r.referencia ?? r.documento, reason: r.reason ?? r.motivo, source: 'import', importId, sourceKey });
        }
        imported++;
      } catch (error) {
        if (String(error.message).startsWith('DUPLICATE_SOURCE:')) duplicates++;
        else errors.push({ line, message: error.message });
      }
    }
    const log = { id: importId, kind, sourceName: cleanText(options.sourceName, 240), createdAt: now(), total: rows.length, imported, duplicates, errors };
    await put('imports', log); return log;
  }
  window.LFOperations = { db, all, get, put, remove, saveProduct, saveSupplier, saveWarehouse, saveLocation, createMovement, reverseMovement, balanceRows, exportBackup, restoreBackup, importRows, createMedia, replaceMedia, listMedia, getMediaBlob, exportMediaBundle, importMediaBundle, updateMedia, getMediaUsage, deleteMedia, setEntityMedia, getEntityMedia, parseEffectiveAt, uid };
})();
