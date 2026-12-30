// 여행 목록. trips.json에 적힌 폴더마다 trip.json을 읽어 지도와 목록에 넣음
(async()=>{
document.querySelector('.map-box').insertAdjacentHTML('beforeend',CREDIT);
const ids=await getJSON('trips.json');
const trips=(await Promise.all(ids.map(id=>getJSON(id+'/trip.json').then(t=>({...t,id}),e=>{console.warn(e);return null})))).filter(Boolean).sort((a,b)=>b.start.localeCompare(a.start));
$('trips').innerHTML=trips.map((t,i)=>`<li style="animation-delay:${Math.min(i,8)*50}ms"><a href="${esc(t.id)}/" data-i="${i}"><b>${esc(t.name)}</b><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4.5 5.5 5.5-5.5 5.5"/></svg><span>${t.start.slice(0,4)}년 ${esc(t.dates)} · ${t.days.length}일</span><span>${t.countries.map(country).join(' · ')}</span></a></li>`).join('');

const pt=c=>[c.ll[1],c.ll[0]],fc=f=>({type:'FeatureCollection',features:f}),bounds=new maplibregl.LngLatBounds();
const lines=[],dots=[];
trips.forEach((t,i)=>{
  const route=t.route||Object.keys(t.cities);
  Object.values(t.cities).forEach(c=>bounds.extend(pt(c)));
  lines.push({type:'Feature',properties:{i},geometry:{type:'LineString',coordinates:route.slice(1).flatMap((k,j)=>curve(pt(t.cities[route[j]]),pt(t.cities[k]),.14))}});
  route.forEach(k=>{const c=t.cities[k];dots.push({type:'Feature',properties:{i,name:c.name,big:c.big?1:0},geometry:{type:'Point',coordinates:pt(c)}})});
});
const pad=()=>Math.round($('map').clientWidth*.13),view=()=>({padding:pad(),maxZoom:9});
const map=new maplibregl.Map({container:'map',style:await mapStyle(false),minZoom:1,maxZoom:12,localIdeographFontFamily:CJK_FONT,attributionControl:false,...(trips.length?{bounds,fitBoundsOptions:view()}:{center:[127,37],zoom:3})});
if(map.style&&map.style.glyphManager)map.style.glyphManager._doesCharSupportLocalGlyph=()=>true;
let moved=false;map.on('movestart',e=>{if(e.originalEvent)moved=true});
new ResizeObserver(()=>{map.resize();if(!moved&&trips.length)map.fitBounds(bounds,{...view(),duration:0})}).observe($('map'));
await Promise.all([map.once('load'),Promise.race([document.fonts.load('650 24px TripMap','가A1'),new Promise(r=>setTimeout(r,4000))]).catch(()=>{})]);
map.addSource('lines',{type:'geojson',data:fc(lines)});map.addSource('dots',{type:'geojson',data:fc(dots)});
const round={'line-cap':'round','line-join':'round'};
map.addLayer({id:'lines-casing',type:'line',source:'lines',paint:{'line-color':'#fff','line-width':6},layout:round});
map.addLayer({id:'lines',type:'line',source:'lines',paint:{'line-color':CO,'line-width':3},layout:round});
map.addLayer({id:'dots',type:'circle',source:'dots',paint:{'circle-radius':['case',['==',['get','big'],1],7,4.5],'circle-color':'#fff','circle-stroke-color':NAVY,'circle-stroke-width':2.2}});
map.addLayer({id:'names',type:'symbol',source:'dots',filter:['==',['get','big'],1],layout:{'text-field':['get','name'],'text-font':['Noto Sans Bold'],'text-size':14.5,'text-offset':[0,1.1],'text-anchor':'top'},paint:{'text-color':'#14202b','text-halo-color':'#fff','text-halo-width':2}});
map.addLayer({id:'hit',type:'line',source:'lines',paint:{'line-width':26,'line-opacity':0},layout:round});

// 고른 여행만 또렷하게
const rows=[...document.querySelectorAll('#trips a')];
const focus=i=>{const o=i==null?1:['case',['==',['get','i'],i],1,.25];['lines','lines-casing'].forEach(l=>map.setPaintProperty(l,'line-opacity',o));
  map.setPaintProperty('dots','circle-opacity',o);map.setPaintProperty('dots','circle-stroke-opacity',o);map.setPaintProperty('names','text-opacity',o)};
rows.forEach((a,i)=>{a.onmouseenter=a.onfocus=()=>focus(i);a.onmouseleave=a.onblur=()=>focus(null)});
['hit','dots'].forEach(l=>{map.on('click',l,e=>rows[e.features[0].properties.i].click());
  map.on('mousemove',l,e=>{map.getCanvas().style.cursor='pointer';focus(e.features[0].properties.i)});
  map.on('mouseleave',l,()=>{map.getCanvas().style.cursor='';focus(null)})});
})();
