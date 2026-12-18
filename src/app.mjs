import {MAX_PHOTO_BYTES,drawPhoto} from './photo.mjs?v=photo1';
import {openingCamera,centered,fit,resizeExploration,usableBox,anchored,constrain,scrollDelta,reveal,reanchor} from './camera.mjs?v=canopy1';
import {statuses,types,label,uncertain,indexing,parentEdge,visibleRelationships,kinship,generationTitle,relatives,searchPeople,formatDate,years,validate,redact,familyConnection,stepLabel} from './model.mjs?v=ancestry1';
import {layoutGraph,connectionGeometry,CARD_W,CARD_H,PORTRAIT,collapseBranches} from './layout.mjs?v=routes1';
import {legacyCopies,legacyExport,login,logout,isAdmin,publish,readArchive,publishPhoto} from './storage.mjs?v=photo1';
const $=selector=>document.querySelector(selector);
const html=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={tree:'<path d="M12 3v5m-7 8v-5h14v5M12 8v3"/><rect x="9" y="2" width="6" height="6" rx="1.5"/><rect x="2" y="16" width="6" height="6" rx="1.5"/><rect x="16" y="16" width="6" height="6" rx="1.5"/>',people:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m5 9v-2a5 5 0 0 0-4-5"/>',link:'<path d="M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-2"/>',book:'<path d="M12 5v15M3 5c4-2 6-1 9 1 3-2 5-3 9-1v14c-4-2-6-1-9 1-3-2-5-3-9-1z"/>',research:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5m-10-8h.01M9 8a2 2 0 1 1 3 2c-1 .7-1 1-1 1.5"/>',database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',fit:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/><circle cx="12" cy="12" r="3"/>',chevron:'<path d="m9 18 6-6-6-6"/>',down:'<path d="m6 9 6 6 6-6"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',edit:'<path d="m14 5 5 5M4 20l5-1L21 7l-5-5L4 14z"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',check:'<path d="m5 12 4 4L19 6"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',camera:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="m7 6 2-3h6l2 3"/><circle cx="12" cy="13" r="4"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',collapse:'<path d="M5 12h14M12 5v.01M12 19v.01"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',heart:'<path d="M20 5a5 5 0 0 0-8 1 5 5 0 0 0-8-1c-4 4 0 9 8 14 8-5 12-10 8-14z"/>'};
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`;
icons.ancestors='<circle cx="5" cy="5" r="3"/><circle cx="19" cy="5" r="3"/><circle cx="12" cy="19" r="3"/><path d="M5 8v4h14V8m-7 4v4"/>';
icons.descendants='<g transform="rotate(180 12 12)">'+icons.ancestors+'</g>';
icons.trash='<path d="M4 6h16m-11 0V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7"/>';
icons.home='<path d="m3 10 8-7a1.5 1.5 0 0 1 2 0l8 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2Z"/>';
icons.back='<path d="m15 5-7 7 7 7"/>';
icons.forward='<path d="m9 5 7 7-7 7"/>';
icons.expand='<path d="M14 4h6v6m0-6-6 6m-4 10H4v-6m0 6 6-6"/>';
icons.compare='<circle cx="9" cy="12" r="6.75"/><circle cx="15" cy="12" r="6.75"/>';
icons.key='<path d="M10 5h10M10 12h10M10 19h10"/><circle cx="4" cy="5" r="1.5"/><path d="m4 10 2 2-2 2-2-2zM3 19h2"/>';
icons.pan='<path d="M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>';
const wordmark='<img class="archive-mark" src="./src/archive.svg" width="34" height="34" alt=""><span class="wordmark"><strong>MS &amp; J</strong> <small>Family Archive</small></span>';
icons.locate='<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>';
const state={view:'tree',mode:'all',showTentative:false,selected:null,branch:null,collapsed:new Set(),camera:null,personQuery:'',life:'all',personStatus:'all',profileTab:'overview',compare:[],backups:[],mobileMenu:false};
let record, data, people, graphLayout, layoutSource, layoutKey, toastTimer;
const name=id=>people.get(id)?.display_name||'Unknown person';
const initials=p=>p?.display_name?.split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase()||'?';
const badge=status=>`<span class="badge ${uncertain(status)?'tentative':status==='placeholder'?'placeholder':''}">${html(label(status))}</span>`;
const btn=(action,content,extra='',className='button')=>!isAdmin()&&/^(new|edit|delete)-/.test(action)?'':`<button type="button" class="${className}" data-action="${action}" ${extra}>${content}</button>`;
const personLink=id=>btn('person',html(name(id)),`data-id="${html(id)}"`,'text-link');
const avatar=(p,cls='')=>`<span class="avatar ${cls}">${p?.photo?`<img src="${html(p.photo)}" alt="">`:html(initials(p))}</span>`;
const options=(values,selected)=>values.map(v=>`<option value="${html(v)}" ${String(v)===String(selected)?'selected':''}>${html(label(v))}</option>`).join('');
const distinguish=p=>{const duplicate=data.people.some(other=>other.id!==p.id&&other.display_name===p.display_name);if(!duplicate)return p.aliases?' · '+p.aliases:'';const parents=data.relationships.filter(r=>parentEdge(r)&&r.target_id===p.id).map(r=>name(r.source_id));return parents.length?' · child of '+parents.join(' & '):p.notes?' · '+p.notes.slice(0,65):' · '+p.id;};
const personOptions=(selected,empty=false)=>`${empty?'<option value="">Choose a person…</option>':''}${[...data.people].sort((a,b)=>a.display_name.localeCompare(b.display_name)).map(p=>`<option value="${html(p.id)}" ${Array.isArray(selected)?selected.includes(p.id)?'selected':'':selected===p.id?'selected':''}>${html(p.display_name)}${html(distinguish(p))}</option>`).join('')}`;
function toast(message,error=false){const el=$('#toast');el.textContent=message;el.className=error?'visible error':'visible';clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.className='',5500);}
function defaultPair(){const first=data.focus_ids[0]||data.people[0]?.id;return [first,data.focus_ids[1]||data.people.find(p=>p.id!==first)?.id||first];}
function setRecord(next){record=next;data=record.data;people=indexing(data);if(!people.has(state.selected))state.selected=data.focus_ids[0]||data.people[0]?.id;const fallback=defaultPair();state.compare=fallback.map((id,i)=>people.has(state.compare[i])?state.compare[i]:id);if(!people.has(state.branch))state.branch=state.selected;}
let publishing=false,expiryTimer;
function adminButton(){
  return isAdmin()?btn('logout',icon('lock')+' Sign out of admin'):btn('login',icon('lock')+' Admin sign in');
}
function openLogin(){
  const dialog=$('#record-dialog');
  dialog.innerHTML=`<form id="admin-login" method="dialog">
    <div class="dialog-head"><h2 id="dialog-title">Admin sign in</h2>${btn('close-dialog',icon('close'),'aria-label="Close"','icon-button')}</div>
    <div class="form-body"><p>Changes you publish will be public on GitHub and visible to everyone who visits this archive.</p>
    <input type="text" name="username" autocomplete="username" value="MS & J Archive" hidden>
    <label class="form-field wide"><span>Admin password</span><input required type="password" name="password" autocomplete="current-password" autofocus maxlength="160"></label>
    <p class="muted">You’ll stay signed in for 30 minutes or until you reload this page.</p>
    <div id="form-error" role="alert" hidden></div></div>
    <div class="dialog-footer">${btn('close-dialog','Cancel')}<button class="button primary" type="submit">Sign in</button></div>
  </form>`;
  dialog.showModal();
}
async function signIn(event){
  event.preventDefault();
  const form=event.target,error=$('#form-error'),submit=form.querySelector('[type=submit]');
  if(submit.disabled)return;
  submit.disabled=true;submit.textContent='Signing in…';
  try{
    const fresh=await login(form.elements.password.value);
    if(!form.isConnected||!$('#record-dialog').open){logout();return;}
    setRecord(fresh);
    $('#record-dialog').close();
    render();
    toast('Admin mode on. Published changes are public.');
    clearTimeout(expiryTimer);
    expiryTimer=setTimeout(()=>signOut('Session ended. Sign in again to publish.'),1800000);
  }catch(e){
    error.textContent=e.message;error.hidden=false;
    submit.disabled=false;submit.textContent='Sign in';
    form.elements.password.focus();
  }finally{form.elements.password.value='';}
}
function signOut(message='Signed out.'){
  logout();clearTimeout(expiryTimer);
  render();toast(message);
}
async function persist(next,change){
  if(publishing)throw Error('A change is already being published.');
  const errors=validate(next);
  if(errors.length)throw Error(errors.join('\n'));
  publishing=true;
  const dialog=$('#record-dialog'),submit=dialog.querySelector('[type=submit]');
  const labelBeforeSave=submit?.textContent;
  const buttons=Array.from(dialog.querySelectorAll('button'));
  for(const button of buttons)button.disabled=true;
  dialog.setAttribute('aria-busy','true');
  if(submit)submit.textContent='Publishing…';
  try{
    const result=await publish(record.revision,change);
    setRecord({...result,data:next});
    render();
    toast('Published to GitHub. Other visitors will see the update shortly.');
  }finally{
    publishing=false;
    dialog.removeAttribute('aria-busy');
    for(const button of buttons)button.disabled=false;
    if(submit)submit.textContent=labelBeforeSave;
  }
}
let checking=false;
function busy(){
  return publishing||isAdmin()||document.hidden||$('#record-dialog').open||
    !!document.querySelector('.field.dragging,#tree-menu:not([hidden]),.searching')||
    document.activeElement?.matches('input,textarea,select');
}
async function refresh(){
  if(!record||checking||busy())return;
  checking=true;
  const old=record;
  try{
    const fresh=await readArchive(old);
    if(busy()||old!==record||fresh===old)return;
    setRecord(fresh);
    if(fresh.revision!==old.revision){
      render();
      toast('The family archive has been updated.');
    }
  }finally{checking=false;}
}
document.addEventListener('visibilitychange',refresh);
window.addEventListener('pageshow',e=>{if(e.persisted)refresh();});
setInterval(refresh,45000);
const nav=[['tree','tree','Family tree'],['people','people','Family members'],['compare','link','Relationships'],['stories','book','Stories & events'],['research','research','Research queue'],['storage','database','Archive & backups']];
function shell(content){const focus=data.focus_ids.map(id=>people.get(id)).filter(Boolean);return `<header class="topbar"><button type="button" class="mobile-toggle icon-button" data-action="mobile-menu" aria-label="Open navigation">${icon('menu',23)}</button><a class="brand" href="#tree" data-action="navigate" data-view="tree">${wordmark}</a><div class="global-search"><div class="search-box">${icon('search')}<input id="global-search" autocomplete="off" placeholder="Find a family member…" aria-label="Find a family member"><kbd>⌘ K</kbd></div><div id="search-results" class="search-results" hidden></div></div><div class="topbar-right">${adminButton()}${btn('new-person',icon('plus',18)+'<span>Add person</span>','aria-label="Add person"','button primary top-add')}</div></header><div class="workspace"><aside class="sidebar ${state.mobileMenu?'mobile-open':''}"><div class="side-label">EXPLORE</div><nav aria-label="Archive">${nav.map(([view,i,title])=>`<button class="nav-item ${state.view===view?'active':''}" data-action="navigate" data-view="${view}" ${state.view===view?'aria-current="page"':''}>${icon(i,19)}<span>${title}</span>${view==='research'?`<small>${data.open_questions.filter(q=>q.status==='open').length}</small>`:''}</button>`).join('')}</nav><div class="side-separator"></div><div class="side-label">FOCAL COUPLE</div><div class="focus-card"><div class="focus-avatars">${focus.map(p=>avatar(p,'focus-avatar')).join('')}</div>${focus.map(p=>personLink(p.id)).join('<span class="couple-amp">&</span>')}${btn('couple-ancestry','View shared ancestry '+icon('arrow',15),'','focus-link')}</div><div class="sidebar-bottom"><div class="local-indicator"><span></span> Published on GitHub</div><div class="archive-count">${data.people.length} records · ${data.relationships.length} links</div></div></aside><main id="main">${content}</main></div>`;}
function heading(title,subtitle,actions=''){return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`;}
function relationText(result){return html(result.label.replace(/^3rd cousins/,'Third cousins').replace(/^2nd cousins/,'Second cousins').replace(/^1st cousins/,'First cousins'));}
function graphSubset(){
  let edges=visibleRelationships(data,state.showTentative), ids;
  const result=kinship(data,...state.compare,state.showTentative);
  if(state.mode==='shared'){ids=new Set(result.graphIds);edges=result.pathEdges;}
  else if(state.mode==='all'){const linked=new Set(edges.flatMap(r=>[r.source_id,r.target_id]));ids=new Set(data.people.filter(p=>state.showTentative||!uncertain(p.record_status)&&(p.record_status!=='placeholder'||linked.has(p.id))).map(p=>p.id));}
  else if(state.mode==='family'){ids=new Set([state.branch]);for(const r of edges)if([r.source_id,r.target_id].includes(state.branch)){ids.add(r.source_id);ids.add(r.target_id);}const parents=edges.filter(r=>parentEdge(r)&&r.target_id===state.branch).map(r=>r.source_id);for(const r of edges)if(parentEdge(r)&&parents.includes(r.source_id))ids.add(r.target_id);}
  else ids=relatives(data,state.branch,state.mode==='ancestors'?'up':'down',state.showTentative);
  ids=collapseBranches(ids,edges,state.collapsed);
  edges=edges.filter(r=>ids.has(r.source_id)&&ids.has(r.target_id));
  return {list:data.people.filter(p=>ids.has(p.id)),edges,result};
}
function edgeMarkup(edges,{paths,rings,dots},subject,focus){
  const parents=new Set(edges.filter(r=>parentEdge(r)&&r.target_id===subject&&!uncertain(r.status)).map(r=>r.source_id));
  // A child's stem begins at the centre of the parents' marriage line.
  const connectedCouple=partners=>partners.includes(subject)||partners.every(id=>parents.has(id));
  function active({relationship:r,ids}){
    if(!subject)return false;
    if(r.type==='spouse')return connectedCouple(ids);
    if(ids.includes(subject))return true;
    return parentEdge(r)&&!uncertain(r.status)&&ids.some(id=>parents.has(id))&&parents.has(r.source_id);
  }
  // Fade the background as one layer so overlapping strokes stay faint.
  const context=[],trace=[];
  for(const {x,y,span,partners} of rings){
    const width=span+2*(PORTRAIT+9);
    const height=2*(PORTRAIT+9);
    const layer=connectedCouple(partners)?trace:context;
    const focalPair=partners.every(id=>focus.has(id));
    layer.push(`<rect class="couple${focalPair?' focal-pair':''}" x="${x-width/2}" y="${y-height/2}" width="${width}" height="${height}" rx="${height/2}"/>`);
  }
  // Each family shares one clearance pass, so a child's halo can clear
  // unrelated crossings without cutting a notch in its own horizontal line.
  const groups=new Map();
  for(const segment of paths){
    const {d,relationship:r,ids,branch}=segment;
    const selected=active(segment);
    if(!groups.has(r))groups.set(r,[{clear:[],ink:[]},{clear:[],ink:[]}]);
    const {clear,ink}=groups.get(r)[Number(selected)];
    const classes=['edge',branch==null?'':'rail-'+branch,r.type,uncertain(r.status)?'uncertain':'',state.mode==='shared'?'highlight':'',selected?'active':''].join(' ');
    if(parentEdge(r))clear.push(d);
    ink.push(`<path d="${d}" class="${classes}" data-members="${html(JSON.stringify(ids))}"><title>${html(label(r.type))} · ${html(label(r.status))}</title></path>`);
    if(uncertain(r.status)){
      const [,x,y]=d.match(/^M([\d.]+) ([\d.]+)/)||[];
      ink.push(`<text class="question-mark" x="${+x+6}" y="${+y-6}">?</text>`);
    }
  }
  for(const pair of groups.values()){
    pair.forEach(({clear,ink},i)=>{
      const layer=i?trace:context;
      if(clear.length)layer.push(`<path d="${clear.join(' ')}" class="rail-clearance"/>`);
      layer.push(...ink);
    });
  }
  for(const {x,y,partners} of rings){
    const layer=connectedCouple(partners)?trace:context;
    layer.push(`<path class="marriage" d="M${x} ${y-5}l5 5-5 5-5-5Z"/>`);
  }
  for(const dot of dots){
    const {x,y,branch}=dot;
    const selected=active(dot);
    const layer=selected?trace:context;
    layer.push(`<circle cx="${x}" cy="${y}" r="${selected?4.4:3.2}" class="junction rail-${branch}" />`);
  }
  return `<g class="context">${context.join('')}</g><g class="trace">${trace.join('')}</g>`;
}
const treeModes=[['shared','Shared ancestry'],['all','Full tree'],['family','Immediate family'],['ancestors','Ancestors'],['descendants','Descendants']];
function selectMode(mode){
  if(mode==='ancestors'||mode==='descendants'){
    const direction=mode==='ancestors'?'up':'down';
    if(relatives(data,state.selected,direction,state.showTentative).size===1){
      toast(`No ${mode} recorded for ${name(state.selected)} in this view.`);
      return;
    }
  }
  rememberView();
  inspector=false;
  state.mode=mode;
  state.branch=state.selected;
  state.collapsed.clear();
  state.camera=null;
  render();
}
const tool=(action,symbol,title,text='')=>btn(action,icon(symbol,19)+text,`aria-label="${title}" title="${title}"`,'tool');
function openTreeKey(){
  const dialog=$('#record-dialog');
  const row=(drawing,title,description)=>`<li>
    <svg viewBox="0 0 64 38" width="64" height="38" fill="none" stroke-width="2" stroke-linecap="round" aria-hidden="true">${drawing}</svg>
    <div><strong>${title}</strong><p>${description}</p></div></li>`;
  dialog.innerHTML=`<section class="tree-key">
    <header><h2 id="dialog-title">Reading the tree</h2>
      ${btn('close-dialog',icon('close',20),'aria-label="Close tree key"','icon-button flat')}
    </header>
    <ul>
      ${row('<g class="rail-0"><path d="M32 2v12M14 26v-7q0-5 5-5h26q5 0 5 5v7" stroke="var(--rail)"/><circle cx="32" cy="14" r="3.4" fill="var(--rail)"/><g fill="var(--tint)" stroke="var(--rail)"><circle cx="14" cy="28" r="7"/><circle cx="50" cy="28" r="7"/></g></g>',
        'Parents and children','Follow the colour from parents to children. Colours repeat across families. They don’t indicate gender.')}
      ${row('<path stroke="#b78744" d="M12 19h40"/><circle cx="12" cy="19" r="9" fill="#d3e6df"/><circle cx="52" cy="19" r="9" fill="#e3deef"/><path class="marriage" d="m32 12 7 7-7 7-7-7Z"/>',
        'Marriage','A gold diamond joins partners.')}
      ${row('<path stroke="#648b7d" d="M4 19h56M17 4v15"/><circle cx="17" cy="19" r="3.5" fill="#648b7d"/><path stroke="white" stroke-width="10" d="M46 5v28"/><path stroke="#9282b0" d="M46 5v28"/>',
        'Junctions and crossings','A dot joins lines. A gap lets them cross without connecting.')}
      ${row('<path stroke="#637e75" stroke-dasharray="1 5" d="M12 22V9h40v13"/><g fill="#d2e6de"><circle cx="12" cy="26" r="8"/><circle cx="52" cy="26" r="8"/></g>',
        'Siblings','A dotted line links siblings when their shared parent isn’t shown.')}
      ${row('<path stroke="#ad7332" stroke-dasharray="5 5" d="M4 19h56"/><circle cx="32" cy="19" r="11" fill="#93632e"/><text x="32" y="24" text-anchor="middle" fill="white">?</text>',
        'Unconfirmed research','Dashed lines and question marks flag links or people still being researched.')}
      ${row('<circle cx="32" cy="19" r="15" fill="#fae6be"/><text x="32" y="24" fill="#774711" text-anchor="middle">★</text>',
        'Shared ancestors','Choose Shared ancestry to compare two people. Stars mark their common ancestors.')}
    </ul>
    <details><summary>Navigation and shortcuts</summary>
      <p>Select a portrait to trace connections. Drag or scroll to move and pinch or use + and − to zoom. Back and Forward retrace your steps.</p>
      <p>Use the arrow keys to move, / to search, [ and ] to retrace your steps and Home to return to the starting couple.</p>
    </details>
  </section>`;
  dialog.showModal();
}
function canvasMenu(){
  return `<nav id="tree-menu" class="paper" aria-label="Archive" hidden>
    <h3>Tree options</h3>
    ${btn('focus-ancestry',icon('compare')+'Shared ancestry')}
    ${btn('map',icon('locate')+(showMap?'Hide':'Show')+' minimap')}
    ${btn('fullscreen',icon('expand')+(expanded?'Exit full screen':'Full screen'))}
    <label class="switch-label"><input id="tentative" type="checkbox" ${state.showTentative?'checked':''}><span class="switch"></span> Include research</label>
    ${btn('tree-key',icon('key')+'Tree key &amp; controls')}
    <h3>Explore</h3>
    ${nav.slice(1).map(([view,i,title])=>btn('navigate',icon(i)+title,`data-view="${view}"`)).join('')}
    <h3>${isAdmin()?'Admin mode':'Administration'}</h3>
    ${adminButton()}
    ${btn('new-person',icon('plus')+'Add person')}${btn('new-relationship',icon('link')+'Add relationship')}
    <p>${isAdmin()?'You are editing the public archive.':'Public archive · Read only'}</p></nav>`;
}
function familyLabels(edges,subject){
  const labels=new Map();
  if(!subject)return labels;
  const parents=new Set();
  for(const edge of edges){
    const {source_id:a,target_id:b}=edge;
    if(a!==subject&&b!==subject)continue;
    const other=a===subject?b:a;
    let role=label(edge.type);
    if(parentEdge(edge)){
      role=b===subject?'Parent':'Child';
      if(edge.type==='adoptive_parent')role='Adoptive '+role.toLowerCase();
      if(b===subject&&!uncertain(edge.status))parents.add(a);
    }
    labels.set(other,role+(uncertain(edge.status)?' ?':''));
  }
  for(const edge of edges){
    if(parentEdge(edge)&&parents.has(edge.source_id)&&!uncertain(edge.status)&&!labels.has(edge.target_id)){
      labels.set(edge.target_id,'Sibling');
    }
  }
  labels.set(subject,'Selected');
  return labels;
}

