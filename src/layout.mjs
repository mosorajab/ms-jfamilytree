import {parentEdge} from './model.mjs';
export const CARD_W=208, CARD_H=74, X_GAP=30, Y_GAP=51, PAD=28;
/** Deterministic layered layout. Related parent pairs and spouses share a generation when possible. */
export function layoutGraph(people,edges) {
  const ids=people.map(p=>p.id), uf=new Map(ids.map(id=>[id,id]));
  const root=id=>uf.get(id)===id?id:root(uf.get(id));
  const join=(a,b)=>{if(root(a)!==root(b))uf.set(root(b),root(a));};
  const parents=new Map();
  for(const r of edges) if(parentEdge(r)){if(!parents.has(r.target_id))parents.set(r.target_id,[]);parents.get(r.target_id).push(r);}
  for(const r of edges) if(r.type==='spouse')join(r.source_id,r.target_id);
  for(const group of parents.values()) for(const r of group.slice(1))join(group[0].source_id,r.source_id);
  function groupsFrom(useUnions){
    const groups=new Map(), map=new Map();
    for(const id of ids){const key=useUnions?root(id):id;if(!groups.has(key))groups.set(key,{key,ids:[],rank:0,in:new Set(),out:new Set()});groups.get(key).ids.push(id);map.set(id,key);}
    for(const r of edges.filter(parentEdge)){const a=map.get(r.source_id),b=map.get(r.target_id); if(a===b)return null;groups.get(a).out.add(b);groups.get(b).in.add(a);}
    const pending=new Map([...groups].map(([id,g])=>[id,g.in.size]));const queue=[...groups.values()].filter(g=>!g.in.size);
    for(let i=0;i<queue.length;i++){const g=queue[i];for(const key of g.out){const next=groups.get(key);next.rank=Math.max(next.rank,g.rank+1);pending.set(key,pending.get(key)-1);if(!pending.get(key))queue.push(next);}}
    return queue.length===groups.size?{groups,map}:null;
  }
  // An unusual intergenerational union may prevent a shared rank. Preserve every identity in that case.
  const result=groupsFrom(true)||groupsFrom(false);
  if(!result){return {positions:new Map(ids.map((id,i)=>[id,{x:PAD+i*(CARD_W+X_GAP),y:PAD}])),width:PAD*2+ids.length*(CARD_W+X_GAP),height:CARD_H+PAD*2};}
  const {groups}=result, rows=[];
  for(const g of groups.values()){(rows[g.rank]??=[]).push(g);}
  const order=new Map(ids.map((id,i)=>[id,i]));
  const childOrder=id=>Math.min(Infinity,...(parents.get(id)||[]).filter(r=>r.child_order!==''&&r.child_order!=null).map(r=>Number(r.child_order)));
  const rowOrder=new Map();
  const update=()=>rows.forEach(row=>row.forEach((g,i)=>rowOrder.set(g.key,i)));
  update();
  for(let pass=0;pass<4;pass++){
    const sweep=pass%2?rows.slice().reverse():rows;
    for(const row of sweep){
      const neighbors=g=>[...(pass%2?g.out:g.in)].map(k=>rowOrder.get(k));
      const avg=g=>{const list=neighbors(g);return list.length?list.reduce((a,b)=>a+b,0)/list.length:rowOrder.get(g.key);};
      row.sort((a,b)=>{
        if([...a.in].some(k=>b.in.has(k))){const aa=Math.min(...a.ids.map(childOrder)),bb=Math.min(...b.ids.map(childOrder));if(isFinite(aa)&&isFinite(bb)&&aa!==bb)return aa-bb;}
        return avg(a)-avg(b)||order.get(a.ids[0])-order.get(b.ids[0]);
      });update();
    }
  }
  const rowWidth=row=>row.reduce((sum,g)=>sum+g.ids.length*CARD_W+(g.ids.length-1)*X_GAP,0)+(row.length-1)*X_GAP*1.65;
  const width=Math.max(400,...rows.map(rowWidth))+PAD*2, positions=new Map();
  rows.forEach((row,rank)=>{let x=(width-rowWidth(row))/2;for(const g of row){for(const id of g.ids){positions.set(id,{x,y:PAD+rank*(CARD_H+Y_GAP)});x+=CARD_W+X_GAP;}x+=X_GAP*.65;}});
  return {positions,width,height:PAD*2+rows.length*CARD_H+(rows.length-1)*Y_GAP};
}
