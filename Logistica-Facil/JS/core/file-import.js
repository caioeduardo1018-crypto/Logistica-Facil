/* Leitor local CSV/XLSX. Os arquivos são processados no navegador. */
(() => {
  'use strict';
  const MAX_FILE_SIZE = 20 * 1024 * 1024;
  const MAX_ROWS = 100000;
  const MAX_COLUMNS = 300;
  const DATE_HEADERS = /(data|date|effective_at|effectiveat)/i;
  function detectDelimiter(text) {
    const first = (text.split(/\r?\n/, 1)[0] || ''); let quoted = false; const counts = { ',': 0, ';': 0, '\t': 0 };
    for (let index = 0; index < first.length; index++) {
      const char = first[index];
      if (char === '"') { if (quoted && first[index + 1] === '"') index++; else quoted = !quoted; }
      else if (!quoted && Object.prototype.hasOwnProperty.call(counts, char)) counts[char]++;
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
  }
  function parseCSV(text, delimiter) {
    const source = String(text ?? '').replace(/^\uFEFF/, ''); const separator = delimiter || detectDelimiter(source);
    if (![',', ';', '\t'].includes(separator)) throw new Error('Delimitador CSV inválido.');
    const rows = []; let row = []; let cell = ''; let quoted = false; let afterQuote = false; let line = 1;
    const pushCell = () => { row.push(cell); cell = ''; afterQuote = false; };
    const pushRow = () => { pushCell(); rows.push({ values: row, line }); row = []; line++; };
    for (let index = 0; index < source.length; index++) {
      const char = source[index];
      if (quoted) {
        if (char === '"') { if (source[index + 1] === '"') { cell += '"'; index++; } else { quoted = false; afterQuote = true; } }
        else { cell += char; if (char === '\n') line++; }
        continue;
      }
      if (afterQuote && char !== separator && char !== '\r' && char !== '\n' && !/\s/.test(char)) throw new Error(`CSV inválido na linha ${line}: conteúdo inesperado após fechar aspas.`);
      if (char === '"') {
        if (cell.length || afterQuote) throw new Error(`CSV inválido na linha ${line}: aspas no meio de um campo sem escape.`);
        quoted = true;
      } else if (char === separator) pushCell();
      else if (char === '\n') { pushRow(); }
      else if (char === '\r' && source[index + 1] === '\n') { index++; pushRow(); }
      else if (!afterQuote) cell += char;
    }
    if (quoted) throw new Error(`CSV inválido na linha ${line}: campo entre aspas não foi fechado.`);
    if (cell.length || row.length || afterQuote) pushRow();
    const nonEmpty = rows.filter(record => record.values.some(value => String(value).trim() !== ''));
    if (!nonEmpty.length) return [];
    const headerRecord = nonEmpty.shift();
    const headers = headerRecord.values.map((value, index) => String(value || `coluna_${index + 1}`).trim());
    if (headers.length > MAX_COLUMNS) throw new Error(`CSV possui mais de ${MAX_COLUMNS} colunas.`);
    const canonical = headers.map(header => header.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
    if (new Set(canonical).size !== canonical.length) throw new Error('CSV contém cabeçalhos duplicados. Corrija os nomes das colunas antes de importar.');
    if (nonEmpty.length > MAX_ROWS) throw new Error(`CSV excede o limite de ${MAX_ROWS} linhas.`);
    return nonEmpty.map(record => {
      const values = record.values;
      if (values.length !== headers.length) throw new Error(`CSV inválido na linha ${record.line}: foram encontrados ${values.length} campos, mas o cabeçalho possui ${headers.length}.`);
      return Object.fromEntries(headers.map((header, index) => [header, String(values[index] ?? '').trim()]));
    });
  }
  async function readZipEntries(buffer) {
    if (!('DecompressionStream' in window)) throw new Error('Este navegador não oferece suporte para ler XLSX. Atualize o navegador ou use CSV.');
    const view = new DataView(buffer); let endRecord = -1;
    for (let index = view.byteLength - 22; index >= Math.max(0, view.byteLength - 65558); index--) if (view.getUint32(index, true) === 0x06054b50) { endRecord = index; break; }
    if (endRecord < 0) throw new Error('Arquivo XLSX inválido: diretório ZIP não encontrado.');
    const count = view.getUint16(endRecord + 10, true); const directoryOffset = view.getUint32(endRecord + 16, true); let offset = directoryOffset;
    if (count > 10000) throw new Error('Arquivo XLSX contém entradas em excesso.');
    const entries = new Map(); const decoder = new TextDecoder();
    for (let index = 0; index < count; index++) {
      if (view.getUint32(offset, true) !== 0x02014b50) throw new Error('Estrutura interna do XLSX inválida.');
      const method = view.getUint16(offset + 10, true); const compressedSize = view.getUint32(offset + 20, true); const nameLength = view.getUint16(offset + 28, true); const extraLength = view.getUint16(offset + 30, true); const commentLength = view.getUint16(offset + 32, true); const localOffset = view.getUint32(offset + 42, true);
      const name = decoder.decode(new Uint8Array(buffer, offset + 46, nameLength));
      entries.set(name, { method, compressedSize, localOffset }); offset += 46 + nameLength + extraLength + commentLength;
    }
    async function read(name) {
      const entry = entries.get(name); if (!entry) return null;
      const startOffset = entry.localOffset; if (view.getUint32(startOffset, true) !== 0x04034b50) throw new Error('Entrada ZIP do XLSX inválida.');
      const nameLength = view.getUint16(startOffset + 26, true); const extraLength = view.getUint16(startOffset + 28, true); const dataStart = startOffset + 30 + nameLength + extraLength;
      const compressed = buffer.slice(dataStart, dataStart + entry.compressedSize);
      if (entry.method === 0) return new TextDecoder().decode(compressed);
      if (entry.method !== 8) throw new Error(`Compressão XLSX não suportada (${entry.method}).`);
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(stream).text();
    }
    return { read, names: [...entries.keys()] };
  }
  function parseXml(xmlText, label) {
    const doc = new DOMParser().parseFromString(xmlText || '', 'application/xml');
    if (doc.querySelector('parsererror')) throw new Error(`XML interno do XLSX inválido: ${label}.`);
    return doc;
  }
  function columnIndex(reference) { const letters = String(reference || '').replace(/[0-9]/g, '').toUpperCase(); let index = 0; for (const char of letters) index = index * 26 + char.charCodeAt(0) - 64; return index - 1; }
  function excelSerialToIso(serial, date1904) {
    const value = Number(serial); if (!Number.isFinite(value) || value < 0 || value > 2958465) return String(serial);
    const epoch = date1904 ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);
    const date = new Date(epoch + Math.round(value * 86400000));
    if (!Number.isFinite(date.getTime())) return String(serial);
    const yyyy = date.getUTCFullYear(); const mm = String(date.getUTCMonth() + 1).padStart(2, '0'); const dd = String(date.getUTCDate()).padStart(2, '0');
    const fraction = value % 1;
    if (fraction > 0.000001) { const minutes = Math.round(fraction * 1440); return `${yyyy}-${mm}-${dd}T${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`; }
    return `${yyyy}-${mm}-${dd}`;
  }
  async function parseXLSX(file) {
    const buffer = await file.arrayBuffer(); const zip = await readZipEntries(buffer); const parser = new DOMParser();
    const workbook = parseXml(await zip.read('xl/workbook.xml'), 'workbook.xml'); const sheet = workbook.querySelector('sheet');
    if (!sheet) throw new Error('A pasta de trabalho não contém planilhas.');
    const date1904 = workbook.querySelector('workbookPr')?.getAttribute('date1904') === '1' || workbook.querySelector('workbookPr')?.getAttribute('date1904') === 'true';
    const relationshipId = sheet.getAttribute('r:id'); const relationships = parseXml(await zip.read('xl/_rels/workbook.xml.rels'), 'workbook.xml.rels');
    const relationship = [...relationships.querySelectorAll('Relationship')].find(item => item.getAttribute('Id') === relationshipId);
    if (!relationship) throw new Error('Não foi possível localizar a primeira planilha.');
    let target = relationship.getAttribute('Target').replace(/^\//, ''); if (!target.startsWith('xl/')) target = 'xl/' + target.replace(/^\.\//, '');
    if (target.includes('..')) throw new Error('Referência de planilha XLSX inválida.');
    const worksheet = parseXml(await zip.read(target), target);
    const sharedText = await zip.read('xl/sharedStrings.xml'); const shared = sharedText ? [...parseXml(sharedText, 'sharedStrings.xml').querySelectorAll('si')].map(item => [...item.querySelectorAll('t')].map(text => text.textContent).join('')) : [];
    const matrix = [];
    for (const row of worksheet.querySelectorAll('sheetData row')) {
      const cells = [];
      for (const cell of row.querySelectorAll('c')) {
        const column = columnIndex(cell.getAttribute('r') || 'A1'); const raw = cell.querySelector('v')?.textContent ?? ''; let value = raw;
        if (cell.getAttribute('t') === 's') value = shared[Number(raw)] ?? '';
        else if (cell.getAttribute('t') === 'inlineStr') value = [...cell.querySelectorAll('is t')].map(text => text.textContent).join('');
        else if (cell.getAttribute('t') === 'b') value = raw === '1';
        cells[column] = value;
      }
      matrix.push(cells);
      if (matrix.length > MAX_ROWS + 1) throw new Error(`XLSX excede o limite de ${MAX_ROWS} linhas.`);
    }
    const headers = (matrix.shift() || []).map((value, index) => String(value ?? `coluna_${index + 1}`).trim());
    if (headers.length > MAX_COLUMNS) throw new Error(`XLSX possui mais de ${MAX_COLUMNS} colunas.`);
    const canonical = headers.map(header => header.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
    if (new Set(canonical).size !== canonical.length) throw new Error('XLSX contém cabeçalhos duplicados.');
    return matrix.filter(row => row.some(value => value !== undefined && value !== '')).map(row => Object.fromEntries(headers.map((header, index) => {
      let value = row[index] ?? '';
      if (DATE_HEADERS.test(header) && value !== '' && /^\d+(?:\.\d+)?$/.test(String(value))) value = excelSerialToIso(value, date1904);
      return [header, String(value).trim()];
    })));
  }
  async function readFile(file) {
    if (!file) throw new Error('Selecione um arquivo.');
    if (file.size > MAX_FILE_SIZE) throw new Error('O arquivo excede o limite de 20 MB.');
    const name = file.name.toLowerCase();
    if (name.endsWith('.csv')) return parseCSV(await file.text());
    if (name.endsWith('.xlsx')) return parseXLSX(file);
    throw new Error('Formato não suportado. Selecione CSV ou XLSX.');
  }
  window.LFFileImport = { parseCSV, parseXLSX, readFile, excelSerialToIso };
})();