function parentCaption(id,edges){
  const links=edges.filter(r=>parentEdge(r)&&r.target_id===id);
  if(!links.length)return '';
  const parents=links.map(r=>{
    const person=people.get(r.source_id);
    const first=person.record_status==='placeholder'?'Unknown':person.display_name.trim().split(/\s+/)[0];
    const adoptive=r.type==='adoptive_parent'&&links.some(edge=>edge.type==='biological_parent');
    return first+(adoptive?' (adoptive)':'')+(uncertain(r.status)?' ?':'');
  });
  const prefix=links.every(r=>r.type==='adoptive_parent')?'Adopted by':'Child of';
  return prefix+' '+parents.join(' & ');
}

function treeFocusIds(){
  return state.mode==='shared'?state.compare:data.focus_ids;
}

function graphView(){
  const {list,edges,result}=graphSubset();
  // Selecting a portrait or changing profile tabs does not change topology.
  const comparing=state.mode==='shared';
  const focusIds=treeFocusIds();
  const key=JSON.stringify([list.map(p=>p.id),edges.map(r=>r.id),focusIds]);
  if(layoutSource!==data||layoutKey!==key){
    graphLayout=layoutGraph(list,edges,focusIds);
    graphLayout.geometry=connectionGeometry(edges,graphLayout.positions);
    layoutSource=data;
    layoutKey=key;
  }
  const shared=new Set(result.common.map(c=>c.id));
  const focus=new Set(focusIds);
  const subject=inspector?state.selected:state.mode==='family'?state.branch:null;
  const roles=familyLabels(edges,subject);
  const lineageView=state.mode==='ancestors'||state.mode==='descendants';
  const highlighted=subject||(lineageView?state.branch:null);
  const geometry=graphLayout.geometry;
  const nodes=list.map(p=>{
    const branch=geometry.childBranches.get(p.id);
    const colour=branch==null?'':'rail-'+branch;
    const role=roles.get(p.id);
    const detail=p.id===subject?(parentCaption(p.id,edges)||role):
      role||(comparing&&focus.has(p.id)?'Selected person':parentCaption(p.id,edges));
    const pos=graphLayout.positions.get(p.id);
    const ancestor=shared.has(p.id)&&state.mode==='shared';
    const status=uncertain(p.record_status)?'?':ancestor?'★':state.collapsed.has(p.id)?'+':'';
    return `<button type="button" class="portrait ${colour} ${role?'relative':''} ${highlighted===p.id?'chosen':''} ${focus.has(p.id)?'origin':''} ${ancestor?'common':''}"
      style="left:${pos.x}px;top:${pos.y}px" data-action="person" data-id="${html(p.id)}"
      title="${html([p.display_name,detail].filter(Boolean).join(' · '))}" aria-label="View ${html(p.display_name)} ${html(detail)} · ${html(label(p.record_status))}${ancestor?' · Shared ancestor':''}">
      ${avatar(p)}${status?`<b>${status}</b>`:''}<span class="caption">${html(p.display_name)}</span>${detail?`<span class="lineage">${html(detail)}</span>`:''}</button>`;
  }).join('');
  const mode=treeModes.find(([id])=>id===state.mode)[1];
  const branch=mode+' · '+name(state.branch);
  const pairNames=state.compare.map(name).join(' & ');
  const summary=result.common.some(c=>!c.n||!c.m)?'Direct ancestry':relationText(result);
  return `<main class="canvas" style="--card:${CARD_W}px;--height:${CARD_H}px;--radius:${PORTRAIT}px">
    <div class="tree-bounds" aria-hidden="true"></div>
    <div class="field" id="graph-viewport" tabindex="0" role="region" aria-label="Family tree. Use arrow keys to move, plus and minus to zoom, Home to return to the starting couple.">
      <div class="graph-stage ${subject?'tracing':''}" id="graph-stage" style="width:${graphLayout.width}px;height:${graphLayout.height}px">
        <svg class="edges" width="${graphLayout.width}" height="${graphLayout.height}" aria-hidden="true">${edgeMarkup(edges,geometry,subject,focus)}<g class="parent-guide" aria-hidden="true"></g></svg>${nodes}
      </div>
    </div>
    <header class="floating">
      <h1 class="paper">${wordmark}</h1>
      <div class="global-search">
        <div class="search-box paper">${icon('search',19)}<input id="global-search" autocomplete="off" placeholder="Find a family member…" aria-label="Find a family member"><kbd>/</kbd>${tool('close-search','close','Close search')}</div>
        <div id="search-results" class="search-results" hidden></div>
      </div>
      <div class="corner">
        ${tool('open-search','search','Search family')}
        ${btn('focus-ancestry',icon('compare',20)+'<span>Shared ancestry</span>','aria-label="Shared ancestry" title="Shared ancestry"','tool ancestry-tool')}
        ${btn('menu',icon('menu',20)+'<span>Menu</span>','aria-label="Menu" aria-expanded="false" aria-controls="tree-menu"','tool paper')}</div>
      ${canvasMenu()}
    </header>
    <div class="flags">
      ${isAdmin()?btn('logout','Admin · Sign out','','paper admin-flag'):''}
      ${comparing?`<div class="paper shared-flag">
        <button type="button" data-action="change-pair" title="Change people or view paths">
          <span><strong>${html(pairNames)}</strong><small>${result.unverified?'Unconfirmed · ':''}${summary}</small></span>
          ${icon('edit',15)}
        </button>
        ${tool('full-tree','close','Return to full tree')}
      </div>`:state.mode!=='all'?btn('full-tree','<span>'+html(branch)+'</span>'+icon('close',15),'title="Return to full tree"','paper'):''}
      ${state.showTentative?btn('research-off','Research on'+icon('close',15),'','paper'):''}
      ${state.collapsed.size?btn('clear-collapse','Expand all'+icon('plus',15),'','paper'):''}
    </div>
    ${showMap?overviewMap():''}
    <button type="button" data-action="nearest" class="paper nearby" hidden>${icon('locate',17)} Show nearest person</button>
    <nav class="dock paper" aria-label="Tree navigation">
      ${tool('previous','back','Previous view')}
      ${tool('forward','forward','Next view')}
      <span class="divider"></span>
      ${tool('zoom-out','minus','Zoom out')}
      <button type="button" class="zoom-level" data-action="actual-size" aria-label="Reset zoom to 100%" title="Reset zoom to 100%"></button>
      ${tool('zoom-in','plus','Zoom in')}
      <span class="divider"></span>
      ${tool('focus-couple','home','Home · Return to the starting couple')}
      ${tool('fit','fit','Fit tree','<span>Fit tree</span>')}
      ${tool('fullscreen',expanded?'close':'expand',expanded?'Exit full screen':'Full screen')}
    </nav>
    ${!inspector?btn('tree-key',icon('key',18)+'Tree key','aria-haspopup="dialog"','paper key-trigger'):''}
    ${!hintSeen&&!inspector?`<div class="hint paper">${icon('pan',16)}<span>Drag or scroll to explore</span><small>Drag to move · Pinch to zoom</small></div>`:''}
    ${inspector?profile(geometry.childBranches):''}
  </main>`;
}
function branchActions(){
  if(!inspector)return '';
  return `<nav class="branch-actions" aria-label="Explore this family">
    ${btn('mode',icon('ancestors',20)+'Ancestors','data-mode="ancestors"')}
    ${btn('branch-selected',icon('people',20)+'Family','aria-label="Immediate family" title="Immediate family"')}
    ${btn('mode',icon('descendants',20)+'Descendants','data-mode="descendants"')}
  </nav>`;
}

