/** @typedef {{id:string,display_name:string,aliases:string,maiden_name:string,birth_date:string,birth_precision:string,death_date:string,death_precision:string,life_status:string,record_status:string,notes:string,photo?:string,source?:string,occupation?:string}} Person */
/** @typedef {{id:string,source_id:string,target_id:string,type:string,status:string,child_order:string|number,notes:string,source?:string}} Relationship */
/** @typedef {{version:string,as_of:string,focus_ids:string[],people:Person[],relationships:Relationship[],events:object[],notes:object[],open_questions:object[]}} Archive */
export const statuses = ['family_reported', 'oral_recollection', 'placeholder', 'provisional', 'inferred', 'archival_candidate'];
export const uncertain = status => ['provisional', 'inferred', 'archival_candidate'].includes(status);
export const accepted = status => status === 'family_reported' || status === 'oral_recollection';
export const types = ['biological_parent', 'adoptive_parent', 'spouse', 'sibling'];
export const label = value => String(value ?? '').replaceAll('_', ' ').replace(/^./, c => c.toUpperCase());
export const parentEdge = r => r.type === 'biological_parent' || r.type === 'adoptive_parent';
export const indexing = data => new Map(data.people.map(p => [p.id,p]));
export const allowedEdge = (r, includeUncertain) => includeUncertain || accepted(r.status);
export function visibleRelationships(data, includeUncertain = false) {
  const people = indexing(data);
  return data.relationships.filter(r => allowedEdge(r, includeUncertain) && (includeUncertain || !uncertain(people.get(r.source_id)?.record_status) && !uncertain(people.get(r.target_id)?.record_status)));
}
export function validate(data) {
  const errors = [];
  if (!data || typeof data !== 'object') return ['Archive must be an object.'];
  for (const key of ['people','relationships','events','notes','open_questions','focus_ids']) if (!Array.isArray(data[key])) errors.push(`${key} must be an array.`);
  if (errors.length) return errors;
  for (const key of ['people','relationships','events','notes','open_questions']) {
    const seen = new Set();
    for (const item of data[key]) {
      if (!item || typeof item.id !== 'string' || !item.id.trim() || seen.has(item.id)) errors.push(`Invalid or duplicate ID in ${key}: ${item?.id}`);
      seen.add(item?.id);
    }
  }
  if (errors.length) return errors;
  const ids = new Set(data.people.map(p => p.id));
  const strings = (entry, fields) => fields.every(field => typeof entry[field] === 'string');
  if (typeof data.version !== 'string' || typeof data.as_of !== 'string') errors.push('Invalid archive version or snapshot date.');
  const dateValid = (date, precision) => {
    if (!date) return !precision;
    if (precision === 'year' || precision === 'approx_year') return /^\d{4}$/.test(date);
    if (precision === 'month') return /^\d{4}-(0[1-9]|1[0-2])$/.test(date);
    if (precision === 'day' && /^\d{4}-\d{2}-\d{2}$/.test(date)) { const d = new Date(date+'T00:00:00Z'); return !isNaN(d) && d.toISOString().slice(0,10) === date; }
    return false;
  };
  for (const p of data.people) {
    if (p.occupation != null && typeof p.occupation !== 'string') errors.push(`Invalid occupation for ${p.id}`);
    if (!strings(p,['aliases','maiden_name','birth_date','birth_precision','death_date','death_precision','notes'])) errors.push(`Invalid person fields for ${p.id}`);
    if (typeof p.display_name !== 'string' || !p.display_name.trim()) errors.push(`Missing name for ${p.id}`);
    if (!statuses.includes(p.record_status) || !['living','deceased','unknown'].includes(p.life_status)) errors.push(`Invalid person status for ${p.id}`);
    for (const field of ['birth','death']) if (!dateValid(p[`${field}_date`],p[`${field}_precision`])) errors.push(`Invalid ${field} date/precision for ${p.id}`);
    if (p.photo && (typeof p.photo !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(p.photo) || p.photo.length > 4_300_000)) errors.push(`Invalid photo for ${p.id}`);
  }
  const pairs = new Set();
  for (const r of data.relationships) {
    if (!ids.has(r.source_id) || !ids.has(r.target_id) || r.source_id === r.target_id) errors.push(`Invalid endpoints for ${r.id}`);
    if (typeof r.notes !== 'string') errors.push(`Invalid relationship notes for ${r.id}`);
    if (!types.includes(r.type) || !statuses.includes(r.status)) errors.push(`Invalid relationship type/status for ${r.id}`);
    const ends = parentEdge(r) ? [r.source_id,r.target_id] : [r.source_id,r.target_id].sort();
    const key = JSON.stringify([r.type,...ends]);
    if (pairs.has(key)) errors.push(`Duplicate relationship: ${r.id}`);
    pairs.add(key);
    if (r.child_order !== '' && r.child_order != null && (!Number.isInteger(Number(r.child_order)) || Number(r.child_order)<1)) errors.push(`Invalid birth order for ${r.id}`);
  }
  for (const key of ['events','notes']) for (const entry of data[key]) {
    if (!Array.isArray(entry.person_ids) || !entry.person_ids.length || entry.person_ids.some(id => !ids.has(id))) errors.push(`Invalid person references for ${entry.id}`);
    if (!statuses.includes(entry.status)) errors.push(`Invalid status for ${entry.id}`);
    if (key==='events' && !strings(entry,['type','date','date_precision','place','detail'])) errors.push(`Invalid event fields for ${entry.id}`);
    if (key==='notes' && !strings(entry,['kind','text','source'])) errors.push(`Invalid note fields for ${entry.id}`);
    if (key==='events' && !dateValid(entry.date,entry.date_precision)) errors.push(`Invalid event date for ${entry.id}`);
  }
  for (const q of data.open_questions) if (!strings(q,['topic','detail','status'])) errors.push(`Invalid research question for ${q.id}`);
  if (data.focus_ids.some(id=>!ids.has(id))) errors.push('Invalid focal person.');
  const children = new Map(data.people.map(p => [p.id, []]));
  for (const r of data.relationships) if (r.type === 'biological_parent' && children.has(r.source_id)) children.get(r.source_id).push(r.target_id);
  const active = new Set(), done = new Set();
  function visit(id) {
    if (active.has(id)) return true;
    if (done.has(id)) return false;
    active.add(id);
    for (const child of children.get(id) || []) if (visit(child)) return true;
    active.delete(id); done.add(id); return false;
  }
  if (data.people.some(p => visit(p.id))) errors.push('Biological ancestry contains a cycle.');
  return errors;
}
/** Recorded upward paths and shortest distances through biological parent edges. */
export function ancestors(data, person, includeUncertain = false) {
  const parents = new Map();
  for (const r of visibleRelationships(data,includeUncertain)) if (r.type==='biological_parent') {
    if (!parents.has(r.target_id)) parents.set(r.target_id, []);
    parents.get(r.target_id).push(r.source_id);
  }
  const distance = new Map([[person,0]]), previous = new Map(), queue=[person];
  for (let i=0;i<queue.length;i++) {
    const id=queue[i];
    for (const parent of parents.get(id)||[]) {
      const d=distance.get(id)+1;
      if (!distance.has(parent)) { distance.set(parent,d); queue.push(parent); }
      if (!previous.has(parent)) previous.set(parent,[]);
      previous.get(parent).push(id);
    }
  }
  const paths = id => id===person ? [[person]] : (previous.get(id)||[]).flatMap(child=>paths(child).map(path=>[...path,id]));
  return {distance, paths};
}
const ordinal = n => `${n}${n%100>=11&&n%100<=13?'th':({1:'st',2:'nd',3:'rd'}[n%10]||'th')}`;
export function generationTitle(n) { return n===1?'parent':n===2?'grandparent':`${'great-'.repeat(n-2)}grandparent`; }
export function kinship(data, a, b, includeUncertain = false) {
  if (!data.people.some(p=>p.id===a)||!data.people.some(p=>p.id===b)) return {label:'Choose two recorded people',common:[],graphIds:new Set([a,b]),pathEdges:[],connections:[],unverified:false};
  const A=ancestors(data,a,includeUncertain), B=ancestors(data,b,includeUncertain);
  const common=[...A.distance].filter(([id])=>B.distance.has(id)).map(([id,n])=>({id,n,m:B.distance.get(id)}));
  // Retain common ancestors which are not ancestors of another common ancestor.
  const nearest=common.filter(c=>!common.some(other=>other.id!==c.id && ancestors(data,other.id,includeUncertain).distance.has(c.id)))
    .sort((x,y)=>x.n+x.m-y.n-y.m || Math.max(x.n,x.m)-Math.max(y.n,y.m));
  const classify = ({n,m}) => {
    if (n===0&&m===0) return 'Same person';
    if (n===0) return `First person is ${generationTitle(m)} of the second`;
    if (m===0) return `Second person is ${generationTitle(n)} of the first`;
    if (n===1&&m===1) return nearest.filter(c=>c.n===1&&c.m===1).length>1?'Siblings (two shared parents)':'Siblings (one known shared parent)';
    if (Math.min(n,m)===1) return `${Math.abs(n-m)===1?'Aunt/uncle and niece/nephew':`${'great-'.repeat(Math.abs(n-m)-1)}aunt/uncle and niece/nephew`}`;
    const removal=Math.abs(n-m);
    return `${ordinal(Math.min(n,m)-1)} cousins${removal?' '+(removal===1?'once':removal===2?'twice':`${removal} times`)+' removed':''}`;
  };
  const connections=visibleRelationships(data,includeUncertain).filter(r=>[a,b].includes(r.source_id)&&[a,b].includes(r.target_id));
  const graphIds=new Set([a,b]), edgeKeys=new Set();
  const detailed=nearest.map(c=>{
    const left=A.paths(c.id), right=B.paths(c.id);
    for (const path of [...left,...right]) for (let i=0;i<path.length;i++) { graphIds.add(path[i]); if (i) edgeKeys.add(JSON.stringify([path[i],path[i-1]])); }
    return {...c, label:classify(c),left,right};
  });
  const pathEdges=visibleRelationships(data,includeUncertain).filter(r=>r.type==='biological_parent' && edgeKeys.has(JSON.stringify([r.source_id,r.target_id])) || r.type==='spouse' && [a,b].includes(r.source_id)&&[a,b].includes(r.target_id));
  const unverified=pathEdges.some(r=>uncertain(r.status)) || [...graphIds].some(id=>uncertain(indexing(data).get(id)?.record_status));
  return {label:detailed.length?detailed[0].label:'No recorded biological connection', common:detailed, graphIds, pathEdges, connections, unverified};
}
/** Shortest recorded family connection, preserving each relationship's direction and confidence. */
export function familyConnection(data,a,b,includeUncertain=false) {
  if(a===b)return [];
  const graph=new Map(data.people.map(p=>[p.id,[]]));
  if(!graph.has(a)||!graph.has(b))return null;
  for(const r of visibleRelationships(data,includeUncertain)){
    graph.get(r.source_id).push({to:r.target_id,relationship:r,direction:'forward'});
    graph.get(r.target_id).push({to:r.source_id,relationship:r,direction:'reverse'});
  }
  const queue=[a],previous=new Map([[a,null]]);
  for(let i=0;i<queue.length;i++){
    const from=queue[i];
    if(from===b)break;
    for(const step of graph.get(from))if(!previous.has(step.to)){
      previous.set(step.to,{from,...step});queue.push(step.to);
    }
  }
  if(!previous.has(b))return null;
  const result=[];let current=b;
  while(current!==a){const step=previous.get(current);result.unshift(step);current=step.from;}
  return result;
}
export function stepLabel(step){
  const r=step.relationship;
  if(!parentEdge(r))return label(r.type);
  return (r.type==='adoptive_parent'?'Adoptive ':'Biological ')+(step.direction==='forward'?'child':'parent');
}
export function relatives(data,id,direction,includeUncertain=false) {
  const edges=visibleRelationships(data,includeUncertain).filter(parentEdge);
  const seen=new Set([id]), queue=[id];
  for (let i=0;i<queue.length;i++) for (const r of edges) {
    const from=direction==='up'?r.target_id:r.source_id, to=direction==='up'?r.source_id:r.target_id;
    if (from===queue[i]&&!seen.has(to)) { seen.add(to); queue.push(to); }
  }
  return seen;
}
export function searchPeople(data,query='') {
  const q=query.trim().toLocaleLowerCase();
  return data.people.filter(p=>[p.display_name,p.aliases,p.maiden_name].some(v=>String(v||'').toLocaleLowerCase().includes(q)));
}
export function formatDate(date,precision) {
  if (!date) return 'Unknown';
  if (precision==='approx_year') return `c. ${date}`;
  if (precision==='year') return date;
  const d=new Date(date+(precision==='month'?'-01':'')+'T12:00:00Z');
  return isNaN(d)?date:new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'short',...(precision==='day'?{day:'numeric'}:{}),timeZone:'UTC'}).format(d);
}
export const years = p => p.birth_date||p.death_date ? `${p.birth_date?(p.birth_precision==='approx_year'?'c. ':'')+p.birth_date.slice(0,4):'?'} – ${p.death_date?(p.death_precision==='approx_year'?'c. ':'')+p.death_date.slice(0,4):p.life_status==='living'?'present':'?'}` : label(p.life_status);
export function redact(data) {
  const ids=new Map(data.people.map((p,i)=>[p.id,`person-${i+1}`]));
  return {version:data.version,as_of:data.as_of,focus_ids:data.focus_ids.map(id=>ids.get(id)),people:data.people.map((p,i)=>({id:ids.get(p.id),display_name:`Person ${i+1}`,aliases:'',maiden_name:'',birth_date:'',birth_precision:'',death_date:'',death_precision:'',life_status:'unknown',record_status:p.record_status,notes:''})),relationships:data.relationships.map((r,i)=>({id:`relationship-${i+1}`,source_id:ids.get(r.source_id),target_id:ids.get(r.target_id),type:r.type,status:r.status,child_order:r.child_order,notes:''})),events:[],notes:[],open_questions:[]};
}
