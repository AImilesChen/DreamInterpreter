import {sourceScene,validatedScene} from '../cloudflare/art-scene.mjs';
import {readingPlan,parseReading} from '../cloudflare/deep-reading.mjs';
import {station,flight} from './recent-samples.mjs';
import {readingText} from '../public/frontend/reading-text.js';

import test from 'node:test';
import assert from 'node:assert/strict';
import {artDirection} from '../cloudflare/dream-style.mjs';
import {cloudflareArtist,falArtist} from '../cloudflare/fal.mjs';

const scenes=[
  ['submerged','I floated underwater among luminous jellyfish.'],
  ['space','I watched a planet from my spaceship above the city.'],
  ['impossible','My house floated over a forest.'],
  ['memory','In my childhood home my grandmother was waiting.'],
  ['watercolor','A lotus unfolded on the lake.'],
  ['city','I missed the last train in a rainy city.'],
  ['landscape','The snowy mountains reflected in the lake at sunrise.'],
  ['suspense','I was chased down a narrow hallway.'],
  ['cinema','There were two keys on a table.'],
  ['submerged','我在水下看到了水母。'],
  ['space','我在飞船上看着远处的星球。'],
  ['impossible','我家房子悬浮在森林上方。'],
  ['memory','爷爷牵着我的手，走过了童年的街道。'],
  ['city','深夜的地铁站只剩我一个人。'],
  ['landscape','清晨，我在湖边看日出。'],
  ['watercolor','湖面上盛开着莲花。'],
  ['suspense','我被困在陌生的走廊里。']
];

test('Dream scenes choose distinct, repeatable media without changing the scene',()=>{
  for(const [medium,scene] of scenes){
    assert.equal(artDirection(scene).medium,medium,scene);
    assert.deepEqual(artDirection(scene),artDirection(scene));
  }
  assert.equal(new Set(scenes.map(([,s])=>artDirection(s).medium)).size,9);
  assert.equal(artDirection('A trainer searched the full space for a seashell.').medium,'cinema');
});

test('Emotions affect composition without forcing fear into a mixed or negated scene',()=>{
  const frame=ending=>artDirection('I stood at a station. '+ending).direction;
  assert.match(frame('I was anxious.'),/tighter/);
  assert.match(frame('I felt calm.'),/spacious/);
  assert.match(frame('I was happy.'),/lively/);
  assert.equal(frame('I was no longer afraid.'),frame(''));
  assert.equal(frame('I was afraid but then I felt calm.'),frame(''));
});

test('Both providers receive the same scene-specific direction, with privacy, safety and legacy styles intact',async()=>{
  const image=btoa('\xff\xd8\xff'+'a'.repeat(1200)+'\xff\xd9');
  const prompts=[];
  const free=cloudflareArtist({AI:{run:async(_,body)=>{prompts.push(body.prompt);return {image};}}});
  const member=falArtist({FAL_KEY:'mock'},async(_,init)=>{
    const body=JSON.parse(init.body);
    assert.equal(body.enable_safety_checker,true);
    assert.equal(body.safety_tolerance,'1');
    prompts.push(body.prompt);
    return Response.json({images:[{url:'data:image/jpeg;base64,'+image}]});
  });
  const scene='At noon two red doors appeared. I went through the left one.';
  for(const artist of [free,member]){
    await artist(scene+' train@example.org https://test.invalid/spacecraft +1234567890','auto');
    await artist('My garden was full of flowers.','auto');
  }
  assert.equal(prompts.length,4);
  assert.deepEqual(prompts.slice(0,2),prompts.slice(2));
  assert.ok(prompts[0].startsWith(scene) && prompts[0].includes(artDirection(scene).direction));
  assert.ok(prompts[0].includes(scene));
  assert.doesNotMatch(prompts[0],/example|test.invalid|1234567890/);
  assert.match(prompts[1],/watercolor/);
  for(const prompt of prompts)assert.match(prompt,/fully clothed.*no nudity, graphic violence, photorealism or lettering/);
  await free('A spaceship in orbit.','moonlight');
  assert.match(prompts.at(-1),/hand-painted nocturne/);
  await assert.rejects(free(scene,'custom'),{code:'invalid_style'});
  assert.equal(prompts.length,5);
});

const cases=[
  [station,'我在车站赶列车。我拍玻璃，小女孩戴着红色手套，像我小时候的那双。','小女孩戴着红色手套',
    'At a train station, a girl wearing red gloves presses her palm against the train window as a traveler mirrors her hand from the platform.'],
  [flight,'I dreamed I was alone on stage. My microphone sounded like rain.','My microphone sounded like rain',
    'A single speaker holds a microphone on an empty stage, listening to the sound of rain coming from it.'],
];
test('A private scene accompanies the reading in the same response without changing report language or public text',()=>{
  for(const [report,dream,quote,scene] of cases){
    const visual={quote,scene},plan=readingPlan(dream);
    assert.match(plan.prompt,/visual.scene must be English/);
    const parsed=parseReading(JSON.stringify({...report,visual}),dream,plan.matches);
    assert.equal(parsed._art,scene);
    assert.equal(readingText(parsed),readingText(parseReading(JSON.stringify(report),dream,plan.matches)));
    for(const bad of [null,{}, {quote:'made up',scene},{quote,scene:'A family in a sunlit sitting room.'},
      {quote,scene:scene+' http://example.com'},{quote,scene:scene+' bloody scene'}]){
      assert.equal(parseReading(JSON.stringify({...report,visual:bad}),dream,plan.matches)._art,undefined);
    }
  }
});
test('Both art tiers lead with the same single scene, and older entries use local visual cues',async()=>{
  const image=btoa('\xff\xd8\xff'+'a'.repeat(1200)+'\xff\xd9'),prompts=[];
  const free=cloudflareArtist({AI:{run:async(_,body)=>{prompts.push(body.prompt);return {image};}}});
  const member=falArtist({FAL_KEY:'mock'},async(_,request)=>{
    prompts.push(JSON.parse(request.body).prompt);
    return Response.json({images:[{url:'data:image/jpeg;base64,'+image}]});
  });
  for(const [,dream,quote,scene] of cases){
    for(const artist of [free,member])await artist(dream,'auto',validatedScene(dream,{quote,scene}));
    assert.equal(prompts.at(-1),prompts.at(-2));
    assert.ok(prompts.at(-1).startsWith(scene));
    assert.ok(!prompts.at(-1).includes(dream));
  }
  assert.equal(prompts.length,4);
  const old=cases[0][1];
  assert.equal(artDirection(old).medium,'city');
  assert.match(sourceScene(old),/^Scene details: .*train.*red gloves.*girl/);
  assert.match(sourceScene('我走到舞台上。手里的话筒忽然传来雨声。'),/microphone.*stage.*rain/);
});

test('Chinese color and subject grounding also applies outside the station and theater examples',()=>{
  const dream='我走进森林，看见一只白狼。';
  assert.match(sourceScene(dream),/white wolf/);
  assert.equal(validatedScene(dream,{quote:'一只白狼',scene:'A family sits together in a sunlit room.'}),undefined);
  const scene='A white wolf stands still among the trees of a dense forest.';
  assert.equal(validatedScene(dream,{quote:'一只白狼',scene}),scene);
});
