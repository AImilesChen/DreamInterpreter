import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createDemoStore} from '../public/frontend/demo-store.js';
import {getView, viewUrl} from '../lib/routes.mjs';

const source = JSON.parse(readFileSync(new URL('../docs/design/system/routes.json', import.meta.url)));
const routes = Object.fromEntries(Object.entries(source).map(([id, data]) =>
  [id, {...data, path: data.route === '全站弹层' ? '/' : data.route}]));
const store = () => {
  const data = new Map();
  return createDemoStore({
    getItem: key => data.get(key),
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  });
};

test('all design states resolve against their original routes in demo mode', () => {
  for (const [id, route] of Object.entries(routes)) {
    assert.equal(getView(routes, route.path, id, true), id);
    assert.ok(viewUrl(routes, id).startsWith(route.path));
  }
});
test('release does not serve demo success, staff or unrelated states', () => {
  assert.equal(getView(routes, '/subscription', 'active', false), 'plans');
  assert.equal(getView(routes, '/dream-interpretation', 'result', false), 'unavailable');
  assert.equal(getView(routes, '/admin/lexicon', 'admin-lexicon', false), 'admin-denied');
  assert.equal(getView(routes, '/dream-dictionary', 'result', true), 'dictionary');
  assert.equal(getView(routes, '/dream-art', 'home', true), null);
});
test('one free result consumes availability only on completion', () => {
  const demo = store();
  demo.start('A train dream', 'request');
  assert.equal(demo.remaining(demo.read()), 1);
  assert.equal(demo.start('Another dream', 'duplicate').id, 'request');
  demo.complete('duplicate');
  assert.equal(demo.remaining(demo.read()), 1);
  demo.complete('request');
  demo.complete('request');
  assert.equal(demo.remaining(demo.read()), 0);
  assert.equal(demo.start('Another dream', 'second').id, 'request');
});
test('saving is idempotent, requires the demo profile and edits preserve the result', () => {
  const demo = store();
  demo.start('A garden dream', 'request');
  demo.complete('request');
  assert.equal(demo.saveResult('entry'), null);
  demo.update(state => {state.profile = {demo: true};});
  assert.equal(demo.saveResult('entry'), 'entry');
  assert.equal(demo.saveResult('duplicate'), 'entry');
  demo.writeEntry('entry', {title: 'Garden', description: 'A quiet garden', date: ''});
  assert.equal(demo.read().entries.length, 1);
  assert.equal(demo.read().entries[0].interpretations, 1);
  demo.deleteEntry('entry');
  assert.deepEqual(demo.read().entries, []);
  assert.equal(demo.read().request.savedId, null);
});

import {canMeasure} from '../public/frontend/analytics.js';
test('analytics requires explicit consent on query-free public reading pages',()=>{
  const check=(path,choice='allow',id='G-EXAMPLE01')=>canMeasure(id,choice,new URL(path,'https://dreaminterpretation.online'));
  assert.equal(check('/dream-dictionary/snake'),true);
  for (const path of ['/','/account','/dream-interpretation','/admin/seo','/contact','/subscription',
    '/dream-dictionary?term=sample','/dream-dictionary#token','https://preview.example.test/dream-dictionary'])
    assert.equal(check(path),false);
  for(const value of ['reject',null,'']) assert.equal(check('/dream-dictionary',value),false);
  assert.equal(check('/dream-dictionary','allow',''),false);
});

import {integrationView} from '../lib/routes.mjs';
test('literal example screens stay in the design catalogue only',()=>{
  assert.equal(integrationView(routes,'/account','garden'),'signin');
  assert.equal(integrationView(routes,'/','waiting'),'home');
  assert.equal(integrationView(routes,'/account','journal'),'journal');
  assert.equal(integrationView(routes,'/dream-interpretation','result'),'result');
});
