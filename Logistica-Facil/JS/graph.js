document.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('graph-canvas');
  const ctx = canvas.getContext('2d');
  const equation = document.getElementById('graph-equation');
  const xMin = document.getElementById('x-min');
  const xMax = document.getElementById('x-max');
  const yMin = document.getElementById('y-min');
  const yMax = document.getElementById('y-max');
  const status = document.getElementById('graph-status');
  let lastBounds = null;
  let points = [];

  function draw() {
    const bounds = { xmin: Number(xMin.value), xmax: Number(xMax.value), ymin: Number(yMin.value), ymax: Number(yMax.value) };
    if (![bounds.xmin, bounds.xmax, bounds.ymin, bounds.ymax].every(Number.isFinite) || bounds.xmin >= bounds.xmax || bounds.ymin >= bounds.ymax) {
      status.textContent = 'Confira os limites: o valor mínimo deve ser menor que o máximo.'; status.className = 'form-error is-visible'; return;
    }
    lastBounds = bounds;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(320, rect.width || 800); const height = Math.max(300, Math.min(580, width * .62));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const pad = { left: 58, right: 20, top: 20, bottom: 42 };
    const plotW = width - pad.left - pad.right; const plotH = height - pad.top - pad.bottom;
    const px = x => pad.left + (x - bounds.xmin) / (bounds.xmax - bounds.xmin) * plotW;
    const py = y => pad.top + (bounds.ymax - y) / (bounds.ymax - bounds.ymin) * plotH;
    ctx.clearRect(0, 0, width, height); ctx.fillStyle = '#fbfdff'; ctx.fillRect(0, 0, width, height);
    const xStep = niceStep((bounds.xmax - bounds.xmin) / 10); const yStep = niceStep((bounds.ymax - bounds.ymin) / 8);
    ctx.lineWidth = 1; ctx.strokeStyle = '#e5edf3'; ctx.fillStyle = '#62758a'; ctx.font = '11px Segoe UI, Arial';
    for (let x = Math.ceil(bounds.xmin / xStep) * xStep; x <= bounds.xmax; x += xStep) {
      const X = px(x); ctx.beginPath(); ctx.moveTo(X, pad.top); ctx.lineTo(X, pad.top + plotH); ctx.stroke();
      if (Math.abs(x) > 1e-9) ctx.fillText(formatAxis(x), X - 9, Math.min(height - 12, Math.max(13, py(0) + 16)));
    }
    for (let y = Math.ceil(bounds.ymin / yStep) * yStep; y <= bounds.ymax; y += yStep) {
      const Y = py(y); ctx.beginPath(); ctx.moveTo(pad.left, Y); ctx.lineTo(pad.left + plotW, Y); ctx.stroke();
      if (Math.abs(y) > 1e-9) ctx.fillText(formatAxis(y), Math.max(3, px(0) - 36), Y + 4);
    }
    ctx.strokeStyle = '#183f65'; ctx.lineWidth = 1.7;
    if (bounds.ymin <= 0 && bounds.ymax >= 0) { ctx.beginPath(); ctx.moveTo(pad.left, py(0)); ctx.lineTo(pad.left + plotW, py(0)); ctx.stroke(); }
    if (bounds.xmin <= 0 && bounds.xmax >= 0) { ctx.beginPath(); ctx.moveTo(px(0), pad.top); ctx.lineTo(px(0), pad.top + plotH); ctx.stroke(); }
    ctx.fillStyle = '#183f65'; ctx.font = 'bold 12px Segoe UI, Arial'; ctx.fillText('x', width - 17, (bounds.ymin <= 0 && bounds.ymax >= 0) ? py(0) - 8 : height - 13); ctx.fillText('y', (bounds.xmin <= 0 && bounds.xmax >= 0) ? px(0) + 8 : 12, 15);

    const expressions = equation.value.split(/\n|;/).map(s => s.trim()).filter(Boolean);
    const palette = ['#078b83', '#2374b9', '#d17b20', '#7b56b0', '#b44459'];
    const errors = [];
    expressions.forEach((raw, index) => {
      const expr = raw.replace(/^y\s*=\s*/i, '');
      ctx.beginPath(); ctx.strokeStyle = palette[index % palette.length]; ctx.lineWidth = 2.5; let drawing = false;
      for (let i = 0; i <= plotW; i++) {
        const x = bounds.xmin + i / plotW * (bounds.xmax - bounds.xmin);
        try {
          const y = window.LogisticaMath.evaluate(expr, { variables: { x } });
          if (!Number.isFinite(y) || Math.abs(y) > 1e8) { drawing = false; continue; }
          const X = px(x), Y = py(y);
          if (Y < pad.top - plotH * 2 || Y > pad.top + plotH * 3) { drawing = false; continue; }
          if (!drawing) { ctx.moveTo(X, Y); drawing = true; } else ctx.lineTo(X, Y);
        } catch (err) { errors.push(err.message); break; }
      }
      ctx.stroke();
    });
    points.forEach(point => {
      if (point.x < bounds.xmin || point.x > bounds.xmax || point.y < bounds.ymin || point.y > bounds.ymax) return;
      ctx.beginPath(); ctx.arc(px(point.x), py(point.y), 4.5, 0, Math.PI * 2); ctx.fillStyle = '#d64d4d'; ctx.fill();
      ctx.fillStyle = '#203044'; ctx.font = '11px Segoe UI, Arial'; ctx.fillText(`(${point.x}, ${point.y})`, px(point.x) + 7, py(point.y) - 7);
    });
    if (errors.length) { status.textContent = 'Expressão não reconhecida: ' + errors[0]; status.className = 'form-error is-visible'; }
    else { status.textContent = `${expressions.length} função(ões) desenhada(s). Use x como variável; trigonometria em radianos.`; status.className = 'small-muted'; }
  }
  function niceStep(raw) { const power = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1e-10)))); const n = raw / power; return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * power; }
  function formatAxis(value) { return Number(value.toPrecision(4)).toLocaleString('pt-BR'); }
  document.getElementById('graph-draw').addEventListener('click', draw);
  document.getElementById('graph-reset').addEventListener('click', () => { xMin.value = -10; xMax.value = 10; yMin.value = -10; yMax.value = 10; equation.value = 'x^2\nsin(x)'; points = []; draw(); });
  document.getElementById('graph-clear-points').addEventListener('click', () => { points = []; draw(); });
  document.getElementById('graph-add-point').addEventListener('click', () => {
    const x = Number(document.getElementById('point-x').value); const y = Number(document.getElementById('point-y').value);
    if (!Number.isFinite(x) || !Number.isFinite(y)) { status.textContent = 'Informe coordenadas numéricas válidas.'; status.className = 'form-error is-visible'; return; }
    points.push({ x, y }); draw();
  });
  document.getElementById('graph-export').addEventListener('click', () => {
    const link = document.createElement('a'); link.download = 'plano-cartesiano-logistica-facil.png'; link.href = canvas.toDataURL('image/png'); link.click();
  });
  const observer = new ResizeObserver(() => draw()); observer.observe(canvas);
  draw();
});
