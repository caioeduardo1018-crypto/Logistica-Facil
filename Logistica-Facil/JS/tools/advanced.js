(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const num = id => Number(String($(id)?.value ?? '').replace(',', '.'));
  const fmt = (n, d=2) => new Intl.NumberFormat('pt-BR',{minimumFractionDigits:0,maximumFractionDigits:d}).format(n);
  const show = (id, html) => { const el=$(id); if(el){el.innerHTML=html;el.hidden=false;el.classList.add('is-visible');} };
  const fail = (id, message) => { const el=$(id); if(el){el.textContent=message;el.className='form-error is-visible';} };
  const esc = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function saveAndReport(type,title,inputs,results,notes){
    const core=window.LogisticaCore;if(!core)return;
    const entry=core.record(type,title,inputs,results,notes);
    const btn=$('advanced-report');if(btn){btn.hidden=false;btn.onclick=()=>core.printReport(title,results,{Gerado:new Date(entry.createdAt).toLocaleString('pt-BR'),Origem:'Logística Fácil'});}
    const hist=$('advanced-history');if(hist)hist.hidden=false;
  }
  // Clarke & Wright: problema capacitado, simétrico, com distância euclidiana em coordenadas X/Y.
  const depotPage=$('route-calculate');
  if(depotPage) depotPage.addEventListener('click',()=>{
    const error=$('route-error');error.textContent='';
    const capacity=num('route-capacity'),vehicles=num('route-vehicles'),dx=num('depot-x'),dy=num('depot-y');
    const raw=$('route-points').value.trim();
    if(!(capacity>0)||!(vehicles>=1)||!Number.isInteger(vehicles)||![dx,dy].every(Number.isFinite)||!raw){fail('route-error','Informe depósito, capacidade, quantidade inteira de veículos e clientes.');return;}
    const points=[];const lines=raw.split(/\n+/);
    for(let i=0;i<lines.length;i++){
      const delimiter=lines[i].includes(';')?';':(lines[i].includes('\t')?'\t':',');const parts=lines[i].split(delimiter).map(s=>s.trim());if(parts.length<4)continue;
      const [name,xs,ys,ds]=parts;const x=Number(xs.replace(',','.')),y=Number(ys.replace(',','.')),d=Number(ds.replace(',','.'));
      if(!name||![x,y,d].every(Number.isFinite)||d<=0){fail('route-error',`Linha ${i+1} inválida. Formato: Cliente;X;Y;Demanda.`);return;}
      points.push({id:points.length+1,name,x,y,demand:d});
    }
    if(!points.length){fail('route-error','Nenhum cliente válido. Use Cliente;X;Y;Demanda, um por linha.');return;}
    if(points.some(p=>p.demand>capacity)){fail('route-error','Há cliente cuja demanda excede a capacidade de um veículo. Separe a entrega ou aumente a capacidade.');return;}
    const depot={x:dx,y:dy};const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    const savings=[];for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)savings.push({i:i+1,j:j+1,value:dist(depot,points[i])+dist(depot,points[j])-dist(points[i],points[j])});
    savings.sort((a,b)=>b.value-a.value);
    let routes=points.map(p=>({ids:[p.id],load:p.demand}));
    const locate=id=>routes.findIndex(r=>r.ids.includes(id));
    for(const s of savings){
      if(s.value <= 0) continue;
      const ai=locate(s.i),bi=locate(s.j);if(ai<0||bi<0||ai===bi)continue;
      const A=routes[ai],B=routes[bi];if(A.load+B.load>capacity)continue;
      let merged=null;
      if(A.ids.at(-1)===s.i && B.ids[0]===s.j) merged=[...A.ids,...B.ids];
      else if(A.ids[0]===s.i && B.ids.at(-1)===s.j) merged=[...B.ids,...A.ids];
      else if(A.ids[0]===s.i && B.ids[0]===s.j) merged=[...A.ids.slice().reverse(),...B.ids];
      else if(A.ids.at(-1)===s.i && B.ids.at(-1)===s.j) merged=[...A.ids,...B.ids.slice().reverse()];
      if(merged){routes=Math.max(ai,bi)===bi?routes.filter((_,idx)=>idx!==ai&&idx!==bi).concat([{ids:merged,load:A.load+B.load}]):routes.filter((_,idx)=>idx!==ai&&idx!==bi).concat([{ids:merged,load:A.load+B.load}]);}
    }
    const routeDistance=ids=>{let total=0,prev=depot;ids.forEach(id=>{const p=points[id-1];total+=dist(prev,p);prev=p;});return total+dist(prev,depot);};
    routes.sort((a,b)=>routeDistance(a.ids)-routeDistance(b.ids));
    const initial=points.reduce((sum,p)=>sum+2*dist(depot,p),0),optimized=routes.reduce((sum,r)=>sum+routeDistance(r.ids),0),saving=initial-optimized;
    const feasible=routes.length<=vehicles;
    const html=routes.map((r,i)=>`<article class="route-card"><strong>Veículo ${i+1} · ${fmt(r.load)} / ${fmt(capacity)} unidades</strong><p>Depósito → ${r.ids.map(id=>esc(points[id-1].name)).join(' → ')} → Depósito</p><p>Distância estimada: <b>${fmt(routeDistance(r.ids))}</b> unidades de distância · Ocupação: ${fmt(r.load/capacity*100)}%</p></article>`).join('');
    const all=[depot,...points],minX=Math.min(...all.map(p=>p.x)),maxX=Math.max(...all.map(p=>p.x)),minY=Math.min(...all.map(p=>p.y)),maxY=Math.max(...all.map(p=>p.y));
    const px=x=>50+(maxX===minX?0.5:(x-minX)/(maxX-minX))*620,py=y=>300-(maxY===minY?0.5:(y-minY)/(maxY-minY))*250;
    const palette=['#087f8c','#3478bd','#29945f','#b87524','#8459ad','#c14f63'];
    const routeSvg=routes.map((r,i)=>{const coords=[depot,...r.ids.map(id=>points[id-1]),depot],color=palette[i%palette.length];return `<polyline points="${coords.map(p=>`${px(p.x)},${py(p.y)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;}).join('');
    const nodeSvg=`<rect x="${px(depot.x)-7}" y="${py(depot.y)-7}" width="14" height="14" rx="3" fill="#102b4e"/><text x="${px(depot.x)+11}" y="${py(depot.y)-10}" font-size="12" fill="currentColor">Depósito</text>`+points.map(p=>`<circle cx="${px(p.x)}" cy="${py(p.y)}" r="5" fill="#fff" stroke="#173d67" stroke-width="2"/><text x="${px(p.x)+8}" y="${py(p.y)-9}" font-size="11" fill="currentColor">${esc(p.name)}</text>`).join('');
    const routeGraphic=`<div class="route-map-wrap"><h3>Visualização esquemática das rotas</h3><svg class="route-map" viewBox="0 0 720 350" role="img" aria-label="Representação das rotas calculadas em coordenadas X e Y"><rect x="0" y="0" width="720" height="350" rx="12" fill="var(--surface)"/><path d="M50 300H670 M50 50V300" stroke="var(--line)" stroke-width="1" stroke-dasharray="4 5"/>${routeSvg}${nodeSvg}</svg><p class="small-muted">Representação esquemática. As coordenadas e distâncias são abstratas e não correspondem a um mapa rodoviário.</p></div>`;
    show('route-result',`${routeGraphic}<div class="result-card-grid"><div class="result-card"><small>Rotas geradas</small><strong>${routes.length}</strong></div><div class="result-card"><small>Distância inicial</small><strong>${fmt(initial)}</strong></div><div class="result-card"><small>Distância sugerida</small><strong>${fmt(optimized)}</strong></div></div><p><b>Economia estimada:</b> ${fmt(saving)} (${fmt(initial? saving/initial*100:0)}%). ${feasible?'A quantidade de rotas respeita a frota disponível.':`A solução requer ${routes.length} veículos, acima dos ${vehicles} informados.`}</p><div class="route-list">${html}</div>`);
    saveAndReport('roteirizador','Roteirização Clarke & Wright',{deposito:{x:dx,y:dy},capacidade:capacity,veiculosDisponiveis:vehicles,clientes:points},{rotas:routes.length,distanciaInicial:initial,distanciaSugerida:optimized,economia:saving,detalhes:routes.map((r,i)=>({veiculo:i+1,clientes:r.ids.map(id=>points[id-1].name),carga:r.load,distancia:routeDistance(r.ids)}))},'Heurística Clarke & Wright com distância euclidiana, demanda agregada e capacidade. Não considera janelas de tempo, trânsito, duração máxima ou vias rodoviárias.');
  });

  // Freight calculator: floor uses CCD/CC supplied or loaded by the user; commercial add-ons are transparent estimates.
  const freightButton=$('freight-calculate');
  if(freightButton) freightButton.addEventListener('click',()=>{
    const distance=num('freight-distance'),ccd=num('freight-ccd'),cc=num('freight-cc'),cargo=num('freight-cargo-value'),weight=num('freight-weight'),payloadRaw=$('freight-payload')?.value.trim()??'',payload=payloadRaw===''?0:num('freight-payload'),gris=num('freight-gris'),adval=num('freight-adval'),tollAxle=num('freight-toll-axle'),axles=num('freight-axles'),tollPlaces=num('freight-toll-places'),baseRaw=$('freight-base').value.trim(),icms=num('freight-icms');
    if([distance,ccd,cc,cargo,weight,payload,gris,adval,tollAxle,axles,tollPlaces,icms].some(v=>!Number.isFinite(v)||v<0)||distance<=0||ccd<=0||cc<0||cargo<0||weight<=0||(payloadRaw!==''&&payload<=0)||axles<1||!Number.isInteger(axles)||!Number.isInteger(tollPlaces)||icms>=100){fail('freight-error','Revise os campos. Distância, CCD e peso devem ser positivos; eixos e praças devem ser inteiros; capacidade, valores e percentuais não podem ser negativos; ICMS deve ser inferior a 100%.');return;}
    const floor=distance*ccd+cc,base=baseRaw===''?floor:Number(baseRaw.replace(',','.'));
    if(!Number.isFinite(base)||base<0){fail('freight-error','Valor comercial base inválido.');return;}
    const grisValue=cargo*gris/100,advalValue=cargo*adval/100,toll=tollAxle*axles*tollPlaces,subtotal=base+grisValue+advalValue;
    const taxIncluded= $('freight-tax-mode').value==='included';
    const icmsValue=icms>0?(taxIncluded?subtotal/(1-icms/100)-subtotal:subtotal*icms/100):0;
    const commercial=subtotal+icmsValue,grand=commercial+toll;
    const ratePerTon=commercial/(weight/1000),utilization=payload>0?weight/payload*100:null;
    const status=base+1e-8>=floor?'Valor base informado atinge ou supera o piso calculado.':'ATENÇÃO: valor base informado está abaixo do piso calculado.';
    const payloadNotice=utilization!==null?(utilization>100?'A carga excede a capacidade útil informada.':`Ocupação da capacidade útil informada: ${fmt(utilization)}%.`):'Capacidade útil não informada; ocupação do veículo não verificada.';
    show('freight-result',`<div class="result-card-grid"><div class="result-card"><small>Piso mínimo estimado</small><strong>R$ ${fmt(floor)}</strong></div><div class="result-card"><small>Composição comercial*</small><strong>R$ ${fmt(commercial)}</strong></div><div class="result-card"><small>Total com pedágio</small><strong>R$ ${fmt(grand)}</strong></div></div><div class="callout"><b>${status}</b><br>${esc(payloadNotice)}<br>Frete comercial estimado por tonelada: R$ ${fmt(ratePerTon)}.<br>Pedágio estimado (Vale-Pedágio): R$ ${fmt(toll)} — demonstrado separadamente do frete.</div><div class="table-scroll"><table class="data-table"><tbody><tr><th>Peso declarado da carga</th><td>${fmt(weight)} kg</td></tr><tr><th>Valor da mercadoria</th><td>R$ ${fmt(cargo)}</td></tr><tr><th>Base comercial</th><td>R$ ${fmt(base)}</td></tr><tr><th>GRIS (${fmt(gris)}%) sobre valor da carga</th><td>R$ ${fmt(grisValue)}</td></tr><tr><th>Ad valorem (${fmt(adval)}%) sobre valor da carga</th><td>R$ ${fmt(advalValue)}</td></tr><tr><th>ICMS estimado (${fmt(icms)}%)</th><td>R$ ${fmt(icmsValue)}</td></tr><tr><th>Pedágio (${axles} eixos × ${tollPlaces} praças)</th><td>R$ ${fmt(toll)}</td></tr></tbody></table></div><p class="small-muted">*Composição ilustrativa: confirme base de incidência, forma de cálculo do ICMS, apólices, GRIS, ad valorem, regras contratuais e legislação da operação. Não representa cálculo fiscal.</p>`);
    saveAndReport('simulador-frete','Simulação de frete rodoviário',{distanciaKm:distance,pesoCargaKg:weight,capacidadeUtilKg:payload||null,tipoCarga:$('freight-cargo-type')?.value,tabelaANTT:$('freight-antt-table')?.value,modalidade:$('freight-modality')?.value,eixos:axles,CCD:ccd,CC:cc,fonteCoeficientes:$('freight-table-source')?.value,vigenciaCoeficientes:$('freight-valid-from')?.value,valorMercadoria:cargo,grisPercentual:gris,adValoremPercentual:adval,pedagioPorEixoPorPraca:tollAxle,pracas:tollPlaces,baseComercial:base,ICMS:icms,modoICMS:taxIncluded?'por dentro ilustrativo':'sobre subtotal ilustrativo'},{pisoMinimoEstimado:floor,valorGRIS:grisValue,valorAdValorem:advalValue,ICMSEstimado:icmsValue,valePedagioSeparado:toll,composicaoComercial:commercial,totalComPedagio:grand,freteComercialPorTonelada:ratePerTon,ocupacaoCapacidadePercentual:utilization,status,payloadNotice},'O piso segue (distância × CCD) + CC. CCD/CC devem ser copiados da tabela ANTT aplicável, com tipo de carga, modalidade e eixos corretos. Pedágio é separado do piso mínimo. ICMS é apenas uma estimativa configurável.');
  });
  $('freight-coeff-file')?.addEventListener('change',event=>{
    const file=event.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const obj=JSON.parse(String(reader.result));if(typeof obj.CCD!=='number'||typeof obj.CC!=='number')throw new Error('');$('freight-ccd').value=obj.CCD;$('freight-cc').value=obj.CC;if(obj.source)$('freight-table-source').value=obj.source;if(obj.validFrom)$('freight-valid-from').value=obj.validFrom;if(obj.cargoType){const type=$('freight-cargo-type');if([...type.options].some(o=>o.text===obj.cargoType))type.value=obj.cargoType;}if(obj.table&&['A','B','C','D'].includes(String(obj.table)))$('freight-antt-table').value=String(obj.table);if(obj.modality)$('freight-modality').value=obj.modality;$('freight-import-status').textContent='Coeficientes importados. Confira a origem e a vigência antes de calcular.';}catch(_){$('freight-import-status').textContent='JSON inválido. Esperado: {"CCD": 0, "CC": 0, "source": "...", "validFrom": "..."}; classificações de tipo, tabela e modalidade são opcionais.';}event.target.value='';};reader.readAsText(file);});

  // Crossed ABC slotting: movement and occupied volume are classified independently.
  const slotButton=$('slotting-calculate');
  if(slotButton) slotButton.addEventListener('click',()=>{
    const lines=$('slotting-data').value.trim().split(/\n+/).filter(Boolean),a=num('slot-a'),b=num('slot-b');
    if(!lines.length||!(a>0&&b>a&&b<=100)){fail('slotting-error','Insira produtos e limites válidos (A > 0, B > A e até 100%).');return;}
    const products=[];for(let i=0;i<lines.length;i++){const delimiter=lines[i].includes(';')?';':(lines[i].includes('\t')?'\t':',');const v=lines[i].split(delimiter).map(x=>x.trim());const freq=Number((v[1]||'').replace(',','.')),volume=Number((v[2]||'').replace(',','.')),weight=Number((v[3]||'0').replace(',','.'));if(v.length<3||!v[0]||![freq,volume,weight].every(Number.isFinite)||freq<0||volume<0||weight<0){fail('slotting-error',`Linha ${i+1} inválida. Formato: SKU;movimentações/ano;volume ocupado m³;peso kg opcional.`);return;}products.push({sku:v[0],freq,volume,weight});}
    if(new Set(products.map(p=>p.sku)).size!==products.length){fail('slotting-error','Cada SKU deve ser único para que as duas classificações possam ser cruzadas.');return;}
    if(products.reduce((s,p)=>s+p.freq,0)<=0||products.reduce((s,p)=>s+p.volume,0)<=0){fail('slotting-error','A soma das movimentações e a soma do volume ocupado precisam ser maiores que zero.');return;}
    const classify=(key)=>{const total=products.reduce((s,p)=>s+p[key],0);const sorted=[...products].sort((x,y)=>y[key]-x[key]);let cum=0;const map=new Map();sorted.forEach(p=>{const prior=cum;cum+=total?p[key]/total*100:0;map.set(p.sku,prior<a?'A':prior<b?'B':'C');});return map;};
    const f=classify('freq'),v=classify('volume');const priority={'AA':1,'AB':2,'BA':3,'AC':4,'BB':5,'CA':6,'BC':7,'CB':8,'CC':9};
    const advice=(x,y)=>{if(x==='A'&&y==='A')return 'Zona premium próxima à expedição, sujeita a peso e segurança';if(x==='A')return 'Próximo à separação, com espaço dimensionado';if(y==='A')return 'Endereço de grande capacidade e acesso compatível';if(x==='B'||y==='B')return 'Zona intermediária';return 'Zona secundária, respeitando restrições e reposição';};
    const result=products.map(p=>({...p,fa:f.get(p.sku),va:v.get(p.sku)})).sort((x,y)=>(priority[x.fa+x.va]||10)-(priority[y.fa+y.va]||10));
    show('slotting-result',`<div class="callout">A classificação cruza frequência de movimentação e volume ocupado. As recomendações são pontos de partida; confirme ergonomia, compatibilidade, segurança, peso, empilhamento e distância real do percurso.</div><div class="table-scroll"><table class="data-table"><thead><tr><th>SKU</th><th>Giro</th><th>Ocupação</th><th>Classe cruzada</th><th>Recomendação</th></tr></thead><tbody>${result.map(p=>`<tr><td>${esc(p.sku)}</td><td>${p.fa}</td><td>${p.va}</td><td><b>${p.fa}${p.va}</b></td><td>${esc(advice(p.fa,p.va))}</td></tr>`).join('')}</tbody></table></div>`);
    saveAndReport('slotting','Slotting e Curva ABC cruzada',{limiteA:a,limiteB:b,produtos:products.length},{classificacao:result.map(p=>({sku:p.sku,classeGiro:p.fa,classeVolume:p.va,recomendacao:advice(p.fa,p.va)}))},'ABC cruzada por movimentações anuais e volume ocupado informado. Recomendações não substituem análise de segurança e layout.');
  });
})();