function collapseButton(id){
  if(!inspector||state.mode==='shared')return '';
  const hasChildren=visibleRelationships(data,state.showTentative).some(r=>parentEdge(r)&&r.source_id===id);
  if(!hasChildren)return '';
  const closed=state.collapsed.has(id);
  return btn('collapse',icon(closed?'plus':'minus',16)+(closed?' Expand descendants':' Collapse descendants'),
    `data-id="${html(id)}"`,'button full');
}

function portraitActions(person){
  const id=`data-id="${html(person.id)}"`;
  const upload=person.life_status==='deceased'?'':btn('upload-photo',
    icon('camera',16)+(person.photo?' Update my photo':' Add my photo'),id,'button pale family-shortcut');
  const remove=person.photo&&isAdmin()?btn('remove-photo',
    icon('trash',16)+' Remove photo',id,'button danger family-shortcut'):'';
  if(!upload&&!remove)return '';
  return `<div class="person-actions">${upload}${remove}</div>`;
}
const mobileProfile=matchMedia('(max-width: 850px), (max-height: 520px)');
let profileFolded=false;

function treeAvatar(person,branches){
  const branch=branches.get(person.id);
  const tone=branch==null?'':'rail-'+branch;
  if(treeFocusIds().includes(person.id))return avatar(person,'relative-avatar focal');
  return avatar(person,'relative-avatar '+tone);
}

function profileHandle(person,branches){
  if(!inspector)return '';
  const title=profileFolded?'Expand profile':'Collapse profile';
  const portrait=treeAvatar(person,branches);
  const confidence=uncertain(person.record_status)?`<small>${html(label(person.record_status))}</small>`:'';
  const titleText=html(person.display_name)+confidence;
  const photoLabel=person.photo?'Update my photo':'Add my photo';
  const photo=person.life_status==='deceased'?portrait:btn('upload-photo',
    portrait+icon('camera',12),`data-id="${html(person.id)}" title="${photoLabel}" aria-label="${photoLabel}"`,'photo-control');
  return `<div class="sheet-bar">
    ${photo}
    <strong class="panel-name">${titleText}</strong>
    <button type="button" data-action="fold-profile" aria-label="${title}" aria-expanded="${!profileFolded}">
      <span class="sheet-grip"></span>
      ${portrait}
      <span class="sheet-name">${titleText}</span>
      ${icon('down',17)}
    </button>
    ${tool('locate-person','locate','Centre on this person')}
    ${btn('dismiss-panel',icon('close',19),'aria-label="Close profile"','icon-button flat')}
  </div>`;
}

// Only the sheet changes height. Leave the tree transform and selection intact.
function foldProfile(folded){
  const panel=$('.canvas .profile-panel');
  if(!panel||!mobileProfile.matches)return;
  profileFolded=folded;
  panel.classList.toggle('folded',folded);
  const bar=panel.querySelector('.sheet-bar');
  const button=bar.querySelector('[data-action="fold-profile"]');
  button.setAttribute('aria-expanded',String(!folded));
  button.setAttribute('aria-label',folded?'Expand profile':'Collapse profile');
  if(folded)panel.scrollTop=0;
  viewBox=box();
  paint();
  button.focus({preventScroll:true});
}

function bindProfileSwipe(){
  const panel=$('.canvas .profile-panel');
  if(!panel)return;
  const handle=panel.querySelector('[data-action="fold-profile"]');
  let gesture;
  handle.onpointerdown=event=>{
    if(!event.isPrimary||event.button!==0)return;
    handle.setPointerCapture(event.pointerId);
    gesture={id:event.pointerId,start:event.clientY,dragged:false};
  };
  handle.onpointermove=event=>{
    if(gesture?.id!==event.pointerId)return;
    const delta=event.clientY-gesture.start;
    if(Math.abs(delta)>6)gesture.dragged=true;
    if(gesture.dragged&&!profileFolded){
      panel.style.transform='translateY('+Math.max(0,Math.min(delta,panel.offsetHeight-48))+'px)';
    }
  };
  handle.onpointerup=event=>{
    if(gesture?.id!==event.pointerId)return;
    const delta=event.clientY-gesture.start;
    panel.style.transform='';
    if(Math.abs(delta)>=32){
      gesture.dragged=true;
      foldProfile(delta>0);
    }
  };
  handle.onpointercancel=()=>{
    gesture=null;
    panel.style.transform='';
  };
  handle.onclick=event=>{
    if(event.detail&&gesture?.dragged)event.stopPropagation();
    gesture=null;
  };
}

function relativeRows(person,branches){
  const direct=data.relationships.filter(r=>r.source_id===person.id||r.target_id===person.id);
  const linked=new Set();
  const rows=direct.map(link=>{
    const parent=link.target_id===person.id;
    const other=parent?link.source_id:link.target_id;
    linked.add(other);
    let role=label(link.type);
    if(parentEdge(link)){
      role=parent?'Parent':'Child';
      if(link.type==='adoptive_parent')role='Adoptive '+role.toLowerCase();
    }
    const order=parentEdge(link)?(parent?0:2):link.type==='spouse'?1:3;
    return {other,role,order,link};
  });
  // A shared parent can establish a sibling even without a separate record.
  for(const [other,role] of familyLabels(visibleRelationships(data,false),person.id)){
    if(role==='Sibling'&&!linked.has(other))rows.push({other,role,order:3});
  }
  rows.sort((a,b)=>a.order-b.order);
  return rows.map(({other,role,link})=>{
    const relative=people.get(other);
    const status=uncertain(link?.status)?link.status:relative.record_status;
    let reason=link?'':' · shared parent';
    if(uncertain(status))reason=' · '+label(status);
    const edit=link?btn('edit-relationship',icon('edit',15),
      `data-id="${html(link.id)}" aria-label="Edit ${html(role)} link"`,'icon-button flat'):'';
    return `<div class="connection-row">
      <button type="button" class="relative-link" data-action="person" data-id="${html(other)}">
        ${treeAvatar(relative,branches)}
        <span><strong>${html(relative.display_name)}</strong><small>${html(role+reason)}</small></span>
        ${icon('chevron',16)}
      </button>
      ${edit}
    </div>`;
  });
}

