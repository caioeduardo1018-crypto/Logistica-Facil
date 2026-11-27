/* Motor matemático seguro: parser próprio, sem eval() ou Function(). */
(function (global) {
  'use strict';

  function tokenize(source) {
    const tokens = [];
    let i = 0;
    while (i < source.length) {
      const rest = source.slice(i);
      if (/^\s+/.test(rest)) { i += rest.match(/^\s+/)[0].length; continue; }
      const number = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
      if (number) { tokens.push({ type: 'number', value: Number(number[0]) }); i += number[0].length; continue; }
      const name = rest.match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
      if (name) { tokens.push({ type: 'name', value: name[0].toLowerCase() }); i += name[0].length; continue; }
      const char = source[i];
      if ('+-*/%^(),'.includes(char)) { tokens.push({ type: char, value: char }); i += 1; continue; }
      throw new Error('Caractere não permitido: ' + char);
    }
    tokens.push({ type: 'eof', value: '' });
    return tokens;
  }

  const functions = {
    sin: (x, d) => Math.sin(d ? x * Math.PI / 180 : x),
    cos: (x, d) => Math.cos(d ? x * Math.PI / 180 : x),
    tan: (x, d) => Math.tan(d ? x * Math.PI / 180 : x),
    asin: (x, d) => d ? Math.asin(x) * 180 / Math.PI : Math.asin(x),
    acos: (x, d) => d ? Math.acos(x) * 180 / Math.PI : Math.acos(x),
    atan: (x, d) => d ? Math.atan(x) * 180 / Math.PI : Math.atan(x),
    sqrt: x => Math.sqrt(x), abs: x => Math.abs(x),
    ln: x => Math.log(x), log: x => Math.log10(x), exp: x => Math.exp(x),
    floor: x => Math.floor(x), ceil: x => Math.ceil(x), round: (x, digits = 0) => { const factor = Math.pow(10, digits); return Math.round(x * factor) / factor; },
    sign: x => Math.sign(x),
    min: (...xs) => Math.min(...xs), max: (...xs) => Math.max(...xs),
    pow: (a, b) => Math.pow(a, b)
  };

  function evaluate(source, scope) {
    if (typeof source !== 'string' || !source.trim()) throw new Error('Digite uma expressão.');
    if (source.length > 500) throw new Error('Expressão muito longa.');
    const tokens = tokenize(source);
    let pos = 0;
    const opts = scope || {};
    const degrees = !!opts.degrees;
    const variables = Object.assign({ pi: Math.PI, e: Math.E }, opts.variables || {});
    function current() { return tokens[pos]; }
    function eat(type) {
      if (current().type !== type) throw new Error('Expressão incompleta ou parênteses incorretos.');
      return tokens[pos++];
    }
    function expression() {
      let value = term();
      while (current().type === '+' || current().type === '-') {
        const op = tokens[pos++].type; const right = term();
        value = op === '+' ? value + right : value - right;
      }
      return value;
    }
    function term() {
      let value = unary();
      while (['*', '/', '%'].includes(current().type)) {
        const op = tokens[pos++].type; const right = unary();
        if ((op === '/' || op === '%') && right === 0) throw new Error('Divisão por zero.');
        value = op === '*' ? value * right : op === '/' ? value / right : value % right;
      }
      return value;
    }
    function unary() {
      if (current().type === '+') { pos++; return unary(); }
      if (current().type === '-') { pos++; return -unary(); }
      return power();
    }
    function power() {
      let value = primary();
      if (current().type === '^') { pos++; value = Math.pow(value, unary()); }
      return value;
    }
    function primary() {
      if (current().type === 'number') return eat('number').value;
      if (current().type === '(') { eat('('); const value = expression(); eat(')'); return value; }
      if (current().type === 'name') {
        const name = eat('name').value;
        if (current().type === '(') {
          eat('('); const args = [];
          if (current().type !== ')') {
            args.push(expression());
            while (current().type === ',') { eat(','); args.push(expression()); }
          }
          eat(')');
          if (!Object.prototype.hasOwnProperty.call(functions, name)) throw new Error('Função desconhecida: ' + name);
          const fn = functions[name];
          const expected = ['min', 'max'].includes(name) ? null : (name === 'pow' ? 2 : (name === 'round' ? null : 1));
          if ((expected === 1 && args.length !== 1) || (expected === 2 && args.length !== 2) || (name === 'round' && (args.length < 1 || args.length > 2)) || (name === 'pow' && args.length !== 2) || (['min', 'max'].includes(name) && !args.length)) throw new Error('Quantidade de argumentos inválida em ' + name + '().');
          return ['sin', 'cos', 'tan', 'asin', 'acos', 'atan'].includes(name) ? fn(...args, degrees) : fn(...args);
        }
        if (!Object.prototype.hasOwnProperty.call(variables, name)) throw new Error('Variável desconhecida: ' + name);
        return Number(variables[name]);
      }
      throw new Error('Esperado número, variável ou parênteses.');
    }
    const result = expression();
    if (current().type !== 'eof') throw new Error('Há elementos extras na expressão.');
    if (!Number.isFinite(result)) throw new Error('O resultado não é um número finito.');
    return result;
  }

  global.LogisticaMath = { evaluate };
})(window);
