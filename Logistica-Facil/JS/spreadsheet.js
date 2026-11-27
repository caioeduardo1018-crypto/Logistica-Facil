document.addEventListener('DOMContentLoaded', () => {
  'use strict';
  const STORAGE_KEY = 'logistica-facil-planilha-v1';
  const DEFAULT_ROWS = 15, DEFAULT_COLS = 8, MAX_ROWS = 100, MAX_COLS = 26;
  const grid = document.getElementById('sheet-grid');
  const formulaBar = document.getElementById('formula-input');
  const nameBox = document.getElementById('active-cell');
  const status = document.getElementById('sheet-status');
  const rowCount = document.getElementById('row-count');
  const colCount = document.getElementById('col-count');
  let rows = DEFAULT_ROWS, cols = DEFAULT_COLS;
  let data = Array.from({ length: rows }, () => Array(cols).fill(''));
  let selected = { row: 0, col: 0 };
  let dirty = false;

  function colName(index) {
    let n = index + 1, name = '';
    while (n > 0) { const rem = (n - 1) % 26; name = String.fromCharCode(65 + rem) + name; n = Math.floor((n - 1) / 26); }
    return name;
  }
  function colIndex(name) {
    let value = 0; for (const ch of name.toUpperCase()) value = value * 26 + ch.charCodeAt(0) - 64; return value - 1;
  }
  function cellRef(r, c) { return colName(c) + (r + 1); }
  function parseRef(ref) {
    const match = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(ref);
    if (!match) return null;
    return { row: Number(match[2]) - 1, col: colIndex(match[1]) };
  }
  function parseNumeric(raw) {
    const value = String(raw).trim();
    if (value === '') return null;
    if (Number.isFinite(Number(value))) return Number(value);
    if (/^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(value) || /^-?\d+,\d+$/.test(value)) {
      const normalized = value.replace(/\./g, '').replace(',', '.');
      if (Number.isFinite(Number(normalized))) return Number(normalized);
    }
    return null;
  }
  function getCellValue(ref, stack, cache) {
    const pos = parseRef(ref);
    if (!pos || pos.row < 0 || pos.col < 0 || pos.row >= rows || pos.col >= cols) throw new Error('#REF!');
    const key = cellRef(pos.row, pos.col);
    if (cache.has(key)) return cache.get(key);
    if (stack.has(key)) throw new Error('#CICLO!');
    stack.add(key);
    const raw = String(data[pos.row][pos.col] ?? '').trim();
    let value = '';
    if (!raw) value = '';
    else if (raw.startsWith('=')) value = evaluateFormula(raw.slice(1), stack, cache);
    else if (raw.startsWith("'")) value = raw.slice(1);
    else if (parseNumeric(raw) !== null) value = parseNumeric(raw);
    else value = raw;
    stack.delete(key); cache.set(key, value); return value;
  }
  function rangeValues(range, stack, cache) {
    const parts = range.split(':');
    if (parts.length !== 2) throw new Error('#REF!');
    const a = parseRef(parts[0].trim()), b = parseRef(parts[1].trim());
    if (!a || !b) throw new Error('#REF!');
    const r1 = Math.min(a.row, b.row), r2 = Math.max(a.row, b.row), c1 = Math.min(a.col, b.col), c2 = Math.max(a.col, b.col);
    if (r1 < 0 || c1 < 0 || r2 >= rows || c2 >= cols || (r2 - r1 + 1) * (c2 - c1 + 1) > 1000) throw new Error('#REF!');
    const values = [];
    for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) values.push(getCellValue(cellRef(r, c), stack, cache));
    return values;
  }
  function normalizeFormula(source) {
    const aliases=[['SOMA.SE','SUMIF'],['SOMASE','SUMIF'],['CONT.SE','COUNTIF'],['CONTSE','COUNTIF'],['PROCV','VLOOKUP'],['CONCATENAR','CONCATENATE'],['SOMA','SUM'],['MEDIA','AVERAGE'],['MAXIMO','MAX'],['MINIMO','MIN'],['SEERRO','IFERROR'],['SE','IF'],['CONT.NUM','COUNT']];
    const transform=chunk=>{
      let text=chunk.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
      aliases.forEach(([local,english])=>{text=text.replace(new RegExp(`(^|[^A-Z0-9_.])${local.replace('.','\\.')}\\s*\\(`,'gi'),(whole,prefix)=>prefix+english+'(');});
      text=text.replace(/\bVERDADEIRO\b/gi,'TRUE').replace(/\bFALSO\b/gi,'FALSE');
      return text;
    };
    const raw=String(source);let result='',chunk='',quoted=false;
    for(let i=0;i<raw.length;i++){
      const ch=raw[i];
      if(ch==='"'){
        result+=transform(chunk);chunk='';result+=ch;
        if(quoted&&raw[i+1]==='"'){result+='"';i++;continue;}
        quoted=!quoted;
      }else chunk+=ch;
    }
    result+=quoted?chunk:transform(chunk);
    return result;
  }
  function splitArgs(source) {
    const out=[]; let start=0, depth=0, quoted=false;
    for(let i=0;i<source.length;i++){
      const ch=source[i];
      if(ch==='"'){ if(quoted && source[i+1]==='"'){i++;continue;} quoted=!quoted; }
      else if(!quoted){ if(ch==='(')depth++; else if(ch===')')depth--; else if((ch===','||ch===';')&&depth===0){out.push(source.slice(start,i).trim());start=i+1;} }
    }
    out.push(source.slice(start).trim()); return out;
  }
  function isQuoted(raw){ return raw.length>=2 && raw[0]==='"' && raw[raw.length-1]==='"'; }
  function unquote(raw){ return raw.slice(1,-1).replace(/""/g,'"'); }
  function resolveValue(raw, stack, cache) {
    const value=String(raw??'').trim();
    if(value==='') return '';
    if(isQuoted(value)) return unquote(value);
    if(/^(TRUE|VERDADEIRO)$/i.test(value)) return true;
    if(/^(FALSE|FALSO)$/i.test(value)) return false;
    if(parseNumeric(value)!==null) return parseNumeric(value);
    if(/^[A-Z]{1,3}\d+$/i.test(value)) return getCellValue(value,stack,cache);
    if(/^[A-Z]{1,3}\d+\s*:\s*[A-Z]{1,3}\d+$/i.test(value)) return rangeValues(value,stack,cache);
    const comparison=splitComparison(value);
    if(comparison) {
      const left=resolveValue(comparison.left,stack,cache), right=resolveValue(comparison.right,stack,cache);
      switch(comparison.op){case '=':case '==':return left==right;case '<>':case '!=':return left!=right;case '>':return left>right;case '<':return left<right;case '>=':return left>=right;case '<=':return left<=right;}
    }
    if(/^[A-Z_][A-Z0-9_.]*\s*\(/i.test(value)) return evaluateFormula(value,stack,cache);
    let expression=value;
    expression=reduceFunctionCalls(expression,stack,cache);
    expression=expression.replace(/\$?[A-Z]{1,3}\$?\d+/gi,ref=>{
      const v=getCellValue(ref,stack,cache); if(typeof v!=='number'||!Number.isFinite(v)) throw new Error('#VALOR!'); return '('+v+')';
    });
    if(/[:;]/.test(expression)) throw new Error('#FÓRMULA!');
    return window.LogisticaMath.evaluate(expression);
  }
  function splitComparison(expression){
    let quoted=false,depth=0;
    for(let i=0;i<expression.length;i++){
      const ch=expression[i]; if(ch==='"'){if(quoted&&expression[i+1]==='"'){i++;continue;}quoted=!quoted;continue;}
      if(quoted)continue; if(ch==='(')depth++; if(ch===')')depth--;
      if(depth===0){const match=/^(>=|<=|<>|!=|==|=|>|<)/.exec(expression.slice(i));if(match&&i>0)return {left:expression.slice(0,i).trim(),op:match[1],right:expression.slice(i+match[1].length).trim()};}
    } return null;
  }
  function criterionMatch(value, criterion){
    const text=String(criterion??'').trim(); const m=/^(>=|<=|<>|!=|=|>|<)\s*(.*)$/.exec(text);
    if(!m) return String(value).toLocaleLowerCase('pt-BR')===String(criterion).toLocaleLowerCase('pt-BR');
    const targetRaw=m[2].trim(); const target=isQuoted(targetRaw)?unquote(targetRaw):(parseNumeric(targetRaw)!==null?parseNumeric(targetRaw):targetRaw);
    switch(m[1]){case '>':return value>target;case '<':return value<target;case '>=':return value>=target;case '<=':return value<=target;case '<>':case '!=':return value!=target;default:return value==target;}
  }
  function callFunction(name,args,stack,cache){
    const fn=name.toUpperCase();
    if(fn==='IF') { if(args.length<2||args.length>3)throw new Error('#ARG!'); const condition=!!resolveValue(args[0],stack,cache); return resolveValue(condition?args[1]:(args[2]??'FALSE'),stack,cache); }
    if(fn==='IFERROR') { if(args.length!==2)throw new Error('#ARG!'); try{return resolveValue(args[0],stack,cache);}catch(_){return resolveValue(args[1],stack,cache);} }
    if(fn==='CONCATENATE'||fn==='CONCAT') return args.map(a=>String(resolveValue(a,stack,cache))).join('');
    if(fn==='SUMIF'||fn==='COUNTIF'){
      if(args.length<2||args.length>3)throw new Error('#ARG!');
      const criteriaRange=resolveValue(args[0],stack,cache); if(!Array.isArray(criteriaRange))throw new Error('#REF!');
      const values=fn==='COUNTIF'?criteriaRange:(args[2]?resolveValue(args[2],stack,cache):criteriaRange);
      if(!Array.isArray(values)||values.length!==criteriaRange.length)throw new Error('#REF!');
      const criterion=resolveValue(args[1],stack,cache); let total=0,count=0;
      criteriaRange.forEach((v,i)=>{if(criterionMatch(v,criterion)){count++;if(typeof values[i]==='number')total+=values[i];}});
      return fn==='COUNTIF'?count:total;
    }
    if(fn==='VLOOKUP'||fn==='PROCV'){
      if(args.length<3||args.length>4)throw new Error('#ARG!');
      const key=resolveValue(args[0],stack,cache), range=String(args[1]).replace(/\s/g,'').split(':');
      if(range.length!==2)throw new Error('#REF!');
      const a=parseRef(range[0]),b=parseRef(range[1]); if(!a||!b)throw new Error('#REF!');
      const r1=Math.min(a.row,b.row),r2=Math.max(a.row,b.row),c1=Math.min(a.col,b.col),c2=Math.max(a.col,b.col);
      const col=Number(resolveValue(args[2],stack,cache)); if(!Number.isInteger(col)||col<1||col>(c2-c1+1))throw new Error('#REF!');
      const exact=args.length===4?!(resolveValue(args[3],stack,cache)===true||resolveValue(args[3],stack,cache)===1):false;
      let found=-1;
      for(let r=r1;r<=r2;r++){const candidate=getCellValue(cellRef(r,c1),stack,cache);if(candidate==key){found=r;break;} if(!exact&&candidate<=key)found=r;}
      if(found<0)throw new Error('#N/D'); return getCellValue(cellRef(found,c1+col-1),stack,cache);
    }
    if(['SUM','AVERAGE','MIN','MAX','COUNT'].includes(fn)){
      const all=args.flatMap(arg=>{const v=resolveValue(arg,stack,cache);return Array.isArray(v)?v:[v];});
      const nums=all.filter(v=>typeof v==='number'&&Number.isFinite(v));
      if(fn==='SUM')return nums.reduce((a,b)=>a+b,0);
      if(fn==='AVERAGE'){if(!nums.length)throw new Error('#DIV/0!');return nums.reduce((a,b)=>a+b,0)/nums.length;}
      if(fn==='MIN'){if(!nums.length)throw new Error('#VALOR!');return Math.min(...nums);}
      if(fn==='MAX'){if(!nums.length)throw new Error('#VALOR!');return Math.max(...nums);}
      return nums.length;
    }
    throw new Error('#NOME?');
  }
  function reduceFunctionCalls(expression,stack,cache){
    let text=expression, guard=0;
    while(guard++<100){
      let found=null;
      for(let i=0;i<text.length;i++){
        if(!/[A-Z_]/i.test(text[i]))continue;
        const m=/^[A-Z_][A-Z0-9_.]*/i.exec(text.slice(i)); if(!m)continue;
        let j=i+m[0].length; while(/\s/.test(text[j]||''))j++;
        if(text[j]!=='(')continue;
        let depth=0,quoted=false,k=j;
        for(;k<text.length;k++){const ch=text[k];if(ch==='"'){if(quoted&&text[k+1]==='"'){k++;continue;}quoted=!quoted;}if(quoted)continue;if(ch==='(')depth++;else if(ch===')'&&--depth===0)break;}
        if(k>=text.length)throw new Error('#FÓRMULA!');
        found={start:i,end:k+1,name:m[0],args:text.slice(j+1,k)};break;
      }
      if(!found)break;
      const value=callFunction(found.name,splitArgs(found.args),stack,cache);
      const replacement=typeof value==='string'?JSON.stringify(value):String(value);
      text=text.slice(0,found.start)+replacement+text.slice(found.end);
    }
    if(guard>=100)throw new Error('#FÓRMULA!');
    return text;
  }
  function evaluateFormula(source, stack, cache) {
    const raw=normalizeFormula(String(source).trim());
    if(/^[A-Z_][A-Z0-9_.]*\s*\(/i.test(raw)){
      const m=/^([A-Z_][A-Z0-9_.]*)\s*\((.*)\)$/is.exec(raw);
      if(m) return callFunction(m[1],splitArgs(m[2]),stack,cache);
    }
    let expression=reduceFunctionCalls(raw,stack,cache);
    const cmp=splitComparison(expression);
    if(cmp){const left=resolveValue(cmp.left,stack,cache),right=resolveValue(cmp.right,stack,cache);switch(cmp.op){case '=':case '==':return left==right;case '<>':case '!=':return left!=right;case '>':return left>right;case '<':return left<right;case '>=':return left>=right;case '<=':return left<=right;}}
    expression=expression.replace(/\$?[A-Z]{1,3}\$?\d+/gi,ref=>{const value=getCellValue(ref,stack,cache);if(typeof value!=='number'||!Number.isFinite(value))throw new Error('#VALOR!');return '('+value+')';});
    if(/[:;]/.test(expression))throw new Error('#FÓRMULA!');
    return window.LogisticaMath.evaluate(expression);
  }
  function displayValue(r, c, cache) {
    try {
      const value = getCellValue(cellRef(r, c), new Set(), cache);
      if (typeof value === 'number') return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 8 }).format(value);
      return String(value);
    } catch (error) { return error.message.startsWith('#') ? error.message : '#ERRO!'; }
  }
  function updateStatus(message) { status.textContent = message; }
  function markDirty() { dirty = true; updateStatus('Alterações pendentes de salvamento automático.'); }
  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ rows, cols, data })); dirty = false;
      updateStatus('Planilha salva automaticamente neste navegador.');
    } catch (_) { updateStatus('Não foi possível salvar localmente. Exporte uma cópia do arquivo.'); }
  }
  function loadLocal() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (saved && Array.isArray(saved.data) && Number.isInteger(saved.rows) && Number.isInteger(saved.cols) && saved.rows >= 1 && saved.rows <= MAX_ROWS && saved.cols >= 1 && saved.cols <= MAX_COLS) {
        rows = saved.rows; cols = saved.cols;
        data = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => String(saved.data?.[r]?.[c] ?? '')));
      }
    } catch (_) { /* começa com planilha vazia se o armazenamento estiver inválido */ }
  }
  function render() {
    rowCount.textContent = rows; colCount.textContent = cols;
    const table = document.createElement('table'); table.className = 'sheet-table';
    const thead = document.createElement('thead'); const headRow = document.createElement('tr');
    const corner = document.createElement('th'); corner.className = 'sheet-corner'; corner.textContent = ' '; headRow.appendChild(corner);
    for (let c = 0; c < cols; c++) { const th = document.createElement('th'); th.textContent = colName(c); headRow.appendChild(th); }
    thead.appendChild(headRow); table.appendChild(thead);
    const tbody = document.createElement('tbody'); const cache = new Map();
    for (let r = 0; r < rows; r++) {
      const tr = document.createElement('tr'); const th = document.createElement('th'); th.className = 'sheet-row-head'; th.textContent = r + 1; tr.appendChild(th);
      for (let c = 0; c < cols; c++) {
        const td = document.createElement('td');
        const input = document.createElement('div'); input.className = 'sheet-cell'; input.contentEditable = 'true'; input.spellcheck = false;
        input.dataset.row = r; input.dataset.col = c; input.setAttribute('role', 'textbox'); input.setAttribute('aria-label', `Célula ${cellRef(r, c)}`);
        input.textContent = displayValue(r, c, cache);
        if (selected.row === r && selected.col === c) input.classList.add('is-selected');
        td.appendChild(input); tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody); grid.replaceChildren(table);
    nameBox.textContent = cellRef(selected.row, selected.col);
    formulaBar.value = data[selected.row]?.[selected.col] ?? '';
  }
  function selectCell(r, c, focus) {
    selected = { row: Math.max(0, Math.min(rows - 1, r)), col: Math.max(0, Math.min(cols - 1, c)) };
    nameBox.textContent = cellRef(selected.row, selected.col);
    formulaBar.value = data[selected.row][selected.col] ?? '';
    grid.querySelectorAll('.sheet-cell.is-selected').forEach(el => el.classList.remove('is-selected'));
    const current = grid.querySelector(`[data-row="${selected.row}"][data-col="${selected.col}"]`);
    if (current) { current.classList.add('is-selected'); if (focus) current.focus(); }
  }
  function commitAndRender(r, c, raw) {
    data[r][c] = String(raw).slice(0, 5000); markDirty(); render(); saveLocal();
  }
  grid.addEventListener('focusin', event => {
    const cell = event.target.closest('.sheet-cell'); if (!cell) return;
    const r = Number(cell.dataset.row), c = Number(cell.dataset.col); selectCell(r, c, false);
    cell.classList.add('is-selected');
  });
  grid.addEventListener('input', event => {
    const cell = event.target.closest('.sheet-cell'); if (!cell) return;
    const r = Number(cell.dataset.row), c = Number(cell.dataset.col); selected = { row: r, col: c };
    data[r][c] = cell.textContent.slice(0, 5000); formulaBar.value = data[r][c]; markDirty();
  });
  grid.addEventListener('focusout', event => {
    const cell = event.target.closest('.sheet-cell'); if (!cell) return;
    const r = Number(cell.dataset.row), c = Number(cell.dataset.col); data[r][c] = cell.textContent.slice(0, 5000);
    cell.textContent = displayValue(r, c, new Map()); saveLocal();
  });
  grid.addEventListener('keydown', event => {
    const cell = event.target.closest('.sheet-cell'); if (!cell) return;
    if (event.key === 'Enter') { event.preventDefault(); const r = Number(cell.dataset.row), c = Number(cell.dataset.col); data[r][c] = cell.textContent; selected = { row: r, col: c }; render(); saveLocal(); selectCell(r + 1, c, true); }
    else if (event.key === 'Tab') { event.preventDefault(); const r = Number(cell.dataset.row), c = Number(cell.dataset.col); data[r][c] = cell.textContent; selected = { row: r, col: c }; render(); saveLocal(); if (c + 1 < cols) selectCell(r, c + 1, true); else selectCell(r + 1, 0, true); }
  });
  formulaBar.addEventListener('input', () => { data[selected.row][selected.col] = formulaBar.value.slice(0, 5000); markDirty(); });
  formulaBar.addEventListener('change', () => { render(); saveLocal(); });
  formulaBar.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); const target = { ...selected }; render(); saveLocal(); selectCell(target.row, target.col, true); }
  });
  formulaBar.addEventListener('keydown', event => {
    if (event.key === 'Enter') { event.preventDefault(); const target = { ...selected }; render(); saveLocal(); selectCell(target.row, target.col, true); }
  });
  document.getElementById('sheet-add-row').addEventListener('click', () => {
    if (rows >= MAX_ROWS) return updateStatus(`Limite de ${MAX_ROWS} linhas atingido.`);
    data.push(Array(cols).fill('')); rows++; render(); saveLocal();
  });
  document.getElementById('sheet-add-col').addEventListener('click', () => {
    if (cols >= MAX_COLS) return updateStatus(`Limite de ${MAX_COLS} colunas (Z) atingido.`);
    data.forEach(row => row.push('')); cols++; render(); saveLocal();
  });
  document.getElementById('sheet-new').addEventListener('click', () => {
    if (!confirm('Criar uma nova planilha? Os dados atuais serão substituídos. Exporte uma cópia antes, se necessário.')) return;
    rows = DEFAULT_ROWS; cols = DEFAULT_COLS; data = Array.from({ length: rows }, () => Array(cols).fill('')); selected = { row: 0, col: 0 }; render(); saveLocal();
  });
  document.getElementById('sheet-save').addEventListener('click', saveLocal);
  document.getElementById('sheet-paste').addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText(); if (!text) return updateStatus('A área de transferência está vazia.');
      pasteTSV(text, selected.row, selected.col); render(); saveLocal();
    } catch (_) { updateStatus('O navegador não permitiu ler a área de transferência. Use Ctrl+V diretamente em uma célula.'); }
  });
  grid.addEventListener('paste', event => {
    const cell = event.target.closest('.sheet-cell'); if (!cell) return;
    event.preventDefault(); const r = Number(cell.dataset.row), c = Number(cell.dataset.col);
    pasteTSV(event.clipboardData.getData('text/plain'), r, c); render(); saveLocal();
  });
  function pasteTSV(text, startRow, startCol) {
    const lines = text.replace(/\r/g, '').split('\n');
    lines.forEach((line, ri) => {
      if (line === '' && ri === lines.length - 1) return;
      line.split('\t').forEach((value, ci) => {
        const r = startRow + ri, c = startCol + ci;
        if (r < MAX_ROWS && c < MAX_COLS) {
          while (rows <= r) { data.push(Array(cols).fill('')); rows++; }
          if (cols <= c) { data.forEach(row => { while (row.length <= c) row.push(''); }); cols = c + 1; }
          data[r][c] = value;
        }
      });
    });
  }


  function download(blob, filename) {
    const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename;
    document.body.appendChild(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
  function csvEscape(value, delimiter) {
    const text = String(value ?? ''); return /["\r\n]/.test(text) || text.includes(delimiter) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }
  function exportDelimited(delimiter, extension) {
    const matrix = data.map((row, r) => row.map((_, c) => displayValue(r, c, new Map()))); const text = matrix.map(row => row.map(v => csvEscape(v, delimiter)).join(delimiter)).join('\r\n');
    download(new Blob(['\ufeff' + text], { type: 'text/' + (extension === 'tsv' ? 'tab-separated-values' : 'csv') + ';charset=utf-8' }), `planilha-logistica-facil.${extension}`);
  }
  function xmlEscape(value) { return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;'); }
  function exportJSON() {
    const payload = { title: 'Planilha Logística Fácil', exportedAt: new Date().toISOString(), rows, columns: cols, cells: data.map((row, r) => row.map((raw, c) => ({ address: cellRef(r, c), input: raw, value: displayValue(r, c, new Map()) }))) };
    download(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }), 'planilha-logistica-facil.json');
  }
  function exportHTML() {
    const matrix = data.map((row, r) => row.map((_, c) => displayValue(r, c, new Map())));
    const html = '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Planilha exportada</title><style>body{font:14px Arial;padding:20px}table{border-collapse:collapse}td,th{border:1px solid #9aa8b5;padding:7px 10px;text-align:left}th{background:#eaf1f6}</style></head><body><h1>Planilha Logística Fácil</h1><table><thead><tr><th></th>' + Array.from({ length: cols }, (_, c) => `<th>${colName(c)}</th>`).join('') + '</tr></thead><tbody>' + matrix.map((row, r) => '<tr><th>' + (r + 1) + '</th>' + row.map(v => '<td>' + xmlEscape(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table></body></html>';
    download(new Blob([html], { type: 'text/html;charset=utf-8' }), 'planilha-logistica-facil.html');
  }
  function crc32(bytes) {
    let crc = -1;
    for (let i = 0; i < bytes.length; i++) { crc ^= bytes[i]; for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1)); }
    return (crc ^ -1) >>> 0;
  }
  function zipStored(files) {
    const encoder = new TextEncoder(); const localParts = [], centralParts = []; let offset = 0;
    const date = new Date(); const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
    const dosDate = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
    function u16(n) { return [n & 255, (n >>> 8) & 255]; }
    function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
    files.forEach(file => {
      const name = encoder.encode(file.name), bytes = encoder.encode(file.content), crc = crc32(bytes);
      const local = new Uint8Array([0x50,0x4b,0x03,0x04,...u16(20),...u16(0),...u16(0),...u16(dosTime),...u16(dosDate),...u32(crc),...u32(bytes.length),...u32(bytes.length),...u16(name.length),...u16(0),...name,...bytes]);
      localParts.push(local);
      const central = new Uint8Array([0x50,0x4b,0x01,0x02,...u16(20),...u16(20),...u16(0),...u16(0),...u16(dosTime),...u16(dosDate),...u32(crc),...u32(bytes.length),...u32(bytes.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset),...name]);
      centralParts.push(central); offset += local.length;
    });
    const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
    const end = new Uint8Array([0x50,0x4b,0x05,0x06,...u16(0),...u16(0),...u16(files.length),...u16(files.length),...u32(centralSize),...u32(offset),...u16(0)]);
    return new Blob([...localParts, ...centralParts, end], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function excelFormula(raw){
    let text=normalizeFormula(String(raw).replace(/^=/,'')),out='',quoted=false;
    for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){out+='""';i++;continue;}quoted=!quoted;out+=ch;}else if(ch===';'&&!quoted)out+=',';else out+=ch;}
    return out;
  }
  function exportXLSX() {
    const cache = new Map();
    const sheetRows = [];
    for (let r = 0; r < rows; r++) {
      const cells = [];
      for (let c = 0; c < cols; c++) {
        const raw = String(data[r][c] ?? ''); if (raw === '') continue;
        const ref = cellRef(r, c); let value = ''; try { value = getCellValue(ref, new Set(), cache); } catch (_) { value = 0; }
        if (raw.startsWith('=')) {
          const formula = xmlEscape(excelFormula(raw)); const numeric = typeof value === 'number' && Number.isFinite(value) ? value : 0;
          cells.push(`<c r="${ref}"><f>${formula}</f><v>${numeric}</v></c>`);
        } else if (!raw.startsWith("'") && parseNumeric(raw) !== null) {
          cells.push(`<c r="${ref}"><v>${parseNumeric(raw)}</v></c>`);
        } else {
          const valueText = raw.startsWith("'") ? raw.slice(1) : raw;
          cells.push(`<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xmlEscape(valueText)}</t></is></c>`);
        }
      }
      if (cells.length) sheetRows.push(`<row r="${r + 1}">${cells.join('')}</row>`);
    }
    const lastRef = `${colName(cols - 1)}${rows}`;
    const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${lastRef}"/><sheetViews><sheetView workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/><sheetData>${sheetRows.join('')}</sheetData><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`;
    const files = [
      { name: '[Content_Types].xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>' },
      { name: '_rels/.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
      { name: 'xl/workbook.xml', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Planilha1" sheetId="1" r:id="rId1"/></sheets><calcPr calcMode="auto" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>' },
      { name: 'xl/_rels/workbook.xml.rels', content: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>' },
      { name: 'xl/worksheets/sheet1.xml', content: worksheet }
    ];
    download(zipStored(files), 'planilha-logistica-facil.xlsx');
  }
  function parseCSV(text) {
    const delimiter = text.split(/\r?\n/, 1)[0].includes(';') ? ';' : ',';
    const result = []; let row = [], value = '', quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) { if (ch === '"' && text[i + 1] === '"') { value += '"'; i++; } else if (ch === '"') quoted = false; else value += ch; }
      else if (ch === '"') quoted = true;
      else if (ch === delimiter) { row.push(value); value = ''; }
      else if (ch === '\n') { row.push(value.replace(/\r$/, '')); result.push(row); row = []; value = ''; }
      else value += ch;
    }
    row.push(value.replace(/\r$/, '')); if (row.length > 1 || row[0] !== '') result.push(row);
    return result;
  }
  document.getElementById('sheet-import').addEventListener('change', event => {
    const file = event.target.files?.[0]; if (!file) return;
    const reader = new FileReader(); reader.onload = () => {
      try {
        const imported = parseCSV(String(reader.result).replace(/^\ufeff/, ''));
        rows = Math.min(MAX_ROWS, Math.max(1, imported.length)); cols = Math.min(MAX_COLS, Math.max(1, ...imported.map(line => line.length)));
        data = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => String(imported[r]?.[c] ?? '')));
        selected = { row: 0, col: 0 }; render(); saveLocal(); updateStatus(`Arquivo ${file.name} importado. Confira acentuação e separadores.`);
      } catch (_) { updateStatus('Não foi possível importar esse CSV.'); }
      event.target.value = '';
    }; reader.readAsText(file, 'UTF-8');
  });
  document.getElementById('export-csv').addEventListener('click', () => exportDelimited(';', 'csv'));
  document.getElementById('export-tsv').addEventListener('click', () => exportDelimited('\t', 'tsv'));
  document.getElementById('export-json').addEventListener('click', exportJSON);
  document.getElementById('export-html').addEventListener('click', exportHTML);
  document.getElementById('export-xlsx').addEventListener('click', exportXLSX);
  document.getElementById('export-pdf').addEventListener('click', () => window.print());

  function parseChartRange(ref){
    const parts=String(ref).toUpperCase().replace(/\s/g,'').split(':');
    if(parts.length!==2)throw new Error('Use um intervalo como A1:B6.');
    const a=parseRef(parts[0]),b=parseRef(parts[1]);
    if(!a||!b)throw new Error('Referência de intervalo inválida.');
    const r1=Math.min(a.row,b.row),r2=Math.max(a.row,b.row),c1=Math.min(a.col,b.col),c2=Math.max(a.col,b.col);
    if(r1<0||c1<0||r2>=rows||c2>=cols||c2-c1!==1||r2-r1<1)throw new Error('Selecione exatamente duas colunas e pelo menos uma linha de dados.');
    return {r1,r2,c1,c2};
  }
  function createSheetChart(){
    const canvas=document.getElementById('sheet-chart-canvas'),status=document.getElementById('sheet-chart-status');
    try{
      const range=parseChartRange(document.getElementById('chart-range').value),kind=document.getElementById('chart-kind').value;
      const points=[];for(let r=range.r1;r<=range.r2;r++){const label=String(getCellValue(cellRef(r,range.c1),new Set(),new Map()));const raw=getCellValue(cellRef(r,range.c2),new Set(),new Map());if(r===range.r1&&typeof raw!=='number'&&Number.isNaN(Number(raw)))continue;if(typeof raw!=='number'||!Number.isFinite(raw)){if(r===range.r1)continue;throw new Error(`O valor em ${cellRef(r,range.c2)} não é numérico.`);}points.push({label:label||cellRef(r,range.c1),value:raw});}
      if(!points.length)throw new Error('Nenhum dado numérico encontrado na segunda coluna.');
      const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height,pad={l:76,r:28,t:36,b:90};ctx.clearRect(0,0,w,h);ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.font='13px Arial';
      const min=Math.min(0,...points.map(p=>p.value)),max=Math.max(0,...points.map(p=>p.value)),span=Math.max(1,max-min),y=v=>pad.t+(max-v)/span*(h-pad.t-pad.b);
      ctx.strokeStyle='#e5edf3';ctx.fillStyle='#53677a';ctx.lineWidth=1;
      for(let i=0;i<=5;i++){const val=min+span*i/5,Y=y(val);ctx.beginPath();ctx.moveTo(pad.l,Y);ctx.lineTo(w-pad.r,Y);ctx.stroke();ctx.fillText(Number(val.toFixed(2)).toLocaleString('pt-BR'),10,Y+4);}
      const step=(w-pad.l-pad.r)/points.length;
      if(kind==='bar'){
        points.forEach((p,i)=>{const barW=Math.min(76,step*.62),x=pad.l+i*step+(step-barW)/2,zero=y(0),top=y(p.value);ctx.fillStyle='#078b83';ctx.fillRect(x,Math.min(top,zero),barW,Math.max(2,Math.abs(zero-top)));ctx.fillStyle='#203044';ctx.textAlign='center';ctx.fillText(Number(p.value.toFixed(2)).toLocaleString('pt-BR'),x+barW/2,Math.min(top,zero)-8);ctx.save();ctx.translate(x+barW/2,h-pad.b+18);ctx.rotate(-.45);ctx.fillText(p.label,0,0);ctx.restore();});
      }else{
        ctx.beginPath();ctx.strokeStyle='#2374b9';ctx.lineWidth=3;points.forEach((p,i)=>{const x=pad.l+i*step+step/2,Y=y(p.value);if(i===0)ctx.moveTo(x,Y);else ctx.lineTo(x,Y);});ctx.stroke();
        points.forEach((p,i)=>{const x=pad.l+i*step+step/2,Y=y(p.value);ctx.beginPath();ctx.arc(x,Y,5,0,Math.PI*2);ctx.fillStyle='#078b83';ctx.fill();ctx.fillStyle='#203044';ctx.textAlign='center';ctx.fillText(Number(p.value.toFixed(2)).toLocaleString('pt-BR'),x,Y-12);ctx.fillText(p.label,x,h-pad.b+26);});
      }
      ctx.textAlign='left';status.textContent=`Gráfico criado com ${points.length} registros. Intervalo: ${document.getElementById('chart-range').value}.`;
    }catch(error){status.textContent=error.message;}
  }
  document.getElementById('sheet-chart-create')?.addEventListener('click',createSheetChart);
  document.getElementById('sheet-chart-export')?.addEventListener('click',()=>{const canvas=document.getElementById('sheet-chart-canvas');const a=document.createElement('a');a.download='grafico-planilha-logistica-facil.png';a.href=canvas.toDataURL('image/png');a.click();});
  loadLocal(); render();
});