function profile(branches=new Map()){
  const p=people.get(state.selected);
  if(!p)return '<aside class="profile-panel"><p>Select a family member.</p></aside>';
  const notes=data.notes.filter(n=>n.person_ids.includes(p.id));
  const events=data.events.filter(e=>e.person_ids.includes(p.id));
  const connected=relativeRows(p,branches);
  const overview=`<div class="profile-section"><h3>Personal details</h3><dl><dt>Life status</dt><dd>${html(label(p.life_status))}</dd><dt>Born</dt><dd>${html(formatDate(p.birth_date,p.birth_precision))}</dd>${p.death_date||p.life_status==='deceased'?`<dt>Died</dt><dd>${html(formatDate(p.death_date,p.death_precision))}</dd>`:''}${p.aliases?`<dt>Also known as</dt><dd>${html(p.aliases)}</dd>`:''}${p.maiden_name?`<dt>Maiden name</dt><dd>${html(p.maiden_name)}</dd>`:''}${p.occupation?`<dt>Occupation</dt><dd>${html(p.occupation)}</dd>`:''}${p.source?`<dt>Source</dt><dd>${html(p.source)}</dd>`:''}</dl>${p.notes?`<p class="bio">${html(p.notes)}</p>`:''}</div>`;
  const details=`<div class="profile-top">
    <div class="profile-kicker">${inspector?'':'SELECTED PERSON'}
      ${btn('edit-person',icon('edit',16),`data-id="${html(p.id)}" aria-label="Edit person"`,'icon-button flat')}
    </div>
    ${inspector?'':avatar(p,'profile-avatar')+`<h2>${html(p.display_name)}</h2>`}
    ${badge(p.record_status)}
    ${data.focus_ids.includes(p.id)?'<span class="focal-badge">Focal person</span>':''}
    ${portraitActions(p)}
  </div>`;
  const connections=`<div class="profile-section relatives">
    ${inspector?btn('person-ancestry',icon('compare',18)+' Find shared ancestry'+icon('chevron',15),'','ancestry-link'):''}
    ${connected.join('')||'<p class="muted">No recorded links.</p>'}
    ${btn('new-relationship',icon('plus',15)+' Add relationship','','button full')}
  </div>`;
  const records=`<div class="profile-section">
    <div class="section-heading"><h3>Life events</h3>${btn('new-event',icon('plus',15),'aria-label="Add event"','icon-button flat')}</div>
    ${events.map(eventCard).join('')||'<p class="muted">No life events recorded.</p>'}
  </div><div class="profile-section">
    <div class="section-heading"><h3>Notes &amp; sources</h3>${btn('new-note',icon('plus',15),'aria-label="Add note"','icon-button flat')}</div>
    ${notes.map(noteCard).join('')||'<p class="muted">No linked notes.</p>'}
  </div>`;
  const tabs=inspector?[['connections','Relatives'],['overview','Profile'],['records','Records']]:
    [['overview','Profile'],['connections','Relatives'],['records','Records']];
  const content={connections,overview:(inspector?details:'')+overview,records};
  return `<aside class="profile-panel ${inspector&&profileFolded?'folded':''}" aria-label="${html(p.display_name)}">
    ${profileHandle(p,branches)}
    ${inspector?branchActions():details}
    <div class="profile-tabs" role="tablist">
      ${tabs.map(([id,title])=>`<button role="tab" aria-selected="${state.profileTab===id}" data-action="profile-tab" data-tab="${id}" class="${state.profileTab===id?'active':''}">${title}</button>`).join('')}
    </div>
    <div class="profile-content">${content[state.profileTab]}</div>
    <div class="profile-footer">
      ${inspector&&state.profileTab!=='overview'&&isAdmin()&&p.photo?portraitActions(p):''}
      ${collapseButton(p.id)}
      ${inspector?'':btn('branch-selected',icon('tree',16)+' View family branch','','button full')}
      ${btn('compare-selected',icon('link',16)+' Compare relationship','','button full pale')}
    </div>
  </aside>`;
}
function peoplePage(){return heading('Family members','Browse, search and maintain individual records.',btn('new-person',icon('plus')+' Add person','','button primary'))+`<div class="directory-layout"><section class="surface directory"><div class="directory-controls"><div class="search-box">${icon('search')}<input id="person-query" placeholder="Search names or aliases" value="${html(state.personQuery)}" aria-label="Search people"></div><label>Life status <select id="life-filter">${options(['all','living','deceased','unknown'],state.life)}</select></label><label>Record status <select id="status-filter">${options(['all',...statuses],state.personStatus)}</select></label></div><div id="directory-results">${directoryResults()}</div></section>${profile()}</div>`;}
function directoryResults(){const list=searchPeople(data,state.personQuery).filter(p=>(state.life==='all'||p.life_status===state.life)&&(state.personStatus==='all'||p.record_status===state.personStatus)).sort((a,b)=>a.display_name.localeCompare(b.display_name));return `<div class="directory-count">${list.length} family records</div><div class="directory-table"><div class="table-head"><span>Name</span><span>Life status</span><span>Record status</span><span></span></div>${list.map(p=>`<div class="table-row ${p.id===state.selected?'row-selected':''}"><button data-action="person" data-id="${html(p.id)}" class="table-person">${avatar(p)}<span><strong>${html(p.display_name)}</strong><small>${html(p.aliases||years(p))}</small></span></button><span>${html(label(p.life_status))}</span><span>${badge(p.record_status)}</span>${btn('edit-person',icon('edit',16),`data-id="${html(p.id)}" aria-label="Edit ${html(p.display_name)}"`,'icon-button flat')}</div>`).join('')||'<div class="empty-state">No matching family members.</div>'}</div>`;}
// The picker has its own draft. Closing it leaves the current tree and history intact.
function openAncestry(initial=[]){
  const dialog=$('#record-dialog');
  const pair=[initial[0]||null,initial[1]||null];
  if(pair[0]===pair[1])pair[1]=null;
  let research=state.showTentative||pair.some(id=>id&&needsResearch(id));
  let slot=pair.indexOf(null);
  let query='';
  const ordered=data.people.slice().sort((a,b)=>a.display_name.localeCompare(b.display_name));
  const researchOnly=new Set(ordered.filter(p=>needsResearch(p.id)).map(p=>p.id));
  const quick=defaultPair();
  dialog.innerHTML=`<section class="ancestry-picker">
    <header>
      <h2 id="dialog-title">Shared ancestry</h2>
      ${btn('close-dialog',icon('close',20),'aria-label="Close shared ancestry"','icon-button flat')}
    </header>
    <div class="ancestry-pair"></div>
    <div class="ancestry-options">
      <label><input type="checkbox" ${research?'checked':''}> Include unconfirmed research</label>
      <button type="button" data-couple title="Compare Mohamed Sohail and Jahaan">MS &amp; J</button>
    </div>
    <div class="ancestry-body"></div>
  </section>`;
  const picker=dialog.querySelector('.ancestry-picker');
  const body=picker.querySelector('.ancestry-body');
  const toggle=picker.querySelector('input');
  function renderPair(){
    picker.querySelector('.ancestry-pair').innerHTML=pair.map((id,i)=>{
      const person=people.get(id);
      const title=person?person.display_name:'Choose a person';
      return `<button type="button" data-slot="${i}" aria-pressed="${slot===i}">
        ${person?avatar(person,'small-avatar'):icon('plus',17)}
        <span><small>${i?'Second':'First'} person</small><strong>${html(title)}</strong></span>
        ${person?icon('edit',14):''}
      </button>`;
    }).join('');
  }
  function showChoices(){
    body.innerHTML=`<label class="ancestry-search">${icon('search')}
      <input type="search" autocomplete="off" aria-label="Search for the ${slot?'second':'first'} person" placeholder="Search by name or alias">
    </label><div class="ancestry-list"></div>`;
    const input=body.querySelector('input');
    const list=body.querySelector('.ancestry-list');
    input.value=query;
    function filter(){
      query=input.value;
      const matches=searchPeople({people:ordered},query)
        .filter(p=>p.id!==pair[1-slot]&&(research||!researchOnly.has(p.id)));
      list.innerHTML=matches.map(p=>{
        const info=distinguish(p).slice(3)||years(p);
        const detail=[researchOnly.has(p.id)?'Research':'',info].filter(Boolean).join(' · ');
        return `<button class="search-result" type="button" data-pick="${html(p.id)}">
          ${searchAvatar(p)}<span><strong>${html(p.display_name)}</strong>
          <small>${html(detail)}</small></span>${icon(p.id===pair[slot]?'check':'chevron',16)}
        </button>`;
      }).join('')||'<p role="status">No matches. Try another name or alias.</p>';
      list.scrollTop=0;
    }
    filter();
    input.oninput=filter;
    input.onkeydown=event=>{
      if(event.key==='Enter'){
        event.preventDefault();
        list.querySelector('button')?.click();
      }else if(event.key==='ArrowDown'){
        event.preventDefault();
        list.querySelector('button')?.focus();
      }
    };
    list.onkeydown=event=>{
      if(!['ArrowUp','ArrowDown'].includes(event.key))return;
      event.preventDefault();
      if(event.key==='ArrowUp')(event.target.previousElementSibling||input).focus();
      else event.target.nextElementSibling?.focus();
    };
    input.focus({preventScroll:true});
  }
  function update(){
    renderPair();
    if(slot!==-1)return showChoices();
    const result=kinship(data,...pair,research);
    body.innerHTML=ancestrySummary(pair,result);
    body.querySelector('.ancestry-result').focus({preventScroll:true});
    const view=body.querySelector('[data-paths]');
    if(view)view.onclick=()=>{
      dialog.close();
      showSharedPaths(pair,research);
    };
  }
  picker.onclick=event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.hasAttribute('data-couple')){
      if(quick[0]===quick[1])return;
      pair.splice(0,2,...quick);
      slot=-1;
    }else if(button.hasAttribute('data-slot')){
      slot=Number(button.dataset.slot);
    }else if(button.hasAttribute('data-pick')){
      pair[slot]=button.dataset.pick;
      slot=pair.indexOf(null);
    }else return;
    query='';
    update();
  };
  toggle.onchange=()=>{
    research=toggle.checked;
    if(!research){
      for(const i of [0,1])if(researchOnly.has(pair[i]))pair[i]=null;
    }
    if(slot===-1||pair[1-slot]===null&&pair[slot]!==null){
      slot=pair.indexOf(null);
      query='';
    }
    update();
  };
  dialog.showModal();
  update();
}

function ancestrySummary(pair,result){
  const first=result.common[0];
  if(!first){
    return `<div class="ancestry-result" aria-live="polite" tabindex="-1">
      <h3>No shared ancestor recorded</h3>
      <p>The archive has no biological path linking these two people in this view. Some family lines may be incomplete.</p>
      <p>Marriage and adoption are included in Relationships.</p>
    </div>`;
  }
  const direct=first.n===0||first.m===0;
  const heading=direct?'Direct ancestry':relationText(result);
  const confidence=result.unverified?'This path uses unconfirmed research.':'Based on recorded biological parent links.';
  const rows=result.common.map(c=>{
    const person=people.get(c.id);
    const description=[c.n,c.m].map((n,i)=>n?label(generationTitle(n))+' of '+name(pair[i]):'')
      .filter(Boolean).join(' · ');
    const paths=[c.left,c.right].flat().filter(path=>path.length>1);
    return `<details class="ancestry-route">
      <summary>${avatar(person,'small-avatar')}<span><strong>${html(person.display_name)}</strong>
        <small>${html(description)}${person.record_status==='placeholder'?' · Identity unknown':''}</small></span>
        ${icon('down',16)}</summary>
      ${paths.map(path=>`<ol>${path.map(id=>`<li>${html(name(id))}</li>`).join('')}</ol>`).join('')}
    </details>`;
  }).join('');
  return `<div class="ancestry-result" aria-live="polite" tabindex="-1">
    <h3>${heading}</h3>
    <p class="${result.unverified?'provisional':''}">${confidence}</p>
    <h4>${direct?'Direct ancestor':'Nearest shared ancestor'+(result.common.length===1?'':'s')}</h4>
    ${rows}
  </div>
  <button class="button primary" type="button" data-paths>${icon('tree')} Show ${direct?'path':'paths'} on tree</button>`;
}

function showSharedPaths(pair,research){
  rememberView();
  state.compare=[...pair];
  state.showTentative=research;
  state.selected=state.branch=pair[0];
  state.mode='shared';
  state.collapsed.clear();
  go('tree',true);
}

