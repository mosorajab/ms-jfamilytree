import git from 'isomorphic-git';
import http from 'isomorphic-git/http/node';
import ssh from 'ssh2';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {validate} from '../src/model.mjs';

const repo='mosorajab/ms-jfamilytree';
const url='https://github.com/'+repo+'.git';
const filepath='site-data/family-tree.json';
const digest=buffer=>createHash('sha256').update(buffer).digest('hex');
export class Conflict extends Error {}
export class Invalid extends Error {}

export async function latestHead(){
  const refs=await fetch(url+'/info/refs?service=git-upload-pack',{signal:AbortSignal.timeout(8000)});
  const head=(await refs.text()).match(/([0-9a-f]{40}) refs\/heads\/main\n/)?.[1];
  if(!head)throw Error('Missing main');
  return head;
}
export async function latest(){
  const head=await latestHead();
  const response=await fetch('https://raw.githubusercontent.com/'+repo+'/'+head+'/'+filepath,{signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Read unavailable');
  const text=await response.text();
  return {revision:digest(text),head};
}

export function changeArchive(current,change){
  const {collection,id,entry}=change??{};
  if(!['people','relationships','notes','events','open_questions'].includes(collection)||typeof id!=='string'||!id)throw new Invalid();
  const next=structuredClone(current);
  const rows=next[collection], index=rows.findIndex(item=>item.id===id);
  if(entry===null){
    if(index<0||current.focus_ids.includes(id))throw new Invalid();
    rows.splice(index,1);
  }else{
    if(!entry||id!==entry.id)throw new Invalid();
    if(index<0)rows.push(entry);
    else rows[index]=entry;
  }
  if(validate(next).length)throw new Invalid();
  return next;
}

// Only the main ref can be advanced. Git checks its old value atomically.
// The host key fingerprint is pinned to GitHub's published Ed25519 key.
function push(parent,commit,pack){
  return new Promise((resolve,reject)=>{
    const client=new ssh.Client();
    const timer=setTimeout(()=>finish(Error('Push timeout')),20000);
    let done=false;
    function finish(error){
      if(done)return;
      done=true;
      clearTimeout(timer);
      client.end();
      if(error)reject(error);else resolve();
    }
    client.on('error',finish).on('ready',()=>{
      client.exec("git-receive-pack '"+repo+".git'",(err,stream)=>{
        if(err)return finish(err);
        let sent=false,reply='';
        stream.on('error',finish).on('data',chunk=>{
          reply+=chunk.toString();
          if(sent||!reply.endsWith('0000'))return;
          if(!reply.includes(parent+' refs/heads/main'))return finish(new Conflict());
          const command=parent+' '+commit+' refs/heads/main\0report-status\n';
          const size=(command.length+4).toString(16).padStart(4,'0');
          sent=true;reply='';
          stream.write(size+command+'0000');
          stream.end(Buffer.from(pack));
        }).on('close',()=>{
          if(reply.includes('unpack ok\n')&&reply.includes('ok refs/heads/main\n'))return finish();
          finish(reply.includes('ng refs/heads/main')?new Conflict():Error('Push failed'));
        });
      });
    }).connect({
      host:'ssh.github.com',port:443,username:'git',readyTimeout:10000,
      algorithms:{serverHostKey:['ssh-ed25519']},
      hostVerifier:key=>createHash('sha256').update(key).digest('base64').replace(/=+$/,'')==='+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU',
      privateKey:process.env.ARCHIVE_KEY.trim()+'\n'
    });
  });
}

export function changePhoto(current,id,photo){
  const person=current.people.find(p=>p.id===id);
  if(!person||person.life_status==='deceased'||typeof photo!=='string'||!photo)throw new Invalid();
  return changeArchive(current,{collection:'people',id,entry:{...person,photo}});
}

export async function publish({revision,change},photoUpdate){
  const dir=await fs.promises.mkdtemp(join(tmpdir(),'family-'));
  const opts={fs,dir};
  try{
    await git.clone({...opts,http,url,depth:1,singleBranch:true,ref:'main'});
    const parent=await git.resolveRef({...opts,ref:'HEAD'});
    const file=join(dir,filepath);
    const previous=await fs.promises.readFile(file);
    if(revision!==digest(previous))throw new Conflict();
    const current=JSON.parse(previous);
    const data=photoUpdate?changePhoto(current,photoUpdate.id,photoUpdate.photo):changeArchive(current,change);
    const text=JSON.stringify(data,null,2)+'\n';
    if(digest(text)===revision)return {revision,head:parent};
    await fs.promises.writeFile(file,text);
    await git.add({...opts,filepath});
    const head=await git.commit({...opts,message:photoUpdate?'Update family member portrait':'Update family archive from admin editor',author:{name:'MS & J Archive',email:'mosorajab@users.noreply.github.com'}});
    const root=(await git.readCommit({...opts,oid:head})).commit.tree;
    const subtree=(await git.readTree({...opts,oid:root})).tree.find(e=>e.path==='site-data').oid;
    const blob=(await git.readTree({...opts,oid:subtree})).tree.find(e=>e.path==='family-tree.json').oid;
    const {packfile}=await git.packObjects({...opts,oids:[head,root,subtree,blob]});
    await push(parent,head,packfile);
    return {revision:digest(text),head};
  }finally{
    await fs.promises.rm(dir,{recursive:true,force:true});
  }
}
