import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scryptSync} from 'node:crypto';
import {createRequire} from 'node:module';
import {login,authorized} from '../admin/auth.mjs';
import {changeArchive,Invalid} from '../admin/repository.mjs';
import handler from '../api/archive.mjs';

const data=JSON.parse(readFileSync(new URL('../site-data/family-tree.json',import.meta.url)));
const testKey='local fixture';
const secret='test:'+scryptSync(testKey,'test',32,{N:131072,r:8,p:1,maxmem:192*1024**2}).toString('hex');
test('admin sessions reject bad passwords, tampering and expiry',async()=>{
  const start=Date.now();
  assert.equal(await login('invalid','client',secret),null);
  const {token,expires}=await login(testKey,'client',secret,start);
  assert.ok(authorized(token,secret,start));
  assert.ok(!authorized(token,secret,expires));
  assert.ok(!authorized(token.replace(/^\d+/,String(expires+60)),secret,start));
  assert.ok(!authorized(token,'rotated',start));
});
test('admin changes preserve all other records and do not mutate the old snapshot',()=>{
  const original=data.people[0];
  const entry={...original,aliases:'Temporary test'};
  const next=changeArchive(data,{collection:'people',id:entry.id,entry});
  assert.deepEqual(next,{...data,people:[entry,...data.people.slice(1)]});
  assert.notEqual(original.aliases,entry.aliases);
  const note={...data.notes[0],id:'test-note'};
  const added=changeArchive(data,{collection:'notes',id:note.id,entry:note});
  assert.deepEqual(changeArchive(added,{collection:'notes',id:note.id,entry:null}),data);
});
test('invalid collections, duplicate IDs, broken links and focal deletions cannot be published',()=>{
  const p=data.people[0],r=data.relationships[0];
  for(const change of [
    {collection:'../index.html',id:p.id,entry:p},
    {collection:'people',id:p.id,entry:data.people[1]},
    {collection:'people',id:data.focus_ids[0],entry:null},
    {collection:'relationships',id:r.id,entry:{...r,target_id:'missing'}},
    {collection:'people',id:p.id,entry:{...p,display_name:''}}
  ])assert.throws(()=>changeArchive(data,change),Invalid);
});
test('the endpoint rejects outside origins, unsigned writes and unexpected methods',async()=>{
  process.env.ARCHIVE_PASSWORD_HASH=secret;
  process.env.ARCHIVE_KEY='fixture';
  const res={setHeader(){},status(code){this.code=code;return this;},json(){},end(){}};
  for(const [method,origin,expected] of [['POST','https://unrelated.example',403],['POST',undefined,401],['PUT',undefined,400],['OPTIONS',undefined,204]]){
    await handler({method,headers:{origin,'content-type':'application/json'},body:{action:'publish'}},res);
    assert.equal(res.code,expected);
  }
});
test('a stale publication cannot change the active client record',async t=>{
  const {readArchive,login:signIn,publish,logout}=await import('../src/storage.mjs');
  const bytes=new TextEncoder().encode(JSON.stringify(data));
  const hash=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');
  const result={token:'test',head:'a'.repeat(40),expires:Date.now()+30000,revision:hash};
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    if(String(url).includes('raw.githubusercontent.com'))return new Response(bytes);
    if(opts.body&&JSON.parse(opts.body).action==='publish')return Response.json({error:'Reload to review changes.'},{status:409});
    return Response.json(result);
  });
  const record=await signIn(testKey);
  await assert.rejects(publish('stale',{}),/Reload/);
  assert.deepEqual(record.data,data);
  assert.equal(await readArchive(record),record);
  logout();
  await assert.rejects(publish(record.revision,{}),/expired/);
});

test('visitor uploads can only replace the selected existing portrait',async()=>{
  const {changePhoto}=await import('../admin/repository.mjs');
  const {normalizePhoto}=await import('../admin/photo.mjs');
  const sharp=createRequire(new URL('../admin/package.json',import.meta.url))('sharp');
  const jpeg=await sharp({create:{width:512,height:512,channels:3,background:'#123456'}}).jpeg().toBuffer();
  const photo=await normalizePhoto('data:image/jpeg;base64,'+jpeg.toString('base64'));
  assert.ok(photo);
  const person=data.people.find(p=>p.life_status!=='deceased');
  const next=changePhoto(data,person.id,photo);
  assert.deepEqual(next.people.find(p=>p.id===person.id),{...person,photo});
  assert.deepEqual(next,{...data,people:data.people.map(p=>p.id===person.id?{...p,photo}:p)});
  assert.throws(()=>changePhoto(data,'missing',photo),Invalid);
  assert.throws(()=>changePhoto(data,data.people.find(p=>p.life_status==='deceased').id,photo),Invalid);
  assert.equal(await normalizePhoto('data:image/jpeg;base64,AAAA'),null);
  assert.equal(await normalizePhoto('data:image/png;base64,'+jpeg.toString('base64')),null);
  assert.equal(await normalizePhoto('data:image/jpeg;base64,'+Buffer.alloc(3*1024*1024+1).toString('base64')),null);
});

test('visitor photo requests require self-confirmation and a valid image',async()=>{
  process.env.ARCHIVE_PASSWORD_HASH=secret;
  process.env.ARCHIVE_KEY='fixture';
  const res={setHeader(){},status(code){this.code=code;return this;},json(){},end(){}};
  const request={method:'POST',headers:{'content-type':'application/json'},body:{action:'photo',id:'ms',revision:'a'.repeat(64),photo:'invalid'}};
  await handler(request,res);
  assert.equal(res.code,400);
  request.body.self=true;
  await handler(request,res);
  assert.equal(res.code,422);
});

test('portrait cropping keeps the 512 pixel square within the image',async()=>{
  const {cropGeometry}=await import('../src/photo.mjs');
  assert.deepEqual(cropGeometry(1200,800,1,.5,.5),{sx:200,sy:0,side:800,size:512});
  assert.deepEqual(cropGeometry(800,1200,2,1,1),{sx:400,sy:800,side:400,size:512});
});
