import {normalizePhoto} from '../admin/photo.mjs';
import {authorized,login} from '../admin/auth.mjs';
import {latestHead,latest,publish,Conflict,Invalid} from '../admin/repository.mjs';

export default async function handler(req,res){
  const origin='https://mosorajab.github.io';
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Headers','Content-Type, Authorization');
  res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
  res.setHeader('Cache-Control','no-store');
  const fail=(status,error)=>res.status(status).json({error});
  if(req.headers.origin&&req.headers.origin!==origin)return fail(403,'Unexpected origin.');
  if(req.method==='OPTIONS')return res.status(204).end();
  try{
    if(req.method==='GET'){
      const head=await latestHead();
      res.setHeader('Vercel-CDN-Cache-Control','public, s-maxage=20');
      return res.json({head});
    }
    if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return fail(400,'Expected JSON.');
    const secret=process.env.ARCHIVE_PASSWORD_HASH;
    if(!secret||!process.env.ARCHIVE_KEY)return fail(503,'Publisher not configured.');
    if(req.body?.action==='login'){
      const session=await login(req.body.password,req.headers['x-real-ip']||req.socket.remoteAddress,secret);
      if(session===false)return fail(429,'Too many attempts. Try again in ten minutes.');
      if(!session)return fail(401,'Incorrect password.');
      return res.json({...session,...await latest()});
    }
    if(req.body?.action==='photo'){
      const {id,revision,photo,self}=req.body;
      if(self!==true||typeof id!=='string'||!id||typeof revision!=='string'||!/^([a-f0-9]{64})$/.test(revision))return fail(400,'Confirm your own profile and reload the archive.');
      const cropped=await normalizePhoto(photo);
      if(!cropped)return fail(422,'Choose a square JPEG photo under 3 MB.');
      return res.json(await publish({revision}, {id,photo:cropped}));
    }
    if(!authorized(req.headers.authorization?.replace(/^Bearer /,''),secret))return fail(401,'Sign in again before publishing.');
    if(req.body?.action!=='publish')return fail(400,'Unknown action.');
    return res.json(await publish(req.body));
  }catch(error){
    if(error instanceof Conflict)return fail(409,'The archive changed. Reload and review the latest version before editing.');
    if(error instanceof Invalid)return fail(422,'Invalid record or family relationship.');
    console.error(error.name,error.code||'publisher',error.message?.slice(0,90));
    return fail(502,'Unable to confirm publication. Reload to check the latest version.');
  }
}
