
(() => {
  const $=s=>document.querySelector(s);
  const det=$('#det'), logEl=$('#log'), tickets=$('#tickets'), execBox=$('#exec'), viewSel=$('#view');
  const priceEl=$('#price'), atrEl=$('#atr'), postureSel=$('#posture'), analyzeBtn=$('#analyzeBtn'), state=$('#state');
  const log = m => { logEl.textContent += m + "\n"; logEl.scrollTop = logEl.scrollHeight; };
  const vary = (val, pct)=> val*(1+pct*(Math.random()*2-1));

  function aggregate(px, atr){
    const anchor = isFinite(px)?px:3335.69;
    const A = isFinite(atr)?atr:14.0;
    // Default bias neutral-to-short if nothing provided; you can flip by posture.
    const db = 'SHORT';
    const score = 60, P = 40;
    return {anchor, atr:A, db, score, P};
  }
  function decideDir(dayBias, mode){
    if(mode==='breakout'||mode==='continuation') return dayBias;
    if(mode==='reversion') return dayBias==='LONG'?'SHORT':'LONG';
    return dayBias;
  }
  function mkTicket(anchor,atr,dayBias,posture,range,label,mode,baseScore,baseP){
    const dir = decideDir(dayBias, mode);
    const mult= posture==='aggr'?1.25: posture==='safe'?0.8:1.0;
    const a=(atr||10)*mult;
    const score = Math.max(30, Math.min(95, Math.round(baseScore + (mode==='breakout'?+6:mode==='reversion'?-4:0))));
    const P = Math.max(10, Math.min(90, Math.round(baseP + (mode==='breakout'?+5:mode==='reversion'?-3:0))));
    let base = anchor + (dir==='LONG'? +0.06 : -0.06);
    base = vary(base, 0.0006);
    const band = Math.max(0.02, Math.min(0.30, (atr||10)*0.038*mult));
    const entryA=(base-band).toFixed(2), entryB=(base+band).toFixed(2);
    const side= dir==='LONG'?'BUY':'SELL';
    const k1 = mode==='reversion'?0.55:0.8, k2=mode==='reversion'?1.1:1.55, k3=mode==='reversion'?1.6:2.1, ks=mode==='breakout'?1.0:0.85;
    const tp1=(dir==='LONG'? base+k1*a : base-k1*a).toFixed(2);
    const tp2=(dir==='LONG'? base+k2*a : base-k2*a).toFixed(2);
    const tp3=(dir==='LONG'? base+k3*a : base-k3*a).toFixed(2);
    const sl =(dir==='LONG'? base-ks*a : base+ks*a).toFixed(2);
    return {range,label,dir,side,entry:`${entryA} – ${entryB}`,tp1,tp2,tp3,sl,score,P,mode};
  }
  function execTimes(range, mode){
    const [a,b]=range.split('–').map(x=>x.trim());
    const toMin=t=>{const [H,M]=t.split(':').map(Number); return H*60+M;};
    const s=toMin(a), e=toMin(b);
    const times=[];
    if(mode==='breakout'){ times.push(s+5, s+20); }
    else if(mode==='continuation'){ times.push(Math.round((s+e)/2)); }
    else { times.push(e-10); }
    const toHHMM=m=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
    return times.map(toHHMM);
  }
  function render(agg){
    det.innerHTML='<tr><th>From</th><th>Anchor</th><th>ATR</th><th>Bias</th><th>Score</th></tr>' +
      `<tr><td><span class="badge">Manual</span></td><td>${agg.anchor.toFixed(2)}</td><td>${agg.atr.toFixed(2)}</td><td>${agg.db}</td><td>${agg.score}</td></tr>`;
    const posture=postureSel.value;
    const schedule=[
      ['00:00–02:00','Asia Early','continuation'],
      ['02:00–04:00','Asia Mid','continuation'],
      ['04:00–06:00','Asia Late','continuation'],
      ['06:00–08:00','Pre‑London','reversion'],
      ['08:00–10:00','London Open','breakout'],
      ['10:00–12:00','London Mid','continuation'],
      ['12:00–13:00','EU Lunch','reversion'],
      ['13:00–15:00','US Pre‑data','continuation'],
      ['15:00–16:00','US Data','breakout'],
      ['16:00–17:00','London Close','reversion'],
      ['17:00–19:00','US Mid','continuation'],
      ['19:00–21:00','US Late','continuation'],
      ['21:00–23:00','Asia Pre‑open','reversion'],
      ['23:00–00:00','Roll','reversion']
    ];
    const wantExec = (viewSel.value==='exec');
    execBox.classList.toggle('hidden', !wantExec);
    tickets.classList.toggle('hidden', wantExec);
    if(!wantExec){
      tickets.innerHTML='';
      for(const [range,label,mode] of schedule){
        const t=mkTicket(agg.anchor, agg.atr, agg.db, posture, range, label, mode, agg.score, agg.P);
        const el=document.createElement('div'); el.className='card';
        el.innerHTML = `
          <div class="row">
            <div class="time">${t.range} → <span class="dir ${t.dir==='LONG'?'long':'short'}">${t.dir}</span></div>
            <div class="pill">${t.label} • Score ${t.score} • P≈${t.P}%</div>
          </div>
          <div class="order ${t.side==='BUY'?'buy':'sell'}">${t.side}</div>
          <div class="entry">Entry: ${t.entry}</div>
          <div class="tp">TP1: ${t.tp1} • TP2: ${t.tp2} • TP3: ${t.tp3}</div>
          <div class="stop">Stop: ${t.sl}</div>
        `;
        tickets.appendChild(el);
      }
    } else {
      execBox.innerHTML='<table><thead><tr><th class="t">Time</th><th>Window</th><th>Action</th><th>Entry</th><th>Targets</th><th>Stop</th></tr></thead><tbody id="tbody"></tbody></table>';
      const tb=document.getElementById('tbody'); let rowsOut='';
      for(const [range,label,mode] of schedule){
        const t=mkTicket(agg.anchor, agg.atr, agg.db, posture, range, label, mode, agg.score, agg.P);
        for(const time of execTimes(range, mode)){
          rowsOut += `<tr>
            <td class="t">${time}</td>
            <td class="lab">${label}</td>
            <td class="act ${t.side==='BUY'?'buy':'sell'}">${t.side}</td>
            <td class="lvl">${t.entry}</td>
            <td class="tp">TP1 ${t.tp1} • TP2 ${t.tp2} • TP3 ${t.tp3}</td>
            <td class="sl">SL ${t.sl}</td>
          </tr>`;
        }
      }
      tb.innerHTML=rowsOut;
    }
  }
  function run(){
    try{
      const px = parseFloat(priceEl.value||'3335.69');
      const atr = parseFloat(atrEl.value||'14.0');
      const agg = aggregate(px, atr);
      render(agg);
      state.textContent='Done';
      log('Schedule built from manual Price/ATR (offline mode).');
    }catch(e){ state.textContent='Error'; log('Error '+(e?.message||e)); }
  }
  analyzeBtn.addEventListener('click', run);
  viewSel.addEventListener('change', run);
  // First paint
  run();
  // PWA
  if('serviceWorker' in navigator){
    window.addEventListener('load', ()=>navigator.serviceWorker.register('./sw.js'));
  }
})();
