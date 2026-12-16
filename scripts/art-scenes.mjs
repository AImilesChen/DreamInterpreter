// Three fictional studio scenes, rendered at build time. No visitor or AI data.
const {sin,cos,exp,pow,sqrt,abs,floor}=Math;
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a.map((v,c)=>v+(b[c]-v)*clamp(t));
const add=(a,b,t)=>a.map((v,c)=>v+b[c]*t);
const scale=(a,t)=>a.map(v=>v*t);
const glow=(x,width)=>exp(-(x*x)/(width*width));
const smooth=x=>x*x*(3-2*x);

function texture(){
  let seed=17189;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const table=Float32Array.from({length:65536},rand);
  const noise=(x,y)=>{
    const i=floor(x),j=floor(y),u=smooth(x-i),v=smooth(y-j);
    const k=(i+256*j)&65535;
    return (table[k]*(1-u)+table[(k+1)&65535]*u)*(1-v)
      +(table[(k+256)&65535]*(1-u)+table[(k+257)&65535]*u)*v;
  };
  const cloud=(x,y)=>noise(x,y)*.5+noise(x*2.1,y*2.1)*.25+noise(x*4.3,y*4.3)*.14+
    noise(x*9,y*9)*.07+noise(x*21,y*21)*.04;
  return {noise,cloud,rand};
}

function seascape(aurora,h,{noise,cloud,rand}){
  const horizon=floor(h*(aurora ? .64 : .65));
  const sky=[];
  // Snow ridges against the light, with the foreground ridge in silhouette.
  const ridges=Array.from({length:4},(_,i)=>Array.from({length:1000},(_,x)=>{
    const edge=abs(x-500)/500;
    const peaks=cloud(x/150,11*i)+.09*noise(x/7,i)+.035*noise(x,i);
    const height=((3-i)*23+(30+edge*170)*peaks*(1-.16*i));
    return horizon-height*(aurora?1:clamp((edge-.12)*1.36));
  }));
  function above(x,y){
    const t=y/horizon,dx=x-500;
    const r=Math.hypot(dx,y-(horizon-194));
    const mist=cloud(x/240,y/42);
    let color;
    if(aurora){
      color=mix([3,6,26],[57,119,152],t*t);
      for(let i=0;i<3;i++){
        const u=x+y*.32+i*391;
        const edge=horizon*(.55+.14*sin(u/177)+.035*sin(u/41)+.08*noise(u/67,i)-i*.12);
        const dy=edge-y;
        const rays=.5+.36*noise(u/12,i)+.14*noise(u/2,i);
        const density=glow(dy,dy<0?14:148)*rays*(.35+.65*noise(u/119,i));
        color=add(color,mix([30,224,153],[127,40,158],dy/189),density);
      }
    }else{
      color=mix([14,13,43],[239,111,80],pow(t,1.9));
      color=add(color,[128,91,48],glow(r,305));
      if(r<194){
        const terrain=cloud(dx/58,y/58)+noise(x/9,y/9)*.12+rand()*.06;
        color=mix([248,139,71],[255,249,191],terrain*.8+.65-t*.72);
      }
      const fog=clamp((mist-.47)*4)*clamp((t-.43)*2.2);
      color=mix(color,[133,54,71],fog*.8);
    }
    if((aurora||r>195)&&rand()>.996)color=add(color,[215,228,255],rand()*(1-t));
    for(const [i,ridge] of ridges.entries()){
      if(y<ridge[x])continue;
      const depth=y-ridge[x];
      const p=Math.floor(Math.max(5,Math.min(999,x-depth*.55+18*(mist-.5))));
      const slope=ridge[p-5]-ridge[p];
      const snow=clamp((slope*.058+mist-.39)-depth/88);
      color=aurora?add([8,20,36],[112,163,183],(snow+.12)*(3-i)/3):
        mix([20,14,34],[173,67,71],(3-i)*.23);
    }
    return color;
  }
  return (x,y)=>{
    const k=y*1000+x;
    if(y<horizon)return sky[k]=above(x,y);
    // The wave field distorts the sky more strongly toward the viewer.
    const z=(y-horizon)/(h-horizon);
    const wave=cloud(x/(12+z*65),y*.57);
    const ripple=(wave-.5)*(28+z*324);
    const sx=Math.round(clamp((x+ripple*.24)/999)*999);
    const sy=Math.max(0,Math.min(horizon-1,Math.round(horizon-1-z*horizon*.94+ripple)));
    let water=scale(sky[sy*1000+sx],(.64+wave*.32)*(1-.8*z));
    if(!aurora){
      const spark=clamp((wave-.53)*8)*glow(x-500,47+z*223);
      water=add(water,[255,162,69],spark*(1-z*.48));
    }
    return water;
  };
}

function orbit({noise,cloud,rand}){
  const tilt=-.41;
  return (x,y)=>{
    const a=(x-498)/278,b=(y-553)/278;
    const u=a*cos(tilt)+b*sin(tilt),v=b*cos(tilt)-a*sin(tilt);
    const r=Math.hypot(u,v),ring=Math.hypot(u,v/.217);
    const dust=pow(cloud(u*1.8,v*2.3),3)*glow(v-.34*u+.5,.63);
    const star=Math.hypot(u+.85,v+1.15);
    let color=add([3,8,15],[91,174,211],dust);
    if(rand()>.996)color=add(color,[255,240,211],rand());
    color=add(color,[210,238,255],glow(star,.045)+glow(star,.009)*3);
    const light=clamp(-.66*u-.79*v);
    color=add(color,[79,160,234],light*(glow(r-1,.09)+glow(r-1,.009)));
    if(r<=1){
      const z=sqrt(1-r*r);
      const lat=v+.19*z+.017*cloud(u*8,v*10);
      const bands=noise(7,lat*59)*.22+noise(6,lat*12)*.57+noise(3,lat*194)*.21;
      const day=clamp(light-.11*z+.03);
      const gas=mix([115,75,61],[255,237,201],bands);
      color=add([5,10,20],gas,pow(day,.7));
      color=add(color,[117,180,233],pow(1-z,3)*(.18+day));
    }
    if(ring>1.21&&ring<2.29&&(v>0||r>1)){
      const grooves=.34*noise(ring*644,1)+.4*noise(ring*43,1)+.26*rand();
      const gap=ring>1.87&&ring<1.93 ? .065 : 1;
      const density=clamp((2.29-ring)*7)*clamp((ring-1.21)*5)*gap;
      color=mix(color,[255,217,167],density*grooves*(u>.8?.72:1.24));
    }
    return color;
  };
}

export async function renderScene(sharp,{id,height}){
  const field=texture();
  const sample=id==='spaceship'?orbit(field):seascape(id==='aurora',height,field);
  const pixels=Buffer.alloc(1000*height*3);
  let index=0;
  for(let y=0;y<height;y++)for(let x=0;x<1000;x++){
    const rgb=sample(x,y);
    const grain=(field.rand()-.5)*9;
    for(const c of rgb)pixels[index++]=Math.round(clamp((c+grain)/255)*255);
  }
  return sharp(pixels,{raw:{width:1000,height,channels:3}}).png().toBuffer();
}
