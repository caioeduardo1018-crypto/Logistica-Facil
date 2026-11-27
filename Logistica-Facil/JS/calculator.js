document.addEventListener('DOMContentLoaded', () => {
  const expression = document.getElementById('calc-expression');
  const result = document.getElementById('calc-result');
  const error = document.getElementById('calc-error');
  const history = document.getElementById('calc-history');
  const angle = document.getElementById('angle-mode');
  let answer = 0;

  function format(value) {
    return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 10 }).format(value);
  }
  function showError(message) { error.textContent = message; error.classList.add('is-visible'); }
  function clearError() { error.textContent = ''; error.classList.remove('is-visible'); }
  function calculate() {
    clearError();
    try {
      const value = window.LogisticaMath.evaluate(expression.value.replace(/\bAns\b/gi, String(answer)), { degrees: angle.value === 'deg' });
      answer = value;
      result.textContent = format(value);
      const item = document.createElement('li');
      const equation = document.createElement('span'); equation.textContent = expression.value + ' = ';
      const output = document.createElement('strong'); output.textContent = format(value);
      item.append(equation, output); history.prepend(item);
      while (history.children.length > 8) history.lastElementChild.remove();
    } catch (err) { showError(err.message || 'Não foi possível calcular.'); }
  }
  document.querySelectorAll('[data-calc-insert]').forEach(button => button.addEventListener('click', () => {
    const value = button.dataset.calcInsert;
    const start = expression.selectionStart ?? expression.value.length;
    const end = expression.selectionEnd ?? expression.value.length;
    expression.setRangeText(value, start, end, 'end'); expression.focus(); clearError();
  }));
  document.getElementById('calc-equals').addEventListener('click', calculate);
  document.getElementById('calc-clear').addEventListener('click', () => { expression.value = ''; result.textContent = '0'; clearError(); expression.focus(); });
  document.getElementById('calc-delete').addEventListener('click', () => {
    const start = expression.selectionStart ?? expression.value.length;
    const end = expression.selectionEnd ?? expression.value.length;
    if (start !== end) expression.setRangeText('', start, end, 'end');
    else if (start > 0) expression.setRangeText('', start - 1, start, 'end');
    expression.focus();
  });
  document.getElementById('calc-copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(result.textContent); showError('Resultado copiado.'); error.classList.add('is-visible'); }
    catch (_) { showError('O navegador bloqueou a cópia automática. Selecione o resultado manualmente.'); }
  });
  expression.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); calculate(); } });
  history.addEventListener('click', event => {
    const item = event.target.closest('li'); if (!item) return;
    const text = item.querySelector('span')?.textContent || '';
    expression.value = text.replace(/ = $/, ''); expression.focus();
  });
});
