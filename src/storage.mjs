import {validate} from './model.mjs';

const DB_NAME='ms-jfamilytree-archive-v1';
let database;
function openDatabase(){
  if(!database)database=new Promise((resolve,reject)=>{
    const request=indexedDB.open(DB_NAME,1);
    request.onupgradeneeded=()=>{
      const db=request.result;
      db.createObjectStore('archive');
      db.createObjectStore('backups');
    };
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(new Error('Close other archive tabs and reload to update the local database.'));
  });
  return database;
}
function requestResult(request){return new Promise((resolve,reject)=>{request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
async function transaction(names,mode,operation){
  const db=await openDatabase();
  const tx=db.transaction(names,mode);
  const completed=new Promise((resolve,reject)=>{tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||new Error('Local database operation cancelled.'));tx.onerror=()=>reject(tx.error||new Error('Local database operation failed.'));});
  try{
    const result=await operation(tx);
    await completed;
    return result;
  }catch(error){
    try{tx.abort();}catch{/* Transaction already ended. */}
    await completed.catch(()=>{});
    throw error;
  }
}
function assertValid(data){const problems=validate(data);if(problems.length)throw new Error(problems.join('\n'));}
export function applyNameCorrections(data) {
  const person=data.people.find(p=>p.id==='abdul_qadir' && p.display_name==='Abdul Qadir Rajab');
  if (!person) return data;
  return {...data,people:data.people.map(p=>p===person?{...p,display_name:'Abdul Kader Rajab'}:p)};
}

// Never merge old local edits into a public save. Keep these records exportable.
export async function legacyCopies(){
  return transaction(['archive','backups'],'readonly',async tx=>{
    const current=await requestResult(tx.objectStore('archive').getKey('current'));
    const keys=await requestResult(tx.objectStore('backups').getAllKeys());
    return [...(current?['current']:[]),...keys.reverse()];
  });
}
export async function legacyExport(name){
  const store=name==='current'?'archive':'backups';
  const result=await transaction([store],'readonly',tx=>requestResult(tx.objectStore(store).get(name)));
  if(!result?.data)throw Error('This copy is no longer available.');
  return result.data;
}

const endpoint='https://ms-jfamilytree-publisher.vercel.app/api/archive';
let session;
export const isAdmin=()=>!!session&&session.expires>Date.now();
export function logout(){session=null;}

async function request(payload){
  const response=await fetch(endpoint,{
    method:payload?'POST':'GET',cache:'no-store',credentials:'omit',redirect:'error',
    headers:payload?{'Content-Type':'application/json',...(isAdmin()?{Authorization:'Bearer '+session.token}:{})}:{},
    body:payload?JSON.stringify(payload):undefined,signal:AbortSignal.timeout(payload?55000:9000)
  });
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(result.error||'Unable to reach the publisher. Please try again.');
  return result;
}
async function snapshot(head){
  if(!/^[0-9a-f]{40}$/.test(head))throw Error('Invalid version.');
  const response=await fetch('https://raw.githubusercontent.com/mosorajab/ms-jfamilytree/'+head+'/site-data/family-tree.json',{signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Could not load the latest archive.');
  const bytes=await response.arrayBuffer();
  const revision=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
  const data=JSON.parse(new TextDecoder().decode(bytes));
  assertValid(data);
  return {data,revision,head};
}
export async function readArchive(previous){
  try{
    const {head}=await request();
    if(head===previous?.head)return previous;
    return await snapshot(head);
  }catch{
    if(previous)return previous;
    const r=await fetch(new URL('../site-data/family-tree.json',import.meta.url),{cache:'no-store'});
    if(!r.ok)throw Error('The published archive could not be loaded.');
    const data=await r.json();
    assertValid(data);
    return {data};
  }
}
export async function login(password){
  const {token,expires,revision,head}=await request({action:'login',password});
  const latest=await snapshot(head);
  if(!token||latest.revision!==revision)throw Error('The archive changed. Please try again.');
  session={token,expires};
  return latest;
}
export async function publish(revision,change){
  if(!isAdmin())throw Error('Session expired. Sign in again to publish.');
  const result=await request({action:'publish',revision,change});
  if(!result.head||!result.revision)throw Error('Publication not confirmed. Reload to check the archive.');
  return result;
}

export async function publishPhoto(revision,id,photo){
  const result=await request({action:'photo',revision,id,photo,self:true});
  return snapshot(result.head);
}
