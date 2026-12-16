// Original editorial illustrations. Rasterize once at build time, never call a model.
import {readFile,writeFile} from 'node:fs/promises';

const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const dot=(x,y,r,fill,opacity=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;
const gradient=(name,colors)=>`<linearGradient id="${name}" x2="0%" y2="100%">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`;
const glow=`<radialGradient id="glow"><stop stop-color="#fff2b4"/><stop offset=".2" stop-color="#ffbc69" stop-opacity=".44"/><stop offset="1" stop-color="#ffaf73" stop-opacity="0"/></radialGradient>`;
const svg=(w,h,body)=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`);

function scenes(){
  let seed=412;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const stars=repeat(630,()=>dot(Math.round(rnd()*1000),Math.round(rnd()*580),.4+rnd()**4*2,'#fff5d3',.25+.75*rnd()));
  const sparkles=repeat(22,()=>`<path fill="#ffe8b2" transform="translate(${rnd()*950} ${rnd()*490}) scale(${.4+rnd()})" d="M0 -8 Q1 0 6 0 Q0 1 0 8 Q-1 0 -6 0 Q0 -1 0 -8"/>`);
  const sky=colors=>`<defs>${gradient('sky',colors)}${glow}</defs><rect width="100%" height="100%" fill="url(#sky)"/>${stars}${sparkles}`;
  const ridge=(y,c,depth)=>`<path fill="${c}" d="M0 850 ${repeat(101,i=>`L${i*10} ${y+depth*(Math.sin(i/6)+Math.sin(i/12)+rnd()*.45)} `)} V850Z"/>`;
  const hills=`${ridge(476,'#586298',29)}${ridge(489,'#324370',21)}${ridge(525,'#17284a',28)}`;
  const lamp=(x,y,size)=>`<g transform="translate(${x} ${y}) scale(${size})">
    <path fill="#09132a" d="M-7 0H7L10 280H-10ZM-25 -10L0 -41L25 -10L16 30H-16Z"/>
    <path fill="#ffdf97" d="M-16 -6H16L11 22H-11Z"/>${dot(0,8,95,'url(#glow)')}</g>`;
  const train=svg(1000,750,`${sky(['071634','244881','7b81ae','ffb082','152342'])}
    ${dot(327,185,150,'url(#glow)',.45)}
    <path fill="#ffebb5" d="M325 117a71 71 0 1 0 58 108a64 64 0 0 1-58-108"/>
    ${hills}
    <path fill="#132039" d="M0 367L480 515V556L0 659Z"/>
    <path fill="#081329" d="M0 319Q74 325 167 381L487 515L0 416Z"/>
    ${repeat(14,i=>{
      const t=1-Math.pow(.81,i);
      return `<path fill="#ffce80" d="M${8+t*460} ${390+t*125}l${77*(1-t)} ${21*(1-t)}v${67*(1-t)}l${-77*(1-t)} ${-11*(1-t)}Z"/>`;
    })}
    <path stroke="#bc794e" stroke-width="6" d="M0 520L472 534"/>
    <path fill="#354467" d="M0 750L478 539L1000 531V750Z"/>
    <path fill="#f1b575" d="M0 735L478 539L0 750Z"/>
    <path fill="#182640" d="M177 750L492 540L244 750ZM700 750L550 535L732 750Z"/>
    ${repeat(48,i=>`<path d="M0 ${548+i*i*.095}h1000" stroke="#081128" opacity=".42" stroke-width="${1+i/24}"/>`)}
    <path fill="#081327" d="M1000 0H536L945 313L674 470L1000 373Z"/><path fill="#081327" d="M905 213H940V750H905ZM728 388H745V620H728ZM643 450H653V577H643Z"/>
    <path d="M1000 218L554 526M1000 192L570 509" stroke="#0d1b32" stroke-width="6"/>
    ${lamp(584,456,.38)}${lamp(676,380,.83)}${lamp(865,245,1.8)}
    <path d="M939 327H784V382" fill="none" stroke="#0a142b" stroke-width="9"/>
    ${dot(784,382,55,'#0b1527')}${dot(784,382,46,'#ffe2ab')}
    <path d="M759 365L784 382L792 347" stroke="#392739" stroke-linecap="round" stroke-width="5" fill="none"/>
    ${repeat(12,i=>`<path transform="translate(784 382) rotate(${i*30})" stroke="#77402a" stroke-width="3" d="M0 -37v-6"/>`)}
    <path d="M645 650H824V670H645ZM660 653V712H671V653ZM796 653V712H808V653ZM651 589H822V640H651Z" fill="#0a162c"/>
    <path stroke="#c58251" stroke-width="4" d="M645 650H824M651 589H822"/>`);
  const whale=svg(800,800,`${sky(['060f2b','164b72','64a7bc','e7b7a9'])}
    ${dot(555,225,205,'url(#glow)',.65)}${dot(555,225,101,'#ffedc3')}
    <g transform="rotate(-12 400 400)">
    <defs>${gradient('back',['092041','204e6b','66b0b3'])}</defs>
    <path fill="url(#back)" d="M86 345Q133 269 325 291Q421 297 475 260L472 302Q623 375 667 353Q650 273 751 235Q735 303 691 366Q742 392 745 466Q675 432 663 385Q541 396 430 434Q166 506 86 380Q75 364 86 345"/>
    <path fill="#99cbcd" d="M85 372Q212 421 507 403Q212 524 85 372"/>
    ${repeat(7,i=>`<path stroke="#3f747e" fill="none" stroke-width="2" d="M104 386Q212 ${413+i*15} 481 410"/>`)}
    <path fill="#163e60" d="M307 390Q395 391 478 530Q346 491 307 390"/>${dot(206,362,5,'#ffd097')}
    ${repeat(150,()=>dot(160+rnd()*260,313+rnd()*42,rnd()*1.4,'#90dacf',.7))}</g>
    <g transform="translate(0 85)">${hills}</g>${ridge(686,'#091931',44)}`);
  const tide=svg(800,800,`${sky(['261f55','a96893','ffbf98','ffe19a'])}
    <defs>${gradient('sea',['b77695','46386b','101535'])}${gradient('light',['fff4c2','ffc783','f1807c'])}</defs>
    ${dot(400,325,285,'url(#glow)')}
    <path d="M0 461H800V800H0Z" fill="url(#sea)"/>
    ${repeat(720,()=>{const x=rnd()*800;return `<path stroke="${Math.abs(x-400)<118?'#ffd596':'#e2b5c8'}" opacity="${rnd()*.65}" stroke-width="${rnd()*3}" d="M${x} ${461+339*rnd()}h${rnd()*65}"/>`;})}
    <path fill="#39264b" d="M267 490V272a133 133 0 0 1 266 0V490Z"/>
    <path fill="url(#light)" d="M289 490V272a111 111 0 0 1 222 0V490Z"/>
    ${dot(400,296,57,'#fff6d5')}
    <path d="M285 392L351 333L468 409L512 360V489H285" fill="#a96479"/>
    <path d="M285 443L451 374L511 400V490H285" fill="#704870"/>
    ${repeat(14,i=>{const y=485+i*9+i*i*1.25,w=142+i*i*1.3;return `<path d="M${400-w} ${y}h${2*w}v46H${400-w}Z" fill="#292040" stroke="#fdb585" stroke-width="${2+i*.32}"/>`;})}`);
  return {platform:train,'sky-whale':whale,tide};
}

// Project the same Natural Earth geometry as Dream Map. No visitors or invented markers.
function globe(data){
  const angle=Math.PI/180, tilt=angle*22;
  function project([lng,lat]){
    const a=lat*angle,b=(lng-18)*angle;
    const x=Math.cos(a)*Math.sin(b),z=Math.cos(a)*Math.cos(b);
    const y=Math.cos(tilt)*Math.sin(a)-Math.sin(tilt)*z;
    const depth=Math.sin(tilt)*Math.sin(a)+Math.cos(tilt)*z;
    const scale=200/Math.max(.001,1+Math.min(0,depth));
    return [360+scale*x,240-scale*y].map(Math.round).join(',');
  }
  const land=data.features.map(({geometry:g})=>{
    const rings=g.type==='Polygon'?g.coordinates:g.coordinates.flat();
    return rings.map(r=>`M${r.map(project).join(' ')}Z`).join('');
  }).join('');
  return svg(720,480,`<defs><clipPath id="earth">${dot(360,240,200,'white')}</clipPath>
    ${gradient('land',['5da8c1','346b94','163458']).replace('x2="0%" y2="100%"','gradientUnits="userSpaceOnUse" y1="40" x2="0" y2="440"')}
    <radialGradient id="aura"><stop offset=".7" stop-color="#528cfb" stop-opacity=".6"/><stop offset="1" stop-color="#4f84ff" stop-opacity="0"/></radialGradient></defs>
    ${dot(360,240,240,'url(#aura)')}${dot(360,240,200,'#112c53')}
    <path d="${land}" clip-path="url(#earth)" fill="url(#land)" stroke="#96d7ef" stroke-width=".65"/>
    <circle cx="360" cy="240" r="200" stroke="#79b1d7" fill="none"/>`);
}

export async function buildHomeArt(sharp,target,map){
  const art=scenes();
  if(map)art.world=globe(JSON.parse(await readFile(target('public/map/countries.geojson'),'utf8')));
  for(const [name,source] of Object.entries(art)){
    const bytes=await sharp(source).webp({quality:90}).toBuffer();
    await writeFile(target('public/ui/assets/'+name+'.webp'),bytes);
  }
}
