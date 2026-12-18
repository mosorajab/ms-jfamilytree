import {parentEdge} from './model.mjs';

export const CARD_W=142, CARD_H=151, X_GAP=10, Y_GAP=96, PORTRAIT=28, PAD=32;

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
  // A marriage can join branches of unequal depth. Each group contains
  // siblings and their partners, so its different households' children
  // are peers. Compute their row before moving anyone, then carry each
  // adjustment down the branch, including any younger generations.
  const cohort=new Map();
  for(const g of queue){
    const row=Math.max(...[...g.out].map(key=>groups.get(key).rank));
    for(const key of g.out)cohort.set(key,Math.max(cohort.get(key)||0,row));
  }
  for(const g of queue){
    g.rank=Math.max(g.rank,cohort.get(g.key)||0);
    for(const key of g.out){
      const child=groups.get(key);
      child.rank=Math.max(child.rank,g.rank+1);
    }
  }

  // Each family whose own ancestors are unknown can sit next to its children.
  // A longer ancestral path elsewhere in the tree should not put it at the top.
  for (const g of queue.slice().reverse()) {
    if (g.out.size) g.rank=Math.min(...[...g.out].map(key=>groups.get(key).rank))-1;
  }
  // A cross-generation marriage can move a whole component down. Remove
  // empty ranks without changing the order of any parents and children.
  const occupied=[...new Set(queue.map(g=>g.rank))].sort((a,b)=>a-b);
  const index=new Map(occupied.map((rank,i)=>[rank,i]));
  for(const g of queue)g.rank=index.get(g.rank);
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
function orderSiblingUnits(available,parentRecords,related) {
  const ordered=[];
  while(available.length){
    const eligible=unit=>available.every(other=>other===unit||siblingOrder(other,unit,parentRecords)>=0);
    let next;
    if(related&&ordered.length){
      // When both partners have siblings in this row, finish the family
      // already in progress before starting the other partner's family.
      const peers=available.filter(u=>related(u,ordered.at(-1))&&eligible(u));
      next=(ordered.length>1&&peers.find(u=>related(u,ordered.at(-2))))||peers[0];
    }
    next=next||available.find(eligible)||available[0];
    ordered.push(available.splice(available.indexOf(next),1)[0]);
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
  const weight=(a,b)=>focal.has(a)||focal.has(b)?4:1;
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
  const spansRows=parentLinks.some(r=>rankOf.get(r.target_id)>rankOf.get(r.source_id)+1);
  const partners=disjointSets(ids);
  for (const [a,b] of unions) if(rankOf.get(a)===rankOf.get(b)) partners.join(a,b);

  // Partners are closest. Leave a larger visual break between unrelated families.
  const gap=44,innerGap=20;
  const rows=[];
  for (const g of groups.values()) {
    const units=new Map();
    for (const id of g.ids) addTo(units,partners.root(id),id);
    g.units=[...units.values()].map(ids=>({ids,width:ids.length*CARD_W+(ids.length-1)*X_GAP}));
    g.width=g.units.reduce((sum,u)=>sum+u.width,0)+(g.units.length-1)*innerGap;
    (rows[g.rank]??=[]).push(g);
  }
  const rowWidth=row=>row.reduce((sum,g)=>sum+g.width,0)+(row.length-1)*gap;
  const widest=Math.max(...rows.map(rowWidth));
  // Allow an interlinked branch to slide by up to a couple on each side.
  const slack=spansRows?Math.min(widest*.2,2*(2*CARD_W+X_GAP)):0;
  let width=Math.max(400,widest+slack)+PAD*2;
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
  // With a link spanning rows, start from the far side so ancestors can
  // approach the centre from either side of a joined household.
  if(spansRows)for(const row of rows)row.reverse();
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
        const byPosition=g.units.slice().sort((a,b)=>desired.get(a)-desired.get(b)||orderOf(a)-orderOf(b));
        g.units=orderSiblingUnits(byPosition,parentRecords);
      }
      const desired=new Map(row.map(g=>[g,desiredCenter(g,up)]));
      row.sort((a,b)=>desired.get(a)-desired.get(b)||orderOf(a)-orderOf(b));
      packRow(row,rank);
    }
  }

  // Siblings and spouses determine generation, but a chain of marriages
  // can join several families into a single block. On interlinked branches
  // let the final ordering move households independently within their row.
  if(spansRows){
    for(const [rank,row] of rows.entries()){
      const units=row.flatMap(g=>g.units);
      const width=units.reduce((sum,u)=>sum+u.width+innerGap,-innerGap);
      rows[rank]=[{units,width,ids:units.flatMap(u=>u.ids)}];
    }
    rows.forEach(packRow);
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
  const siblingSets=[...children.values()].filter(group=>group.length>1).map(group=>{
    const units=[...new Set(group.map(id=>households.get(id)))];
    const occupied=units.reduce((sum,unit)=>sum+unit.width,0)+innerGap*(units.length-1);
    // A pair of siblings is especially easy to lose among other households.
    const penalty=spansRows?(group.length===2?3:1):8;
    return {units,occupied,penalty};
  });
  function connectorCost() {
    let separation=0;
    for(const {units,occupied,penalty} of siblingSets){
      const xs=units.map(unit=>positions.get(unit.ids[0]).x);
      const ends=units.map(unit=>positions.get(unit.ids.at(-1)).x+CARD_W);
      separation+=penalty*Math.max(0,Math.max(...ends)-Math.min(...xs)-occupied);
    }
    let crossings=0;
    for(const [a,b] of pairs){
      const above=center(a.parent.ids[0])-center(b.parent.ids[0]);
      const below=center(a.child)-center(b.child);
      if(above*below<0)crossings++;
    }
    return crossings*CARD_W*3+separation+layoutLinks.reduce((sum,r)=>{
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

  // The two sides of a marriage can connect to different sibling groups.
  // Record adjacency using actual siblings, including those whose parents
  // are unknown. A shared rank alone does not imply a family relationship.
  const neighbours=new Map();
  function connect(a,b){
    if(!neighbours.has(a))neighbours.set(a,new Set());
    neighbours.get(a).add(b);
  }
  for(const [a,b] of siblings){
    connect(a,b);
    connect(b,a);
  }
  function related(a,b){
    return a.ids.some(id=>b.ids.some(other=>neighbours.get(id)?.has(other)||
      parents.get(id)?.some(p=>parents.get(other)?.includes(p))));
  }

  // Reassemble the family blocks after optimising individual households.
  if(spansRows){
    const familyOf=new Map();
    for(const group of groups.values())for(const unit of group.units)familyOf.set(unit,group);
    const midpoint=units=>units.reduce((sum,u)=>sum+center(u.ids[0]),0)/units.length;
    for(const [rank,row] of rows.entries()){
      const families=new Map();
      for(const unit of row[0].units)addTo(families,familyOf.get(unit),unit);
      row[0].units=[...families.values()].sort((a,b)=>midpoint(a)-midpoint(b))
        .flatMap(sequence=>orderSiblingUnits(sequence,parentRecords,related));
      packRow(row,rank);
    }
  }

  // Within a couple, let each partner face their own parents.
  const meanCenter=members=>members.reduce((s,id)=>s+center(id),0)/members.length;
  for(const row of rows)for(const {units} of row)for(const u of units){
    if(u.ids.length!==2)continue;
    const [a,b]=u.ids,pa=parents.get(a),pb=parents.get(b);
    if(!pa||!pb)continue;
    if(meanCenter(pa)<=meanCenter(pb))continue;
    const x=positions.get(a).x;
    positions.get(a).x=positions.get(b).x;
    positions.get(b).x=x;
    u.ids.reverse();
  }

  const tracks=rows.map(row=>{
    let used=PAD;
    const units=row.flatMap(g=>g.units);
    for(const [i,u] of units.entries()){
      const prev=units[i-1];
      u.siblings=!!prev&&related(prev,u);
      u.gap=u.siblings?18:54;
      if(i)used+=u.gap;
      u.offset=used;
      used+=u.width;
    }
    return {units,used};
  });
  width=Math.max(width,...tracks.map(track=>track.used+PAD));
  for(const track of tracks)track.free=width-track.used-PAD;
  // Use a shared starting point for both parents when they form a couple.
  // Split links that genuinely come from different households.
  const anchors=[];
  for(const [child,sources] of parents){
    const byUnit=new Map();
    for(const id of sources)addTo(byUnit,households.get(id),id);
    for(const [parent,ids] of byUnit){
      const size=Math.max(...ids.map(id=>children.get(id).length));
      const strength=(focal.has(child)?6:1)/Math.sqrt(size);
      anchors.push({child,unit:households.get(child),parent,ids,strength});
    }
  }

  // Project onto the non-overlap constraints with weighted isotonic regression.
  // Subtract each unit's packed offset. Now non-overlap simply means the
  // remaining extra space is non-decreasing from left to right.
  function align({units,free}){
    const blocks=[];
    // Give adjacent siblings a common offset before fitting the space
    // between families. This keeps their gap fixed even in sparse rows.
    for(const [i,u] of units.entries()){
      const x=positions.get(u.ids[0]).x;
      if(!u.siblings)blocks.push({count:0,w:0,total:0});
      const block=blocks.at(-1);
      block.count++;
      block.w+=u.w;
      block.total+=(x-u.offset)*u.w+u.dx;
      if(units[i+1]?.siblings)continue;
      while(blocks.length>1){
        const a=blocks.at(-2),b=blocks.at(-1);
        if(a.total/a.w<=b.total/b.w)break;
        a.total+=b.total;
        a.w+=b.w;
        a.count+=b.count;
        blocks.pop();
      }
    }
    let i=0,motion=0;
    for(const b of blocks){
      const offset=Math.max(0,Math.min(free,b.total/b.w));
      for(let j=0;j<b.count;j++){
        const u=units[i++];
        const delta=u.offset+offset-positions.get(u.ids[0]).x;
        motion=Math.max(motion,Math.abs(delta));
        shiftUnit(u,delta);
      }
    }
    return motion;
  }

  function pull(a,b,delta,w){
    // Dampen simultaneous updates so both endpoints converge.
    const step=delta*w*.65;
    a.dx+=step;
    b.dx-=step;
    a.w+=w;
    b.w+=w;
  }
  for(let pass=0;pass<60;pass++){
    for(const {units} of tracks)for(const u of units){u.w=.02;u.dx=0;}
    for(const {unit,parent,child,ids,strength} of anchors){
      const delta=meanCenter(ids)-center(child);
      // Give the longest detours priority while favouring straight stems for
      // nearly aligned families. Scale the distances with the card width.
      const distance=Math.abs(delta)/CARD_W;
      pull(unit,parent,delta,strength*(1+(distance/2.5)**2+1/(distance+.07)));
    }
    for(const {units} of tracks){
      for(let i=1;i<units.length;i++){
        const a=units[i-1],b=units[i];
        const slack=center(b.ids[0])-center(a.ids.at(-1))-CARD_W-b.gap;
        if(!b.siblings)pull(a,b,slack,6);
      }
    }
    if(Math.max(...tracks.map(align))<.05)break;
  }
  // Shift complete generations together so an unusually wide branch
  // does not pull all the longest connectors in the same direction.
  for(let rank=1;rank<rows.length;rank++){
    const below=id=>rankOf.get(id)>=rank;
    const spans=parentLinks.filter(r=>!below(r.source_id)&&below(r.target_id))
      .map(r=>center(r.source_id)-center(r.target_id));
    if(!spans.length)continue;
    const limit=7*CARD_W;
    const low=Math.max(...spans)-limit,high=Math.min(...spans)+limit;
    const target=low>high?(low+high)/2:Math.min(high,Math.max(0,low));
    if(!target)continue;
    const points=ids.filter(below).map(id=>positions.get(id));
    const xs=points.map(p=>p.x);
    const delta=Math.max(PAD-Math.min(...xs),Math.min(target,width-PAD-CARD_W-Math.max(...xs)));
    for(const p of points)p.x+=delta;
  }
  // Reserve vertical room only for the lanes this generation actually uses.
  // Changing row heights preserves order, so the same routing applies after packing.
  const spouses=new Set(links.filter(r=>r.type==='spouse').map(r=>pairKey(r.source_id,r.target_id)));
  const lanes=familyLanes(parentRecords,positions,spouses);
  // Y_GAP allows three parallel lines with clearance above and below.
  let y=PAD;
  for(const [rank,row] of rows.entries()){
    if(rank){
      const oldY=positions.get(row[0].ids[0]).y;
      const rails=lanes.get(oldY)||[];
      // A routed stem that skips a generation also needs room to turn.
      const long=rails.some(lane=>lane.some(f=>oldY-f.sourceY>CARD_H+Y_GAP));
      const count=long?Math.max(3,rails.length):rails.length;
      y+=CARD_H+Math.max(60,Y_GAP+(count-3)*LANE_STEP);
    }
    for(const group of row)for(const id of group.ids)positions.get(id).y=y;
  }
  return {positions,width,height:y+CARD_H+PAD};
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

const cardCenter=p=>p.x+CARD_W/2;
const LANE_STEP=20, RAIL_GAP=14;

// Count intersections for one pair of horizontal sibling lines. Only the
// lower family's stem and the upper family's child drops can cross.
function crossingCost(lower,upper){
  const inside=(x,f)=>x>f.left&&x<f.right;
  return Number(inside(lower.trunk,upper))+upper.targetXs.filter(x=>inside(x,lower)).length;
}
function overlaps(a,b){
  return b.right+RAIL_GAP>=a.left&&a.right+RAIL_GAP>=b.left;
}

// Start with a compact arrangement, inserting each family where it adds
// the fewest crossings. Lane zero is closest to the children.
function insertRails(families){
  const lanes=[];
  for(const family of families){
    let best=Infinity,at=0,insert=false;
    for(let i=0;i<=lanes.length;i++){
      const extra=i===lanes.length||lanes[i].some(other=>overlaps(family,other));
      let cost=extra?1:0;
      for(let j=0;j<lanes.length;j++){
        for(const other of lanes[j]){
          if(!overlaps(family,other))continue;
          cost+=4*(j<i?crossingCost(other,family):crossingCost(family,other));
        }
      }
      if(cost<best){best=cost;at=i;insert=extra;}
    }
    if(insert)lanes.splice(at,0,[]);
    lanes[at].push(family);
  }
  return lanes;
}

// Bound the subset search on large archives. Disjoint spans are independent.
const EXACT_LIMIT=10;
function orderRails(families){
  const lanes=insertRails(families);
  const order=lanes.flat(),n=order.length;
  const costs=order.map(a=>order.map(b=>crossingCost(a,b)));
  let cost=0,minimum=0;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
    cost+=costs[i][j];
    minimum+=Math.min(costs[i][j],costs[j][i]);
  }
  if(cost===minimum)return {lanes,cost};

  // Try each family last in each subset. Appending one rail only adds
  // intersections with the rails below it, independent of their order.
  const all=(1<<n)-1;
  const value=new Array(all+1).fill(Infinity),last=[];
  value[0]=0;
  for(let mask=1;mask<=all;mask++){
    for(let i=n-1;i>=0;i--){
      if(!(mask&(1<<i)))continue;
      const rest=mask^(1<<i);
      let score=value[rest];
      for(let j=0;j<n;j++)if(rest&(1<<j))score+=costs[j][i];
      if(score<value[mask]){value[mask]=score;last[mask]=i;}
    }
  }
  if(value[all]>=cost)return {lanes,cost};

  // Keep the relative order of overlapping rails, reusing space elsewhere.
  const sorted=[];
  for(let mask=all;mask;mask^=1<<last[mask])sorted.unshift(order[last[mask]]);
  const packed=[];
  for(const f of sorted){
    let i=packed.length;
    while(i&&!packed[i-1].some(other=>overlaps(f,other)))i--;
    (packed[i]??=[]).push(f);
  }
  return {lanes:packed,cost:value[all]};
}

// A stem may turn below the parents before it joins the sibling line.
// Try the nearest clear gaps first. Keep the original route on ties.
function routeRails(families,prevY){
  if(families.length===1)return [families];
  if(families.length>EXACT_LIMIT)return insertRails(families);
  let best=orderRails(families);
  if(!best.cost)return best.lanes;
  const clearance=BEND+6;
  let upperCrossings=0;
  for(const [i,f] of families.entries()){
    if(f.sourceY!==prevY||f.mid!==f.trunk||f.splitParents)continue;
    const others=families.filter(other=>other!==f);
    const obstacles=others.flatMap(o=>[o.trunk,...o.targetXs]);
    const candidates=obstacles.flatMap(x=>[x-clearance,x+clearance])
      .filter(x=>x>=f.left&&x<=f.right&&Math.abs(x-f.mid)>=2*BEND+6)
      .sort((a,b)=>Math.abs(a-f.mid)-Math.abs(b-f.mid));
    let extra=0;
    for(const x of candidates){
      if(obstacles.some(t=>Math.abs(x-t)<clearance))continue;
      if(f.targetXs.some(t=>x!==t&&Math.abs(x-t)<clearance))continue;
      const lo=Math.min(f.mid,x),hi=Math.max(f.mid,x);
      // Another bend or a connector between separate parents already
      // occupies this height. Never share that segment with another line.
      if(others.some(o=>{
        const occupied=o.splitParents?o.sourceXs:[o.mid,o.trunk];
        return (o.splitParents||o.mid!==o.trunk)&&
          lo<Math.max(...occupied)+clearance&&hi>Math.min(...occupied)-clearance;
      }))continue;
      // Count crossings introduced above the rails, too.
      const passed=others.filter(o=>o.trunk>lo&&o.trunk<hi).length;
      if(passed+upperCrossings>=best.cost)continue;
      const candidate={...f,trunk:x,left:Math.min(x,...f.targetXs),right:Math.max(x,...f.targetXs)};
      const trial=orderRails(families.map(other=>other===f?candidate:other));
      const cost=trial.cost+passed+upperCrossings;
      if(cost<best.cost){
        best={lanes:trial.lanes,cost};
        families[i]=candidate;
        extra=passed;
      }
    }
    upperCrossings+=extra;
  }
  return best.lanes;
}

const pairKey=(a,b)=>JSON.stringify([a,b].sort());
function familyLanes(parentsByChild,positions,spouses){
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
  const levels=[...new Set([...positions.values()].map(p=>p.y))].sort((a,b)=>a-b);
  const previous=new Map(levels.map((y,i)=>[y,levels[i-1]]));
  for (const family of families.values()) {
    const sources=family.links.map(r=>positions.get(r.source_id));
    const targets=family.children.map(id=>positions.get(id));
    const sourceY=sources[0].y, targetY=targets[0].y;
    const sourceXs=sources.map(cardCenter), targetXs=targets.map(cardCenter);
    const mid=(Math.min(...sourceXs)+Math.max(...sourceXs))/2;
    const trunk=verticalChannel(mid,sourceY,targetY,positions);
    const left=Math.min(trunk,...targetXs),right=Math.max(trunk,...targetXs);
    const paired=sourceXs.length===2&&spouses.has(pairKey(...family.links.map(r=>r.source_id)))&&
      Math.abs(Math.abs(sourceXs[0]-sourceXs[1])-CARD_W-X_GAP)<.01;
    const splitParents=sourceXs.length>1&&!paired;
    Object.assign(family,{sourceY,targetY,sourceXs,targetXs,mid,trunk,left,right,paired,splitParents});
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
    const prevY=previous.get(targetY);
    const lanes=[];
    // Break the sorted row at clear horizontal gaps. Families on either
    // side cannot intersect and can reuse the same vertical space.
    for(let i=0;i<familiesInRow.length;){
      let right=familiesInRow[i].right,j=i+1;
      while(j<familiesInRow.length&&familiesInRow[j].left<=right+RAIL_GAP){
        right=Math.max(right,familiesInRow[j++].right);
      }
      const cluster=familiesInRow.slice(i,j).sort((a,b)=>a.trunk-b.trunk);
      routeRails(cluster,prevY).forEach((lane,k)=>(lanes[k]??=[]).push(...lane));
      i=j;
    }
    railsByRow.set(targetY,lanes);
  }
  return railsByRow;
}

/** Route connections with shared family rails and separate lanes in each gap.
 * Each path retains the original relationship type and confidence. */
export function connectionGeometry(edges,positions) {
  const childBranches=new Map(), parentPaths=new Map();
  const paths=[], rings=[], dots=[], parentsByChild=new Map(), siblingGroups=new Map();
  const spouses=new Set();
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

  for (const [targetY,lanes] of familyLanes(parentsByChild,positions,spouses)) {
    for (const [index,lane] of lanes.entries()) for (const family of lane) {
      branch=family.branch;
      const {sourceY,sourceXs,targetXs,mid,trunk,left,right,links,paired,splitParents}=family;
      const r=links[0], start=sourceY+CARD_H+16;
      const rail=targetY-25-index*LANE_STEP;
      const parents=links.map(l=>l.source_id);
      const members=[...parents,...family.children];
      for(const child of family.children){
        if(!childBranches.has(child))childBranches.set(child,branch);
      }
      const arms=splitParents?sourceXs.map(x=>route([x,sourceY+2*PORTRAIT],[x,start],[mid,start])):[];
      arms.forEach((arm,i)=>addPath(arm,r,[parents[i],...family.children]));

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
      targetXs.forEach((x,i)=>{
        const child=family.children[i];
        const drop=route([attach(x),rail],[x,rail],[x,targetY]);
        addPath(drop,r,[...parents,child]);
        // Trace just the portion of the shared rail between this child
        // and the parent stem. Reuse its bends and crossing positions.
        const section=attach(x)===attach(trunk)?'':' H'+attach(x);
        addTo(parentPaths,child,{parents,relationship:r,d:[...arms,stem+section,drop].join(' ')});
      });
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
  return {paths,rings,dots,childBranches,parentPaths};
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
