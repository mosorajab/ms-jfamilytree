import {scrypt,timingSafeEqual,createHmac,randomBytes} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
const attempts=new Map();
const ttl=30*60*1000;
const sign=(value,secret)=>createHmac('sha256',secret).update(value).digest('base64url');
export function authorized(token,secret,now=Date.now()){
  if(!secret||typeof token!=='string'||!/^\d{13}\.[a-f0-9]{32}\.[A-Za-z0-9_-]{43}$/.test(token))return false;
  const [until,nonce,signature]=token.split('.');
  return Number(until)>now&&timingSafeEqual(Buffer.from(signature),Buffer.from(sign(until+'.'+nonce,secret)));
}
export async function login(password,ip,secret,now=Date.now()){
  if(!secret||typeof password!=='string'||password.length>160||!password)return null;
  for(const [key,value] of attempts)if(value.until<=now)attempts.delete(key);
  const attempt=attempts.get(ip)??{count:0,until:now+600000};
  attempts.set(ip,attempt);
  if(++attempt.count>6)return false;
  const [salt,hash]=secret.split(':');
  const test=await derive(password,salt,32,{N:131072,r:8,p:1,maxmem:192*1024**2});
  if(!timingSafeEqual(test,Buffer.from(hash,'hex')))return null;
  attempts.delete(ip);
  const expires=now+ttl,body=expires+'.'+randomBytes(16).toString('hex');
  return {expires,token:body+'.'+sign(body,secret)};
}
