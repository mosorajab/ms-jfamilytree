export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
export function cropGeometry(width,height,zoom,x,y,size=512){
  const side=Math.min(width,height)/zoom;
  return {sx:(width-side)*x,sy:(height-side)*y,side,size};
}
export function drawPhoto(canvas,image,zoom,x,y){
  const {sx,sy,side,size}=cropGeometry(image.naturalWidth,image.naturalHeight,zoom,x,y);
  canvas.width=canvas.height=size;
  const context=canvas.getContext('2d');
  context.fillStyle='#fff';
  context.fillRect(0,0,size,size);
  context.drawImage(image,sx,sy,side,side,0,0,size,size);
}
