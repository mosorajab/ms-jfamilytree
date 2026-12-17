import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {validate,kinship} from '../src/model.mjs';
const graph=JSON.parse(await readFile(new URL('../site-data/family-tree.json',import.meta.url),'utf8'));
test('published archive validates and includes the full family handover',()=>{
  assert.deepEqual(validate(graph),[]);
  assert.equal(graph.people.length,79);
  assert.equal(graph.relationships.length,132);
  assert.equal(graph.events.length,3);
  assert.equal(graph.notes.length,14);
  assert.equal(graph.open_questions.length,12);
  assert.equal(kinship(graph,...graph.focus_ids).label,'3rd cousins once removed');
});
