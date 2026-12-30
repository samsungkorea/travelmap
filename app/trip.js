// 여행 한 개를 보여주는 화면. 같은 폴더의 trip.json(일정)과 routes.json(길)을 읽음
(async()=>{
const T=await getJSON('trip.json');
document.body.insertAdjacentHTML('afterbegin',`<div class="app">
  <header>
    <div class="title-row">
      <a class="back" href="../" aria-label="여행 목록"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4.5 7 10l5.5 5.5"/></svg></a>
      <h1>${esc(T.title)}<span class="brand-sub">${esc(T.dates)}</span></h1>
      <div class="mode" role="group" aria-label="보기"><span class="mode-pill" id="pill" aria-hidden="true"></span><button data-v="all" aria-pressed="true">전체</button><button data-v="day" aria-pressed="false">날짜별</button></div>
    </div>
    <div class="qnum" id="qnum"></div>
  </header>

  <div class="map-cell">
    <div class="map-wrap">
      <span class="tick tl"></span><span class="tick tr"></span><span class="tick bl"></span><span class="tick br"></span>
      <div class="map-box">
        <div id="map" role="region" aria-label="여행 지도"></div>${CREDIT}
        <div class="zoomctl"><button id="zFull" aria-label="전체화면"><svg viewBox="0 0 14 14" aria-hidden="true"><path class="out" d="M5 2H2v3M9 2h3v3M5 12H2V9M9 12h3V9"/><path class="in" d="M2 5h3V2M12 5H9V2M2 9h3v3M12 9H9v3"/></svg></button></div>
        <div class="load" id="load">불러오는 중…</div>
      </div>
    </div>
  </div>

  <section class="panel">
    <div class="score"><div class="score-num" id="scoreNum"></div><div class="bar" aria-hidden="true"><i id="barFill"></i></div></div>
    <div class="dayline" id="dayline" aria-live="polite"></div>
    <ol class="history" id="st"></ol>
    <div class="hint-line" id="memo"></div>
  </section>

  <footer>
    <div class="left-actions"><button class="link" id="prev">← 이전</button><button class="link" id="next">다음 →</button></div>
    <button class="scope" id="scopeBtn" aria-haspopup="dialog"><span class="txt" id="scopeTxt"></span><span class="caret"></span></button>
    <div class="right-actions"><a class="link" id="gm" target="_blank" rel="noopener">Google 지도 ↗</a></div>
  </footer>
</div>

<div class="scrim" id="scrim" role="dialog" aria-modal="true" aria-labelledby="shTitle">
  <div class="sheet">
    <div class="sheet-head"><h2 id="shTitle">날짜 고르기</h2><button class="x" id="shX" aria-label="닫기">×</button></div>
    <div class="sheet-body" id="shBody"></div>
  </div>
</div>`);
const MCOL={walk:NAVY,rail:CO,bus:CO,tram:CO,metro:CO,tour:CO,car:CO,cable:CO,funi:CO,fly:NAVY};
const MN={walk:'도보',rail:'기차',bus:'버스',tram:'트램',metro:'지하철',tour:'투어 차량',car:'택시',cable:'케이블카',funi:'푸니쿨라',fly:'비행기'};
// 비워 둔 값 채우기
const days=T.days.map((d,i)=>({todo:[],note:'',flight:'',...d,n:i+1,s:d.s.map(s=>({t:'',f:'',e:0,...s,g:s.g||[['walk',0,0,'']]}))})),N=days.length;
const mainMode=s=>(s.g.find(x=>x[0]!=='walk')||s.g[0])[0];
let cur=0,lastDay=1;

const C=Object.fromEntries(Object.entries(T.cities).map(([k,c])=>[k,{...c,ll:[c.ll[1],c.ll[0]]}]));
const legsFC={type:'FeatureCollection',features:[]};
let RT={};
const ext=(T.ends||[]).map(e=>{const c=C[e.city].ll,o=e.from||e.to,p=[c[0]+o[0],c[1]+o[1]];return{from:e.from?p:c,to:e.from?c:p,at:p,label:e.label,d:e.day,inb:!!e.from}});
ext.forEach(e=>legsFC.features.push({type:'Feature',properties:{m:'fly',d:e.d,c:MCOL.fly},geometry:{type:'LineString',coordinates:curve(e.from,e.to,.1)}}));
const citiesFC={type:'FeatureCollection',features:Object.entries(C).map(([k,c])=>({type:'Feature',properties:{k,name:c.name,big:c.big?1:0},geometry:{type:'Point',coordinates:c.ll}})).concat(ext.map(e=>({type:'Feature',properties:{k:'',name:e.label,big:0,ext:1},geometry:{type:'Point',coordinates:e.at}})))};
const allBounds=()=>{const b=new maplibregl.LngLatBounds();Object.values(C).forEach(c=>b.extend(c.ll));ext.filter(e=>e.inb).forEach(e=>b.extend(e.at));return b};
const pad=()=>{const w=$('map').clientWidth,s=w<420,p=s?22:Math.round(w*.07);return{top:p+(s?6:14),bottom:p+(s?8:10),left:p,right:p+(s?12:30)}};

const map=new maplibregl.Map({container:'map',style:await mapStyle(T.packed),bounds:allBounds(),fitBoundsOptions:{padding:40},minZoom:T.packed?4:2,maxZoom:17,
  localIdeographFontFamily:CJK_FONT,attributionControl:false});
if(map.style&&map.style.glyphManager)map.style.glyphManager._doesCharSupportLocalGlyph=()=>true;
const fontReady=Promise.race([document.fonts.load('900 24px TripMap','가A1'),new Promise(r=>setTimeout(r,4000))]).catch(()=>{});
map.on('error',e=>{const m=e&&e.error&&e.error.message;if(m!=='no tile')console.warn('map',m)});
let moved=false; // 직접 움직인 화면은 전체화면을 켜고 꺼도 그대로 둠
map.on('movestart',e=>{if(e.originalEvent)moved=true});
new ResizeObserver(()=>map.resize()).observe($('map'));
const cell=document.querySelector('.map-cell'),isFull=()=>cell.classList.contains('full');
function setFull(on){
  if(on===isFull())return;
  cell.classList.toggle('full',on);$('zFull').setAttribute('aria-label',on?'전체화면 끝내기':'전체화면');
  map.resize();if(!moved)drawMap(true);
  try{if(on){const q=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();if(q)q.catch(()=>{})}
    else if(document.fullscreenElement){const q=document.exitFullscreen();if(q)q.catch(()=>{})}}catch(e){}
}
$('zFull').onclick=()=>setFull(!isFull());
let wasFs=false;
document.addEventListener('fullscreenchange',()=>{const fs=!!document.fullscreenElement;if(wasFs&&!fs)setFull(false);wasFs=fs;
  if(fs)setTimeout(()=>{map.resize();if(!moved)drawMap(true)},150)});

const short=s=>s.split(' · ')[0].replace(/ \(.*\)$/,'');
const grp=d=>{const g=[];d.s.forEach((s,i)=>{const k=s.ll.join();let x=g.find(o=>o.k===k);if(!x)g.push(x={k,id:i,s,n:[],e:s.e});x.n.push(i+1)});return g};
// 번호 표시: 한 번 들르면 원, 여러 번이면 알약
const BH=16,BW={};
function badge(n,f){
  f='';const id='b'+n;if(BW[id])return id;
  const Z=4,F=(n.length>1?'700 9.2px':'700 10.5px')+' TripSans,sans-serif',c=document.createElement('canvas'),x=c.getContext('2d');
  x.font=F;const w=n.length>2?Math.ceil(x.measureText(n).width/2+5)*2:BH;
  c.width=w*Z;c.height=BH*Z;x.scale(Z,Z);x.font=F;x.textAlign='center';
  const pill=(i,col)=>{x.beginPath();x.roundRect(i,i,w-2*i,BH-2*i,BH/2-i);x.fillStyle=col;x.fill()};
  if(f==='t'){pill(.6,NAVY);pill(2.6,'#fff')}else{pill(0,'#fff');pill(1.2,NAVY)}
  const m=x.measureText(n);x.fillStyle=f==='t'?NAVY:'#fff';x.fillText(n,w/2,BH/2+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2);
  map.addImage(id,x.getImageData(0,0,c.width,c.height),{pixelRatio:Z});BW[id]=w;return id;
}
const dayFC=d=>({type:'FeatureCollection',features:grp(d).map(o=>({type:'Feature',id:o.id,properties:{b:badge(o.n.join('·'),o.s.f),hw:Math.min(12,Math.ceil((BW[badge(o.n.join('·'),o.s.f)]-BH)/6)),name:short(o.s.k),part:o.e?'e':'d',f:o.s.f},geometry:{type:'Point',coordinates:[o.s.ll[1],o.s.ll[0]]}}))});
const straight=(n,i)=>{const s=days[n-1].s,a=s[i-1].ll,b=s[i].ll;return a.join()===b.join()?[]:[[mainMode(s[i]),[[a[1],a[0]],[b[1],b[0]]]]]};
const legFeat=(n,i)=>(RT[n+'-'+i]||straight(n,i)).map(([m,c])=>({type:'Feature',properties:{m,c:MCOL[m]},geometry:{type:'LineString',coordinates:m==='fly'?curve(c[0],c[1],.18):c}}));
const dayLine=d=>({type:'FeatureCollection',features:d.s.flatMap((s,i)=>i?legFeat(d.n,i):[])});
let shown=null;
function spread(){
  if(!ready||!cur)return;const g=shown||(shown=grp(days[cur-1])),p=g.map(o=>{const q=map.project([o.s.ll[1],o.s.ll[0]]);return{x:q.x,y:q.y,ox:q.x,oy:q.y,h:(BW[badge(o.n.join('·'),o.s.f)]-BH)/2}});
  for(let k=0;k<80;k++){let mv=false;for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){
    const a=p[i],b=p[j],dx=b.x-a.x,ex=Math.sign(dx)*Math.max(0,Math.abs(dx)-a.h-b.h),ey=b.y-a.y,d=Math.hypot(ex,ey),need=BH+1.5;
    if(d<need){const ux=d<.01?0:ex/d,uy=d<.01?1:ey/d,m=(need-d)/2+.1;a.x-=ux*m;a.y-=uy*m;b.x+=ux*m;b.y+=uy*m;mv=true}}if(!mv)break}
  const lead=[];const fc=dayFC(days[cur-1]);fc.features.forEach((f,i)=>{const q=p[i];if(Math.hypot(q.x-q.ox,q.y-q.oy)>1){const l=map.unproject([q.x,q.y]),t=f.geometry.coordinates;f.geometry.coordinates=[l.lng,l.lat];if(Math.hypot(q.x-q.ox,q.y-q.oy)>7)lead.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[t,[l.lng,l.lat]]}})}});
  map.getSource('stops').setData(fc);map.getSource('lead').setData({type:'FeatureCollection',features:lead});
}
const empty={type:'FeatureCollection',features:[]};
let ready=false,hlId=-1;
map.on('load',async()=>{
  // 13단계 건물 타일을 한 단계 넓은 화면(11~13)에서도 씀
  if(T.packed){
  map.addSource('bld',{type:'vector',tiles:['pack://t/b{z}/{x}/{y}'],minzoom:13,maxzoom:13});map.getSource('bld').tileSize=128;
  map.addLayer({id:'building-far',type:'fill',source:'bld','source-layer':'building',minzoom:11.3,maxzoom:14.1,paint:{'fill-opacity':['step',['zoom'],1,13,0],'fill-color':['interpolate',['linear'],['zoom'],11.3,'#d8dee1',12.8,'#c2cbd0'],'fill-antialias':true}},'road-local');
  }
  await fontReady;
  map.addSource('legs',{type:'geojson',data:legsFC});map.addSource('cities',{type:'geojson',data:citiesFC});
  map.addSource('stops',{type:'geojson',data:empty});map.addSource('lead',{type:'geojson',data:empty});
  {const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');f(x);return x.getImageData(0,0,w,h)};
  map.addImage('chev',cv(20,20,x=>{x.strokeStyle='#fff';x.lineWidth=2.6;x.lineCap=x.lineJoin='round';x.beginPath();x.moveTo(8,6);x.lineTo(12.5,10);x.lineTo(8,14);x.stroke()}),{pixelRatio:2})}map.addSource('route',{type:'geojson',data:empty,tolerance:.05});
  map.addLayer({id:'legs-casing',type:'line',source:'legs',filter:['!=',['get','m'],'fly'],paint:{'line-color':'#fff','line-width':5.5,'line-opacity':.9},layout:{'line-cap':'round','line-join':'round'}});
  map.addLayer({id:'legs',type:'line',source:'legs',filter:['!=',['get','m'],'fly'],paint:{'line-color':CO,'line-width':3},layout:{'line-cap':'round','line-join':'round'}});
  map.addLayer({id:'legs-fly',type:'line',source:'legs',filter:['==',['get','m'],'fly'],paint:{'line-color':NAVY,'line-width':1.6,'line-dasharray':[2,2.4],'line-opacity':.7}});
  map.addLayer({id:'cities',type:'circle',source:'cities',filter:['!',['has','ext']],paint:{'circle-radius':['case',['==',['get','big'],1],7.5,5],'circle-color':'#fff','circle-stroke-color':NAVY,'circle-stroke-width':2.2}});
  map.addLayer({id:'cities-lab',type:'symbol',source:'cities',layout:{'text-field':['get','name'],'text-font':['Noto Sans Bold'],'text-size':['case',['==',['get','big'],1],16,['has','ext'],12,13.5],'text-offset':[0,1.2],'text-anchor':'top','text-padding':2},paint:{'text-color':'#14202b','text-halo-color':'#fff','text-halo-width':2}});
  map.addLayer({id:'route-casing',type:'line',source:'route',filter:['!=',['get','m'],'fly'],paint:{'line-color':'#fff','line-width':['interpolate',['linear'],['zoom'],8,4,11,5.6,14,7.6,17,11]},layout:{'line-cap':'round','line-join':'round'}});
  map.addLayer({id:'route-ride',type:'line',source:'route',filter:['!',['in',['get','m'],['literal',['walk','fly']]]],paint:{'line-color':CO,'line-width':['interpolate',['linear'],['zoom'],8,2.4,11,3.3,14,4.6,17,7.5]},layout:{'line-cap':'round','line-join':'round'}});
  map.addLayer({id:'route',type:'line',source:'route',filter:['==',['get','m'],'walk'],paint:{'line-color':NAVY,'line-width':['interpolate',['linear'],['zoom'],8,1.7,11,2.6,14,3.9,17,6.5]},layout:{'line-cap':'round','line-join':'round'}});
  map.addLayer({id:'route-dir',type:'symbol',source:'route',minzoom:12.5,filter:['!=',['get','m'],'fly'],layout:{'symbol-placement':'line','symbol-spacing':115,'icon-image':'chev','icon-size':['interpolate',['linear'],['zoom'],13,.85,17,1.4],'icon-allow-overlap':true,'icon-ignore-placement':true}});
  map.addLayer({id:'lead',type:'line',source:'lead',paint:{'line-color':NAVY,'line-width':1.2,'line-opacity':.55}});
  map.addLayer({id:'route-fly',type:'line',source:'route',filter:['==',['get','m'],'fly'],paint:{'line-color':NAVY,'line-width':1.6,'line-dasharray':[2,2.4],'line-opacity':.7}});
  map.addLayer({id:'stops-lab',type:'symbol',source:'stops',layout:{'text-field':['get','name'],'text-font':['Noto Sans Bold'],'text-size':13,'text-variable-anchor-offset':['match',['get','hw'],1,['literal',['left',[1.15,0],'right',[-1.15,0],'top',[0,.75],'bottom',[0,-.75]]],2,['literal',['left',[1.38,0],'right',[-1.38,0],'top',[0,.75],'bottom',[0,-.75]]],3,['literal',['left',[1.62,0],'right',[-1.62,0],'top',[0,.75],'bottom',[0,-.75]]],4,['literal',['left',[1.85,0],'right',[-1.85,0],'top',[0,.75],'bottom',[0,-.75]]],5,['literal',['left',[2.08,0],'right',[-2.08,0],'top',[0,.75],'bottom',[0,-.75]]],6,['literal',['left',[2.31,0],'right',[-2.31,0],'top',[0,.75],'bottom',[0,-.75]]],7,['literal',['left',[2.54,0],'right',[-2.54,0],'top',[0,.75],'bottom',[0,-.75]]],8,['literal',['left',[2.77,0],'right',[-2.77,0],'top',[0,.75],'bottom',[0,-.75]]],9,['literal',['left',[3.0,0],'right',[-3.0,0],'top',[0,.75],'bottom',[0,-.75]]],10,['literal',['left',[3.23,0],'right',[-3.23,0],'top',[0,.75],'bottom',[0,-.75]]],11,['literal',['left',[3.46,0],'right',[-3.46,0],'top',[0,.75],'bottom',[0,-.75]]],12,['literal',['left',[3.69,0],'right',[-3.69,0],'top',[0,.75],'bottom',[0,-.75]]],['literal',['left',[0.92,0],'right',[-0.92,0],'top',[0,.75],'bottom',[0,-.75]]]],'text-justify':'auto','text-padding':3},paint:{'text-color':'#14202b','text-halo-color':'#fff','text-halo-width':2.2}});
  map.addLayer({id:'stops',type:'symbol',source:'stops',layout:{'icon-image':['get','b'],'icon-allow-overlap':true,'icon-padding':1}});
  map.addLayer({id:'stops-hl',type:'symbol',source:'stops',filter:['==',['id'],-1],layout:{'icon-image':['get','b'],'icon-size':1.45,'icon-allow-overlap':true,'icon-ignore-placement':true}});
  map.addLayer({id:'stops-hit',type:'circle',source:'stops',paint:{'circle-radius':14,'circle-opacity':0}});
  map.on('zoomend',spread);
  const pick=e=>{const k=e.features[0].properties.k;if(k&&C[k].day)go(C[k].day)};
  map.on('click','cities',pick);map.on('click','cities-lab',pick);
  ['cities','stops-hit'].forEach(l=>{map.on('mouseenter',l,()=>map.getCanvas().style.cursor='pointer');map.on('mouseleave',l,()=>map.getCanvas().style.cursor='')});
  map.on('mouseenter','stops-hit',e=>hl(e.features[0].id,true));map.on('mouseleave','stops-hit',()=>hl(-1,false));
  map.on('click','stops-hit',e=>{const s=document.querySelector(`#st li[data-i="${e.features[0].id}"]`);if(s)s.scrollIntoView({block:'nearest',behavior:'smooth'})});
  $('load').hidden=pending<=0;ready=true;map.getSource('legs').setData(legsFC);drawMap(true);
});
getJSON('routes.json').catch(()=>({})).then(j=>{RT=j;days.forEach(d=>d.s.forEach((_,i)=>{const n=d.n;if(!i||i>((T.overviewUntil||{})[n]??Infinity))return;legsFC.features.push(...legFeat(n,i).filter(f=>{const c=f.geometry.coordinates,a=c[0],b=c[c.length-1];return ['rail','bus','tour','fly'].includes(f.properties.m)&&Math.hypot(a[0]-b[0],a[1]-b[1])>.07}))}));if(ready){map.getSource('legs').setData(legsFC);if(cur)map.getSource('route').setData(dayLine(days[cur-1]))}});
function hl(i,on){if(hlId>=0&&ready)map.setFilter('stops-hl',['==',['id'],-1]);document.querySelectorAll('#st li.on').forEach(x=>x.classList.remove('on'));hlId=-1;
  if(on&&i>=0){hlId=cur?(grp(days[cur-1]).find(o=>o.n.includes(+i+1))||{id:+i}).id:+i;if(ready)map.setFilter('stops-hl',['==',['id'],hlId]);const s=document.querySelector(`#st li[data-i="${i}"]`);if(s)s.classList.add('on')}}

