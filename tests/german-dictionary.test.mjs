import test from 'node:test';
import assert from 'node:assert/strict';
import {entries} from '../backend/dictionary.mjs';
import {sourceFor} from '../scripts/locales/catalog.mjs';
import articles from '../content/de/dictionary.json' with {type:'json'};

function checkText(text, key, original) {
  assert.equal(typeof text, 'string', key);
  assert.ok(text.trim(), key);
  assert.notEqual(text, original, key);
  assert.doesNotMatch(text, /\p{Script=Han}|�|(?<!\p{L})(?:the|your|what|when|without|you|which|could|would|Acorn|Delight|Ostrich|Seahorse|Raccoon|Iguana|Stork|Tadpoles?|Mantis|Eel|Ivy|Fliegenfisch|Vereinbere|Gebirg dir|Gebirde dir|der Tempo|einen Signal|ein bewahrte|Ein gemachte)(?!\p{L})/iu, key);
}

test('German dictionary covers the source text, including questions and related entries', () => {
  assert.deepEqual(Object.keys(articles).sort(), entries.map(e=>e.slug).sort());
  for (const entry of entries) {
    const id = entry.slug, source = sourceFor(entry), de = articles[id];
    assert.deepEqual(de.links, source.links, id);
    for (const field of ['lead','focus','life']) {
      checkText(de[field], id+'.'+field, source[field]);
    }
    assert.match(de.focus, /\?$/, id);
    assert.equal(de.overview.length, source.overview.length, id);
    de.overview.forEach((text,i)=>checkText(text, id+'.overview.'+i, source.overview[i]));
    for (const [field,width] of Object.entries({scenes:2,details:3,context:2,faq:2})) {
      const group = de[field], key = id+'.'+field;
      // Some entries have additional localized scenes beyond the original examples.
      if (field==='scenes') assert.ok(group.length>=source[field].length, key);
      else assert.equal(group.length, source[field].length, key);
      assert.equal(new Set(group.map(row=>row[0])).size, group.length, key);
      group.forEach((row,i)=>{
        assert.equal(row.length, width, key+'.'+i);
        row.forEach((text,j)=>checkText(text, key+'.'+i+'.'+j, source[field][i]?.[j]));
        if (field==='details') assert.match(row[2], /\?$/, key+'.'+i);
        if (field==='faq') assert.match(row[0], /\?$/, key+'.'+i);
      });
    }
  }
});

test('German examples keep the intended meaning of easily confused words', () => {
  const terms = {
    firefly: [/Glühwürmchen/, /Fliegenpilz|Fliegenfisch/],
    crab: [/Krabbe/, /\bKrake[n]?\b/],
    seal: [/Robbe/, /Schildkröte|\bSiegel\b/],
    whale: [/\bWal\b/, /eine Wale|kleinere Wale/],
    ferret: [/Frettchen/, /Fuchs|Füchse/],
    hedgehog: [/Igel/, /Hase|Hufeisen/],
    'guinea-pig': [/Meerschweinchen/, /\bKaninchen\b/],
    hummingbird: [/Kolibri/, /Hummel|Schmetterling/],
    rhinoceros: [/Nashorn/, /Rüsselschwein|Rüsselwal/],
    pufferfish: [/Kugelfisch/, /Pufferschwein|Inflation/],
    teeth: [/Zahn/, /\bChips?\b/],
    key: [/Schlüssel/, /Schlüsselkarte/],
    adoption: [/Adoption/, /Schlüsselkarte/],
    tadpole: [/Kaulquappe/, /Schwanzschwanz|Schwanzschwänze/],
    'oak-tree': [/Eichel/, /\bAcorn\b/],
  };
  for (const [id,[expected,wrong]] of Object.entries(terms)) {
    const {lead,links,...body} = articles[id];
    const text = Object.values(body).flat(2).join(' ');
    assert.match(text, expected, id);
    assert.doesNotMatch(text, wrong, id);
  }
});
