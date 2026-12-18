import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {openingCamera,fit,centered,anchored,resize,resizeExploration,usableBox,constrain,scrollDelta,reveal,reanchor} from '../src/camera.mjs';
import {layoutGraph,connectionGeometry,collapseBranches,CARD_W,CARD_H,PORTRAIT,X_GAP} from '../src/layout.mjs';
import {visibleRelationships,uncertain,parentEdge,relatives} from '../src/model.mjs';
const data=JSON.parse(await readFile(new URL('../site-data/family-tree.json',import.meta.url)));
const phone={x:10,y:74,w:370,h:695},desktop={x:10,y:78,w:1260,h:562};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} ≠ ${b}`);
const screen=(c,p)=>({x:c.x+p.x*c.scale,y:c.y+p.y*c.scale});
test('Najma’s descendants occupy successive rows in the full, research and descendant views',()=>{
  const generations=[
    ['najma'],
    ['ashraffa','shameema','farahnaaz','mohamed_azmuth'],
    ['nooreen','javed','jahaan','sajjaad','imaan','sana','hannah'],
    ['amal','umar_javed','aishah','marjaan','nura','hammad']
  ];
  for(const view of ['all','research','descendants']){
    const edges=visibleRelationships(data,view==='research');
    const ids=view==='descendants'?relatives(data,'najma','down'):new Set(edges.flatMap(r=>[r.source_id,r.target_id]));
    const {positions}=layoutGraph(data.people.filter(p=>ids.has(p.id)),edges,data.focus_ids);
    const rows=[...new Set([...positions.values()].map(p=>p.y))].sort((a,b)=>a-b);
    const start=rows.indexOf(positions.get('najma').y);
    for(const [depth,ids] of generations.entries()){
      for(const id of ids)assert.equal(positions.get(id).y,rows[start+depth],view+' '+id);
    }
  }
});

test('cousins stay aligned when a marriage joins unequal lines and a younger generation is added',()=>{
  const edges=[['root','a'],['root','b'],['a','left'],['b','right'],['other','p'],['p','q'],['q','partner'],
    ['left','partner','spouse'],['left','child'],['right','cousin','adoptive_parent'],['cousin','baby']]
    .map(([source_id,target_id,type='biological_parent'])=>({source_id,target_id,type}));
  const people=[...new Set(edges.flatMap(r=>[r.source_id,r.target_id]))].map(id=>({id}));
  for(const links of [edges,edges.slice().reverse()]){
    const {positions}=layoutGraph(people,links);
    const y=id=>positions.get(id).y;
    assert.equal(y('left'),y('partner'));
    assert.equal(y('left'),y('right'));
    assert.equal(y('child'),y('cousin'));
    assert.ok(y('baby')>y('child'));
  }
});

test('every ancestry and descendant view respects generation and parent order',()=>{
  for(const research of [false,true]){
    const links=visibleRelationships(data,research);
    for(const person of data.people)for(const direction of ['up','down']){
      const ids=relatives(data,person.id,direction,research);
      if(ids.size<2)continue;
      const edges=links.filter(r=>ids.has(r.source_id)&&ids.has(r.target_id));
      const {positions}=layoutGraph(data.people.filter(p=>ids.has(p.id)),edges,data.focus_ids);
      const rows=[...new Set([...positions.values()].map(p=>p.y))].sort((a,b)=>a-b);
      const rank=id=>rows.indexOf(positions.get(id).y);
      // These ancestors reach the two spouses by paths a generation apart.
      // Keep the couple together and allow the extra row only on the shorter line.
      const joined=direction==='down'&&data.focus_ids.every(id=>ids.has(id));
      for(const r of edges){
        const gap=rank(r.target_id)-rank(r.source_id);
        const jump=joined&&['ismail_b','zuleikha_ancestor'].includes(r.source_id);
        assert.equal(gap,parentEdge(r)?(jump?2:1):0,person.id+' '+direction+' '+r.id);
      }
    }
  }
});

test('parent guides end at the right child and omit the rest of a shared rail',()=>{
  const positions=new Map([['p',{x:200,y:0}],['a',{x:0,y:250}],['b',{x:400,y:250}]]);
  const edges=['a','b'].map(target_id=>({source_id:'p',target_id,type:'biological_parent'}));
  const {parentPaths}=connectionGeometry(edges,positions);
  assert.deepEqual([...parentPaths.keys()],['a','b']);
  const left=parentPaths.get('a')[0],right=parentPaths.get('b')[0];
  assert.deepEqual(left.parents,['p']);
  assert.match(left.d,/^M271 56 V225 H83 .*71 237 V250$/);
  assert.doesNotMatch(left.d,/459|471/);
  assert.match(right.d,/^M271 56 V225 H459 .*471 237 V250$/);
});

test('opening point stays centred after rotation or resizing',()=>{
  const p={x:1600,y:900};
  const c=centered(phone,p,1.12);
  assert.deepEqual(resize(c,phone,desktop),centered(desktop,p,1.12));
  close(screen(c,p).x,195);
  close(screen(c,p).y,421.5);
});
test('framing uses the space between controls, safe areas and a landscape profile',()=>{
  const safe={left:54,right:790,top:8,bottom:361};
  const header={bottom:52},dock={right:108,top:34};
  const panel={left:490,right:790,top:60};
  assert.deepEqual(usableBox(safe,header,dock,null,panel),{x:118,y:8,w:362,h:353});
  assert.deepEqual(usableBox(safe,header,dock,{bottom:52},null),{x:118,y:60,w:672,h:301});
  assert.deepEqual(usableBox(safe,header,dock,null,{...panel,top:307},true),{x:118,y:8,w:672,h:291});
});
test('centred profiles reserve only the bottom on portrait phones and tablets',()=>{
  for(const width of [390,768]){
    const safe={left:12,right:width-12,top:12,bottom:832};
    const dock={top:776,right:width/2+150};
    const left=Math.max(12,(width-480)/2);
    const panel={left,right:width-left,top:480};
    assert.deepEqual(usableBox(safe,{bottom:56},dock,null,panel),{x:12,y:64,w:width-24,h:408});
    assert.deepEqual(usableBox(safe,{bottom:56},dock,null,null),{x:12,y:64,w:width-24,h:704});
  }
});
test('rotating keeps a visible selection in view at the same zoom without recalling a panned-away person',()=>{
  const wide={x:118,y:8,w:362,h:353};
  const card={x:100,y:100,w:CARD_W,h:CARD_H};
  const start={x:35,y:470,scale:1.2};
  const rotated=resizeExploration(start,phone,wide,card,PORTRAIT);
  close(rotated.scale,start.scale);
  const point=screen(rotated,card);
  assert.ok(point.x>=wide.x&&point.x+CARD_W*rotated.scale<=wide.x+wide.w);
  close(point.y+CARD_H*rotated.scale,wide.y+wide.h);
  const away={...start,x:-500};
  assert.deepEqual(resizeExploration(away,phone,wide,card,PORTRAIT),resize(away,phone,wide));
  const noSelection=resizeExploration(start,phone,wide,null,PORTRAIT);
  assert.deepEqual(resizeExploration(noSelection,wide,phone,null,PORTRAIT),start);
});
test('pinch with simultaneous movement preserves the point between fingers',()=>{
  const start={x:100,y:200},p={x:350,y:400};
  const c={x:-600,y:-600,scale:2};
  for(const scale of [.2,.65,1.1,2.5]){
    const out=anchored({...c,x:c.x+20,y:c.y-40},start.x+20,start.y-40,scale);
    close(screen(out,p).x,120);
    close(screen(out,p).y,160);
  }
});
test('wheel movement respects horizontal, diagonal and shifted scrolling',()=>{
  assert.deepEqual(scrollDelta({deltaX:45,deltaY:-12},phone),[45,-12]);
  assert.deepEqual(scrollDelta({deltaX:0,deltaY:3,deltaMode:1,shiftKey:true},phone),[48,0]);
  assert.deepEqual(scrollDelta({deltaX:0,deltaY:-1,deltaMode:2},phone),[0,-695]);
});
test('collapse retains a shared descendant reachable through another branch',()=>{
  const edges=[['a','b'],['b','c'],['x','c'],['c','d']].map(([source_id,target_id])=>({source_id,target_id,type:'biological_parent'}));
  assert.deepEqual([...collapseBranches(new Set('abcdx'),edges,new Set('a'))],['a','c','d','x']);
});
// Measure the rendered paths independently of the lane scoring function.
// Segment the quadratic corners so a crossing on a bend counts too.
function drawnCrossings(paths){
  const lines=[];
  for(const {d,relationship} of paths){
    if(!parentEdge(relationship))continue;
    let x,y;
    function segment(nx,ny){
      lines.push({x,y,dx:nx-x,dy:ny-y,source:relationship.source_id});
      x=nx;
      y=ny;
    }
    for(const [,command,args] of d.matchAll(/([MHVQ])([^MHVQ]+)/g)){
      const [a,b,c,e]=args.trim().split(/\s+/).map(Number);
      if(command==='M'){x=a;y=b;}
      if(command==='H')segment(a,y);
      if(command==='V')segment(x,a);
      if(command==='Q'){
        const startX=x,startY=y;
        for(let i=1;i<=12;i++){
          const t=i/12,u=1-t;
          segment(u*u*startX+2*t*u*a+t*t*c,u*u*startY+2*t*u*b+t*t*e);
        }
      }
    }
  }
  const hits=new Set();
  for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){
    const a=lines[i],b=lines[j];
    if(a.source===b.source)continue;
    const det=a.dx*b.dy-a.dy*b.dx;
    if(!det)continue;
    const dx=b.x-a.x,dy=b.y-a.y;
    const t=(dx*b.dy-dy*b.dx)/det,u=(dx*a.dy-dy*a.dx)/det;
    if(t>=0&&t<=1&&u>=0&&u<=1){
      hits.add([(a.x+t*a.dx).toFixed(2),(a.y+t*a.dy).toFixed(2)].join(','));
    }
  }
  return hits.size;
}

test('an early turn lets two reversed households cross once without moving either sibling pair',()=>{
  const edges=[['a','three'],['a','four'],['b','one'],['b','two']].map(([source_id,target_id])=>
    ({source_id,target_id,type:'biological_parent'}));
  const positions=new Map([['a',{x:100,y:0}],['b',{x:500,y:0}],
    ['one',{x:0,y:250}],['two',{x:200,y:250}],['three',{x:400,y:250}],['four',{x:600,y:250}]]);
  const original=structuredClone(positions);
  const {paths,parentPaths}=connectionGeometry(edges,positions);
  assert.equal(drawnCrossings(paths),1);
  assert.deepEqual(positions,original);
  for(const {source_id,target_id} of edges){
    const [guide]=parentPaths.get(target_id);
    assert.deepEqual(guide.parents,[source_id]);
    const stem=paths.find(path=>path.relationship.source_id===source_id).d.split(' M')[0];
    assert.ok(guide.d.startsWith(stem));
    assert.ok(guide.d.endsWith('V250'));
  }
});

for(const research of [false,true]){
  const edges=visibleRelationships(data,research);
  const linked=new Set(edges.flatMap(r=>[r.source_id,r.target_id]));
  const people=data.people.filter(p=>research||!uncertain(p.record_status)&&(p.record_status!=='placeholder'||linked.has(p.id)));
  const graph=layoutGraph(people,edges,data.focus_ids);
  test(`parent line crossings stay below the former ten, research ${research}`,()=>{
    const {paths}=connectionGeometry(edges,graph.positions);
    const count=drawnCrossings(paths);
    assert.ok(count<=(research?8:7),count+' parent line crossings');
  });
  test(`all parent lines, sibling groups and household gaps, research ${research}`,()=>{
    const {positions}=graph;
    const {parentPaths}=connectionGeometry(edges,positions);
    const parents=id=>edges.filter(r=>parentEdge(r)&&r.target_id===id).map(r=>r.source_id);
    const rows=[...new Set([...positions.values()].map(p=>p.y))].sort((a,b)=>a-b);
    const rank=id=>rows.indexOf(positions.get(id).y);
    for(const {id} of people){
      const expected=parents(id);
      const traced=(parentPaths.get(id)||[]).flatMap(path=>path.parents);
      assert.deepEqual(traced.sort(),expected.sort(),id);
      for(const parent of expected){
        const sharedLine=['ismail_b','amma'].includes(parent)||(research&&parent==='zuleikha_ancestor');
        assert.equal(rank(id)-rank(parent),sharedLine?2:1,parent+' → '+id);
      }
    }
    // Adjacent couples count as a single household. Keep sibling households
    // together and make every change of family visibly wider.
    for(const y of rows){
      const units=[];
      for(const [id,p] of [...positions].filter(([,p])=>p.y===y).sort((a,b)=>a[1].x-b[1].x)){
        const prev=units.at(-1);
        const gap=prev?p.x-prev.right:0;
        if(prev&&Math.abs(gap-X_GAP)<.01){
          prev.ids.push(id);
          prev.right=p.x+CARD_W;
        }else units.push({ids:[id],right:p.x+CARD_W,gap});
      }
      for(const [i,u] of units.entries()){
        if(!i)continue;
        const shared=units[i-1].ids.flatMap(parents).some(p=>u.ids.flatMap(parents).includes(p));
        assert.ok(shared?u.gap<30:u.gap>=50,u.ids+' gap '+u.gap);
      }
    }
    for(const parent of ['najma','ismail_b','abdul_qadir','yo','rosendeen_hajee','javed','sajjaad']){
      const children=edges.filter(r=>r.source_id===parent&&parentEdge(r)).map(r=>r.target_id);
      const family=new Set(children);
      for(const {source_id:a,target_id:b,type} of edges){
        if(type!=='spouse')continue;
        if(children.includes(a))family.add(b);
        if(children.includes(b))family.add(a);
      }
      const xs=children.map(id=>positions.get(id).x);
      for(const [id,p] of positions)if(p.y===positions.get(children[0]).y&&p.x>Math.min(...xs)&&p.x<Math.max(...xs)){
        assert.ok(family.has(id),id+' separates children of '+parent);
      }
    }
  });
  test(`fit respects toolbar bounds and limits overscroll, research ${research}`,()=>{
    assert.equal(graph.positions.size,people.length);
    for(const box of [phone,desktop]){
      const camera=fit(box,graph);
      assert.ok(camera.x>=box.x-.001&&camera.y>=box.y-.001);
      assert.ok(camera.x+graph.width*camera.scale<=box.x+box.w+.001);
      assert.ok(camera.y+graph.height*camera.scale<=box.y+box.h+.001);
      const c=constrain({x:10000,y:-10000,scale:1},box,graph);
      assert.ok(c.x<box.x+box.w&&c.y+graph.height>box.y);
    }
  });
  test(`connectors clear unrelated portraits and labels, research ${research}`,()=>{
    const {paths,rings}=connectionGeometry(edges,graph.positions);
    for(const {d,ids,relationship} of paths){
      let x,y;
      for(const [,cmd,args] of d.matchAll(/([MHVQ])([^MHVQ]+)/g)){
        const [a,b,c,e]=args.trim().split(/\s+/).map(Number);
        if(cmd==='M'){x=a;y=b;continue;}
        // A rounded corner stays inside the box spanned by its endpoints.
        const nx=cmd==='Q'?c:cmd==='H'?a:x,ny=cmd==='Q'?e:cmd==='V'?a:y;
        assert.ok(Number.isFinite(nx+ny),d);
        if(cmd==='Q'){
          assert.ok((a===x&&b===ny)||(a===nx&&b===y),d);
          close(Math.abs(nx-x),Math.abs(ny-y));
        }
        if(cmd==='V'&&relationship.type==='biological_parent'){
          for(const ring of rings){
            if(ring.y<=Math.min(y,ny)||ring.y>=Math.max(y,ny))continue;
            assert.ok(Math.abs(x-ring.x)>6,'A line passes through another couple’s marriage marker');
          }
        }
        for(const [id,p] of graph.positions){
          if(ids.includes(id))continue;
          const left=p.x+CARD_W/2-PORTRAIT;
          const overlap=(l,t,w,h)=>Math.min(nx,x)<l+w&&Math.max(nx,x)>l&&Math.min(ny,y)<t+h&&Math.max(ny,y)>t;
          assert.ok(!overlap(left,p.y,PORTRAIT*2,PORTRAIT*2)&&!overlap(p.x,p.y+60,CARD_W,CARD_H-60),id+' '+d);
        }
        x=nx;y=ny;
      }
    }
  });
}

test('opening a profile preserves the scale and position of a visible person',()=>{
  const card={x:300,y:260,w:CARD_W,h:CARD_H};
  for(const scale of [.6,1,1.75]){
    const c={scale,x:65-card.x*scale,y:110-card.y*scale};
    assert.deepEqual(reveal(c,{...phone,h:340},card,PORTRAIT),c);
    assert.deepEqual(reveal(c,{...desktop,w:900},card,PORTRAIT),c);
  }
});

test('a profile covering a person only moves the obscured axis the minimum distance',()=>{
  const c={scale:1.2,x:0,y:0};
  const card={x:100,y:200,w:CARD_W,h:CARD_H};
  const sheet={...phone,h:300},side={...desktop,w:800};
  const up=reveal(c,sheet,card,PORTRAIT);
  close(up.y+(card.y+CARD_H)*up.scale,sheet.y+sheet.h);
  close(up.x,c.x);
  close(up.scale,c.scale);
  const left=reveal(c,side,{...card,x:670},PORTRAIT);
  close(left.x+(670+CARD_W)*left.scale,side.x+side.w);
  close(left.y,c.y);
  close(left.scale,c.scale);
  const small=reveal(c,{...sheet,h:80},card,PORTRAIT);
  close(small.y+(card.y+PORTRAIT)*small.scale,sheet.y+40);
});

test('reflow preserves the visible branch or falls back to a surviving neighbour',()=>{
  const before=new Map([['a',{x:80,y:100}],['b',{x:180,y:400}],['c',{x:2200,y:900}]]);
  const after=new Map([['a',{x:470,y:270}],['b',{x:810,y:620}],['c',{x:2800,y:1200}]]);
  const camera={x:0,y:0,scale:1.2};
  const check=(preferred,id)=>{
    const result=reanchor(camera,phone,before,after,preferred);
    assert.equal(result.scale,camera.scale);
    assert.deepEqual(screen(result,after.get(id)),screen(camera,before.get(id)));
  };
  check('a','a');
  check('c','b');
  after.delete('a');
  check('a','b');
  assert.deepEqual(reanchor(camera,phone,before,new Map(),'a'),camera);
});

test('the actual family stays anchored while research is shown and hidden',()=>{
  const edges=visibleRelationships(data,false);
  const ids=new Set(edges.flatMap(r=>[r.source_id,r.target_id]));
  const normal=layoutGraph(data.people.filter(p=>ids.has(p.id)),edges,data.focus_ids);
  const research=layoutGraph(data.people,visibleRelationships(data,true),data.focus_ids);
  for(const id of data.focus_ids){
    const origin=normal.positions.get(id);
    const camera=centered(phone,origin,1.4);
    const shown=reanchor(camera,phone,normal.positions,research.positions,id);
    const hidden=reanchor(shown,phone,research.positions,normal.positions,id);
    close(screen(shown,research.positions.get(id)).x,screen(camera,origin).x);
    close(screen(shown,research.positions.get(id)).y,screen(camera,origin).y);
    close(hidden.x,camera.x);
    close(hidden.y,camera.y);
  }
});

test('sibling brackets only connect pairs without a shared parent in view',()=>{
  const edges=[
    ['a','b','sibling'], ['a','c','sibling'],
    ['p','a','biological_parent'], ['p','b','adoptive_parent']
  ].map(([source_id,target_id,type])=>({source_id,target_id,type}));
  const positions=new Map(['a','b','c','p'].map((id,i)=>[id,{x:i*180,y:id==='p'?0:240}]));
  const brackets=()=>connectionGeometry(edges,positions).paths
    .filter(path=>path.relationship.type==='sibling').map(path=>path.ids);
  assert.deepEqual(brackets(),[['a','c']]);
  positions.delete('p');
  assert.deepEqual(brackets(),[['a','b','c']]);
});

test('each junction belongs to the same family as the connecting rail',()=>{
  const edges=visibleRelationships(data,false);
  const {positions}=layoutGraph(data.people,edges,data.focus_ids);
  const {paths,dots}=connectionGeometry(edges,positions);
  assert.ok(dots.length>0);
  for(const dot of dots){
    const rail=paths.find(path=>path.relationship===dot.relationship&&
      path.d.includes(' M')&&path.branch===dot.branch);
    assert.ok(rail);
    assert.deepEqual(dot.ids,rail.ids);
  }
});


test('outer children meet a rounded rail and the centre remains a junction',()=>{
  const positions=new Map([['parent',{x:200,y:0}],['a',{x:0,y:240}],['b',{x:400,y:240}]]);
  const edges=['a','b'].map(target_id=>({type:'biological_parent',source_id:'parent',target_id}));
  const {paths,dots}=connectionGeometry(edges,positions);
  const [rail,a,b]=paths.map(path=>path.d);
  assert.deepEqual(dots.map(dot=>[dot.x,dot.y]),[[271,215]]);
  assert.match(rail,/M83 215 H459$/);
  assert.equal(a,'M83 215 Q71 215 71 227 V240');
  assert.equal(b,'M459 215 Q471 215 471 227 V240');
});

test('short offset bends meet halfway and a centred child connects straight down',()=>{
  const positions=new Map([['parent',{x:100,y:0}],['child',{x:108,y:240}]]);
  const edges=[{type:'adoptive_parent',source_id:'parent',target_id:'child'}];
  const draw=()=>connectionGeometry(edges,positions).paths.map(path=>path.d);
  assert.deepEqual(draw(),['M171 56 V211 Q171 215 175 215','M175 215 Q179 215 179 219 V240']);
  positions.get('child').x=100;
  assert.deepEqual(draw(),['M171 56 V215','M171 215 V240']);
});


test('opening frame keeps both portraits central and shows their parents on a wide screen',()=>{
  const edges=visibleRelationships(data,false);
  const linked=new Set(edges.flatMap(r=>[r.source_id,r.target_id]));
  const {positions}=layoutGraph(data.people.filter(p=>linked.has(p.id)),edges,data.focus_ids);
  const couple=data.focus_ids.map(id=>positions.get(id));
  const parents=edges.filter(r=>parentEdge(r)&&data.focus_ids.includes(r.target_id))
    .map(r=>positions.get(r.source_id));
  const wide={x:10,y:80,w:1420,h:735};
  for(const box of [phone,wide,{x:118,y:8,w:672,h:353},{x:114,y:8,w:446,h:240}]){
    const camera=openingCamera(box,couple,parents,{width:CARD_W,radius:PORTRAIT});
    const xs=couple.map(p=>screen(camera,p).x+CARD_W/2*camera.scale);
    close((xs[0]+xs[1])/2,box.x+box.w/2);
    assert.ok(camera.scale>=.7);
    for(const point of box===wide?[...couple,...parents]:couple){
      const {x,y}=screen(camera,point);
      assert.ok(x>=box.x-.01&&x+CARD_W*camera.scale<=box.x+box.w+.01);
      assert.ok(y>=box.y&&y+CARD_H*camera.scale<=box.y+box.h);
    }
  }
});

test('a sparse row needs less vertical space than a crowded row',()=>{
  const edges=visibleRelationships(data,false);
  const linked=new Set(edges.flatMap(r=>[r.source_id,r.target_id]));
  const graph=layoutGraph(data.people.filter(p=>linked.has(p.id)),edges,data.focus_ids);
  const ys=[...new Set([...graph.positions.values()].map(p=>p.y))].sort((a,b)=>a-b);
  const gaps=ys.slice(1).map((y,i)=>y-ys[i]-CARD_H);
  assert.ok(Math.min(...gaps)>=60);
  assert.ok(Math.max(...gaps)>Math.min(...gaps));
  // Long links should no longer stretch nearly halfway across the tree.
  for(const r of edges.filter(parentEdge)){
    const dx=Math.abs(graph.positions.get(r.source_id).x-graph.positions.get(r.target_id).x);
    assert.ok(dx<graph.width/4,r.id);
  }
});

test('nested families prefer one trunk crossing over two child crossings',()=>{
  const edges=[['a','l'],['a','r'],['b','m'],['b','n']].map(([source_id,target_id])=>
    ({source_id,target_id,type:'biological_parent'}));
  const positions=new Map([['a',{x:0,y:0}],['b',{x:300,y:0}],
    ['l',{x:0,y:240}],['m',{x:220,y:240}],['n',{x:400,y:240}],['r',{x:600,y:240}]]);
  const {paths}=connectionGeometry(edges,positions);
  const rails=paths.filter(p=>p.d.includes(' M'));
  const y=id=>Number(rails.find(p=>p.relationship.source_id===id).d.match(/ M[\d.]+ ([\d.]+)/)[1]);
  assert.ok(y('a')<y('b'));
});

test('the opening view clears the toolbar when four generations fit without losing the children',()=>{
  const links=visibleRelationships(data,false);
  const linked=new Set(links.flatMap(r=>[r.source_id,r.target_id]));
  const {positions}=layoutGraph(data.people.filter(p=>linked.has(p.id)),links,data.focus_ids);
  const couple=data.focus_ids.map(id=>positions.get(id));
  const parents=links.filter(r=>parentEdge(r)&&data.focus_ids.includes(r.target_id))
    .map(r=>positions.get(r.source_id));
  const dimensions={width:CARD_W,radius:PORTRAIT,height:CARD_H};
  const wide={x:16,y:72,w:1408,h:748};
  const camera=openingCamera(wide,couple,parents,{...dimensions,positions});
  const original=openingCamera(wide,couple,parents,dimensions);
  close(camera.x,original.x);
  close(camera.scale,original.scale);
  const rows=[...new Set([...positions.values()].map(p=>p.y))].sort((a,b)=>a-b);
  const row=rows.indexOf(couple[0].y);
  assert.ok(camera.y+rows[row-2]*camera.scale>=wide.y+8-.001);
  assert.ok(camera.y+(rows[row+1]+CARD_H)*camera.scale<=wide.y+wide.h-8);
  for(const box of [phone,desktop,{x:90,y:8,w:720,h:346}]){
    assert.deepEqual(openingCamera(box,couple,parents,{...dimensions,positions}),
      openingCamera(box,couple,parents,dimensions));
  }
});
