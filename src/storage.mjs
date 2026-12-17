import {validate} from './model.mjs';

const DB_NAME='ms-jfamilytree-archive-v1';
const emptyArchive=()=>({version:'1.0.0',as_of:new Date().toISOString().slice(0,10),focus_ids:[],people:[],relationships:[],events:[],notes:[],open_questions:[]});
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
function backupName(revision){return new Date().toISOString().replaceAll(':','-').replace('.','-')+'-'+revision+'.json';}
async function readArchive(){
  return transaction(['archive'],'readwrite',async tx=>{
    const store=tx.objectStore('archive');
    let record=await requestResult(store.get('current'));
    if(!record){record={revision:crypto.randomUUID(),data:emptyArchive()};await requestResult(store.put(record,'current'));}
    return record;
  });
}
async function replaceArchive(data,revision,backup){
  if(!backup)assertValid(data);
  return transaction(['archive','backups'],'readwrite',async tx=>{
    const archive=tx.objectStore('archive'),backups=tx.objectStore('backups');
    const current=await requestResult(archive.get('current'));
    if(!current||current.revision!==revision)throw new Error('This archive changed in another window. Reload before saving.');
    if(backup){
      const restored=await requestResult(backups.get(backup));
      if(!restored)throw new Error('This backup could not be found.');
      data=restored.data;assertValid(data);
    }
    await requestResult(backups.put(current,backupName(current.revision)));
    const next={revision:crypto.randomUUID(),data};
    await requestResult(archive.put(next,'current'));
    return next;
  });
}
/** Browser-local API. No archive records are sent over HTTP. */
export async function archiveApi(path,method='GET',payload){
  if(path==='archive'&&method==='GET')return readArchive();
  if(path==='archive'&&method==='PUT')return replaceArchive(payload.data,payload.revision);
  if(path==='backups'&&method==='GET')return transaction(['backups'],'readonly',async tx=>(await requestResult(tx.objectStore('backups').getAllKeys())).sort().reverse());
  if(path==='restore'&&method==='POST')return replaceArchive(null,payload.revision,payload.name);
  throw new Error('Unknown archive operation.');
}
