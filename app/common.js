// 목록 화면과 여행 화면이 함께 쓰는 코드
const APP=new URL('.',document.currentScript.src).href;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NAVY='#1b2f45',CO='#e8593b';
const region=new Intl.DisplayNames('ko',{type:'region'}),country=c=>region.of(c.toUpperCase());
const CREDIT='<div class="credit">© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · <a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a></div>';
const CJK_FONT="TripMap,'Apple SD Gothic Neo','Malgun Gothic',sans-serif";
const getJSON=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u+' '+r.status);return r.json()});
// 지도 조각을 폴더에 담아 둔 여행(packed)은 그 파일을, 나머지는 OpenFreeMap을 씀
async function mapStyle(packed){const s=await getJSON(APP+'style.json');if(!packed)s.sources.openmaptiles={type:'vector',url:'https://tiles.openfreemap.org/planet'};return s}
const chunks={};let tindex=null;
const getIndex=()=>tindex||(tindex=fetch('tindex.json').then(r=>r.json()));
const b64=t=>{const s=atob(t.trim()),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u};
const getChunk=k=>chunks[k]||(chunks[k]=fetch('t/'+k+'.txt').then(r=>{if(!r.ok)throw 0;return r.text()}).then(t=>new Response(new Blob([b64(t)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()));
let pending=0;const busy=d=>{pending+=d;const l=$('load');if(l)l.hidden=pending<=0};
maplibregl.addProtocol('pack',async(p)=>{
  const path=p.url.slice(7);busy(1);
  try{
    if(path.startsWith('t/')){const ix=await getIndex(),e=ix[path.slice(2)];if(!e)throw Object.assign(new Error('no tile'),{status:404});const b=await getChunk(e[0]);return{data:b.slice(e[1],e[1]+e[2])}}
    if(path.startsWith('g/')){const[,fs,rg]=path.split('/');const f=decodeURIComponent(fs).split(',')[0].trim().toLowerCase().replace(/ /g,'-');const r=await fetch(APP+'g/'+f+'-'+rg+'.txt');return{data:r.ok?b64(await r.text()).buffer:new ArrayBuffer(0)}}
    return{data:new ArrayBuffer(0)}
  }finally{busy(-1)}
});
const curve=(a,b,bend)=>{const pts=[];for(let i=0;i<=24;i++){const t=i/24,mx=(a[0]+b[0])/2-(b[1]-a[1])*bend,my=(a[1]+b[1])/2+(b[0]-a[0])*bend;pts.push([(1-t)**2*a[0]+2*(1-t)*t*mx+t*t*b[0],(1-t)**2*a[1]+2*(1-t)*t*my+t*t*b[1]])}return pts};
