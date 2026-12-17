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
