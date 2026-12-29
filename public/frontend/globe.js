import {uiLabel} from './ui-label.js';
import {pageLocale,formatLocale} from './locale.js';
import {element as el} from './dom.js';
import {countryLabels} from './globe-labels.js';
import {countries} from './gallery-options.js';

const byId=id=>document.getElementById('dm-'+id);
const loadEngine=()=>new Promise((resolve,reject)=>{
  const script=el('script');
  script.src=typeof MAP_ENGINE_URL==='string'?MAP_ENGINE_URL:'/ui/assets/maplibre-gl.js';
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
  // Start geography with the engine instead of waiting for a WebGL worker.
  const [lib,centres,earth]=await Promise.all([loadEngine(),fetch('/map/centres.json').then(r=>r.json()),
    fetch('/map/countries.geojson').then(r=>r.json())]);

  const zh=pageLocale()==='zh';
  const container=byId('earth'),marks=byId('marks'),spin=byId('spin');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let hovered='',returning=false,inView=true;
  let paused=reduced.matches,points=[],selected='',active='',timer,dead=false,spinning=false;
  const home=()=>Math.log2(Math.min(container.clientWidth,container.clientHeight)*.95*Math.PI/512);
  const center=[26,25];
  const map=new lib.Map({container,center,zoom:home(),minZoom:-.2,maxZoom:4.8,
    ...(pageLocale()==='pt' && {locale:{
      'Map.Title':'Mapa dos sonhos','Marker.Title':'Sonho','Popup.Close':'Fechar',
      'CooperativeGesturesHandler.WindowsHelpText':'Use Ctrl e a roda do mouse para ajustar o zoom',
      'CooperativeGesturesHandler.MacHelpText':'Use ⌘ e a roda do mouse para ajustar o zoom',
      'CooperativeGesturesHandler.MobileHelpText':'Use dois dedos para mover o mapa',
    }}),
    ...(pageLocale()==='fr' && {locale:{
      'Map.Title':'Carte des rêves','Marker.Title':'Rêve','Popup.Close':'Fermer',
      'CooperativeGesturesHandler.WindowsHelpText':'Maintenez Ctrl et faites défiler pour zoomer',
      'CooperativeGesturesHandler.MacHelpText':'Maintenez ⌘ et faites défiler pour zoomer',
      'CooperativeGesturesHandler.MobileHelpText':'Déplacez la carte avec deux doigts',
    }}),
    ...(pageLocale()==='ja' && {locale:{
      'Map.Title':'夢マップ','Marker.Title':'夢','Popup.Close':'閉じる',
      'CooperativeGesturesHandler.WindowsHelpText':'Ctrlキーを押しながらスクロールすると地図を拡大・縮小できます',
      'CooperativeGesturesHandler.MacHelpText':'⌘キーを押しながらスクロールすると地図を拡大・縮小できます',
      'CooperativeGesturesHandler.MobileHelpText':'2本の指で地図を移動できます',
    }}),
    ...(pageLocale()==='de' && {locale:{
      'Map.Title':'Traumkarte','Marker.Title':'Traum','Popup.Close':'Schließen',
      'CooperativeGesturesHandler.WindowsHelpText':'Mit Strg und dem Mausrad zoomen',
      'CooperativeGesturesHandler.MacHelpText':'Mit ⌘ und dem Mausrad zoomen',
      'CooperativeGesturesHandler.MobileHelpText':'Mit zwei Fingern verschieben',
    }}),
    ...(pageLocale()==='es' && {locale:{
      'Map.Title':'Mapa de sueños','Marker.Title':'Sueño','Popup.Close':'Cerrar',
      'CooperativeGesturesHandler.WindowsHelpText':'Usa Ctrl y la rueda del ratón para cambiar el zoom',
      'CooperativeGesturesHandler.MacHelpText':'Usa ⌘ y la rueda del ratón para cambiar el zoom',
      'CooperativeGesturesHandler.MobileHelpText':'Usa dos dedos para mover el mapa',
    }}),
    ...(zh && {locale:{
      'Map.Title':'梦境地图','Marker.Title':'梦境标记','Popup.Close':'关闭',
      'CooperativeGesturesHandler.WindowsHelpText':'按住 Ctrl 键并滚动鼠标滚轮缩放地图',
      'CooperativeGesturesHandler.MacHelpText':'按住 ⌘ 键并滚动以缩放地图',
      'CooperativeGesturesHandler.MobileHelpText':'用双指移动地图',
    }}),
    attributionControl:false,dragRotate:false,touchPitch:false,pitchWithRotate:false,maxPitch:0,cooperativeGestures:true,
    canvasContextAttributes:{antialias:true},style:{
      version:8,projection:{type:'globe'},
      sources:{earth:{type:'geojson',data:earth,tolerance:.25},grid:{type:'geojson',data:grid()}},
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
  function inspecting(){
    return !!(selected||active||map.getZoom()>home()+.8);
  }
  function schedule(delay=6000){
    clearTimeout(timer);
    if(paused||inspecting()||document.hidden||dead||!inView||navigating)return;
    timer=setTimeout(()=>{
      if(map.isMoving()||marks.contains(document.activeElement))return schedule();
      hovered='';
      spinning=true;
      const p=map.getCenter();
      // One turn in 100 seconds. Explicit play also works with reduced motion.
      map.easeTo({center:[p.lng-3.6,p.lat],duration:1000,easing:t=>t,essential:true});
    },delay);
  }
  map.on('moveend',()=>{
    const immediate=spinning||returning;
    spinning=false;returning=false;
    schedule(immediate?0:6000);
  });
  for(const name of ['wheel','pointerdown','keydown','touchstart'])container.addEventListener(name,()=>{
    hovered='';returning=false;stop();schedule();
  },{passive:true,capture:true});
  let navigating=false;
  const header=document.querySelector('header');
  function suspend(){navigating=true;stop();}
  function resume(){navigating=false;schedule(500);}
  header?.addEventListener('pointerenter',suspend);
  header?.addEventListener('pointerleave',resume);
  header?.addEventListener('focusin',suspend);
  header?.addEventListener('focusout',resume);
  header?.addEventListener('pointerdown',suspend,{passive:true});
  window.addEventListener('pageshow',resume);
  document.addEventListener('visibilitychange',()=>{stop();schedule(500);});
  // Save rendering work while the reader is below the globe.
  if('IntersectionObserver' in window){
    new IntersectionObserver(([entry])=>{
      inView=entry.isIntersecting;
      if(inView)schedule(500);
      else stop();
    }).observe(container);
  }
  function label(){
    const play=paused||inspecting();
    spin.classList.toggle('play',play);
    spin.textContent=zh?(play?'旋转地球':'暂停'):play?uiLabel('Rotate globe'):uiLabel('Pause');
    spin.title=zh?(inspecting()?'返回全球视图并旋转':play?'开始旋转':'暂停旋转'):inspecting()?uiLabel('Return to global view and rotate'):play?uiLabel('Start rotation'):uiLabel('Pause rotation');
    spin.setAttribute('aria-label',spin.title);
    spin.hidden=!!active||dead;
  }
  reduced.onchange=()=>{if(reduced.matches)paused=true;stop();label();schedule();};
  spin.onclick=()=>{
    const reset=inspecting();
    paused=!reset&&!paused;
    stop();
    if(reset)select('');
    label();schedule(0);
  };
  function fly(code,zoom){
    stop();
    returning=!code;
    map.easeTo({center:code?centres[code]:center,zoom,duration:reduced.matches?0:750});
  }
  const zoomBy=delta=>{stop();map.zoomTo(Math.max(home()-.3,map.getZoom()+delta),{duration:reduced.matches?0:350});};
  byId('plus').onclick=()=>zoomBy(.75);
  byId('minus').onclick=()=>zoomBy(-.75);
  byId('reset').onclick=()=>select('');
  const numbers=new Intl.NumberFormat(formatLocale());
  const names=new Intl.DisplayNames([zh?'zh-Hans':pageLocale()],{type:'region'});
  const labels=countryLabels(marks,map,lib,centres,names);
  function countryAt(point){
    const code=labels.at(point)||map.queryRenderedFeatures(point,{layers:['land']})[0]?.properties.code;
    return countries.includes(code)?code:'';
  }
  map.on('click',e=>{
    const code=countryAt(e.point);
    if(code)select(code);
  });
  map.on('mousemove',e=>{
    if(map.isMoving()&&!spinning)return;
    const code=countryAt(e.point);
    map.getCanvas().style.cursor=code?'pointer':'';
    if(code===hovered)return;
    hovered=code;
    if(code){stop();schedule();}
    draw();
  });
  map.on('mouseout',()=>{hovered='';draw();});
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
    labels.draw(groups,selected,hovered);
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
      const recent=g.recentCount>0;
      const amount=numbers.format(g.count);
      const title=pageLocale()==='pt'?(multiple?'Aproxime para ver os '+amount+' sonhos por perto':amount+(g.count===1?' sonho':' sonhos')):pageLocale()==='fr'?(multiple?'Agrandir pour voir les '+amount+' rêves à proximité':amount+(g.count>1?' rêves':' rêve')):pageLocale()==='ja'?(multiple?'拡大して周辺の夢'+amount+'件を表示':'夢 '+amount+'件'):pageLocale()==='de'?(multiple?'Zum Anzeigen von '+amount+' Träumen in der Nähe vergrößern':(g.count>1?amount+' Träume':'Traumvorschau')+' · '+names.of(key)):pageLocale()==='es'?(multiple?'Acerca el mapa para ver '+amount+' sueños cercanos':(g.count>1?amount+' sueños':'Vista previa del sueño')+' · '+names.of(key)):zh?(multiple?'放大查看附近的 '+amount+' 个梦境':
        (g.count>1?amount+' 个梦境':recent?'预览最近分享的梦境':'预览梦境')+' · '+names.of(key)):multiple?uiLabel('Zoom in to see ')+amount+' nearby dreams':(g.count>1?amount+' dreams':(recent?uiLabel('Preview recently shared dream'):uiLabel('Preview dream')))+' · '+names.of(key);
      if(b.title!==title||b.dataset.active!==String(g.codes.includes(active||selected))){
        b.title=title;b.setAttribute('aria-label',title);
        b.dataset.active=String(g.codes.includes(active||selected));
        b.className=(g.count>1?'group':recent?'recent':'')+(b.dataset.active==='true'?' active':'');
        b.textContent=g.count>1?amount:'';
      }
      b.style.transform='translate(-50%,-50%) translate('+g.x+'px,'+g.y+'px)';
    }
    for(const [key,b] of buttons)if(!visible.has(key)){b.remove();buttons.delete(key);}
  }
  // Limit country collision checks during automatic rotation. Manual moves
  // and the settled view still update immediately.
  let lastSpinDraw=0;
  map.on('move',()=>{
    if(spinning){
      const now=performance.now();
      if(now-lastSpinDraw<50)return;
      lastSpinDraw=now;
    }
    draw();
  });
  map.on('moveend',draw);
  map.on('resize',draw);
  map.on('zoom',label);
  let size=[container.clientWidth,container.clientHeight];
  new ResizeObserver(()=>{
    if(dead||size[0]===container.clientWidth&&size[1]===container.clientHeight)return;
    size=[container.clientWidth,container.clientHeight];
    stop();map.resize();
    if(!inspecting())map.jumpTo({zoom:home()});
    label();schedule(850);
  }).observe(container);
  label();schedule(650);
  return {
    update(rows){
      if(dead)return;
      points=rows.filter(r=>centres[r.country]);draw();
    },
    focus(code,reset=true,view=null){
      if(dead)return;
      selected=code;active='';hovered='';
      map.setPaintProperty('land','fill-color',['case',['==',['get','code'],code],'#bb9466','#38769a']);
      if(view){stop();map.jumpTo(view);}
      else if(reset)fly(code,code?Math.min(4.8,home()+1.55):home());
      draw();label();schedule(code?6000:850);
    },
    highlight(code){
      if(dead)return;
      active=code;stop();draw();label();schedule();
    },
    view(){return dead?null:{center:map.getCenter().toArray(),zoom:map.getZoom()};}
  };
}
