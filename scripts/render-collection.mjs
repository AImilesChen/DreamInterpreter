// The collection is rendered locally once per build. The browser receives only WebP.
import {existsSync} from 'node:fs';
import {readFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {renderScene} from './art-scenes.mjs';
import {collection} from './art-collection.mjs';

const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const path=(d,fill,stroke='none',width=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const dot=(x,y,r,color,alpha=1)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${alpha}"/>`;
const group=(x,y,k,body,a=0)=>`<g transform="translate(${x} ${y}) scale(${k}) rotate(${a})">${body}</g>`;
const fade=(name,colors)=>`<linearGradient id="${name}" x2="0" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`;
const palettes={
  blue:['060f2b','17376b','6987bf','f8b992'],
  jade:['041522','064153','269f95','f0dca0'],
  rose:['210f39','733963','d8787b','ffcf92'],
  lilac:['180e3c','4c4488','bf8cc6','ffd4bd'],
  dusk:['150e23','411d41','953554','fa853f'],
  ink:['070f20','0c2846','16506c','428898']
};
const cream='#fff1c3',gold='#ffbf6a',dark='#0a132e';
const glow=(x,y,r)=>dot(x,y,r,'url(#halo)');
const star=`<path d="M0 -18Q1 0 11 0Q0 1 0 18Q-1 0 -11 0Q0 -1 0 -18" fill="#fff8da"/>`;

function illustrate({id,height:h}){
  let seed=[...id].reduce((s,c)=>s*33+c.charCodeAt(0),1)%2147483647;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const r=n=>Math.floor(random()*n);
  const key=Object.keys(palettes).find(k=>({
    jade:['koi','forest','lotus'],rose:['boat','hot-air-balloon','stairs'],lilac:['castle','comet','house'],
    dusk:['eclipse','snake','clock'],ink:['maze','jellyfish','window','butterfly']
  }[k]||[]).includes(id))||'blue';
  const colors=palettes[key], horizon=Math.round(h*.68);
  const defs=`<defs>${fade('sky',colors)}${fade('sea',[colors[2],colors[1],colors[0]])}
    ${fade('amber',['fff7bb','f9a852','bb442c'])}${fade('stone',['7684ad','19223d','060b22'])}
    <radialGradient id="halo"><stop stop-color="#fff3ba"/><stop offset=".12" stop-color="#ffbf72" stop-opacity=".73"/><stop offset=".48" stop-color="#ffb964" stop-opacity=".21"/><stop offset="1" stop-color="#ffc16c" stop-opacity="0"/></radialGradient>
    <linearGradient id="silk" x2="0" y2="1"><stop stop-color="#39ebcc" stop-opacity="0"/><stop offset="1" stop-color="#6fffc5"/></linearGradient>
    </defs>`;
  const sky=`<rect width="1000" height="${horizon+1}" fill="url(#sky)"/>${repeat(1400,()=>dot(r(1000),r(horizon),.45+random()**5*2,cream,.25+random()*.73))}${repeat(22,()=>group(r(1000),r(horizon),.16+random()*.62,star))}`;
  const moon=(x,y,s,crescent=false)=>group(x,y,s,glow(0,0,230)+(crescent?
    path('M26 -97A100 100 0 1 0 92 39A94 94 0 0 1 26 -97',cream):dot(0,0,100,cream)));
  function ridge(y,scale,color){
    const phase=random()*12;
    return path('M-10 '+h+' '+repeat(251,i=>'L'+i*4+' '+Math.round(y+scale*(Math.sin(i/21+phase)*48+Math.sin(i/9)*19+Math.sin(i/4)*6+r(8)))+' ')+'V'+h+'Z',color);
  }
  const mountains=()=>ridge(horizon-90,1.15,'#'+colors[2])+ridge(horizon,1.15,'#'+colors[1])+ridge(horizon+80,1.8,dark);
  function water(cx=500){
    return `<rect y="${horizon}" width="1000" height="${h-horizon}" fill="url(#sea)"/>`+
    repeat(1700,()=>{
      const y=r(h-horizon),x=r(1000),shine=Math.abs(x-cx)<(12+y*.32)+r(45);
      return `<path d="M${x} ${y+horizon}h${3+r(11+y*.18)}" stroke="${shine?cream:'#bce6ff'}" opacity="${random()*(shine?.85:.32)}" stroke-width="${.7+random()*2}"/>`;
    });
  }
  const clouds=(y,color)=>repeat(7,i=>`<g opacity=".5">${repeat(20,()=>`<ellipse cx="${i*172+r(185)-100}" cy="${y+Math.sin(i*4)*39+r(99)}" rx="${55+r(96)}" ry="${16+r(48)}" fill="${color}"/>`)}</g>`);
  const pine=(x,y,size,color=dark)=>group(x,y,size,path('M-3 0V-160H3V0Z'+repeat(14,i=>`M0 ${-185+i*10}l-${7+i*3} ${24+i*1.6}l${7+i*3} -9l${7+i*3} 9Z`),color));
  const birds=(x,y)=>repeat(7,i=>group(x+33*i,y+Math.sin(i*.72)*27+r(15),.38+random()*.57,path('M-25 -9Q-8 -13 0 1Q7 -11 25 -12Q5 -4 0 8Q-8 -4 -25 -9',dark)));
  const glints=(x,y,n)=>repeat(n,()=>{const a=r(1000)-500,b=r(500)-250;return group(x+a,y+b,.2+random()*.6,glow(0,0,14)+dot(0,0,2,cream));});
  const windowLight=(x,y)=>group(x,y,1,`<rect width="14" height="23" fill="#ffe285"/>${glow(7,12,37)}${path('M7 0V23M0 10H14','none','#925533',1.6)}`);
  const island=path('M-220 0L-104 -21L57 -32L216 3L154 36L119 100L92 83L51 168L28 138L0 204L-73 117L-93 132L-144 62Z','url(#stone)')+
   path('M-220 0L-85 36L0 204L-23 69L150 12L216 3L40 -28Z','#142542')+
   repeat(54,()=>{const x=r(370)-185;return path(`M${x} 0l${r(12)} ${r(74)}l-12 -65Z`,'#12223e');})+
   `<ellipse rx="219" ry="28" fill="#152137"/>`+
   repeat(18,i=>pine((i<9?-1:1)*(75+r(120)),r(15),.17+random()*.56));
  const cottage=path('M-80 2V-100L-24 -169L86 -100V0Z','#382641')+path('M-24 -155L25 -95V-2H-70V-96Z','#86504b')+
    path('M40 -183H60V-140L100 -96H16L-24 -151L-73 -87L-94 -91L-29 -175H40Z','#181734','#f4b77a',3)+
    windowLight(-31,-123)+windowLight(-58,-78)+windowLight(-9,-78)+windowLight(49,-77)+
    path('M-40 0V-42H-14V0Z','#ffe3a3')+glow(-27,-12,77);
  function castle(){
    return repeat(5,i=>{
      const y=[-95,-186,-273,-160,-118][i];
      return group((i-2)*54,0,1,path(`M-30 0V${y}h60V0Z`,'url(#stone)')+path(`M-37 ${y}l37 -93l37 93Z`,dark,'#ffc787',2)+
        repeat(Math.floor(-y/45),j=>windowLight(-7,y+14+j*42)));
    });
  }
  const floating=()=>moon(720,151,1.09,true)+clouds(horizon-134,'#edbdcc')+mountains()+
    group(493,id==='castle'?494:357,1.22,island+(id==='castle'?castle():cottage))+
    birds(78,horizon-226)+clouds(h-152,'#3c4170')+ridge(h-46,.92,dark)+glints(510,404,80);
  const koi=()=>path('M-25 -62Q-159 -82 -159 55Q-83 3 -30 12M-24 71Q-92 115 -33 185L8 111M0 164Q-102 283 -26 346Q-29 286 35 254Q109 267 147 322Q147 195 0 164','url(#amber)',cream,2)+
    path('M-65 -151C-59 -234 66 -234 80 -128C119 38 -18 75 37 220C-65 169 -96 -72 -65 -151','url(#amber)',cream,3)+
    repeat(12,i=>repeat(5,j=>path(`M${-44+j*19} ${-100+i*16}q10 17 19 0`,'none','#ffe398',1.8)))+
    path('M-57 -118Q-39 -30 49 -46Q87 -41 61 32Q-91 58 -57 -118M-31 101Q-10 82 10 95L17 146Z','#ffecce')+
    dot(-45,-157,7,dark)+dot(57,-157,7,dark)+path('M-22 -202Q-94 -246 -136 -146M26 -207Q98 -241 124 -154','none',cream,2);
  const blossom=(n,width,length)=>repeat(n,i=>group(0,0,1,path(`M0 0 Q-${width} -${length*.5} 0 -${length} Q${width} -${length*.5} 0 0Z`,'url(#amber)',cream,2),360*i/n));
  let body='';
  switch(id){
    case 'stranded':{
      const hex='M0 -59L51 -29V29L0 59L-51 29V-29Z';
      const base=repeat(7,row=>repeat(7,col=>{
        const y=row-3,x=col-3+(row%2===0 ? .5 : 0);
        if(x*x+y*y*.75>9)return '';
        return group(x*106,y*92,.98,path(hex,'#24364d','#b2f5ff',3)+
          group(0,0,.84,path(hex,'#07142d','#486785',5))+
          group(0,0,.62,path(hex,r(4)?'#0f2940':'#ffe8a2','#8ab9ce',2))+
          repeat(6,i=>group(0,0,1,dot(0,-46,3,cream),60*i)));
      }));
      body=water()+glow(665,309,500)+group(510,457,.72,base,-15)+
        path('M0 0H1000V452Q494 -85 0 508Z M0 815Q480 627 1000 775V1080H0Z','#030c20')+
        path('M0 512Q492 -71 1000 456M0 813Q500 632 1000 777','none','#63bfe8',6)+
        repeat(8,i=>group(28+138*i,908-84*Math.sin(i*.42),1,
          '<rect width="116" height="62" rx="8" fill="#102745" stroke="#284963"/>'+
          repeat(24,j=>dot(10+j%8*14,15+Math.floor(j/8)*15,3,r(5)?'#56bde0':'#ffba5f'))));
      break;
    }
    case 'orbit-town':
      body=water()+moon(690,253,1.24,true)+mountains()+clouds(705,'#f3bcac')+
        group(497,542,1.75,island+repeat(9,i=>group(-163+i*40,-11-r(23),.22+random()*.35,cottage))+
          group(-22,0,.75,cottage)+path('M-212 10Q0 82 212 10Q0 151 -212 10','#071b3d','#f6cd99',2)+
          repeat(27,i=>dot(-156+i*12,37+Math.sin(i*.121)*25,2.8,cream)))+
        clouds(940,'#cfb5df')+glints(510,620,60);
      break;
    case 'house':case 'castle':body=floating();break;
    case 'koi':
      body=water()+repeat(6,i=>`<circle cx="500" cy="518" r="${300+16*i}" stroke="#ffde93" fill="none" opacity=".32"/>`)+
        group(309,476,1.19,koi(),28)+group(686,551,1.12,koi(),208)+moon(505,503,.46)+glints(500,464,160);break;
    case 'lighthouse':
      body=moon(315,273,1.4,true)+water(665)+path('M330 527L1100 371V706Z','#ffeea633')+
        group(328,horizon,1.3,path('M-55 0L-27 -254H27L55 0Z','#f9d9a7')+path('M-50 -50L46 -85L42 -125L-45 -89ZM-37 -166L33 -192L29 -226L-32 -208Z','#9c3943')+
        path('M-50 -248H50V-261H-50ZM-30 -260V-310L0 -338L30 -310V-260Z',dark)+dot(0,-284,19,cream)+glow(0,-284,124))+
        path(`M0 ${h}V799L193 813L287 792L451 830L667 934L593 958L730 1010L558 1031Z`,dark)+birds(625,448);break;
    case 'butterfly':
      body=mountains()+glow(500,480,500)+repeat(2,i=>`<g transform="translate(500 546) scale(${i?1:-1} 1)">${path('M0 0C193 -343 519 -453 391 -205Q302 -29 166 2Q349 92 222 240Q93 342 0 0',dark,gold,6)}
        ${repeat(9,j=>group(18,0,1,path(`M0 0Q16 -155 0 -${[152,210,286,345,396,447,459,390,285][j]}Q-62 -160 0 0Z`,'url(#amber)'),29+j*5))}
        ${repeat(6,j=>group(18,13,1,path('M0 0Q-49 106 0 235Q57 91 0 0Z','url(#amber)'),-19-j*10))}
        ${path('M0 0Q17 -171 92 -141','none',cream,4)}</g>`)+glints(498,600,180);break;
    case 'eclipse':
      body=glow(500,415,500)+dot(500,415,231,cream)+dot(500,415,222,'#160e23')+glow(339,575,97)+mountains()+ridge(916,2.2,'#090919');break;
    case 'boat':
      body=moon(500,321,1.85)+water()+birds(187,258)+
        group(491,horizon+13,1.2,path('M-226 -92L-92 -68L16 -180L117 -74L225 -96L102 12H-110Z','#ffdfbd')+
          path('M-92 -68L16 -180L-5 -48ZM-7 -48L225 -96L102 12H-110Z','#d68678')+
          path('M-7 -48L117 -74L16 -180Z','#844068')+path('M-110 12L-7 -48L225 -96Z',cream));break;
    case 'forest':
      body=moon(500,466,2.22)+mountains()+path('M0 756L501 846L1000 772V1300H0Z','#19354a')+
        repeat(94,i=>pine(i%2?1000-r(370):r(370),horizon+r(357),1+random()*4,i<50?'#174253':dark))+
        path('M489 829Q707 942 493 1036T548 1252H231Q194 1095 443 1012T489 829','#ffc982')+glints(500,795,300);break;
    case 'clock':
      body=mountains()+group(500,421,1,glow(0,0,454)+dot(0,0,305,gold)+dot(0,0,300,dark)+
        repeat(60,i=>group(0,0,1,path('M0 -282v'+(i%5?12:48),'none',cream,i%5?3:9),6*i))+
        path('M-130 -125L0 0L95 -212','none',cream,12)+dot(0,0,18,gold))+ridge(809,2,dark);break;
    case 'jellyfish':
      body=water()+repeat(4,i=>group([168,806,731,405][i],[732,577,959,302][i],[.42,.53,.24,1.2][i],
        repeat(21,j=>path(`M${j*17-164} 0q-92 110 5 226t-39 ${r(262)+141}`,'none',j%2?'#f7b6cc':'#a3d4ef',1+r(4)))+
        path('M-204 0C-193 -275 184 -301 204 0Q0 99 -204 0','url(#amber)',cream,3)+
        repeat(48,()=>dot(r(250)-125,-r(137),r(5),cream))+glow(0,0,267),[11,20,-16,-8][i]))+glints(500,427,156);break;
    case 'mountain':
      body=moon(514,335,2.28)+mountains()+path('M0 751L298 464L351 510L545 241L758 505L816 470L1000 725V990H0Z','#334574')+
        path('M0 751L298 464L210 620L351 510L545 241L481 471L611 417L758 505L535 403L418 611L415 512L164 730L211 646Z','#ffd6a0')+
        path('M545 241L481 471L611 417L494 590L670 515L811 692L1000 725L758 505Z','#152746')+
        ridge(767,1.46,dark)+birds(119,290);break;
    case 'snake':
      body=moon(478,441,2.48)+mountains()+repeat(485,i=>{
        const a=i*.022,t=i/485,x=495+Math.sin(a)*(t*210+83),y=1071-i*1.73;
        return dot(x,y,15+46*t,'#112033')+dot(x-10,y,8+39*t,i%6?'#1a3a40':gold);
      })+group(262,244,1,path('M21 69Q-47 83 -90 -29Q18 -93 88 51Z','#19333c',gold,4)+dot(-45,-13,9,cream));break;
    case 'comet':
      body=repeat(3,i=>group([344,497,182][i],[317,482,371][i],[1,.62,.42][i],
        path('M0 0L897 -590L20 10Z','#ffdfaf')+glow(0,0,140)+group(0,0,1.65,star)))+mountains()+ridge(768,1.8,dark);break;
    case 'window':
      body=moon(401,439,1.86)+water(401)+
        repeat(155,i=>{const x=76+r(846),y=100+r(850);return path(`M${x} ${y}v-${r(85)}`,'none','#bdd9ff77',2)+dot(x,y,i%6+1,'#c4eeff',.51);})+
        path('M0 0H1000V1150H0ZM86 1036H914V113H86Z',dark)+path('M0 581H1000M507 0V1134','none',dark,37);break;
    case 'hot-air-balloon':
      body=clouds(horizon-138,'#f6beb6')+mountains()+clouds(h-118,'#603658')+
        repeat(4,i=>group([146,786,275,557][i],[251,706,608,233][i],[.28,.48,.69,1.13][i],
          repeat(7,j=>{const w=280-j*42;return path(`M0 -184C${-w} -184 ${-w} 62 -28 225H28C${w} 62 ${w} -184 0 -184`,j%2?cream:i%2?'#973053':'#1e4161');})+
          path('M-27 225L-16 267H16L27 225','none',dark,4)+path('M-23 259H23L18 298H-18Z',dark)+glow(0,211,65)));break;
    case 'maze':
      body=`<rect width="1000" height="1000" fill="#081c30"/>`+glow(500,500,157)+repeat(12,i=>
        group(500,500,1,`<circle r="${90+i*38}" fill="none" stroke="#85c8c9" stroke-width="12" stroke-dasharray="${(90+i*38)*2*Math.PI/3-48} 48"/>`+
          path('M0 '+(90+i*38)+'v38M0 -'+(90+i*38)+'v-38','none','#85c8c9',11),i*58))+group(500,500,2.2,star);break;
    case 'lotus':
      body=moon(500,315,.75,true)+water()+group(500,623,1,repeat(11,i=>group(0,0,1,path('M0 0Q-138 -155 0 -309Q138 -166 0 0Z','url(#amber)',cream,3),(i%2?1:-1)*Math.floor((11-i)/2)*17)))+glow(500,594,143)+glints(500,519,197);break;
    case 'stairs':
      body=moon(678,256,1.64)+clouds(horizon-144,'#eda8ad')+mountains()+repeat(27,i=>{
        const t=i/27,x=627-380*t*t,y=371+i*17+i*i*.63,w=53+t*201;
        return group(x,y,1,path(`M-${w} 0h${2*w}v39h-${2*w}Z`,dark)+path(`M-${w} 0l16 -9h${2*w}l-16 9Z`,cream));
      })+birds(154,345);break;
    default:throw Error('Missing artwork '+id);
  }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="${h}">${defs}${sky}${body}</svg>`);
}

export async function renderCollection(sharp,target,items=collection){
  const dir=target('public/ui/assets/collection/');
  await mkdir(dir,{recursive:true});
  for(const entry of items){
    const source=['moon','spaceship','aurora'].includes(entry.id)?await renderScene(sharp,entry):
      entry.asset===entry.id?illustrate(entry):await readFile(target('public/ui/assets/'+entry.asset+'.webp'));
    // Fingerprints keep thumbnails and large pictures in sync across deployments.
    const fingerprint=createHash('sha256').update(source).digest('hex').slice(0,12);
    const name=entry.id+'-'+fingerprint;
    const image=new URL(name+'.webp',dir),thumb=new URL(name+'-small.webp',dir);
    entry.src='/ui/assets/collection/'+name+'.webp';
    entry.thumb='/ui/assets/collection/'+name+'-small.webp';
    if(existsSync(image)&&existsSync(thumb))continue;
    const rendered=await sharp(source).png().toBuffer();
    await sharp(rendered).webp({quality:92}).toFile(fileURLToPath(image));
    await sharp(rendered).resize({width:540}).webp({quality:86}).toFile(fileURLToPath(thumb));
  }
}