function comparePage(){const [a,b]=state.compare, result=kinship(data,a,b,state.showTentative), connection=familyConnection(data,a,b,state.showTentative), pa=people.get(a),pb=people.get(b);return heading('Relationships','Explore biological kinship and family connections between two people.',btn('new-relationship',icon('plus')+' Add relationship','','button primary'))+`<section class="surface compare-panel"><div class="compare-inputs"><label>First person<div class="compare-person">${avatar(pa)}<select id="compare-a">${personOptions(a)}</select></div></label><span class="compare-symbol">${icon('link',23)}</span><label>Second person<div class="compare-person">${avatar(pb)}<select id="compare-b">${personOptions(b)}</select></div></label></div><label class="switch-label compare-toggle"><input type="checkbox" id="tentative" ${state.showTentative?'checked':''}><span class="switch"></span> Include unconfirmed research links</label><div class="result-banner"><div><div class="eyebrow">BIOLOGICAL RELATIONSHIP</div><h2>${relationText(result)}</h2><p>${result.unverified?'Hypothetical path includes uncertain research links.':'Calculated from family-reported biological parent records.'}${result.common.some(c=>people.get(c.id)?.record_status==='placeholder')?' Shared ancestor identities are incomplete.':''}</p></div>${btn('show-comparison',icon('tree',18)+' Show on tree','','button primary')}</div>${result.connections.length?`<div class="direct-links"><h3>Recorded connections</h3>${result.connections.map(r=>`<span>${html(label(r.type))} ${badge(r.status)} ${btn('edit-relationship',icon('edit',14),`data-id="${html(r.id)}" aria-label="Edit relationship"`,'icon-button flat')}</span>`).join('')}</div>`:''}${connection?.length?`<div class="family-path"><h3>Recorded family connection</h3><div class="path-chain connection-chain">${personLink(a)}${connection.map(step=>`<span class="connection-step">${html(stepLabel(step))}${uncertain(step.relationship.status)?' · '+html(label(step.relationship.status)):''} ${icon('arrow',13)}</span>${personLink(step.to)}`).join('')}</div></div>`:''}<h3 class="path-heading">Nearest common ancestors</h3>${result.common.map(c=>`<article class="ancestor-card"><div class="ancestor-card-title">${avatar(people.get(c.id))}<div>${personLink(c.id)}<div class="muted">${c.n} generations from ${html(name(a))} · ${c.m} from ${html(name(b))}</div></div>${badge(people.get(c.id).record_status)}<span class="badge">${html(c.label)}</span></div><div class="path-columns">${[c.left,c.right].map(paths=>`<div>${paths.map(path=>`<div class="path-chain">${path.map((id,i)=>`${i?'<span class="path-arrow">↑</span>':''}${personLink(id)}`).join('')}</div>`).join('')}</div>`).join('')}</div></article>`).join('')||'<div class="empty-state">No common biological ancestor is recorded for this pair.</div>'}</section>`;}
function eventCard(e){return `<article class="record-card"><div class="record-top"><span class="record-type">${html(label(e.type))}</span>${btn('edit-event',icon('edit',15),`data-id="${html(e.id)}" aria-label="Edit event"`,'icon-button flat')}</div><strong>${html(formatDate(e.date,e.date_precision))}</strong> ${badge(e.status)}${e.place?`<p>${html(e.place)}</p>`:''}${e.detail?`<p>${html(e.detail)}</p>`:''}<div class="linked-people">${e.person_ids.map(personLink).join(' · ')}</div></article>`;}
function noteCard(n){return `<article class="record-card"><div class="record-top"><span class="record-type">${html(label(n.kind))}</span>${btn('edit-note',icon('edit',15),`data-id="${html(n.id)}" aria-label="Edit note"`,'icon-button flat')}</div>${badge(n.status)}<p class="note-text">${html(n.text)}</p>${n.source?`<div class="source-text">Source · ${html(n.source)}</div>`:''}<div class="linked-people">${n.person_ids.map(personLink).join(' · ')}</div></article>`;}
function storiesPage(){return heading('Stories & events','Preserve the memories, milestones and sources behind the family records.',btn('new-note',icon('plus')+' Add note','','button primary')+btn('new-event',icon('plus')+' Add event','','button'))+`<div class="story-grid"><section class="surface story-section"><div class="section-heading"><h2>Life events</h2><span class="muted">${data.events.length} records</span></div>${[...data.events].sort((a,b)=>a.date.localeCompare(b.date)).map(eventCard).join('')||'<p class="muted">No events recorded.</p>'}</section><section class="surface story-section"><div class="section-heading"><h2>Family notes</h2><span class="muted">${data.notes.length} records</span></div>${data.notes.map(noteCard).join('')||'<p class="muted">No notes recorded.</p>'}</section></div>`;}
function researchPage(){const candidates=data.people.filter(p=>uncertain(p.record_status)||p.record_status==='placeholder'), links=data.relationships.filter(r=>uncertain(r.status));return heading('Research queue','Track unresolved questions and the evidence behind provisional relationships.',btn('new-question',icon('plus')+' Add question','','button primary'))+`<section class="surface research-section"><div class="section-heading"><h2>Open questions</h2><span class="muted">${data.open_questions.filter(q=>q.status==='open').length} open</span></div>${data.open_questions.map(q=>`<div class="question"><div><div class="record-top"><h3>${html(q.topic)}</h3><span class="badge ${q.status==='open'?'tentative':''}">${html(label(q.status))}</span></div><p>${html(q.detail)}</p></div>${btn('edit-question',icon('edit',16),`data-id="${html(q.id)}" aria-label="Edit question"`,'icon-button flat')}</div>`).join('')}</section><div class="story-grid research-lists"><section class="surface story-section"><h2>Incomplete and archival identities</h2>${candidates.map(p=>`<div class="candidate-row">${avatar(p)}<div>${personLink(p.id)}${badge(p.record_status)}${p.notes?`<p>${html(p.notes)}</p>`:''}</div></div>`).join('')}</section><section class="surface story-section"><h2>Unconfirmed links</h2>${links.map(r=>`<article class="record-card"><div class="record-top">${badge(r.status)}${btn('edit-relationship',icon('edit',15),`data-id="${html(r.id)}" aria-label="Edit unconfirmed relationship"`,'icon-button flat')}</div><div>${personLink(r.source_id)} <span class="muted">${html(label(r.type))} →</span> ${personLink(r.target_id)}</div>${r.notes?`<p>${html(r.notes)}</p>`:''}</article>`).join('')}</section></div>`;}
function storagePage(){
  return heading('Archive & backups','The family tree is public. Only an administrator can publish changes.',adminButton())+`<div class="storage-grid">
  <section class="surface storage-section"><h2>Published archive</h2>
    <p>Download the current archive with family records, links, events, notes and photographs.</p>
    <div class="storage-stats"><div><strong>${data.people.length}</strong><span>People</span></div><div><strong>${data.relationships.length}</strong><span>Relationships</span></div><div><strong>${data.notes.length}</strong><span>Notes</span></div></div>
    ${btn('export',icon('download')+' Export complete archive','','button primary full')}
    ${btn('redacted-export',icon('download')+' Export redacted graph','','button full')}
  </section>
  <section class="surface storage-section"><h2>Version history</h2>
    <p>Each published change creates a commit in GitHub. The repository owner can review changes or revert a commit to recover a previous version.</p>
    <a class="button" href="https://github.com/mosorajab/ms-jfamilytree/commits/main/site-data/family-tree.json" target="_blank" rel="noopener">View history on GitHub</a>
  </section>
  <section class="surface storage-section backup-section"><h2>Earlier copies on this device</h2>
    <p>These copies may contain unpublished edits. Download a copy to keep it. Nothing here is automatically shared.</p>
    ${state.backups.map(n=>`<div class="backup-row"><span>${n==='current'?'Last browser-only archive':html(n.slice(0,10)+' · '+n.slice(11,19).replaceAll('-',':')+' UTC')}</span>${btn('legacy','Download',`data-name="${html(n)}"`,'button small')}</div>`).join('')||'<p>No earlier copies on this device.</p>'}
  </section></div>`;
}
let savedView, showMap=false, hintSeen=false, fitted=false, frame, viewBox;
const trail=[],forwardTrail=[],recentPeople=[];
function historyButtons(){
  const dock=$('.dock');
  if(!dock)return;
  for(const [action,title,stack] of [['previous','Back',trail],['forward','Forward',forwardTrail]]){
    const button=dock.querySelector('[data-action="'+action+'"]');
    const visit=stack.at(-1);
    const destination=visit?.inspector?name(visit.tree.selected):'';
    button.disabled=!visit;
    button.title=destination?title+' to '+destination:title;
    button.setAttribute('aria-label',button.title);
  }
}
function retrace(forward=false){
  const from=forward?forwardTrail:trail;
  if(!from.length)return;
  const to=forward?trail:forwardTrail;
  to.push(snapshot());
  restore(from.pop());
  const action=forward?'forward':'previous';
  const button=$('.dock [data-action="'+action+'"]');
  (button.disabled?$('#graph-viewport'):button).focus({preventScroll:true});
}
try{hintSeen=!!localStorage.getItem('tree-explored');}catch{}

// Store the graph context with its camera. Directory navigation and Back
// should restore the same branch even if a comparison changed elsewhere.
function snapshot(){
  const {mode,selected,branch,collapsed,camera,showTentative,profileTab,compare}=state;
  return {
    tree:{mode,selected,branch,collapsed:new Set(collapsed),camera:{...camera},showTentative,profileTab,compare:[...compare]},
    inspector,profileFolded,focusCentered,fitted,bounds:box(),positions:graphLayout.positions,
    scroll:$('.canvas .profile-panel')?.scrollTop||0
  };
}
function rememberView(){
  const visit=state.view==='tree'?snapshot():savedView;
  if(!visit)return;
  trail.push(visit);
  if(trail.length>30)trail.shift();
  forwardTrail.length=0;
  historyButtons();
}
function restore(visit){
  Object.assign(state,visit.tree);
  if(!people.has(state.selected))state.selected=defaultPair()[0];
  if(!people.has(state.branch))state.branch=state.selected;
  if(state.compare.some(id=>!people.has(id)))state.compare=defaultPair();
  inspector=visit.inspector;
  if(inspector)rememberPerson(state.selected);
  profileFolded=visit.profileFolded;
  focusCentered=visit.focusCentered;
  fitted=visit.fitted;
  render({visit});
}
function render({visit,target,locate=false,anchor}={}){
  if(!data)return;
  const previous=$('#graph-stage')?.style.transform;
  const oldPositions=visit?.positions||graphLayout?.positions;
  const scroll=visit?.scroll??(target?0:$('.canvas .profile-panel')?.scrollTop);
  resizeObserver?.disconnect();
  cancelAnimationFrame(frame);
  const tree=state.view==='tree'&&data.people.length;
  document.body.classList.toggle('exploring',!!tree);
  const views={tree:peoplePage,people:peoplePage,compare:comparePage,stories:storiesPage,research:researchPage,storage:storagePage};
  $('#app').innerHTML=tree?graphView():shell(views[state.view]());
  if(!tree)return;
  const panel=$('.canvas .profile-panel');
  if(panel&&scroll)panel.scrollTop=scroll;
  const b=box();
  if(state.camera&&oldPositions){
    const bounds=visit?.bounds||b;
    if(oldPositions!==graphLayout.positions){
      const centre={x:CARD_W/2,y:PORTRAIT};
      state.camera=reanchor(state.camera,bounds,oldPositions,graphLayout.positions,anchor||(inspector?state.selected:null),centre);
    }
    if(visit&&boundsChanged(bounds,b)){
      if(focusCentered||fitted)state.camera=null;
      else resizeView(bounds,b);
    }
  }
  initGraph(target,locate,visit?.fitted);
  historyButtons();
  const stage=$('#graph-stage');
  if(previous&&target&&previous!==stage.style.transform&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    stage.animate([{transform:previous},{transform:stage.style.transform}],{duration:190,easing:'ease-out'});
  }
}
function go(view,reset=false,comparison){
  if(view!=='tree'&&state.view==='tree'){
    savedView=snapshot();
    if(expanded)setExpanded(false);
  }
  inspector=false;
  if(comparison)state.compare=comparison;
  state.view=view;
  state.mobileMenu=false;
  if(view==='tree'){
    const visit=savedView;
    savedView=null;
    if(visit&&!reset){
      restore(visit);
      window.scrollTo(0,0);
      return;
    }
    if(reset)state.camera=null;
  }
  if(view==='storage')loadBackups();
  render();
  window.scrollTo(0,0);
}
async function loadBackups(){try{state.backups=await legacyCopies();if(state.view==='storage')render();}catch(e){toast(e.message,true);}}
function needsResearch(id){
  const p=people.get(id);
  return uncertain(p?.record_status)||p?.record_status==='placeholder'&&!visibleRelationships(data,false).some(r=>[r.source_id,r.target_id].includes(id));
}
function choosePerson(id,locate=false){
  if(state.view==='tree'){
    const hidden=!graphLayout.positions.has(id);
    const research=hidden&&!state.showTentative&&needsResearch(id);
    if(research&&!confirm('This person is part of unconfirmed research. Show research links?'))return;
    if(!inspector||id!==state.selected||locate)rememberView();
    if(hidden){
      if(research)state.showTentative=true;
      state.mode='all';
      state.collapsed.clear();
    }
    if(!inspector||locate||!mobileProfile.matches)profileFolded=false;
    inspector=true;
    moved();
  }
  rememberPerson(id);
  state.selected=id;
  state.profileTab=inspector?'connections':'overview';
  if(state.view!=='tree'&&state.view!=='people')go('people');
  else render({target:id,locate});
  const focusControl=mobileProfile.matches?'.sheet-bar [data-action="fold-profile"]':'.canvas .sheet-bar [data-action="dismiss-panel"]';
  $(focusControl)?.focus({preventScroll:true});
}
function rememberPerson(id){
  const index=recentPeople.indexOf(id);
  if(index>=0)recentPeople.splice(index,1);
  recentPeople.unshift(id);
  if(recentPeople.length>6)recentPeople.pop();
}
function dismiss(){
  inspector=false;
  render();
  $('#graph-viewport').focus({preventScroll:true});
}
function fullTree(){
  rememberView();
  state.mode='all';
  state.collapsed.clear();
  focusCentered=fitted=false;
  render({anchor:inspector?state.selected:state.branch});
}
function toggleResearch(enabled){
  if(state.view==='tree')rememberView();
  state.showTentative=enabled;
  if(!enabled){
    if(needsResearch(state.selected)){
      inspector=false;
      state.selected=defaultPair()[0];
    }
    if(state.mode==='shared'&&!kinship(data,...state.compare,false).common.length){
      state.mode='all';
      state.branch=state.selected;
      state.camera=null;
      render({target:state.selected,locate:true});
      toast('This comparison needs unconfirmed research. Back restores the paths.');
      return;
    }
    if(needsResearch(state.branch)){
      state.mode='all';
      state.branch=state.selected;
    }
  }
  focusCentered=fitted=false;
  render();
}
function showFocus(){
  rememberView();
  state.compare=defaultPair();state.mode='all';state.collapsed.clear();state.selected=state.compare[0];state.profileTab='overview';go('tree',true);
}
function showBranch(){
  const research=!state.showTentative&&needsResearch(state.selected);
  if(research&&!confirm('Show unconfirmed research for this branch?'))return;
  rememberView();
  if(research)state.showTentative=true;
  state.branch=state.selected;state.mode='family';state.collapsed.clear();go('tree',true);
}
let expanded = false;
let inspector = false;
let focusCentered=false;
let resizeObserver;

