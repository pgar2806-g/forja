/* Forja · microtransiciones (24 dic): mantener para borrar y pestaña inferior que se estira */
const MT={rm:matchMedia('(prefers-reduced-motion: reduce)').matches,lite:()=>document.documentElement.classList.contains('lite')||document.body.classList.contains('lite'),pt:null};
addEventListener('pointerdown',e=>{MT.pt={x:e.clientX,y:e.clientY,t:performance.now()}},{capture:true,passive:true});
/* 2. Mantener para borrar: <button class="mt-hold" data-hold="accion" data-ms="1100">. Si sueltas antes, se vacía y no pasa nada. */
MT.hold=(sel,run,hint)=>{let cur=null,tm=0,t0=0;
 const ms=el=>+(el.dataset.ms||1100);
 const start=el=>{if(cur)stop(true);cur=el;t0=performance.now();el.style.setProperty('--mt-ms',ms(el)+'ms');el.classList.add('holding');
  tm=setTimeout(()=>{const e=cur;cur=null;e.classList.remove('holding');e.classList.add('ok');setTimeout(()=>e.classList.remove('ok'),320);try{navigator.vibrate&&navigator.vibrate(18)}catch(_){}run(e)},ms(el))};
 const stop=quiet=>{if(!cur)return;clearTimeout(tm);const el=cur;cur=null;el.classList.remove('holding');if(!quiet&&performance.now()-t0<300&&hint)hint(el)};
 const t=e=>e.target&&e.target.closest?e.target.closest(sel):null;
 document.addEventListener('pointerdown',e=>{const el=t(e);if(el&&e.button<1)start(el)});
 document.addEventListener('pointerup',()=>stop());document.addEventListener('pointercancel',()=>stop(true));
 document.addEventListener('pointerout',e=>{if(cur&&e.target===cur&&!cur.contains(e.relatedTarget))stop(true)});
 document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){const el=t(e);if(el){e.preventDefault();start(el)}}});
 document.addEventListener('keyup',e=>{if(e.key==='Enter'||e.key===' ')stop(true)});
 document.addEventListener('contextmenu',e=>{if(t(e))e.preventDefault()});
 document.addEventListener('click',e=>{if(t(e)){e.preventDefault();e.stopPropagation()}},true)};
/* 4. Pestaña deslizante: primero sale el borde de delante y el de atrás lo alcanza. */
MT.slide=(ind,from,to,axis)=>{const P=axis==='y'?'top':'left',S=axis==='y'?'height':'width';ind.style[P]=to.p+'px';ind.style[S]=to.s+'px';
 if(!from||MT.rm||(Math.abs(from.p-to.p)<1&&Math.abs(from.s-to.s)<1)||!ind.animate)return;
 const fwd=to.p>from.p,mid=fwd?{p:from.p,s:to.p+to.s-from.p}:{p:to.p,s:from.p+from.s-to.p};
 const k=(v)=>({[P]:v.p+'px',[S]:v.s+'px'});
 ind.animate([{...k(from),easing:'cubic-bezier(.4,0,.6,1)'},{...k(mid),offset:.42,easing:'cubic-bezier(.2,.9,.3,1.12)'},k(to)],{duration:MT.lite()?240:460})};
MT.tabsMem={};
MT.tabs=(box,key,o={})=>{if(!box)return;const on=box.querySelector(o.on||'button.on');box.classList.add('mt-t');let i=box.querySelector(':scope>.mt-ti');
 if(!on){if(i)i.style.opacity=0;return}
 if(!i){i=document.createElement('i');i.className='mt-ti';box.prepend(i)}i.style.opacity='';
 const w=o.w||on.offsetWidth,to={p:on.offsetLeft+(on.offsetWidth-w)/2,s:w};
 MT.slide(i,MT.tabsMem[key],to);MT.tabsMem[key]=to};

MT.hold('[data-hold]',el=>{window.MT_RUN&&window.MT_RUN(el)},()=>{window.MT_TOAST&&window.MT_TOAST('Mantén presionado para borrar')});
(()=>{const t=document.getElementById('tabs');if(!t)return;const go=()=>MT.tabs(t,'brio',{w:28});
 t.querySelectorAll('button').forEach(b=>new MutationObserver(go).observe(b,{attributes:true,attributeFilter:['class']}));
 go();addEventListener('resize',()=>{MT.tabsMem.brio=null;go()})})();
