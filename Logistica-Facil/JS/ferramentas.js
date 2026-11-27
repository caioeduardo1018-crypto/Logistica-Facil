const numberBR = value => Number(String(value).replace(',','.'));
const formatBR = (value, digits=2) => new Intl.NumberFormat('pt-BR',{minimumFractionDigits:0,maximumFractionDigits:digits}).format(value);
const getNumber = id => numberBR(document.getElementById(id)?.value ?? '');
const showError = (id,message) => {const el=document.getElementById(id);if(el){el.textContent=message;el.classList.add('is-visible');}};
const clearError = id => {const el=document.getElementById(id);if(el){el.textContent='';el.classList.remove('is-visible');}};
const reveal = id => document.getElementById(id)?.classList.add('is-visible');
function calculateStock(){
 clearError('stock-error');
 const demand=getNumber('daily-demand'), lead=getNumber('lead-time'), safety=getNumber('safety-stock'), current=getNumber('current-stock'), cover=getNumber('cover-days');
 if([demand,lead,safety,current,cover].some(v=>!Number.isFinite(v)||v<0)||demand<=0||lead<=0){showError('stock-error','Informe valores válidos. Demanda média e prazo de reposição devem ser maiores que zero.');return;}
 const rop=demand*lead+safety, target=demand*cover+safety, order=Math.max(0,target-current);
 document.getElementById('stock-rop').textContent=formatBR(rop)+' un.';
 document.getElementById('stock-order').textContent=formatBR(order)+' un.';
 document.getElementById('stock-cover').textContent=formatBR(current/demand)+' dias';
 const msg=current<=rop?'O estoque informado atingiu ou está abaixo do ponto de pedido. Avalie iniciar a reposição.':'O estoque informado está acima do ponto de pedido calculado.';
 document.getElementById('stock-message').textContent=msg+' A quantidade sugerida considera o estoque-alvo definido em '+formatBR(cover)+' dias de demanda, acrescido do estoque de segurança.';
 reveal('stock-result');
 saveOperation('Ponto de pedido', {demandaDiaria:demand,prazoReposicao:lead,estoqueSeguranca:safety,estoqueAtual:current,coberturaDesejada:cover}, {pontoPedido:rop,quantidadeSugerida:order,coberturaAtual:current/demand}, msg);
}
function calculateCube(){
 clearError('cube-error');
 const l=getNumber('cube-l'),w=getNumber('cube-w'),h=getNumber('cube-h'),qty=getNumber('cube-qty'),actual=getNumber('cube-actual'),divisor=getNumber('cube-divisor');
 if([l,w,h,qty,actual,divisor].some(v=>!Number.isFinite(v)||v<0)||[l,w,h,qty,divisor].some(v=>v<=0)){showError('cube-error','Informe dimensões, quantidade e divisor maiores que zero. O peso real não pode ser negativo.');return;}
 const volumeCm3=l*w*h*qty, volumeM3=volumeCm3/1e6, cubed=volumeCm3/divisor, charge=Math.max(actual,cubed);
 document.getElementById('cube-volume').textContent=formatBR(volumeM3,4)+' m³';
 document.getElementById('cube-weight').textContent=formatBR(cubed)+' kg';
 document.getElementById('cube-charge').textContent=formatBR(charge)+' kg';
 document.getElementById('cube-message').textContent=(cubed>actual?'O peso cubado é maior que o peso real.':'O peso real é maior ou igual ao peso cubado.')+' O peso considerado é o maior dos dois valores. Confirme o divisor e as regras de arredondamento com a transportadora.';
 reveal('cube-result');
 saveOperation('Cubagem', {comprimentoCm:l,larguraCm:w,alturaCm:h,quantidade:qty,pesoRealKg:actual,divisor}, {volumeM3:volumeM3,pesoCubadoKg:cubed,pesoConsideradoKg:charge}, 'Peso considerado é o maior entre peso real e cubado.');
}
function calculateKpis(){
 clearError('kpi-error');
 const total=getNumber('otif-total'),complete=getNumber('otif-complete'),lines=getNumber('acc-lines'),correct=getNumber('acc-correct'),hours=getNumber('cycle-hours'),orders=getNumber('cycle-orders');
 if([total,complete,lines,correct,hours,orders].some(v=>!Number.isFinite(v)||v<0)||total<=0||lines<=0||orders<=0||complete>total||correct>lines){showError('kpi-error','Revise os valores: os totais devem ser positivos e os pedidos no prazo/completos ou registros corretos não podem superar seus respectivos totais.');return;}
 const otif=complete/total*100,acc=correct/lines*100,cycle=hours/orders;
 document.getElementById('kpi-otif').textContent=formatBR(otif)+'%';document.getElementById('kpi-acc').textContent=formatBR(acc)+'%';document.getElementById('kpi-cycle').textContent=formatBR(cycle)+' h';
 document.getElementById('kpi-message').textContent='OTIF utiliza a quantidade de pedidos que chegaram no prazo E completos. Acuracidade compara registros corretos com registros verificados. O ciclo médio corresponde às horas totais divididas pelo número de pedidos.';
 reveal('kpi-result');
 saveOperation('Indicadores logísticos', {pedidosElegiveis:total,pedidosOTIF:complete,registrosVerificados:lines,registrosCorretos:correct,horasTotais:hours,pedidosCiclo:orders}, {OTIF:otif,acuracidade:acc,cicloMedioHoras:cycle}, 'OTIF exige entrega no prazo e completa.');
}
function calculateABC(){
 clearError('abc-error');
 const raw=document.getElementById('abc-data').value.trim(),a=numberBR(document.getElementById('abc-a').value),b=numberBR(document.getElementById('abc-b').value);
 if(!raw){showError('abc-error','Adicione ao menos um produto e seu valor de consumo anual.');return;}
 if(!(a>0&&b>a&&b<=100)){showError('abc-error','Defina limites válidos: A maior que zero; B maior que A e até 100%.');return;}
 const rows=raw.split(/\n+/).map(line=>{const parts=line.split(/[;,\t]/);return {sku:parts[0]?.trim(),value:numberBR(parts[1]?.trim()??'')};}).filter(x=>x.sku&&Number.isFinite(x.value)&&x.value>0);
 if(!rows.length){showError('abc-error','Nenhuma linha válida. Use uma linha por produto no formato: Código;valor anual.');return;}
 const total=rows.reduce((s,x)=>s+x.value,0);rows.sort((x,y)=>y.value-x.value);let cum=0;
 const classified=rows.map(r=>{const share=r.value/total*100,previous=cum;cum+=share;const cls=previous<a?'A':previous<b?'B':'C';return {...r,share,cum,cls};});
 document.getElementById('abc-body').innerHTML=classified.map(r=>`<tr><td>${escapeHTML(r.sku)}</td><td>R$ ${formatBR(r.value)}</td><td>${formatBR(r.share)}%</td><td>${formatBR(r.cum)}%</td><td><span class="status ${r.cls==='A'?'status-ok':r.cls==='B'?'status-alert':'status-bad'}">${r.cls}</span></td></tr>`).join('');
 document.getElementById('abc-total').textContent='R$ '+formatBR(total);document.getElementById('abc-count').textContent=String(classified.length);reveal('abc-result');
 saveOperation('Curva ABC', {limiteA:a,limiteB:b,itens:rows.length}, {valorTotal:total,quantidadeItens:classified.length,classes:classified.map(r=>({sku:r.sku,classe:r.cls,participacao:r.share,acumulado:r.cum}))}, 'Classificação calculada pelo valor de consumo anual informado.');
}
function escapeHTML(value){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}

function saveOperation(title, inputs, results, notes) {
 const core=window.LogisticaCore; if(!core) return;
 const entry=core.record('calculadora-logistica',title,inputs,results,notes);
 const result=document.querySelector('.result-box.is-visible'); if(!result) return;
 let actions=result.querySelector('.tool-actions-inline'); if(!actions){actions=document.createElement('div');actions.className='tool-actions-inline';result.appendChild(actions);}
 actions.replaceChildren();
 const report=document.createElement('button');report.type='button';report.className='btn btn-outline';report.textContent='Gerar relatório PDF';
 report.addEventListener('click',()=>core.printReport(title,results,{Data:new Date(entry.createdAt).toLocaleString('pt-BR'),Ferramenta:'Logística Fácil'}));
 const history=document.createElement('a');history.className='btn btn-outline';history.href='../produtividade/historico.html';history.textContent='Ver histórico';
 actions.append(report,history);
}
