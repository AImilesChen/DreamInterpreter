import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {countries} from '../public/frontend/gallery-options.js';
import {countryLabels} from '../public/frontend/globe-labels.js';

const centres=JSON.parse(readFileSync(new URL('../public/map/centres.json',import.meta.url)));
const names=new Intl.DisplayNames(['en'],{type:'region'});

function fixture(){
  const nodes=new Set();
  const root={clientWidth:358,clientHeight:360,prepend(){},ownerDocument:{
    createElement:()=>({
      setAttribute(){},dataset:{},style:{},append(node){nodes.add(node);},remove(){nodes.delete(this);},
      getContext:()=>({measureText:text=>({width:text.length*8})})
    })
  }};
  const map={
    getZoom:()=>1,getCenter:()=>({distanceTo:()=>0}),
    project:()=>({x:179,y:180}),transform:{isLocationOccluded:()=>false}
  };
  const lib={LngLat:{convert:pos=>pos}};
  return {nodes,map,labels:countryLabels(root,map,lib,centres,names)};
}

test('Every searchable region can be labeled and selected, including small territories',()=>{
  const {labels,nodes}=fixture();
  for(const code of countries){
    const [lng,lat]=centres[code];
    assert.ok(Math.abs(lng)<=180&&Math.abs(lat)<=90);
    labels.draw([],code,'');
    assert.equal(nodes.size,1);
    assert.equal([...nodes][0].textContent,names.of(code));
    assert.equal(labels.at({x:179,y:180}),code);
  }
});

test('Place names leave room for dream markers and disappear behind the globe',()=>{
  const {labels,nodes,map}=fixture();
  const groups=[{country:'KZ',codes:['KZ'],count:3,x:179,y:180}];
  labels.draw(groups,'KZ','');
  assert.equal(labels.at({x:179,y:180}),undefined);
  assert.equal([...nodes][0].dataset.country,'KZ');
  map.transform.isLocationOccluded=()=>true;
  labels.draw(groups,'KZ','');
  assert.equal(nodes.size,0);
});

test('Zooming in reveals small regions while hovering identifies them at any scale',()=>{
  const {labels,map,nodes}=fixture();
  map.transform.isLocationOccluded=pos=>pos!==centres.MC;
  labels.draw([],'','');
  assert.equal(nodes.size,0);
  labels.draw([],'','MC');
  assert.equal(labels.at({x:179,y:180}),'MC');
  map.getZoom=()=>4;
  labels.draw([],'','');
  assert.equal(labels.at({x:179,y:180}),'MC');
});
