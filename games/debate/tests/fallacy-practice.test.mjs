import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {renderLevelSnapshot} from '../scripts/export-content-book.mjs';

const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const source=JSON.parse(read('content/fallacies.json'));
const window={};
for(const f of ['game/fallacies.data.js','game/fallacy-model.js'])
  runInNewContext(read(f),{window});
const m=window.FallacyModel;
const plain=x=>JSON.parse(JSON.stringify(x));

test('eight bilingual patterns, sound examples and confusable neighbors are authored',()=>{
  assert.deepEqual(plain(window.DEBATE_FALLACIES),source);
  assert.equal(Object.keys(source.families).length,4);
  assert.equal(source.entries.length,8);
  assert.equal(new Set(source.entries.map(e=>e.id)).size,8);
  assert.equal(m.guided.length,9);
  const pair=x=>assert.ok(x.length===2&&x.every(s=>typeof s==='string'&&s.trim()));
  pair(source.motion);
  for(const f of Object.values(source.families)){pair(f.name);pair(f.question);}
  for(const e of source.entries){
    for(const key of ['label','term','rule','example','repair','why']) pair(e[key]);
    assert.ok(source.families[e.family]);
    assert.equal(e.lines.length,2);
    e.lines.forEach(pair);
    assert.equal(source.entries.find(x=>x.id===e.neighbors[0]).family,e.family);
    assert.equal(new Set(e.neighbors).size,e.neighbors.length);
  }
  source.sound.lines.forEach(pair);
});

test('all diagnostic and naming questions have exactly four distinct choices',()=>{
  for(const id of m.guided)for(let i=0;i<12;i++)for(const kind of ['family','type']){
    const labels=m.options(id,kind,i);
    assert.equal(labels.length,4);
    assert.equal(new Set(labels).size,4);
    assert.ok(labels.includes('sound'));
    assert.ok(labels.includes(kind==='family'?(m.byId[id]?.family??'sound'):id));
  }
  assert.equal(m.randomGuessProbability,.25);
});

test('review selects only misses and alternates statements without inflating the score',()=>{
  assert.equal(m.queue('direct',{})[0].variant,1);
  let stats=m.record({},'cause',1,false);
  assert.deepEqual(plain(m.queue('review',stats)),[{id:'cause',variant:0}]);
  assert.equal(stats.cause.hits,0);
  stats=m.record(stats,'cause',0,true);
  assert.equal(stats.cause.shown,2);
  assert.equal(stats.cause.hits,1);
  assert.equal(m.queue('review',stats).length,0);
});

test('Content Book export includes the diagnostic and two practice examples per pattern',()=>{
 const text=renderLevelSnapshot(JSON.parse(read('content/homework-levels.json')),'test-revision',source);
 assert.match(text,/Fallacy practice \/ 论证漏洞练习/);
 assert.equal((text.match(/^Practice statement \(EN\)/gm)??[]).length,16);
 assert.equal((text.match(/^Sound argument \(EN\)/gm)??[]).length,2);
});
