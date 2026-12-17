import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validate,kinship} from '../src/model.mjs';
const graph=JSON.parse(await readFile(new URL('../site-data/family-tree.json',import.meta.url),'utf8'));
test('published archive validates and includes the full family handover',()=>{
  assert.deepEqual(validate(graph),[]);
  assert.equal(graph.people.length,90);
  assert.equal(graph.relationships.length,159);
  assert.equal(graph.events.length,3);
  assert.equal(graph.notes.length,15);
  assert.equal(graph.open_questions.length,12);
  assert.equal(kinship(graph,...graph.focus_ids).label,'3rd cousins once removed');
  assert.equal(kinship(graph,'yo','ms').label,'First person is great-grandparent of the second');
  for (const id of ['rajab_habib','rajab_majid','rajab_akbar','rajab_mohamed','yo','ac6a1950-a155-4a63-b1e6-e0fb71389bb3','rajab_hawa','rajab_sogra']) {
    for (const parent of ['rosendeen_hajee','rajab_hafijaan']) assert.ok(graph.relationships.some(r=>r.source_id===parent&&r.target_id===id&&r.type==='biological_parent'&&r.status==='family_reported'));
  }
});

test('confirmed and research views keep siblings and spouse pairs on the same generation',async()=>{
  const {layoutGraph,connectionGeometry,CARD_W,CARD_H,X_GAP,Y_GAP}=await import('../src/layout.mjs');
  const {visibleRelationships,uncertain,parentEdge}=await import('../src/model.mjs');
  for(const research of [false,true]) {
    const edges=visibleRelationships(graph,research);
    const linked=new Set(edges.flatMap(r=>[r.source_id,r.target_id]));
    const people=graph.people.filter(p=>research||!uncertain(p.record_status)&&(p.record_status!=='placeholder'||linked.has(p.id)));
    const {positions}=layoutGraph(people,edges,graph.focus_ids);
    const position=id=>positions.get(id);
    assert.equal(positions.size,people.length);
    for(const id of ['razia','fauzia','mumtaz','riyaz'])assert.equal(position(id).y,position('abdul_qadir').y,id);
    assert.equal(position('jahaan').y,position('ms').y);
    assert.ok(Math.abs(Math.abs(position('jahaan').x-position('ms').x)-CARD_W-X_GAP)<.01);
    for(const r of edges) {
      const a=position(r.source_id),b=position(r.target_id);
      if(parentEdge(r))assert.ok(b.y>a.y,r.id);
      if(r.type==='sibling'||r.type==='spouse')assert.equal(a.y,b.y,r.id);
    }
    // Siblings known through parent records also stay together and preserve birth order.
    const families=new Map();
    for(const r of edges.filter(parentEdge)) {
      if(!families.has(r.source_id))families.set(r.source_id,[]);
      families.get(r.source_id).push(r);
    }
    for(const [parent,children] of families){
      assert.equal(new Set(children.map(r=>position(r.target_id).y)).size,1,parent);
      const ordered=children.filter(r=>r.child_order).sort((a,b)=>Number(a.child_order)-Number(b.child_order));
      ordered.forEach((r,i)=>{if(i)assert.ok(position(r.target_id).x>position(ordered[i-1].target_id).x,parent);});
    }
    const cards=[...positions.values()];
    for(const [i,a] of cards.entries()) for(const b of cards.slice(i+1)) {
      assert.ok(a.y!==b.y||Math.abs(a.x-b.x)>=CARD_W-.01,'cards must not overlap');
    }
    const {paths}=connectionGeometry(edges,positions);
    const siblingPaths=paths.filter(p=>p.relationship.type==='sibling');
    for(const link of edges.filter(r=>r.type==='sibling')){
      const {source_id:a,target_id:b}=link;
      const shared=[...families.values()].some(children=>
        children.some(r=>r.target_id===a)&&children.some(r=>r.target_id===b));
      const dotted=siblingPaths.some(p=>p.relationship.source_id===a&&p.ids.includes(b));
      assert.equal(dotted,!shared,link.id);
    }
    assert.equal(position('abdul_qadir').y-position('yo').y,CARD_H+Y_GAP);
  }
});

test('Abdul Kader spelling is corrected in the published archive and older copies',async()=>{
  const {applyNameCorrections}=await import('../src/storage.mjs');
  const person=graph.people.find(p=>p.id==='abdul_qadir');
  assert.equal(person.display_name,'Abdul Kader Rajab');
  const old=structuredClone(graph);
  const previous=old.people.find(p=>p.id===person.id);
  previous.display_name='Abdul Qadir Rajab';
  previous.notes='A browser-local edit';
  const corrected=applyNameCorrections(old);
  assert.equal(corrected.people.find(p=>p.id===person.id).display_name,'Abdul Kader Rajab');
  assert.equal(corrected.people.find(p=>p.id===person.id).notes,previous.notes);
  assert.equal(applyNameCorrections(corrected),corrected);
  previous.display_name='A separately edited name';
  assert.equal(applyNameCorrections(old),old);
});
