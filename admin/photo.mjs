import sharp from 'sharp';

const limit=3*1024*1024;

// Accept only a cropped square JPEG, decode it, and strip all metadata.
export async function normalizePhoto(photo){
  if(typeof photo!=='string'||photo.length>4*1024*1024+32)return null;
  const match=photo.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/);
  if(!match)return null;
  const bytes=Buffer.from(match[1],'base64');
  if(bytes.length>limit||bytes.toString('base64')!==match[1])return null;
  try{
    const image=sharp(bytes,{limitInputPixels:4096*4096,failOn:'error'});
    const metadata=await image.metadata();
    if(metadata.format!=='jpeg'||metadata.width!==512||metadata.height!==512)return null;
    const output=await image.jpeg({quality:88}).toBuffer();
    return output.length<=limit?'data:image/jpeg;base64,'+output.toString('base64'):null;
  }catch{return null;}
}
