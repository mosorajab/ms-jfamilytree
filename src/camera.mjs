// Coordinates are CSS pixels. The box excludes controls and open panels.
export function centered(box,point,scale) {
  return {scale,x:box.x+box.w/2-point.x*scale,y:box.y+box.h/2-point.y*scale};
}
export function fit(box,graph) {
  const scale=Math.min(1.15,box.w/graph.width,box.h/graph.height);
  return centered(box,{x:graph.width/2,y:graph.height/2},scale);
}
export function resize(c,a,b) {
  return {...c,x:c.x+b.x-a.x+(b.w-a.w)/2,y:c.y+b.y-a.y+(b.h-a.h)/2};
}
// Use the measured controls so the same framing works with safe areas, a
// portrait sheet, a side inspector, or the vertical navigation on short screens.
export function usableBox(safe,header,dock,flags,panel,folded=false){
  const side=dock.right<=(safe.left+safe.right)/2;
  // On a tablet a centred bottom sheet can be narrower than the canvas.
  const sheet=panel&&(folded||Math.abs(panel.left+panel.right-safe.left-safe.right)<2);
  const x=side?dock.right+10:safe.left;
  const right=panel&&!sheet?panel.left-10:safe.right;
  const top=side?safe.top:header.bottom+8;
  const y=flags?Math.max(top,flags.bottom+8):top;
  let bottom=side?safe.bottom:dock.top-8;
  if(sheet)bottom=Math.min(bottom,panel.top-8);
  return {x,y,w:Math.max(60,right-x),h:Math.max(60,bottom-y)};
}

// Keep the same point in view on manual zoom. If a selected portrait was
// visible, carry it to the same relative position in the new usable space.
export function resizeExploration(camera,prev,next,card,radius){
  if(card){
    const px=card.x+card.w/2,py=card.y+radius;
    const u=(camera.x+px*camera.scale-prev.x)/prev.w;
    const v=(camera.y+py*camera.scale-prev.y)/prev.h;
    if(u>=0&&u<=1&&v>=0&&v<=1){
      return reveal({...camera,x:next.x+next.w*u-px*camera.scale,
        y:next.y+next.h*v-py*camera.scale},next,card,radius);
    }
  }
  return resize(camera,prev,next);
}
export function anchored(c,x,y,scale) {
  return {scale,x:x-(x-c.x)*scale/c.scale,y:y-(y-c.y)*scale/c.scale};
}
export function constrain(c,box,graph) {
  const bound=(v,start,size,extent)=>{
    const edge=Math.min(100,size/3,extent/2);
    return Math.max(start+edge-extent,Math.min(start+size-edge,v));
  };
  return {...c,x:bound(c.x,box.x,box.w,graph.width*c.scale),y:bound(c.y,box.y,box.h,graph.height*c.scale)};
}
export function scrollDelta(event,box) {
  const unit=event.deltaMode===1?16:event.deltaMode===2?box.h:1;
  return event.shiftKey&&!event.deltaX?[event.deltaY*unit,0]:[event.deltaX*unit,event.deltaY*unit];
}

// Reveal only what a panel or the edge of the viewport would cover.
// If a card is larger than the available area, prioritise its portrait.
export function reveal(camera,box,card,portrait) {
  function shift(start,size,low,space,focus) {
    if(size>space)return low+space/2-start-focus;
    return Math.max(low-start,Math.min(0,low+space-start-size));
  }
  const {x,y,scale:s}=camera;
  return {...camera,
    x:x+shift(x+s*card.x,s*card.w,box.x,box.w,s*card.w/2),
    y:y+shift(y+s*card.y,s*card.h,box.y,box.h,s*portrait)};
}

// A re-layout can move an entire generation. Keep a surviving, visible
// person in place, preferring the branch being operated on.
export function reanchor(camera,box,previous,next,preferred,offset={x:0,y:0}) {
  const {x,y,scale}=camera;
  let anchor,nearest=Infinity;
  for(const [id,p] of previous) {
    if(!next.has(id))continue;
    const dx=x+(p.x+offset.x)*scale-box.x-box.w/2,dy=y+(p.y+offset.y)*scale-box.y-box.h/2;
    const distance=Math.hypot(dx,dy);
    if(id===preferred&&Math.abs(dx)<=box.w/2&&Math.abs(dy)<=box.h/2){
      anchor=id;
      break;
    }
    if(distance<nearest){nearest=distance;anchor=id;}
  }
  if(anchor==null)return camera;
  const a=previous.get(anchor), b=next.get(anchor);
  return {scale,x:x+(a.x-b.x)*scale,y:y+(a.y-b.y)*scale};
}

// Keep the couple horizontally centred. On wide screens allow a little more
// room above them for parents without zooming out to illegible labels.
export function openingCamera(box,couple,parents,{width,radius,height,positions}) {
  const left=Math.min(...couple.map(p=>p.x));
  const right=Math.max(...couple.map(p=>p.x))+width;
  const focus={x:(left+right)/2,y:couple[0].y+radius};
  const limit=box.w/(right-left);
  if(box.h<480){
    // In landscape the portrait and its caption should sit together in
    // the middle of the short dimension, with room for the lines above.
    const scale=Math.min(limit,1,Math.max(.72,box.h/435));
    return centered(box,{x:focus.x,y:focus.y+radius},scale);
  }
  if(!parents.length)return centered(box,focus,Math.min(limit,.96));
  const span=Math.max(...parents.map(p=>Math.abs(p.x+width/2-focus.x)+width/2));
  const above=focus.y-Math.min(...parents.map(p=>p.y))+12;
  // On phones, fit the vertical generations while leaving side branches
  // available by panning. Fitting the full horizontal span would hide names.
  const narrow=box.w<850;
  const fitParents=Math.min(narrow ? .98 : box.w/(2*span),box.h*.62/above);
  const scale=Math.min(limit,1.05,Math.max(narrow ? .86 : .7,fitParents));
  const camera=centered(box,focus,scale);
  camera.y+=Math.max(0,Math.min(box.h*.12,above*scale-box.h/2));
  // If the next older row would sit under the toolbar, use available
  // space below the children. Never trade away a full row or zoom out.
  if(!narrow && positions && height){
    const parentTop=Math.min(...parents.map(p=>p.y));
    let older=-Infinity, younger=Infinity;
    for(const {x,y} of positions.values()){
      const middle=camera.x+(x+width/2)*scale;
      if(middle<box.x || middle>box.x+box.w)continue;
      if(y<parentTop)older=Math.max(older,y);
      if(y>couple[0].y)younger=Math.min(younger,y);
    }
    const shift=box.y+8-(camera.y+older*scale);
    const remaining=box.y+box.h-8-(camera.y+(younger+height)*scale);
    if(shift>0 && shift<=remaining && shift<=box.h*.12)camera.y+=shift;
  }
  return camera;
}
