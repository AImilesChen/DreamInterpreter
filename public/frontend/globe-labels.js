import {countries} from './gallery-options.js';

// Generalize names at world scale. At closer zooms, give the center of
// the visible area priority so a small country can always be inspected.
const world='RU CA CN US BR AU IN AR KZ DZ CD SA MX ID ZA EG SD MN IR NG TR ET FR DE JP ES UA SE GL PE PK'.split(' ');
const regional='IT GB NO FI PL RO GR IS MA LY NE ML TD MR NA AO TZ KE MG MZ ZM BW SO IQ SY AF UZ TH VN MY PH KR NZ CO CL VE BO CU PG AQ'.split(' ');
const priority=code=>world.includes(code)?0:regional.includes(code)?1:2;
const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
const box=(x,y,w,h)=>({left:x-w,right:x+w,top:y-h,bottom:y+h});

export function countryLabels(root,map,lib,centres,names){
  const document=root.ownerDocument;
  const labels=document.createElement('div');
  labels.className='dm-labels';
  labels.setAttribute('aria-hidden','true');
  root.prepend(labels);
  const anchors=countries.map(code=>({
    code,rank:priority(code),name:names.of(code),pos:lib.LngLat.convert(centres[code])
  }));
  const measure=document.createElement('canvas').getContext('2d');
  const widths=new Map();
  function textWidth(text,size){
    const key=size+text;
    if(!widths.has(key)){
      measure.font='600 '+size+'px Arial, sans-serif';
      widths.set(key,Math.ceil(measure.measureText(text).width));
    }
    return widths.get(key);
  }
  const shown=new Map();
  let hits=[];

  function draw(groups,selected,hovered){
    const width=root.clientWidth,height=root.clientHeight;
    const small=width<500,zoom=map.getZoom(),center=map.getCenter();
    const blocked=groups.map(g=>box(g.x,g.y,g.count>1?23:17,g.count>1?23:17));
    blocked.push({left:width-70,top:0,right:width,bottom:158},
      {left:0,top:height-60,right:154,bottom:height});
    const visible=new Set(),candidates=[];
    hits=[];
    for(const a of anchors){
      const chosen=a.code===selected,hover=a.code===hovered;
      if(!chosen&&!hover&&zoom<[0,1.2,2.15][a.rank])continue;
      if(map.transform.isLocationOccluded(a.pos))continue;
      const {x,y}=map.project(a.pos);
      if(x<0||y<0||x>width||y>height)continue;
      const distance=Math.hypot(x-width/2,y-height/2);
      // Names at the limb are too compressed to reliably indicate the land beneath.
      if(!chosen&&!hover&&zoom<3&&center.distanceTo(a.pos)>6200000)continue;
      const score=chosen?-2:hover?-1:distance/Math.min(width,height)+a.rank*(zoom<3 ? .35 : .09);
      candidates.push({...a,x,y,score,chosen,hover});
    }
    candidates.sort((a,b)=>a.score-b.score);
    for(const a of candidates){
      const prominent=a.chosen||a.hover;
      const size=prominent?(small?13:15):(small?11:12)+(zoom>=2.5?1:0);
      const half=Math.min(width/2-10,textWidth(a.name,size)/2+(prominent?13:zoom<2?10:5));
      const x=prominent?Math.max(half+5,Math.min(width-half-5,a.x)):a.x;
      const h=prominent?16:zoom<2?15:12;
      let rect,y;
      const marker=groups.find(g=>g.codes.includes(a.code));
      const gap=(marker?.count>1?25:19)+h;
      const offsets=prominent?[0,-gap,gap,-gap*2,gap*2]:[0];
      // At world scale, a displaced name can land on a neighboring country.
      if(!prominent&&marker?.codes.length===1&&zoom>=2.5)offsets.push(gap,-gap);
      for(const dy of offsets){
        y=a.y+dy;
        const test=box(x,y,half,h);
        if(test.left<3||test.right>width-3||test.top<3||test.bottom>height-3)continue;
        if(blocked.some(r=>intersects(r,test)))continue;
        rect=test;break;
      }
      if(!rect)continue;
      blocked.push(rect);hits.push({...rect,code:a.code});
      visible.add(a.code);
      let node=shown.get(a.code);
      if(!node){
        node=document.createElement('span');node.dataset.country=a.code;
        node.textContent=a.name;labels.append(node);shown.set(a.code,node);
      }
      const style=a.chosen?'chosen':a.hover?'hovered':'';
      if(node.className!==style)node.className=style;
      node.style.fontSize=size+'px';
      node.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
    }
    for(const [code,node] of shown)if(!visible.has(code)){node.remove();shown.delete(code);}
  }
  function at({x,y}){
    return hits.find(r=>x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom)?.code;
  }
  return {draw,at};
}
