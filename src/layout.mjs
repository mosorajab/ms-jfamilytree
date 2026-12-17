import {parentEdge} from './model.mjs';

export const CARD_W=142, CARD_H=151, X_GAP=22, Y_GAP=86, PORTRAIT=28, PAD=32;

function disjointSets(ids) {
  const parents = new Map(ids.map(id => [id,id]));
  const root = id => parents.get(id) === id ? id : root(parents.get(id));
  return {parents, root, join(a,b){parents.set(root(b),root(a));}};
}

function addTo(map,key,value) {
  if (!map.has(key)) map.set(key,[]);
  map.get(key).push(value);
}

function generationGraph(ids,parents,root) {
  const groups = new Map();
  for (const id of ids) {
    const key=root(id);
    if (!groups.has(key)) groups.set(key,{key,ids:[],rank:0,in:new Set(),out:new Set()});
    groups.get(key).ids.push(id);
  }
  for (const r of parents) {
    const a=root(r.source_id), b=root(r.target_id);
    if (a===b) return null;
    groups.get(a).out.add(b);
    groups.get(b).in.add(a);
  }
  const pending=new Map([...groups].map(([key,g])=>[key,g.in.size]));
  const queue=[...groups.values()].filter(g=>!g.in.size);
  for (let i=0;i<queue.length;i++) {
    const g=queue[i];
    for (const key of g.out) {
      const child=groups.get(key);
      child.rank=Math.max(child.rank,g.rank+1);
      pending.set(key,pending.get(key)-1);
      if (!pending.get(key)) queue.push(child);
    }
  }
  if (queue.length!==groups.size) return null;
  // Each family whose own ancestors are unknown can sit next to its children.
  // A longer ancestral path elsewhere in the tree should not put it at the top.
  for (const g of queue.slice().reverse()) {
    if (g.out.size) g.rank=Math.min(...[...g.out].map(key=>groups.get(key).rank))-1;
  }
  return groups;
}

function relatedPairs(groups) {
  return [...groups.values()].flatMap(ids=>ids.slice(1).map(id=>[ids[0],id]));
}

function generationGroups(ids,parentLinks,unions,siblings) {
  const ranks=disjointSets(ids);
  const pairs=[...unions,...siblings];
  for (const [a,b] of pairs) ranks.join(a,b);
  let groups=generationGraph(ids,parentLinks,ranks.root);
  if (groups) return groups;

  // A marriage or blended family can link different generations. Keep the
  // parent-child order in those cases, accepting every compatible alignment.
  const safe=disjointSets(ids);
  if (!generationGraph(ids,parentLinks,safe.root)) return null;
  for (const [a,b] of pairs) {
    const from=safe.root(a), to=safe.root(b);
    if (from===to) continue;
    safe.parents.set(to,from);
    if (!generationGraph(ids,parentLinks,safe.root)) safe.parents.set(to,to);
  }
  return generationGraph(ids,parentLinks,safe.root);
}

function siblingOrder(a,b,parentRecords) {
  for (const id of a.ids) for (const other of b.ids) {
    for (const parent of parentRecords.get(id)||[]) {
      if (!parent.child_order) continue;
      const match=(parentRecords.get(other)||[]).find(r=>r.source_id===parent.source_id && r.child_order);
      if (match && Number(parent.child_order)!==Number(match.child_order)) {
        return Number(parent.child_order)-Number(match.child_order);
      }
    }
  }
  return 0;
}

// Sort sibling units using recorded birth order as a precedence constraint.
// A comparator alone can violate an order when a unit joins two families.
function orderSiblingUnits(units,desired,parentRecords,orderOf) {
  const available=units.slice().sort((a,b)=>desired.get(a)-desired.get(b)||orderOf(a)-orderOf(b));
  const ordered=[];
  while (available.length) {
    const index=available.findIndex(unit=>available.every(other=>other===unit||siblingOrder(other,unit,parentRecords)>=0));
    ordered.push(available.splice(Math.max(0,index),1)[0]);
  }
  return ordered;
}

