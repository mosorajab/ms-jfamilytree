import test from 'node:test';
import assert from 'node:assert/strict';
import {validate,kinship,familyConnection,redact,stepLabel} from '../src/model.mjs';
import {layoutGraph} from '../src/layout.mjs';
const person=id=>({id,display_name:`Test person ${id}`,aliases:'',maiden_name:'',birth_date:'',birth_precision:'',death_date:'',death_precision:'',life_status:'unknown',record_status:'family_reported',notes:''});
const edge=(source_id,target_id,type='biological_parent',status='family_reported')=>({id:`${source_id}-${target_id}-${type}`,source_id,target_id,type,status,child_order:'',notes:''});
const make=()=>({version:'1.0.0',as_of:'2000-01-01',focus_ids:['a','b'],people:['root','a1','b1','a','b','c','adopted'].map(person),relationships:[edge('root','a1'),edge('root','b1'),edge('a1','a'),edge('b1','b'),edge('a','b','spouse'),edge('a','adopted','adoptive_parent'),edge('root','c','biological_parent','provisional')],events:[],notes:[],open_questions:[]});
test('synthetic graph validates and computes biological cousins',()=>{const graph=make();assert.deepEqual(validate(graph),[]);const result=kinship(graph,'a','b');assert.equal(result.label,'1st cousins');assert.equal(result.common[0].id,'root');assert.equal(result.connections[0].type,'spouse');});
test('adoptive and provisional connections retain distinct meanings',()=>{const graph=make();assert.equal(kinship(graph,'a','adopted').label,'No recorded biological connection');assert.equal(stepLabel(familyConnection(graph,'adopted','a')[0]),'Adoptive parent');assert.equal(kinship(graph,'a','c').label,'No recorded biological connection');assert.equal(kinship(graph,'a','c',true).unverified,true);});
test('duplicate relationships and ancestry cycles are rejected',()=>{const graph=make();graph.relationships.push({...graph.relationships[0],id:'dup'});assert.match(validate(graph).join(),/Duplicate relationship/);graph.relationships.pop();graph.relationships.push(edge('a','root'));assert.match(validate(graph).join(),/cycle/);});
test('layout preserves canonical identities and redacted export removes names',()=>{const graph=make();const layout=layoutGraph(graph.people,graph.relationships);assert.equal(layout.positions.size,graph.people.length);const redacted=redact(graph);assert.deepEqual(validate(redacted),[]);assert.equal(redacted.people[0].display_name,'Person 1');assert.equal(kinship(redacted,...redacted.focus_ids).label,'1st cousins');});

test('shared ancestry for a non-focal pair retains both parents and omits more distant ancestors',()=>{
  const graph=make();
  graph.people.push(person('otherParent'),person('sibling'));
  graph.relationships.push(edge('a1','sibling'),edge('otherParent','sibling'),edge('otherParent','a'));
  const result=kinship(graph,'sibling','a');
  assert.equal(result.label,'Siblings (two shared parents)');
  assert.deepEqual(new Set(result.common.map(c=>c.id)),new Set(['a1','otherParent']));
  assert.equal(result.graphIds.has('root'),false);
  for(const c of result.common){
    assert.deepEqual(c.left,[['sibling',c.id]]);
    assert.deepEqual(c.right,[['a',c.id]]);
  }
});

test('a direct ancestor is the endpoint whichever person is selected first',()=>{
  const graph=make();
  for(const [a,b] of [['root','b'],['b','root']]){
    const result=kinship(graph,a,b);
    assert.equal(result.common.length,1);
    const [ancestor]=result.common;
    assert.equal(ancestor.id,'root');
    const path=id=>id==='root'?['root']:['b','b1','root'];
    assert.deepEqual(ancestor.left,[path(a)]);
    assert.deepEqual(ancestor.right,[path(b)]);
    assert.equal(result.pathEdges.length,2);
  }
});
