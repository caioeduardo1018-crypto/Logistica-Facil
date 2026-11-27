const fs = require('fs');
global.window = {};
eval(fs.readFileSync('JS/core/file-import.js', 'utf8'));
const valid = window.LFFileImport.parseCSV('SKU;Descrição;Quantidade\r\nA-1;"Caixa; grande";10\r\nB-2;"Item ""especial""";2');
if (valid.length !== 2 || valid[0]['Descrição'] !== 'Caixa; grande' || valid[1]['Descrição'] !== 'Item "especial"') throw new Error('Falha no parser CSV válido');
for (const [text, expected] of [
  ['SKU;Nome\n1;"sem fechar', 'não foi fechado'],
  ['SKU;sku\n1;2', 'cabeçalhos duplicados'],
  ['SKU;Nome\n1;A;B', 'campos']
]) {
  let rejected = false;
  try { window.LFFileImport.parseCSV(text); } catch (error) { rejected = String(error.message).includes(expected); }
  if (!rejected) throw new Error(`O parser não rejeitou a estrutura CSV inválida: ${expected}`);
}
console.log('Parser CSV: aprovado (aspas escapadas, delimitadores, cabeçalhos duplicados, aspas não fechadas e colunas inconsistentes).');
