import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fit,centered,anchored,resize,constrain,scrollDelta} from '../src/camera.mjs';
import {layoutGraph,connectionGeometry,collapseBranches,CARD_W,CARD_H,PORTRAIT} from '../src/layout.mjs';
import {visibleRelationships,uncertain} from '../src/model.mjs';
const data=JSON.parse(await readFile(new URL('../site-data/family-tree.json',import.meta.url)));
const phone={x:10,y:74,w:370,h:695},desktop={x:10,y:78,w:1260,h:562};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} ≠ ${b}`);
const screen=(c,p)=>({x:c.x+p.x*c.scale,y:c.y+p.y*c.scale});
test('opening point stays centred after rotation or resizing',()=>{
  const p={x:1600,y:900};
  const c=centered(phone,p,1.12);
  assert.deepEqual(resize(c,phone,desktop),centered(desktop,p,1.12));
  close(screen(c,p).x,195);
  close(screen(c,p).y,421.5);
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
for(const research of [false,true]){
  const edges=visibleRelationships(data,research);
  const linked=new Set(edges.flatMap(r=>[r.source_id,r.target_id]));
  const people=data.people.filter(p=>research||!uncertain(p.record_status)&&(p.record_status!=='placeholder'||linked.has(p.id)));
  const graph=layoutGraph(people,edges,data.focus_ids);
  test(`fit respects toolbar bounds and limits overscroll, research ${research}`,()=>{
    assert.equal(graph.positions.size,research?89:83);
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
      for(const [,cmd,a,b] of d.matchAll(/([MHV])(-?[\d.]+)(?: (-?[\d.]+))?/g)){
        if(cmd==='M'){x=+a;y=+b;continue;}
        const nx=cmd==='H'?+a:x,ny=cmd==='V'?+a:y;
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