/** Deterministic family layout with aligned siblings, adjacent couples and
 * compact parent/child branches. Records and their confidence are unaffected. */
export function layoutGraph(people,edges,focusIds=[]) {
  const ids=people.map(p=>p.id);
  const positions=new Map();
  if (!ids.length) return {positions,width:400,height:200};
  const known=new Set(ids);
  const links=edges.filter(r=>known.has(r.source_id)&&known.has(r.target_id));
  const focal=new Set(focusIds);
  const focalParents=new Set(links.filter(r=>parentEdge(r)&&focal.has(r.target_id)).map(r=>r.source_id));
  function weight(a,b) {
    if(focal.has(a)||focal.has(b))return 10;
    if(focalParents.has(a)||focalParents.has(b))return 2;
    return 1;
  }
  function weightedMean(values) {
    return values.reduce((sum,v)=>sum+v.target*v.weight,0)/values.reduce((sum,v)=>sum+v.weight,0);
  }
  const parentLinks=links.filter(parentEdge), parentRecords=new Map(), parents=new Map(), children=new Map();
  for (const r of parentLinks) {
    addTo(parentRecords,r.target_id,r);
    addTo(parents,r.target_id,r.source_id);
    addTo(children,r.source_id,r.target_id);
  }
  const unions=[...links.filter(r=>r.type==='spouse').map(r=>[r.source_id,r.target_id]),...relatedPairs(parents)];
  const siblings=[...links.filter(r=>r.type==='sibling').map(r=>[r.source_id,r.target_id]),...relatedPairs(children)];
  const groups=generationGroups(ids,parentLinks,unions,siblings);
  if (!groups) {
    ids.forEach((id,i)=>positions.set(id,{x:PAD+i*(CARD_W+X_GAP),y:PAD}));
    return {positions,width:PAD*2+ids.length*(CARD_W+X_GAP),height:CARD_H+PAD*2};
  }

  const rankOf=new Map([...groups.values()].flatMap(g=>g.ids.map(id=>[id,g.rank])));
  const partners=disjointSets(ids);
  for (const [a,b] of unions) if(rankOf.get(a)===rankOf.get(b)) partners.join(a,b);

  const rows=[];
  for (const g of groups.values()) {
    const units=new Map();
    for (const id of g.ids) addTo(units,partners.root(id),id);
    g.units=[...units.values()].map(ids=>({ids,width:ids.length*CARD_W+(ids.length-1)*X_GAP}));
    g.width=g.units.reduce((sum,u)=>sum+u.width,0)+(g.units.length-1)*X_GAP*1.4;
    (rows[g.rank]??=[]).push(g);
  }
  const gap=X_GAP*2.5, innerGap=X_GAP*1.4;
  const rowWidth=row=>row.reduce((sum,g)=>sum+g.width,0)+(row.length-1)*gap;
  const width=Math.max(400,...rows.map(rowWidth))+PAD*2;
  const peopleOrder=new Map(ids.map((id,i)=>[id,i]));
  const orderOf=unit=>Math.min(...unit.ids.map(id=>peopleOrder.get(id)));
  const center=id=>positions.get(id).x+CARD_W/2;

  function packRow(row,rank) {
    let x=(width-rowWidth(row))/2;
    for (const g of row) {
      for (const u of g.units) {
        for (const [i,id] of u.ids.entries()) positions.set(id,{x:x+i*(CARD_W+X_GAP),y:PAD+rank*(CARD_H+Y_GAP)});
        x+=u.width+innerGap;
      }
      x+=gap-innerGap;
    }
  }
  rows.forEach(packRow);

  // Sweep from ancestors down and descendants up to keep connected branches
  // near one another. Within a sibling group, use recorded birth order.
  function desiredLeft(unit,directions) {
    const left=Math.min(...unit.ids.map(id=>positions.get(id).x));
    const targets=unit.ids.flatMap(id=>directions.flatMap(direction=>(direction.get(id)||[]).map(other=>({
      target:center(other)-(center(id)-left),
      weight:weight(id,other)
    }))));
    return targets.length?weightedMean(targets):left;
  }
  function desiredCenter(unit,up) {
    return desiredLeft(unit,[up?parents:children])+unit.width/2;
  }
  for (let pass=0;pass<6;pass++) {
    const up=pass%2===0;
    const indices=rows.map((_,i)=>i);
    if (!up) indices.reverse();
    for (const rank of indices) {
      const row=rows[rank];
      for (const g of row) {
        const desired=new Map(g.units.map(u=>[u,desiredCenter(u,up)]));
        g.units=orderSiblingUnits(g.units,desired,parentRecords,orderOf);
      }
      const desired=new Map(row.map(g=>[g,desiredCenter(g,up)]));
      row.sort((a,b)=>desired.get(a)-desired.get(b)||orderOf(a)-orderOf(b));
      packRow(row,rank);
    }
  }

  // Score alternative orders without splitting couples or changing recorded birth order.
  const layoutLinks=links.filter(r=>r.type!=='spouse');
  // Keep sibling households contiguous, even when a spouse comes from
  // another branch. Penalise an unrelated household between two siblings.
  const households=new Map();
  for(const row of rows)for(const group of row){
    for(const unit of group.units)for(const id of unit.ids)households.set(id,unit);
  }
  // Compare whole households across each generation gap. If two households
  // have their children in the reverse order, the connectors have to cross.
  const betweenRows=new Map();
  for(const [child,sources] of parents){
    const first=sources[0];
    const key=rankOf.get(first)+'/'+rankOf.get(child);
    addTo(betweenRows,key,{parent:households.get(first),child});
  }
  const pairs=[];
  for(const families of betweenRows.values()){
    for(const [i,a] of families.entries()){
      for(const b of families.slice(i+1)){
        if(a.parent!==b.parent)pairs.push([a,b]);
      }
    }
  }
  const siblingSets=[...children.values()].filter(group=>group.length>1);
  function connectorCost() {
    let separation=0;
    for(const group of siblingSets){
      const units=new Set(group.map(id=>households.get(id)));
      const xs=[...units].map(unit=>positions.get(unit.ids[0]).x);
      const ends=[...units].map(unit=>positions.get(unit.ids.at(-1)).x+CARD_W);
      const occupied=[...units].reduce((sum,unit)=>sum+unit.width,0);
      separation+=Math.max(0,Math.max(...ends)-Math.min(...xs)-occupied-innerGap*(units.size-1));
    }
    let crossings=0;
    for(const [a,b] of pairs){
      const above=center(a.parent.ids[0])-center(b.parent.ids[0]);
      const below=center(a.child)-center(b.child);
      if(above*below<0)crossings++;
    }
    return crossings*CARD_W*3+8*separation+layoutLinks.reduce((sum,r)=>{
      const distance=Math.abs(center(r.source_id)-center(r.target_id));
      return sum+(distance+distance*distance/width)*(r.type==='sibling' ? .6 : weight(r.source_id,r.target_id));
    },0);
  }
  function shiftUnit(unit,delta) {
    for (const id of unit.ids) positions.get(id).x+=delta;
  }
  function swapAdjacent(sequence,index){
    const a=sequence[index],b=sequence[index+1];
    const leftA=Math.min(...a.ids.map(id=>positions.get(id).x));
    const leftB=Math.min(...b.ids.map(id=>positions.get(id).x));
    shiftUnit(a,leftB-leftA+b.width-a.width);
    shiftUnit(b,leftA-leftB);
    sequence[index]=b;
    sequence[index+1]=a;
  }
  function shortenConnections() {
    let cost=connectorCost();
    for (let pass=0;pass<6;pass++) {
      let changed=false;
      const sequences=rows.flatMap(row=>[row,...row.map(g=>g.units)]);
      for (const sequence of sequences) {
        // Inserting a household several places over lets its children
        // stay together even when the first adjacent swap costs more.
        for(const unit of sequence.slice()){
          const start=sequence.indexOf(unit);
          let best=start;
          for(const direction of [-1,1]){
            let index=start;
            for(let next=index+direction;sequence[next];next+=direction){
              const other=sequence[next];
              if(siblingOrder(unit,other,parentRecords)*direction<0)break;
              swapAdjacent(sequence,Math.min(index,next));
              const score=connectorCost();
              if(score<cost-.01){best=next;cost=score;}
              index=next;
            }
            // Restore the original positions for the other direction.
            while(index!==start){
              const prev=index-direction;
              swapAdjacent(sequence,Math.min(index,prev));
              index=prev;
            }
          }
          if(best===start)continue;
          const step=Math.sign(best-start);
          for(let i=start;i!==best;i+=step)swapAdjacent(sequence,Math.min(i,i+step));
          changed=true;
        }
      }
      if(!changed)break;
    }
  }
  shortenConnections();

  // Move each family towards its nearest recorded generations without ever
  // overlapping adjacent family blocks. Narrow rows can use the empty space
  // beneath their own branches instead of being centered under the entire tree.
  for (let pass=0;pass<4;pass++) {
    const indices=rows.map((_,i)=>i);
    if (pass%2) indices.reverse();
    for (const rank of indices) {
      const row=rows[rank];
      const targets=row.map(g=>desiredLeft(g,[parents,children]));
      // Project the requested positions onto the minimum spacing constraints.
      let packed=PAD;
      const blocks=[];
      for (const [i,g] of row.entries()) {
        const offset=packed;
        packed+=g.width+gap;
        blocks.push({first:i,last:i,count:1,sum:targets[i]-offset});
        while(blocks.length>1) {
          const b=blocks.at(-1),a=blocks.at(-2);
          if (a.sum/a.count<=b.sum/b.count) break;
          blocks.splice(-2,2,{first:a.first,last:b.last,count:a.count+b.count,sum:a.sum+b.sum});
        }
      }
      const free=Math.max(0,width-PAD*2-rowWidth(row));
      packed=PAD;
      for (const b of blocks) {
        const shift=Math.max(0,Math.min(free,b.sum/b.count));
        for (let i=b.first;i<=b.last;i++) {
          const g=row[i], oldLeft=Math.min(...g.ids.map(id=>positions.get(id).x)), delta=packed+shift-oldLeft;
          for (const id of g.ids) positions.get(id).x+=delta;
          packed+=g.width+gap;
        }
      }
    }
  }
  shortenConnections();
  // When a couple joins two large families, use any remaining space in
  // their row to balance the horizontal spans to both sets of parents.
  for(const [rank,row] of rows.entries()){
    const group=row.find(g=>g.ids.some(id=>focal.has(id)));
    if(!group)continue;
    const couple=group.units.find(u=>u.ids.some(id=>focal.has(id)));
    const left=g=>Math.min(...g.ids.map(id=>positions.get(id).x));
    const offset=desiredLeft(couple,[parents])-left(couple);
    const block=rows.slice(rank).flat();
    const start=Math.min(...block.map(left));
    const end=Math.max(...block.map(g=>left(g)+g.width));
    const delta=Math.max(PAD-start,Math.min(offset,width-PAD-end));
    for(const g of block)shiftUnit(g,delta);
    break;
  }
  // Use open space in the parent row to bring each household closer
  // to its children. Hold the focal row steady while adjusting its parents.
  for(const row of rows){
    if(!row.some(g=>g.ids.some(id=>focalParents.has(id))))continue;
    const left=group=>Math.min(...group.ids.map(id=>positions.get(id).x));
    const units=row.slice().sort((a,b)=>left(a)-left(b));
    for(const unit of units){
      const family=unit.units.find(u=>u.ids.some(id=>focalParents.has(id)));
      if(!family)continue;
      const offset=desiredLeft(family,[children])-positions.get(family.ids[0]).x;
      const direction=Math.sign(offset);
      if(!direction)continue;
      const index=units.indexOf(unit);
      const neighbors=direction<0?units.slice(0,index+1).reverse():units.slice(index);
      const limit=direction<0?PAD:width-PAD;
      let space=limit;
      const edge=u=>left(u)+(direction>0?u.width:0);
      for(const other of neighbors.slice(1))space-=direction*(other.width+gap);
      let shift=direction*Math.min(Math.abs(offset),Math.max(0,direction*(space-edge(unit))));
      for(const other of neighbors){
        if(other!==unit){
          const near=edge(other)-direction*other.width;
          shift=direction*Math.max(0,direction*(space-near));
        }
        shiftUnit(other,shift);
        space=edge(other)+direction*gap;
      }
    }
  }
  return {positions,width,height:PAD*2+rows.length*CARD_H+(rows.length-1)*Y_GAP};
}

