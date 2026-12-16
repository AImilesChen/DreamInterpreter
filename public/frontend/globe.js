import {element as el} from './dom.js';
import {countries} from './gallery-options.js';

const byId=id=>document.getElementById('dm-'+id);
const loadEngine=()=>new Promise((resolve,reject)=>{
  const script=el('script');
  script.src='/ui/assets/maplibre-gl.js';
  script.onload=()=>resolve(window.maplibregl);
  script.onerror=reject;
  document.head.append(script);
});
function grid(){
  const coordinates=[];
  for(let x=-180;x<180;x+=15)coordinates.push([[x,-85],[x,85]]);
  for(let y=-75;y<=75;y+=15)coordinates.push(Array.from({length:73},(_,i)=>[-180+i*5,y]));
  return {type:'Feature',properties:{},geometry:{type:'MultiLineString',coordinates}};
}

export async function globe({select,preview,fallback}){
  const [lib,centres]=await Promise.all([loadEngine(),fetch('/map/centres.json').then(r=>r.json())]);

  const container=byId('earth'),marks=byId('marks'),spin=byId('spin');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=reduced.matches,points=[],selected='',active='',timer,dead=false,spinning=false;
  const home=()=>Math.log2(Math.min(container.clientWidth,container.clientHeight)*.95*Math.PI/512);
  const center=[26,25];
  const map=new lib.Map({container,center,zoom:home(),minZoom:-.2,maxZoom:4.8,
    attributionControl:false,dragRotate:false,touchPitch:false,pitchWithRotate:false,maxPitch:0,
    canvasContextAttributes:{antialias:true},style:{
      version:8,projection:{type:'globe'},
      sources:{earth:{type:'geojson',data:location.origin+'/map/countries.geojson',tolerance:.25},grid:{type:'geojson',data:grid()}},
      layers:[
        {id:'sea',type:'background',paint:{'background-color':'#102952'}},
        {id:'grid',type:'line',source:'grid',paint:{'line-color':'#85bdff','line-width':.65,'line-opacity':.23}},
        {id:'land',type:'fill',source:'earth',paint:{'fill-color':'#38769a','fill-outline-color':'#9ad5ef'}},
        {id:'edge',type:'line',source:'earth',paint:{'line-color':'#90c3ec','line-width':.65,'line-opacity':.8}}
      ]
    }});
  map.touchZoomRotate.disableRotation();
  const tools=document.querySelector('.dm-tools');
  function fail(){
    if(dead)return;
    dead=true;clearTimeout(timer);spin.hidden=tools.hidden=true;
    marks.replaceChildren();map.remove();fallback();
  }
  map.once('webglcontextlost',fail);
  await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{fail();reject(Error('Globe timed out'));},20000);
    map.once('error',e=>{console.warn(e.error?.message);clearTimeout(timeout);fail();reject(Error('Globe unavailable'));});
    map.once('load',()=>{clearTimeout(timeout);resolve();});
  });
  if(dead)return;
  tools.hidden=spin.hidden=false;
  document.getElementById('map-status').hidden=true;
  function stop(){
    clearTimeout(timer);
    if(spinning){spinning=false;map.stop();}
  }
  function schedule(delay=8000){
    clearTimeout(timer);
    if(paused||active||selected||document.hidden||dead||reduced.matches||map.getZoom()>home()+.8)return;
    timer=setTimeout(()=>{
      if(map.isMoving()||marks.contains(document.activeElement))return schedule();
      spinning=true;
      const p=map.getCenter();
      map.easeTo({center:[p.lng-2,p.lat],duration:1000,easing:t=>t});
    },delay);
  }
  map.on('moveend',()=>{const auto=spinning;spinning=false;schedule(auto?0:8000);});
  for(const name of ['wheel','pointerdown','keydown','touchstart'])container.addEventListener(name,()=>{stop();schedule();},{passive:true,capture:true});
  document.addEventListener('visibilitychange',()=>{stop();schedule();});
  function label(){
    spin.classList.toggle('play',paused);
    spin.textContent=paused?'Resume':'Pause';
    spin.setAttribute('aria-label',spin.textContent+' rotation');
    spin.hidden=reduced.matches||!!active||!!selected||map.getZoom()>home()+.8;
  }
  reduced.onchange=()=>{stop();label();schedule();};
  spin.onclick=()=>{paused=!paused;stop();label();schedule(0);};
  function fly(code,zoom){
    stop();
    map.easeTo({center:code?centres[code]:center,zoom,duration:reduced.matches?0:750});
  }
  const zoomBy=delta=>{stop();map.zoomTo(Math.max(home()-.3,map.getZoom()+delta),{duration:reduced.matches?0:350});};
  byId('plus').onclick=()=>zoomBy(.75);
  byId('minus').onclick=()=>zoomBy(-.75);
  byId('reset').onclick=()=>select('');
  map.on('click','land',e=>{
    const code=e.features[0].properties.code;
    if(centres[code]&&countries.includes(code))select(code);
  });
  map.on('mouseenter','land',()=>{map.getCanvas().style.cursor='pointer';});
  map.on('mouseleave','land',()=>{map.getCanvas().style.cursor='';});
  const names=new Intl.DisplayNames(['en'],{type:'region'});
  // Project one fixed anchor per country. Merge overlapping anchors in screen space.
  const buttons=new Map();
  function draw(){
    if(dead)return;
    const groups=[];
    for(const item of points){
      const pos=lib.LngLat.convert(centres[item.country]);
      if(map.transform.isLocationOccluded(pos))continue;
      const {x,y}=map.project(pos);
      if(x<0||y<0||x>container.clientWidth||y>container.clientHeight)continue;
      const group=groups.find(g=>Math.hypot(x-g.x,y-g.y)<43);
      if(group){group.count+=item.count;group.codes.push(item.country);}
      else groups.push({...item,x,y,codes:[item.country]});
    }
    const visible=new Set();
    for(const g of groups){
      const multiple=g.codes.length>1,key=g.country;
      visible.add(key);
      let b=buttons.get(key);
      if(!b){
        b=el('button');buttons.set(key,b);marks.append(b);
        b.onmouseenter=b.onfocus=stop;
        b.onmouseleave=b.onblur=()=>schedule();
        b.onclick=()=>{
          const {codes,country,id,count}=b.group;
          if(codes.length>1&&map.getZoom()<4.79)fly(country,Math.min(4.8,map.getZoom()+1.5));
          else if(codes.length>1)select('',codes);
          else if(count>1)select(country);
          else preview(id,b);
        };
      }
      b.group=g;
      const recent=Date.now()-g.latest<86400000;
      const title=multiple?'Zoom in to see '+g.count+' nearby dreams':(g.count>1?g.count+' dreams':(recent?'Preview recently shared dream':'Preview dream'))+' · '+names.of(key);
      if(b.title!==title||b.dataset.active!==String(g.codes.includes(active||selected))){
        b.title=title;b.setAttribute('aria-label',title);
        b.dataset.active=String(g.codes.includes(active||selected));
        b.className=(g.count>1?'group':recent?'recent':'')+(b.dataset.active==='true'?' active':'');
        b.textContent=g.count>1?String(g.count):'';
      }
      b.style.transform='translate(-50%,-50%) translate('+g.x+'px,'+g.y+'px)';
    }
    for(const [key,b] of buttons)if(!visible.has(key)){b.remove();buttons.delete(key);}
  }
  map.on('move',draw);
  map.on('zoom',label);
  new ResizeObserver(()=>{if(!dead){map.resize();if(!selected&&!active&&!spinning&&map.getZoom()<home()+.5)map.jumpTo({zoom:home()});}}).observe(container);
  label();schedule(650);
  return {
    update(rows){
      if(dead)return;
      points=rows.filter(r=>centres[r.country]);draw();
    },
    focus(code,reset=true,view=null){
      if(dead)return;
      selected=code;active='';
      map.setPaintProperty('land','fill-color',['case',['==',['get','code'],code],'#bb9466','#38769a']);
      if(view){stop();map.jumpTo(view);}
      else if(reset)fly(code,code?Math.min(4.8,home()+1.55):home());
      draw();label();schedule();
    },
    highlight(code){
      if(dead)return;
      active=code;stop();draw();label();schedule();
    },
    view(){return dead?null:{center:map.getCenter().toArray(),zoom:map.getZoom()};}
  };
}