function setExpanded(value) {
  expanded = value;

  if (value) {
    document.documentElement.requestFullscreen?.().catch(() => {
      // The CSS workspace also fits the screen in embedded and mobile browsers.
    });
  } else if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
  }
}

document.addEventListener('fullscreenchange', () => {
  if (expanded && !document.fullscreenElement) {
    setExpanded(false);
    render();
  }
});

function hideSearch(){
  $('.floating')?.classList.remove('searching');
  if($('#search-results'))$('#search-results').hidden=true;
  if($('#global-search'))$('#global-search').value='';
}
function openSearch(){
  $('.floating')?.classList.add('searching');
  $('#global-search')?.focus();
}
function menu(open){
  const panel=$('#tree-menu');
  if(!panel)return;
  panel.hidden=!open;
  $('[data-action="menu"]').setAttribute('aria-expanded',open);
  if(open)hideSearch();
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#tree-menu,[data-action="menu"]'))menu(false);
  if(!e.target.closest('.global-search'))hideSearch();
});
document.addEventListener('keydown',e=>{
  if($('#record-dialog').open)return;
  if(e.key==='Escape'){
    if($('.searching')||$('#search-results')?.hidden===false||e.target.id==='global-search'){
      hideSearch();e.target.blur();$('#graph-viewport')?.focus();
    }else if($('#tree-menu')?.hidden===false){menu(false);$('[data-action="menu"]').focus();}
    else if(inspector)dismiss();
    else if(expanded){setExpanded(false);render();}
    return;
  }
  if(e.target.closest('.global-search')&&['ArrowDown','ArrowUp','Enter'].includes(e.key)){
    const items=[...document.querySelectorAll('#search-results:not([hidden]) button')];
    if(!items.length)return;
    e.preventDefault();
    const i=items.indexOf(e.target);
    if(e.key==='Enter')items[Math.max(i,0)].click();
    else if(e.key==='ArrowUp'&&i===0)$('#global-search').focus();
    else items[(i+(e.key==='ArrowDown'?1:items.length-1))%items.length].focus();
    return;
  }
  if(e.target.closest('input,textarea,select,[contenteditable]'))return;
  if($('.canvas')&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&['[',']'].includes(e.key)){
    e.preventDefault();
    retrace(e.key===']');
    return;
  }
  if($('.canvas')&&!e.target.closest('#tree-menu,.profile-panel,#graph-viewport')&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','+','=','-','0'].includes(e.key)){
    $('#graph-viewport').onkeydown(e);
    return;
  }
  if(e.key==='/'||(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();menu(false);openSearch();
  }
});
function overviewMap() {
  const {width, height, positions} = graphLayout;
  const cards = Array.from(positions, ([id, point]) =>
    `<rect x="${point.x}" y="${point.y}" width="${CARD_W}" height="${CARD_H}" rx="14" fill="${id===state.selected?'#ae7227':'#86a995'}"/>`
  );
  return `<svg class="overview-map" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-label="Tree overview. Drag to navigate.">${cards.join('')}<rect id="map-window" fill="#32614a23" stroke="#234c40" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}

function box(){
  const rect=selector=>$(selector)?.getBoundingClientRect();
  const flags=$('.flags');
  return usableBox(rect('.tree-bounds'),rect('.floating'),rect('.dock'),
    flags.childElementCount?flags.getBoundingClientRect():null,
    rect('.canvas .profile-panel'),mobileProfile.matches&&profileFolded);
}
function boundsChanged(a,b){
  return ['x','y','w','h'].some(key=>Math.abs(a[key]-b[key])>.25);
}
function resizeView(prev,next){
  // A lineage opens at the upper or lower edge. Keep that starting person
  // in view on rotation unless the visitor has already panned away.
  const lineage=state.mode==='ancestors'||state.mode==='descendants';
  const person=graphLayout.positions.get(inspector?state.selected:lineage?state.branch:null);
  const card=person?{...person,w:CARD_W,h:CARD_H}:null;
  state.camera=resizeExploration(state.camera,prev,next,card,PORTRAIT);
}
function centerFocus(){
  const ids=defaultPair();
  const points=ids.map(id=>graphLayout.positions.get(id)).filter(Boolean);
  if(!points.length)return fitGraph();
  const parents=visibleRelationships(data,state.showTentative)
    .filter(r=>parentEdge(r)&&ids.includes(r.target_id))
    .map(r=>graphLayout.positions.get(r.source_id)).filter(Boolean);
  state.camera=openingCamera(box(),points,parents,{width:CARD_W,height:CARD_H,radius:PORTRAIT,positions:graphLayout.positions});
  focusCentered=true;
  fitted=false;
  applyCamera();
}
function centerPerson(id){
  const point=graphLayout.positions.get(id);
  if(!point)return fitGraph();
  const b=box();
  const scale=Math.max(.7,Math.min(1.15,b.w/CARD_W,b.h/(2*(CARD_H-PORTRAIT))));
  state.camera=centered(b,{x:point.x+CARD_W/2,y:point.y+PORTRAIT},scale);
  focusCentered=fitted=false;
  applyCamera();
}
function fitGraph(animate=true){
  focusCentered=false;
  fitted=true;
  state.camera=fit(box(),graphLayout);
  applyCamera(animate);
}
function moved(){
  $('#graph-stage').getAnimations().forEach(a=>a.cancel());
  focusCentered=fitted=false;
  if(!hintSeen){
    hintSeen=true;
    $('.hint')?.remove();
    try{localStorage.setItem('tree-explored','1');}catch{}
  }
}
function revealPerson(id,locate=false){
  const p=graphLayout.positions.get(id);
  if(!p)return applyCamera();
  if(state.camera.scale<.47)return centerPerson(id);
  const b=box();
  const {x,y,scale}=state.camera;
  const outside=x+(p.x+CARD_W)*scale<b.x||x+p.x*scale>b.x+b.w||
    y+(p.y+CARD_H)*scale<b.y||y+p.y*scale>b.y+b.h;
  if(locate||outside){
    state.camera=centered(b,{x:p.x+CARD_W/2,y:p.y+CARD_H/2},state.camera.scale);
  }
  state.camera=reveal(state.camera,b,{...p,w:CARD_W,h:CARD_H},PORTRAIT);
  applyCamera();
}
function paint(){
  const stage=$('#graph-stage');
  if(!stage)return;
  const b=box(),c=state.camera;
  const zoomLabel=$('.zoom-level');
  const percentage=Math.round(c.scale*100)+'%';
  if(zoomLabel.textContent!==percentage)zoomLabel.textContent=percentage;
  stage.style.transform=`translate(${c.x}px,${c.y}px) scale(${c.scale})`;
  stage.classList.toggle('overview',c.scale<.47);
  stage.classList.toggle('compact',c.scale>=.47&&c.scale<.82);
  stage.classList.toggle('medium',c.scale>=.82&&c.scale<1);
  stage.classList.toggle('tiny',c.scale<.27);

  // Empty space can be intentional. Offer a way back without moving the tree.
  const nearby=$('[data-action=nearest]');
  let nearest,dist=Infinity,visible=false;
  for(const [id,p] of graphLayout.positions){
    const x=c.x+p.x*c.scale-b.x,y=c.y+p.y*c.scale-b.y;
    if(x<b.w&&x+CARD_W*c.scale>0&&y<b.h&&y+CARD_H*c.scale>0){visible=true;break;}
    const d=Math.hypot(x+CARD_W*c.scale/2-b.w/2,y+PORTRAIT*c.scale-b.h/2);
    if(d<dist){dist=d;nearest=id;}
  }
  nearby.hidden=visible||!nearest;
  if(!nearby.hidden){
    nearby.dataset.id=nearest;
    nearby.style.left=b.x+b.w/2+'px';
    nearby.style.top=b.y+b.h/2+'px';
  }
  const map=$('.overview-map');
  if(map){
    for(const [key,value] of Object.entries({x:(b.x-c.x)/c.scale,y:(b.y-c.y)/c.scale,width:b.w/c.scale,height:b.h/c.scale}))$('#map-window').setAttribute(key,value);
  }
}
function applyCamera(animate=false){
  cancelAnimationFrame(frame);
  $('#graph-stage').classList.toggle('glide',animate);
  paint();
}
function pan(){
  moved();
  $('#graph-stage').classList.remove('glide');
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(()=>{
    state.camera=constrain(state.camera,box(),graphLayout);
    paint();
  });
}
function zoom(factor,x,y){
  const b=box(),c=state.camera;
  const scale=Math.max(Math.min(.25,fit(b,graphLayout).scale),Math.min(2.5,c.scale*factor));
  state.camera=anchored(c,x??b.x+b.w/2,y??b.y+b.h/2,scale);
  pan();
}
// In a long branch, start with the chosen person and the nearest
// generations at a readable size. Fit tree still shows the entire branch.
function openLineage(){
  const bounds=box();
  const root=graphLayout.positions.get(state.branch);
  const overview=fit(bounds,graphLayout);
  if(!root||overview.scale>=.66)return fitGraph();
  const scale=Math.min(.9,Math.max(.68,bounds.w/(2*CARD_W+48)),bounds.h/CARD_H);
  const ancestors=state.mode==='ancestors';
  const margin=Math.min(20,(bounds.h-CARD_H*scale)/2);
  const top=ancestors?bounds.y+bounds.h-margin-CARD_H*scale:bounds.y+margin;
  state.camera={
    scale,
    x:bounds.x+bounds.w/2-(root.x+CARD_W/2)*scale,
    y:top-root.y*scale
  };
  focusCentered=fitted=false;
  applyCamera();
}
function initGraph(target,locate,restoreFit=false){
  const v=$('#graph-viewport');
  if(target&&state.camera)revealPerson(target,locate);
  else if(state.camera)applyCamera();
  else if(restoreFit)fitGraph(false);
  else if(state.mode==='all')centerFocus();
  else if(state.mode==='ancestors'||state.mode==='descendants')openLineage();
  else if(state.mode==='shared'&&fit(box(),graphLayout).scale<.64){
    // Start at the shared ancestors, keeping the names readable on phones.
    const b=box();
    const common=kinship(data,...state.compare,state.showTentative).common;
    const top=graphLayout.positions.get(common[0]?.id);
    if(!top)fitGraph();
    else{
      const scale=.68;
      const centres=common.map(c=>graphLayout.positions.get(c.id)).filter(Boolean).map(p=>p.x+CARD_W/2);
      const middle=(Math.min(...centres)+Math.max(...centres))/2;
      const x=(Math.max(...centres)-Math.min(...centres)+CARD_W)*scale<=b.w?middle:centres[0];
      state.camera={scale,x:b.x+b.w/2-x*scale,y:b.y+16-top.y*scale};
      focusCentered=fitted=false;
      applyCamera();
    }
  }
  else if(state.mode==='family'){
    const bounds=box();
    const scale=Math.min(1.12,bounds.w/(graphLayout.width-48),bounds.h/graphLayout.height);
    if(scale<.51)centerPerson(state.branch);
    else{
      state.camera=centered(bounds,{x:graphLayout.width/2,y:graphLayout.height/2},scale);
      focusCentered=fitted=false;
      applyCamera();
    }
  }
  else fitGraph();
  const portraits=new Map([...v.querySelectorAll('.portrait')].map(node=>[node.dataset.id,node]));
  const guide=v.querySelector('.parent-guide');
  const pinned=inspector?state.selected:null;
  let traced;
  function traceParents(id){
    if(traced===id)return;
    traced=id;
    for(const node of v.querySelectorAll('.parent-hit'))node.classList.remove('parent-hit');
    const paths=graphLayout.geometry.parentPaths.get(id)||[];
    for(const path of paths)for(const parent of path.parents)portraits.get(parent)?.classList.add('parent-hit');
    guide.innerHTML=paths.map(({d,relationship})=>
      `<path class="guide-clear" d="${d}"/><path class="guide-ink${uncertain(relationship.status)?' uncertain':''}" d="${d}"/>`
    ).join('');
  }
  traceParents(pinned);
  if(inspector){
    bindProfileSwipe();
    for(const link of document.querySelectorAll('.relative-link')){
      const node=portraits.get(link.dataset.id);
      if(!node)continue;
      link.onpointerenter=link.onfocus=()=>node.classList.add('preview');
      link.onpointerleave=link.onblur=()=>node.classList.remove('preview');
    }
  }
  viewBox=box();
  resizeObserver=new ResizeObserver(()=>{
    if(!v.isConnected)return;
    const prev=viewBox,next=box();
    if(!boundsChanged(prev,next))return;
    if(focusCentered)centerFocus();
    else if(fitted)fitGraph(false);
    else {resizeView(prev,next);applyCamera();}
    viewBox=next;
  });
  // Safe-area insets and the panel can settle after the viewport rotates.
  for(const node of document.querySelectorAll('#graph-viewport,.tree-bounds,.canvas .dock,.canvas .flags,.canvas .profile-panel')){
    resizeObserver.observe(node);
  }
  const map=$('.overview-map');
  function moveMap(event){
    const rect=map.getBoundingClientRect();
    state.camera=centered(box(),{x:(event.clientX-rect.left)/rect.width*graphLayout.width,y:(event.clientY-rect.top)/rect.height*graphLayout.height},state.camera.scale);
    pan();
  }
  if(map){
    map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);moveMap(e);};
    map.onpointermove=e=>{if(map.hasPointerCapture(e.pointerId))moveMap(e);};
  }
  // A preview never opens a profile, changes history or moves the tree.
  // Touch selection uses the same path and keeps it when the sheet folds.
  v.onpointerover=e=>{
    if(pinned||pointers.size||e.pointerType!=='mouse'||e.buttons)return;
    traceParents(e.target.closest('.portrait')?.dataset.id);
  };
  v.onpointerleave=()=>traceParents(pinned);
  v.onfocusin=e=>{
    if(pointers.size||!e.target.matches('.portrait:focus-visible'))return;
    const r=e.target.getBoundingClientRect(),b=box();
    if(r.left<b.x||r.right>b.x+b.w||r.top<b.y||r.bottom>b.y+b.h||state.camera.scale<.47){moved();revealPerson(e.target.dataset.id);}
    const id=e.target.dataset.id;
    traceParents(id);
    if(!graphLayout.geometry.parentPaths.has(id)){
      for(const line of v.querySelectorAll('.edge'))line.classList.toggle('lit',JSON.parse(line.dataset.members).includes(id));
    }
  };
  v.onfocusout=()=>{
    v.querySelectorAll('.lit').forEach(el=>el.classList.remove('lit'));
    traceParents(pinned);
  };
  v.addEventListener('wheel',e=>{
    if(e.metaKey||e.ctrlKey&&e.deltaMode!==0)return;
    e.preventDefault();
    const [dx,dy]=scrollDelta(e,box());
    if(e.ctrlKey)return zoom(Math.exp(-dy*.01),e.clientX,e.clientY);
    state.camera.x-=dx;
    state.camera.y-=dy;
    pan();
  },{passive:false});
  const pointers = new Map();
  let dragging = false;
  function gesture() {
    const [a,b=a] = pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  v.onpointerdown = event => {
    if (event.button !== 0) return;
    traceParents(pinned);
    const target = event.target.closest('button') || v;
    target.setPointerCapture(event.pointerId);
    if (!pointers.size) dragging = false;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (pointers.size>1) dragging = true;
  };
  v.onpointermove = event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    if (!dragging && Math.hypot(event.clientX-last.x,event.clientY-last.y)<6) return;
    dragging = true;
    focusCentered=false;
    v.classList.add('dragging');
    const before = gesture();
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const after = gesture();
    state.camera.x += after.x-before.x;
    state.camera.y += after.y-before.y;
    if (before.distance && after.distance) {
      const rect = v.getBoundingClientRect();
      zoom(after.distance/before.distance,after.x-rect.left,after.y-rect.top);
    } else pan();
  };
  v.onpointerup = v.onpointercancel = v.onlostpointercapture = event => {
    if(!pointers.delete(event.pointerId))return;
    if (!pointers.size) v.classList.remove('dragging');
  };
  v.addEventListener('click', event => {
    if(dragging&&event.detail){event.stopPropagation();return;}
    if(event.target.closest('.portrait'))return;
    // On small screens let a near miss select the closest overview marker.
    const c=state.camera;
    if(c.scale<.47){
      let best,dist=22;
      for(const [id,p] of graphLayout.positions){
        const d=Math.hypot(event.clientX-c.x-(p.x+CARD_W/2)*c.scale,event.clientY-c.y-(p.y+PORTRAIT)*c.scale);
        if(d<dist){dist=d;best=id;}
      }
      if(best){choosePerson(best);return;}
    }
    if(inspector&&mobileProfile.matches&&!profileFolded)foldProfile(true);
    else if(inspector)dismiss();
  },true);
  v.onkeydown = event => {
    if(event.metaKey||event.ctrlKey||event.altKey)return;
    if(event.key==="Home"){event.preventDefault();showFocus();return;}
    const deltas = {ArrowLeft:[80,0],ArrowRight:[-80,0],ArrowUp:[0,80],ArrowDown:[0,-80]};
    if (deltas[event.key]) {
      focusCentered=false;
      event.preventDefault();
      state.camera.x += deltas[event.key][0];
      state.camera.y += deltas[event.key][1];
      pan();
    } else if (['+','=','-','0'].includes(event.key)) {
      event.preventDefault();
      if (event.key==='0') {rememberView();moved();fitGraph();}
      else zoom(event.key==='-' ? .8 : 1.25);
    }
  };
}
function searchAvatar(person){
  return state.view==='tree' && graphLayout
    ?treeAvatar(person,graphLayout.geometry.childBranches)
    :avatar(person,'small-avatar');
}

function searchDropdown(value){
  const el=$('#search-results');
  if(!el)return;
  const query=value.trim();
  const found=query?searchPeople(data,query).slice(0,12):
    recentPeople.map(id=>people.get(id)).filter(Boolean);
  el.hidden=!query&&!found.length;
  if(el.hidden)return;
  const results=found.map(p=>{
    const detail=(needsResearch(p.id)?'Research · ':'')+(distinguish(p).slice(3)||label(p.record_status));
    return `<button class="search-result" data-action="search-select" data-id="${html(p.id)}">
      ${searchAvatar(p)}<span><strong>${html(p.display_name)}</strong><small>${html(detail)}</small></span>
      ${icon('chevron',14)}
    </button>`;
  });
  el.innerHTML=(query?'':'<h3>Recently viewed</h3>')+(results.join('')||'<p class="muted">No matching people.</p>');
}
document.addEventListener('focusin',event=>{
  if(event.target.id==='global-search')searchDropdown(event.target.value);
  else if(!event.target.closest('.global-search')&&$('#search-results'))$('#search-results').hidden=true;
});
const fields={
  person:[['display_name','Full name','text',true],['aliases','Other names / aliases','text'],['maiden_name','Maiden name','text'],['occupation','Occupation / profession','text'],['life_status','Life status',['unknown','living','deceased']],['record_status','Record status',statuses],['birth_date','Birth date','text'],['birth_precision','Birth date precision',['','day','month','year','approx_year']],['death_date','Death date','text'],['death_precision','Death date precision',['','day','month','year','approx_year']],['source','Source / provenance','text'],['notes','Biographical notes','textarea']],
  relationship:[['source_id','First person / parent','person',true],['target_id','Second person / child','person',true],['type','Relationship type',types],['status','Record status',statuses],['child_order','Child birth order (if known)','number'],['source','Source / provenance','text'],['notes','Relationship notes','textarea']],
  event:[['type','Event type','text',true],['person_ids','Linked people','people',true],['date','Date','text'],['date_precision','Date precision',['','day','month','year','approx_year']],['place','Place','text'],['status','Record status',statuses],['detail','Event details','textarea']],
  note:[['kind','Note kind','text',true],['person_ids','Linked people','people',true],['status','Record status',statuses],['text','Note','textarea',true],['source','Source / provenance','textarea']],
  question:[['topic','Research topic','text',true],['detail','Question and research findings','textarea',true],['status','Progress',['open','resolved']]]
};
const collections={person:'people',relationship:'relationships',event:'events',note:'notes',question:'open_questions'};
function blank(kind){switch(kind){case'person':return {display_name:'',aliases:'',maiden_name:'',occupation:'',life_status:'unknown',record_status:'family_reported',birth_date:'',birth_precision:'',death_date:'',death_precision:'',notes:'',source:''};
    case'relationship':return {source_id:state.selected||'',target_id:'',type:'biological_parent',status:'family_reported',child_order:'',notes:'',source:''};
    case'event':return {type:'',person_ids:state.selected?[state.selected]:[],date:'',date_precision:'',place:'',status:'family_reported',detail:''};
    case'note':return {kind:'oral_history',person_ids:state.selected?[state.selected]:[],status:'family_reported',text:'',source:''};default:return {topic:'',detail:'',status:'open'};}}
function fieldMarkup([key,title,type,required],entry){const value=entry[key]??'', req=required?'required':'';let control;
  if(Array.isArray(type))control=`<select name="${key}" ${req}>${type.map(v=>`<option value="${html(v)}" ${v===value?'selected':''}>${html(v?label(v):'Unknown / blank')}</option>`).join('')}</select>`;
  else if(type==='person')control=`<select name="${key}" ${req}>${personOptions(value,true)}</select>`;
  else if(type==='people')control=`<select name="${key}" multiple size="5" ${req}>${personOptions(value)}</select><small>Hold Cmd or Ctrl to select multiple people.</small>`;
  else if(type==='textarea')control=`<textarea name="${key}" rows="4" ${req}>${html(value)}</textarea>`;
  else control=`<input name="${key}" type="${type}" value="${html(value)}" ${type==='number'?'min="1" step="1"':''} ${key.endsWith('_date')||key==='date'?'placeholder="YYYY, YYYY-MM or YYYY-MM-DD"':''} ${req}>`;
  return `<label class="form-field ${type==='textarea'||type==='people'?'wide':''}"><span>${title}${required?' *':''}</span>${control}</label>`;
}
let editing=null;
function confirmPhotoRemoval(id){
  if(!isAdmin())return openLogin();
  const person=people.get(id);
  if(!person?.photo||publishing)return;
  const dialog=$('#record-dialog');
  dialog.innerHTML=`<form id="remove-portrait">
    <div class="dialog-head"><h2 id="dialog-title">Remove photo?</h2></div>
    <div class="form-body">
      ${avatar(person,'profile-avatar')}
      <p>${html(person.display_name)}’s initials will replace this photo for everyone. Earlier versions remain in GitHub history.</p>
      <div id="form-error" class="form-error" role="alert" hidden></div>
    </div>
    <div class="dialog-footer">${btn('close-dialog','Cancel')}
      <button type="submit" class="button danger">Remove photo</button>
    </div>
  </form>`;
  dialog.querySelector('form').onsubmit=async event=>{
    event.preventDefault();
    if(publishing)return;
    const error=dialog.querySelector('#form-error');
    error.hidden=true;
    try{
      const next=structuredClone(data);
      const entry=next.people.find(p=>p.id===id);
      delete entry.photo;
      await persist(next,{collection:'people',id,entry});
      dialog.close();
    }catch(e){
      error.textContent=e.message||'Unable to remove this photo.';
      error.hidden=false;
    }
  };
  dialog.showModal();
}

function openPhoto(id){
  const person=people.get(id);
  if(!person||person.life_status==='deceased')return;
  const dialog=$('#record-dialog');
  dialog.innerHTML=`<form id="portrait-form">
    <div class="dialog-head"><h2 id="dialog-title">${html(person.display_name)} · Photo</h2>${btn('close-dialog',icon('close',20),'aria-label="Close"','icon-button flat')}</div>
    <div class="form-body">
      <label class="form-field"><span>Choose your photo (JPEG, PNG or WebP, max 3 MB)</span><input id="portrait-file" type="file" accept="image/jpeg,image/png,image/webp" required></label>
      <div class="portrait-crop" hidden>
        <canvas width="512" height="512" aria-label="Circular crop preview"></canvas>
        <label>Zoom <input name="zoom" type="range" min="1" max="3" step=".01" value="1"></label>
        <label>Horizontal position <input name="horizontal" type="range" min="0" max="1" step=".01" value=".5"></label>
        <label>Vertical position <input name="vertical" type="range" min="0" max="1" step=".01" value=".5"></label>
      </div>
      <label class="checkbox-label"><input name="self" type="checkbox" required> I am ${html(person.display_name)} and consent to publishing this photo publicly.</label>
      <div id="form-error" class="form-error" role="alert" hidden></div>
    </div>
    <div class="dialog-footer"><button type="button" class="button" data-action="close-dialog">Cancel</button><button type="submit" class="button primary" disabled>Publish photo</button></div>
  </form>`;
  const form=dialog.querySelector('form'),fileInput=form.querySelector('input[type=file]'),crop=form.querySelector('.portrait-crop'),canvas=crop.querySelector('canvas'),submit=form.querySelector('[type=submit]'),error=form.querySelector('#form-error');
  let image,selection=0;
  const redraw=()=>{if(image)drawPhoto(canvas,image,+form.elements.zoom.value,+form.elements.horizontal.value,+form.elements.vertical.value);};
  fileInput.onchange=async()=>{
    const version=++selection;
    image=null;submit.disabled=true;crop.hidden=true;error.hidden=true;
    const file=fileInput.files[0];
    if(!file)return;
    if(file.size>MAX_PHOTO_BYTES||!['image/jpeg','image/png','image/webp'].includes(file.type)){
      error.textContent='Choose a JPEG, PNG or WebP image no larger than 3 MB.';error.hidden=false;return;
    }
    const url=URL.createObjectURL(file);
    try{
      const next=new Image();next.src=url;await next.decode();
      if(version!==selection||!dialog.open)return;
      image=next;
      form.elements.zoom.value=1;
      form.elements.horizontal.value=form.elements.vertical.value=.5;
      redraw();crop.hidden=false;submit.disabled=false;
    }catch{error.textContent='This image could not be opened.';error.hidden=false;}
    finally{URL.revokeObjectURL(url);}
  };
  crop.oninput=redraw;
  let drag;
  canvas.onpointerdown=event=>{
    if(!image||publishing)return;
    canvas.setPointerCapture(event.pointerId);
    drag={x:event.clientX,y:event.clientY,h:+form.elements.horizontal.value,v:+form.elements.vertical.value};
  };
  canvas.onpointermove=event=>{
    if(!drag||!canvas.hasPointerCapture(event.pointerId))return;
    const side=Math.min(image.naturalWidth,image.naturalHeight)/+form.elements.zoom.value;
    const unit=side/canvas.clientWidth;
    const clamp=n=>Math.max(0,Math.min(1,n));
    const horizontal=image.naturalWidth-side,vertical=image.naturalHeight-side;
    if(horizontal>0)form.elements.horizontal.value=clamp(drag.h-(event.clientX-drag.x)*unit/horizontal);
    if(vertical>0)form.elements.vertical.value=clamp(drag.v-(event.clientY-drag.y)*unit/vertical);
    redraw();
  };
  canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;};
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!image||publishing||!form.elements.self.checked)return;
    publishing=true;error.hidden=true;
    const controls=[...form.querySelectorAll('button,input')];
    controls.forEach(control=>control.disabled=true);
    submit.textContent='Publishing…';
    try{
      const result=await publishPhoto(record.revision,id,canvas.toDataURL('image/jpeg',.88));
      setRecord(result);dialog.close();render();toast('Photo published.');
    }catch(e){error.textContent=e.message;error.hidden=false;}
    finally{publishing=false;controls.forEach(control=>control.disabled=false);submit.textContent='Publish photo';}
  };
  dialog.showModal();
}

function openEditor(kind,id){if(!isAdmin())return openLogin();const dialog=$('#record-dialog'), collection=collections[kind], original=id?data[collection].find(i=>i.id===id):null;const entry=original||blank(kind);editing={kind,collection,original};dialog.innerHTML=`<form id="editor-form"><div class="dialog-head"><div><div class="eyebrow">ARCHIVE RECORD</div><h2 id="dialog-title">${original?'Edit':'Add'} ${kind==='question'?'research question':kind}</h2></div>${btn('close-dialog',icon('close',22),'aria-label="Close editor"','icon-button flat')}</div><div class="form-body"><p class="form-hint">Publishing makes these details and any photograph public on the family site and in GitHub history.</p>${kind==='relationship'?'<p class="form-hint">For biological and adoptive links, choose parent first and child second. Marriage and sibling links are symmetric.</p>':''}<div class="form-grid">${fields[kind].map(f=>fieldMarkup(f,entry)).join('')}${kind==='person'?`<div class="form-field wide"><span>Photograph</span><div class="photo-editor">${entry.photo?avatar(entry,'profile-avatar'):icon('camera',28)}<div><input type="file" id="photo-file" accept="image/jpeg,image/png,image/webp"><small>Public image, max 3 MB. Included in backups.</small>${entry.photo?'<label class="checkbox-label"><input type="checkbox" name="remove_photo"> Remove photograph</label>':''}</div></div></div>`:''}</div><div id="form-error" role="alert" class="form-error" hidden></div></div><div class="dialog-footer">${original?btn('delete-record','Delete record','','button danger'):''}<div class="dialog-actions">${btn('close-dialog','Cancel')}<button class="button primary" type="submit">${icon('check',17)} Publish changes</button></div></div></form>`;dialog.showModal();}
async function saveEditor(event){event.preventDefault();const form=event.target, {kind,collection,original}=editing, entry={...(original||blank(kind)),id:original?.id||crypto.randomUUID()};const values=new FormData(form);for(const [key,,type] of fields[kind])entry[key]=type==='people'?values.getAll(key):String(values.get(key)||'').trim();const error=$('#form-error');error.hidden=true;const save=form.querySelector('button[type="submit"]');save.disabled=true;
  try{
    if(kind==='person'){
      if(!original&&data.people.some(p=>p.display_name.toLowerCase()===entry.display_name.toLowerCase())&&!confirm('A person with this name already exists. Create a separate record?'))return;
      if(values.get('remove_photo'))delete entry.photo;
      const file=$('#photo-file').files[0];if(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3*1024*1024)throw new Error('Choose a JPEG, PNG or WebP image under 3 MB.');entry.photo=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
    }
    const next=structuredClone(data);if(original)next[collection][next[collection].findIndex(i=>i.id===original.id)]=entry;else next[collection].push(entry);
    await persist(next,{collection,id:entry.id,entry});$('#record-dialog').close();if(kind==='person'&&!original){state.selected=entry.id;state.profileTab='overview';go('people');}
  }catch(e){error.textContent=e.message||'Unable to save record.';error.hidden=false;}finally{save.disabled=false;}
}
async function deleteRecord(){const {kind,collection,original}=editing;if(!original)return;const error=$('#form-error');if(kind==='person'&&(data.focus_ids.includes(original.id)||data.relationships.some(r=>r.source_id===original.id||r.target_id===original.id)||[...data.notes,...data.events].some(n=>n.person_ids.includes(original.id)))){error.textContent='This person is linked to other records or is a focal person. Remove those references before deleting.';error.hidden=false;return;}if(!confirm('Delete this record from the public archive? Previous versions remain in GitHub history.'))return;try{const next=structuredClone(data);next[collection]=next[collection].filter(r=>r.id!==original.id);await persist(next,{collection,id:original.id,entry:null});$('#record-dialog').close();}catch(e){error.textContent=e.message;error.hidden=false;}}
function download(content,file){const url=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
$('#record-dialog').addEventListener('cancel',e=>{if(publishing)e.preventDefault();});
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b){if(!event.target.closest('.global-search')&&$('#search-results'))$('#search-results').hidden=true;return;}const action=b.dataset.action;if(action!=='menu')menu(false);if(b.tagName==='A')event.preventDefault();if(action.startsWith('new-'))return openEditor(action.slice(4));if(action.startsWith('edit-'))return openEditor(action.slice(5),b.dataset.id);
  switch(action){
    case 'remove-photo':confirmPhotoRemoval(b.dataset.id);break;
    case 'upload-photo':openPhoto(b.dataset.id);break;
    case 'login':openLogin();break;
    case 'logout':signOut();break;
    case 'legacy':legacyExport(b.dataset.name).then(copy=>download(copy,'family-archive-local.json')).catch(e=>toast(e.message,true));break;
    case 'fullscreen':setExpanded(!expanded);render();break;
    case 'fold-profile':foldProfile(!profileFolded);break;
    case 'dismiss-panel':dismiss();break;
    case 'open-search':openSearch();break;
    case 'close-search':hideSearch();break;
    case 'tree-key':
      if(b.closest('#tree-menu'))$('[data-action="menu"]').focus({preventScroll:true});
      openTreeKey();
      break;
    case 'menu':menu($('#tree-menu').hidden);break;
    case 'map':showMap=!showMap;render();break;
    case 'research-off':toggleResearch(false);break;
    case 'previous':retrace();break;
    case 'forward':retrace(true);break;
    case 'full-tree':fullTree();break;
    case 'nearest':rememberView();moved();revealPerson(b.dataset.id,true);break;
    case 'locate-person':rememberView();moved();revealPerson(state.selected,true);break;
    case 'navigate':go(b.dataset.view);break;
    case'mobile-menu':state.mobileMenu=!state.mobileMenu;render();break;
    case'person':choosePerson(b.dataset.id);break;
    case'search-select':choosePerson(b.dataset.id,true);break;
    case'focus-couple':showFocus();break;
    case'focus-ancestry':openAncestry(state.mode==='shared'?state.compare:[]);break;
    case'couple-ancestry':openAncestry(defaultPair());break;
    case'person-ancestry':openAncestry([state.selected]);break;
    case'change-pair':openAncestry(state.compare);break;
    case'branch-selected':showBranch();break;
    case'compare-selected':{
      const other=data.focus_ids.find(id=>id!==state.selected)||data.people.find(p=>p.id!==state.selected)?.id||state.selected;
      go('compare',false,[state.selected,other]);
      break;
    }
    case'profile-tab':state.profileTab=b.dataset.tab;
      if(inspector)$('.canvas .profile-panel').scrollTop=0;
      render();
      document.querySelector('[role="tab"][aria-selected="true"]')?.focus({preventScroll:true});break;
    case'mode':selectMode(b.dataset.mode);break;
    case'collapse':{
      rememberView();
      const id=b.dataset.id;
      if(state.collapsed.has(id))state.collapsed.delete(id);
      else state.collapsed.add(id);
      render({anchor:id});
      break;
    }
    case'clear-collapse':rememberView();state.collapsed.clear();render();break;
    case'actual-size':zoom(1/state.camera.scale);break;
    case'zoom-in':zoom(1.25);break;
    case'zoom-out':zoom(.8);break;
    case'fit':rememberView();moved();fitGraph();break;
    case'show-comparison':
      if(state.compare[0]===state.compare[1]||!kinship(data,...state.compare,state.showTentative).common.length)openAncestry(state.compare);
      else showSharedPaths(state.compare,state.showTentative);
      break;
    case'close-dialog':$('#record-dialog').close();break;
    case'delete-record':deleteRecord();break;
    case'export':download(data,`ismail-rajab-archive-${new Date().toISOString().slice(0,10)}.json`);toast('Complete archive exported.');break;
    case'redacted-export':download(redact(data),'family-graph-redacted.json');toast('Redacted graph exported.');break;
    }
});
document.addEventListener('input',event=>{const t=event.target;if(t.id==='global-search')searchDropdown(t.value);if(t.id==='person-query'){state.personQuery=t.value;$('#directory-results').innerHTML=directoryResults();}});
document.addEventListener('change',event=>{const t=event.target;if(t.matches('.mobile-mode'))return selectMode(t.value);switch(t.id){case'tentative':toggleResearch(t.checked);break;
    case'branch':rememberView();state.branch=t.value;state.selected=t.value;state.collapsed.clear();render({target:t.value,locate:true});break;
    case'life-filter':state.life=t.value;$('#directory-results').innerHTML=directoryResults();break;
    case'status-filter':state.personStatus=t.value;$('#directory-results').innerHTML=directoryResults();break;
    case'compare-a':state.compare[0]=t.value;render();break;
    case'compare-b':state.compare[1]=t.value;render();break;
    }});
document.addEventListener('submit',event=>{if(event.target.id==='admin-login')signIn(event);else if(event.target.id==='editor-form')saveEditor(event);});
try{setRecord(await readArchive());state.compare=defaultPair();state.selected=state.compare[0];state.branch=state.selected;render();}catch(e){$('#app').innerHTML=`<div class="loading"><h1>Unable to open archive</h1><p>${html(e.message)}</p><a href="./" class="button">Try again</a></div>`;}