/** Find space for a long connector in the gaps between intermediate cards. */
function verticalChannel(preferred,top,bottom,positions) {
  const blocked=[...positions.values()]
    .filter(p=>p.y>top && p.y<bottom)
    // Close the gap between partners so a distant ancestor's line
    // cannot pass through their marriage diamond.
    .map(p=>[p.x-X_GAP/2-1,p.x+CARD_W+X_GAP/2+1])
    .sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for (const interval of blocked) {
    const last=merged.at(-1);
    if (last && interval[0]<=last[1]) last[1]=Math.max(last[1],interval[1]);
    else merged.push(interval);
  }
  const overlap=merged.find(([left,right])=>preferred>left && preferred<right);
  if (!overlap) return preferred;
  return preferred-overlap[0]<overlap[1]-preferred?overlap[0]:overlap[1];
}

// Round only turns. Keep shared endpoints exact, even on very short runs.
const BEND=12;
function route(...points){
  const line=[];
  for(const point of points){
    const [x,y]=point, b=line.at(-1), a=line.at(-2);
    if(b&&b[0]===x&&b[1]===y)continue;
    if(a&&((a[0]===x&&b[0]===x)||(a[1]===y&&b[1]===y)))line.pop();
    line.push(point);
  }
  let [x,y]=line[0], d=`M${x} ${y}`;
  function straight(u,v){
    if(x!==u)d+=` H${u}`;
    if(y!==v)d+=` V${v}`;
    x=u;y=v;
  }
  for(let i=1;i<line.length-1;i++){
    const [a,b]=line[i-1],[u,v]=line[i],[c,e]=line[i+1];
    const before=Math.hypot(u-a,v-b),after=Math.hypot(c-u,e-v);
    const r=Math.min(BEND,i===1?before:before/2,i===line.length-2?after:after/2);
    straight(u+Math.sign(a-u)*r,v+Math.sign(b-v)*r);
    x=u+Math.sign(c-u)*r;
    y=v+Math.sign(e-v)*r;
    d+=` Q${u} ${v} ${x} ${y}`;
  }
  straight(...line.at(-1));
  return d;
}