function gurl(pts){const ll=pts.map(p=>p[1]+','+p[0]),wp=ll.slice(1,-1).slice(0,9);return'https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(ll[0])+'&destination='+encodeURIComponent(ll[ll.length-1])+(wp.length?'&waypoints='+encodeURIComponent(wp.join('|')):'')}
function setMode(){const v=cur===0?'all':'day';document.querySelectorAll('.mode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));
  const on=document.querySelector(`.mode button[data-v="${v}"]`),pill=$('pill');pill.style.left=on.offsetLeft+'px';pill.style.width=on.offsetWidth+'px'}
function drawUI(){
  setMode();$('prev').disabled=cur===0;$('next').disabled=cur===N;
  $('qnum').innerHTML=cur?`#${cur}<small>/ ${N}</small>`:'&nbsp;';
  $('barFill').style.width=(cur/N*100)+'%';
  if(cur===0){
    $('scoreNum').textContent='Route';$('scopeTxt').textContent='전체 경로';
    $('gm').href=gurl((T.route||Object.keys(C)).map(k=>C[k].ll));
    $('dayline').innerHTML='<span>'+T.countries.map(country).join(' · ')+'</span>';
    $('st').innerHTML=days.map(d=>`<li data-day="${d.n}"><span class="n">${d.n}</span><span class="g">${esc(d.city)}</span><span class="sub">${d.date} ${d.wd}</span></li>`).join('');
    $('memo').innerHTML='<div class="legend"><span><i style="border-top-style:dashed;border-color:var(--ink)"></i>항공</span><span><i style="border-color:#e8593b"></i>기차 · 버스 · 차량</span></div>';
    return}
  const d=days[cur-1];
  $('scoreNum').textContent=`${d.date} ${d.wd}`;$('scopeTxt').textContent=`Day ${d.n} · ${d.city}`;
  $('gm').href=gurl(d.s.map(s=>[s.ll[1],s.ll[0]]));
  $('dayline').innerHTML=`<b>${esc(d.city)}</b><span>${country(d.cc)}</span>${d.flight?`<span>${esc(d.flight)}</span>`:''}`;
  const TM={walk:'walking',car:'driving',tour:'driving'};
  const xr=i=>(d.x||[]).filter(x=>x.i===i).map(x=>`<li class="ev"><span class="tm">${esc(x.t)}</span><span class="dot"></span><span class="et">${esc(x.s)}</span><span class="sub">${esc(x.c)}</span></li>`).join('');
  $('st').innerHTML=d.s.map((s,i)=>{
    let leg=xr(i);
    if(i){const a=d.s[i-1],g=s.g,main=g.find(x=>x[0]!=='walk')||g[0],w=g.length===1&&main[0]==='walk';
      const tx=w?!main[1]?'이동':`도보 ${main[1]}분 · ${main[2]<1?Math.round(main[2]*1000)+'m':main[2].toFixed(1)+'km'}`:g.map(x=>x[0]==='walk'?(x[1]>1?`도보 ${x[1]}분`:''):MN[x[0]]+(x[3]&&x[3].length<7?' '+x[3]:'')).filter(Boolean).join(' → ');
      const url='https://www.google.com/maps/dir/?api=1&origin='+encodeURIComponent(a.ll.join())+'&destination='+encodeURIComponent(s.ll.join())+'&travelmode='+(TM[main[0]]||'transit');
      leg+=`<li class="leg" data-leg="${i}" style="--c:${main[0]==='fly'||main[0]==='walk'?'var(--ink)':CO}"><span>${esc(tx)}${s.q?' (수단 추정)':''}</span>${main[0]==='fly'?'':`<a href="${esc(url)}" target="_blank" rel="noopener" aria-label="이 구간 Google 지도 길찾기">↗</a>`}</li>`}
    const cls=(s.f==='t'?'t':s.e?'e':'d')+(s.f==='a'?' a':'');
    return leg+`<li data-i="${i}" tabindex="0"><span class="tm">${esc(s.t)}</span><span class="mark ${cls}">${i+1}</span><span class="g">${esc(s.k)}${s.l?` <span class="loc">(${esc(s.l)})</span>`:''}${s.n?`<span class="nt">${esc(s.n)}</span>`:''}</span>${s.f==='a'?'<span class="sub">위치 추정</span>':''}</li>`}).join('')+xr(d.s.length);
  $('st').scrollTop=0;
  $('memo').innerHTML=(d.todo.length?d.todo.map(t=>`<div>${esc(t[0])} <b>${esc(t[1])}</b></div>`).join(''):'')+(d.note?`<div>${esc(d.note)}</div>`:'')+`<div class="legend day"><span><i style="border-color:var(--ink)"></i>걷는 길</span><span><i style="border-color:${CO}"></i>타는 길</span></div>`;
}
function setLegs(d){const g=d==null?['literal',true]:['literal',false];
  map.setFilter('legs',['all',['!=',['get','m'],'fly'],g]);map.setFilter('legs-casing',['all',['!=',['get','m'],'fly'],g]);map.setFilter('legs-fly',['all',['==',['get','m'],'fly'],g])}
function drawMap(instant){
  if(!ready)return;moved=false;hl(-1,false);
  const opts={padding:pad(),duration:instant?0:1100,maxZoom:16};
  if(cur===0){map.getSource('lead').setData(empty);map.getSource('stops').setData(empty);map.getSource('route').setData(empty);setLegs(null);
    ['cities','cities-lab'].forEach(l=>map.setLayoutProperty(l,'visibility','visible'));map.fitBounds(allBounds(),opts);return}
  const d=days[cur-1];shown=null;map.getSource('lead').setData(empty);map.getSource('stops').setData(dayFC(d));map.getSource('route').setData(dayLine(d));map.once('moveend',spread);setLegs(cur);
  ['cities','cities-lab'].forEach(l=>map.setLayoutProperty(l,'visibility','none'));
  const b=new maplibregl.LngLatBounds();d.s.forEach((s,i)=>{if(!(d.skip||[]).includes(i))b.extend([s.ll[1],s.ll[0]])});map.fitBounds(b,opts);
}
function go(n){n=Math.max(0,Math.min(N,n));if(n===cur)return;cur=n;if(n)lastDay=n;try{history.replaceState(null,'',n?'#day-'+n:'#all')}catch(e){}drawUI();drawMap(false)}

// 날짜 고르기 시트
function openSheet(){
  const groups=[];days.forEach(d=>{const g=groups[groups.length-1];if(g&&g.cc===d.cc)g.d.push(d);else groups.push({cc:d.cc,d:[d]})});
  $('shBody').innerHTML=`<div class="group"><div class="chips"><button class="chip" data-n="0" aria-pressed="${cur===0}">전체 경로<span>${esc(T.dates)}</span></button></div></div>`+
    groups.map(g=>`<div class="group"><h3>${country(g.cc)}</h3><div class="chips">${g.d.map(d=>`<button class="chip" data-n="${d.n}" aria-pressed="${d.n===cur}">${esc(d.city)}<span>${d.date} ${d.wd}</span></button>`).join('')}</div></div>`).join('');
  $('scrim').classList.add('open');setTimeout(()=>{const c=$('shBody').querySelector('[aria-pressed=true]');if(c)c.focus()},50)}
const closeSheet=()=>$('scrim').classList.remove('open');
$('scopeBtn').onclick=openSheet;$('shX').onclick=closeSheet;
$('scrim').addEventListener('click',e=>{if(e.target===$('scrim'))closeSheet();const c=e.target.closest('.chip');if(c){go(+c.dataset.n);closeSheet()}});

document.querySelector('.mode').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;go(b.dataset.v==='all'?0:(cur||lastDay))});
$('prev').onclick=()=>go(cur-1);$('next').onclick=()=>go(cur+1);
$('st').addEventListener('click',e=>{const s=e.target.closest('li');if(!s)return;if(s.dataset.day)return go(+s.dataset.day);if(s.dataset.leg){if(e.target.closest('a'))return;const b=new maplibregl.LngLatBounds();legFeat(cur,s.dataset.leg).forEach(f=>f.geometry.coordinates.forEach(c=>b.extend(c)));if(!b.isEmpty()){moved=true;map.fitBounds(b,{padding:pad(),duration:900,maxZoom:16.5})}return}if(s.dataset.i==null)return;const st=days[cur-1].s[+s.dataset.i];moved=true;map.flyTo({center:[st.ll[1],st.ll[0]],zoom:Math.max(map.getZoom(),15),duration:900});hl(s.dataset.i,true)});
$('st').addEventListener('mouseover',e=>{const s=e.target.closest('li[data-i]');if(s)hl(s.dataset.i,true)});
$('st').addEventListener('mouseleave',()=>hl(-1,false));
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if($('scrim').classList.contains('open'))closeSheet();else setFull(false);return}if($('scrim').classList.contains('open'))return;if(e.key==='ArrowLeft')go(cur-1);if(e.key==='ArrowRight')go(cur+1)});
const fromHash=()=>{const m=/^#day-(\d+)$/.exec(location.hash);return m?Math.min(N,+m[1]):0};
window.addEventListener('hashchange',()=>{const n=fromHash();if(n!==cur)go(n)});
window.addEventListener('resize',setMode);
cur=fromHash();if(cur)lastDay=cur;drawUI();
document.fonts&&document.fonts.ready.then(setMode);
})();