/** Route connections with shared family rails and separate lanes in each gap.
 * Each path retains the original relationship type and confidence. */
export function connectionGeometry(edges,positions) {
  const childBranches=new Map();
  const paths=[], rings=[], dots=[], parentsByChild=new Map(), siblingGroups=new Map();
  const spouses=new Set();
  const pairKey=(a,b)=>JSON.stringify([a,b].sort());
  const cardCenter=p=>p.x+CARD_W/2;
  let branch;
  const addPath=(d,r,ids=[r.source_id,r.target_id])=>paths.push({d,relationship:r,ids,branch});
  const visible=edges.filter(r=>positions.has(r.source_id)&&positions.has(r.target_id));
  // Index only the parents drawn in this view, regardless of record order.
  for(const r of visible){
    if(parentEdge(r))addTo(parentsByChild,r.target_id,r);
  }
  function shareParent(a,b){
    const first=parentsByChild.get(a);
    const second=parentsByChild.get(b);
    return first?.some(parent=>second?.some(other=>other.source_id===parent.source_id));
  }
  for (const r of visible) {
    if(parentEdge(r))continue;
    if(r.type==='sibling'&&shareParent(r.source_id,r.target_id))continue;
    const a=positions.get(r.source_id), b=positions.get(r.target_id);
    if (r.type==='spouse') spouses.add(pairKey(r.source_id,r.target_id));
    if (r.type==='sibling' && a.y===b.y) {
      const key=JSON.stringify([r.source_id,r.status]);
      addTo(siblingGroups,key,r);
      continue;
    }
    if (a.y===b.y) {
      const left=a.x<b.x?a:b,right=a.x<b.x?b:a;
      const x1=cardCenter(left)+PORTRAIT,x2=cardCenter(right)-PORTRAIT,y=a.y+PORTRAIT;
      const intervening=[...positions.values()].some(p=>p.y===a.y&&p.x>left.x&&p.x<right.x);
      if (intervening) {
        const rail=a.y+CARD_H+11;
        const start=a.y+2*PORTRAIT;
        addPath(route([cardCenter(left),start],[cardCenter(left),rail],
          [cardCenter(right),rail],[cardCenter(right),start]),r);
      } else {
        addPath(`M${x1} ${y} H${x2}`,r);
        if (r.type==='spouse') rings.push({x:(x1+x2)/2,y,span:x2-x1+2*PORTRAIT,partners:[r.source_id,r.target_id]});
      }
    } else {
      const top=a.y<b.y?a:b,bottom=a.y<b.y?b:a;
      const channel=verticalChannel(cardCenter(top),top.y,bottom.y,positions);
      const start=top.y+CARD_H+18, end=bottom.y-18;
      addPath(route([cardCenter(top),top.y+2*PORTRAIT],[cardCenter(top),start],
        [channel,start],[channel,end],[cardCenter(bottom),end],[cardCenter(bottom),bottom.y]),r);
    }
  }

  const families=new Map();
  for (const [child,links] of parentsByChild) {
    const groups=new Map();
    for (const r of links) {
      const parent=positions.get(r.source_id);
      addTo(groups,JSON.stringify([parent.y,r.type,r.status]),r);
    }
    for (const group of groups.values()) {
      const key=JSON.stringify([positions.get(child).y,group.map(r=>[r.source_id,r.type,r.status]).sort()]);
      if (!families.has(key)) families.set(key,{links:group,children:[]});
      families.get(key).children.push(child);
    }
  }
  const railsByRow=new Map();
  for (const family of families.values()) {
    const sources=family.links.map(r=>positions.get(r.source_id));
    const targets=family.children.map(id=>positions.get(id));
    const sourceY=sources[0].y, targetY=targets[0].y;
    const sourceXs=sources.map(cardCenter), targetXs=targets.map(cardCenter);
    const mid=(Math.min(...sourceXs)+Math.max(...sourceXs))/2;
    const trunk=verticalChannel(mid,sourceY,targetY,positions);
    const left=Math.min(trunk,...targetXs),right=Math.max(trunk,...targetXs);
    Object.assign(family,{sourceY,targetY,sourceXs,targetXs,mid,trunk,left,right});
    addTo(railsByRow,targetY,family);
  }

  for (const [targetY,familiesInRow] of railsByRow) {
    // Neighbouring child rails have different colours, including at crossings.
    familiesInRow.sort((a,b)=>a.left-b.left);
    const ends=[-Infinity,-Infinity,-Infinity,-Infinity];
    for(const family of familiesInRow){
      family.branch=ends.indexOf(Math.min(...ends));
      ends[family.branch]=family.right;
    }
    const lanes=[];
    for (const family of familiesInRow.sort((a,b)=>a.left-b.left||a.right-b.right)) {
      let lane=lanes.find(items=>items.every(other=>other.right+12<family.left||family.right+12<other.left));
      if (!lane) {lane=[]; lanes.push(lane);}
      lane.push(family);
    }
    for (const [index,lane] of lanes.entries()) for (const family of lane) {
      branch=family.branch;
      const {sourceY,sourceXs,targetXs,mid,trunk,left,right,links}=family;
      const r=links[0], start=sourceY+CARD_H+16;
      const rail=targetY-25-index*(Y_GAP-54)/Math.max(1,lanes.length-1);
      const paired=links.length===2 && spouses.has(pairKey(links[0].source_id,links[1].source_id)) &&
        Math.abs(Math.abs(sourceXs[0]-sourceXs[1])-CARD_W-X_GAP)<.01;
      const parents=links.map(l=>l.source_id);
      const members=[...parents,...family.children];
      for(const child of family.children){
        if(!childBranches.has(child))childBranches.set(child,branch);
      }
      const splitParents=sourceXs.length>1&&!paired;
      if(splitParents)sourceXs.forEach((x,i)=>addPath(route([x,sourceY+2*PORTRAIT],[x,start],[mid,start]),
        r,[parents[i],...family.children]));

      // Bend the two outer stems into the rail. Interior stems and aligned
      // parent/child stems meet the rail at a T, never on a curve.
      const taps=[...new Set([trunk,...targetXs])].sort((a,b)=>a-b);
      const attach=x=>{
        if(taps.length===1||x===trunk&&targetXs.includes(x))return x;
        if(x===left)return x+Math.min(BEND,(taps[1]-x)/2);
        if(x===right)return x-Math.min(BEND,(x-taps.at(-2))/2);
        return x;
      };
      const origin=splitParents?start:sourceY+(paired?PORTRAIT:2*PORTRAIT);
      const stem=route([mid,origin],[mid,start],[trunk,start],[trunk,rail],[attach(trunk),rail]);
      const bar=attach(left)===attach(right)?'':` M${attach(left)} ${rail} H${attach(right)}`;
      addPath(stem+bar,r,members);
      const junction=(x,y)=>dots.push({x,y,branch,ids:members,relationship:r});
      for(const x of taps){
        if((x>left&&x<right)||(taps.length>1&&x===trunk&&targetXs.includes(x)))junction(x,rail);
      }
      targetXs.forEach((x,i)=>addPath(route([attach(x),rail],[x,rail],[x,targetY]),
        r,[...parents,family.children[i]]));
      if(splitParents)junction(mid,start);
    }
  }

  branch=undefined;
  // Draw the remaining sibling links as dotted brackets.
  for (const links of siblingGroups.values()) {
    const ids=[links[0].source_id,...links.map(r=>r.target_id)];
    const points=ids.map(id=>positions.get(id));
    const xs=points.map(p=>p.x+CARD_W/2+11);
    const y=points[0].y, rail=y-9;
    const left=Math.min(...xs),right=Math.max(...xs);
    const bracket=route([left,y+3],[left,rail],[right,rail],[right,y+3]);
    const stems=xs.filter(x=>x!==left&&x!==right).map(x=>`M${x} ${rail} V${y+3}`);
    addPath([bracket,...stems].join(' '),links[0],ids);
  }
  return {paths,rings,dots,childBranches};
}

// A child shared with a still-visible branch remains reachable through it.
// Co-parents in the same household collapse together.
export function collapseBranches(ids,edges,collapsed) {
  const hidden=new Set(), parents=new Map(), partners=new Map();
  for(const r of edges) {
    if(parentEdge(r)) addTo(parents,r.target_id,r.source_id);
    if(r.type==='spouse') {
      addTo(partners,r.source_id,r.target_id);
      addTo(partners,r.target_id,r.source_id);
    }
  }
  for(const root of collapsed) {
    const closed=new Set([root,...(partners.get(root)||[])]);
    const below=new Set([root]);
    let changed=true;
    while(changed) {
      changed=false;
      for(const [child,sources] of parents) {
        if(below.has(child)||!sources.some(p=>below.has(p)))continue;
        if(sources.some(p=>!closed.has(p)&&!hidden.has(p)&&!below.has(p)&&
          !sources.some(other=>below.has(other)&&partners.get(other)?.includes(p))))continue;
        hidden.add(child);
        below.add(child);
        changed=true;
      }
    }
  }
  return new Set([...ids].filter(id=>!hidden.has(id)));
}
