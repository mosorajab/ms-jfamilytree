import {statuses,types,label,uncertain,indexing,parentEdge,visibleRelationships,kinship,relatives,searchPeople,formatDate,years,validate,redact,familyConnection,stepLabel} from './model.mjs';
import {layoutGraph,CARD_W,CARD_H} from './layout.mjs';
import {archiveApi as api} from './storage.mjs';
const $=selector=>document.querySelector(selector);
const html=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons={tree:'<path d="M12 3v5m-7 8v-5h14v5M12 8v3"/><rect x="9" y="2" width="6" height="6" rx="1.5"/><rect x="2" y="16" width="6" height="6" rx="1.5"/><rect x="16" y="16" width="6" height="6" rx="1.5"/>',people:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m5 9v-2a5 5 0 0 0-4-5"/>',link:'<path d="M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-2 2m3 6a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-2"/>',book:'<path d="M12 5v15M3 5c4-2 6-1 9 1 3-2 5-3 9-1v14c-4-2-6-1-9 1-3-2-5-3-9-1z"/>',research:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5m-10-8h.01M9 8a2 2 0 1 1 3 2c-1 .7-1 1-1 1.5"/>',database:'<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',fit:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',chevron:'<path d="m9 18 6-6-6-6"/>',down:'<path d="m6 9 6 6 6-6"/>',lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/>',edit:'<path d="m14 5 5 5M4 20l5-1L21 7l-5-5L4 14z"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',check:'<path d="m5 12 4 4L19 6"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 17v4h16v-4"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',camera:'<rect x="3" y="6" width="18" height="14" rx="2"/><path d="m7 6 2-3h6l2 3"/><circle cx="12" cy="13" r="4"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',collapse:'<path d="M5 12h14M12 5v.01M12 19v.01"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',heart:'<path d="M20 5a5 5 0 0 0-8 1 5 5 0 0 0-8-1c-4 4 0 9 8 14 8-5 12-10 8-14z"/>'};
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||''}</svg>`;
icons.expand='<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6M3 3l6 6m6 6 6 6M3 21l6-6m6-6 6-6"/>';
icons.locate='<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>';
const state={view:'tree',mode:'shared',showTentative:false,selected:null,branch:null,collapsed:new Set(),camera:null,personQuery:'',life:'all',personStatus:'all',profileTab:'overview',compare:[],backups:[],mobileMenu:false};
let record, data, people, graphLayout, toastTimer;
const name=id=>people.get(id)?.display_name||'Unknown person';
const initials=p=>p?.display_name?.split(/\s+/).filter(Boolean).slice(0,2).map(s=>s[0]).join('').toUpperCase()||'?';
const badge=status=>`<span class="badge ${uncertain(status)?'tentative':status==='placeholder'?'placeholder':''}">${html(label(status))}</span>`;
const btn=(action,content,extra='',className='button')=>`<button type="button" class="${className}" data-action="${action}" ${extra}>${content}</button>`;
const personLink=id=>btn('person',html(name(id)),`data-id="${html(id)}"`,'text-link');
const avatar=(p,cls='')=>`<span class="avatar ${cls}">${p?.photo?`<img src="${html(p.photo)}" alt="">`:html(initials(p))}</span>`;
const options=(values,selected)=>values.map(v=>`<option value="${html(v)}" ${String(v)===String(selected)?'selected':''}>${html(label(v))}</option>`).join('');
const distinguish=p=>{const duplicate=data.people.some(other=>other.id!==p.id&&other.display_name===p.display_name);if(!duplicate)return p.aliases?' · '+p.aliases:'';const parents=data.relationships.filter(r=>parentEdge(r)&&r.target_id===p.id).map(r=>name(r.source_id));return parents.length?' · child of '+parents.join(' & '):p.notes?' · '+p.notes.slice(0,65):' · '+p.id;};
const personOptions=(selected,empty=false)=>`${empty?'<option value="">Choose a person…</option>':''}${[...data.people].sort((a,b)=>a.display_name.localeCompare(b.display_name)).map(p=>`<option value="${html(p.id)}" ${Array.isArray(selected)?selected.includes(p.id)?'selected':'':selected===p.id?'selected':''}>${html(p.display_name)}${html(distinguish(p))}</option>`).join('')}`;
function toast(message,error=false){const el=$('#toast');el.textContent=message;el.className=error?'visible error':'visible';clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.className='',5500);}
function defaultPair(){const first=data.focus_ids[0]||data.people[0]?.id;return [first,data.focus_ids[1]||data.people.find(p=>p.id!==first)?.id||first];}
function setRecord(next){record=next;data=record.data;people=indexing(data);if(!people.has(state.selected))state.selected=data.focus_ids[0]||data.people[0]?.id;const fallback=defaultPair();state.compare=fallback.map((id,i)=>people.has(state.compare[i])?state.compare[i]:id);if(!people.has(state.branch))state.branch=state.selected;}
async function persist(next){const errors=validate(next);if(errors.length)throw new Error(errors.join('\n'));setRecord(await api('archive','PUT',{data:next,revision:record.revision}));state.camera=null;render();toast('Saved to the private archive.');}
const nav=[['tree','tree','Family tree'],['people','people','Family members'],['compare','link','Relationships'],['stories','book','Stories & events'],['research','research','Research queue'],['storage','database','Archive & backups']];
function shell(content){const focus=data.focus_ids.map(id=>people.get(id)).filter(Boolean);return `<header class="topbar"><button type="button" class="mobile-toggle icon-button" data-action="mobile-menu" aria-label="Open navigation">${icon('menu',23)}</button><a class="brand" href="#tree" data-action="navigate" data-view="tree"><span class="brand-icon">${icon('tree',25)}</span><span><strong>Ismail–Rajab</strong><small>FAMILY ARCHIVE</small></span></a><div class="global-search"><div class="search-box">${icon('search')}<input id="global-search" autocomplete="off" placeholder="Find a family member…" aria-label="Find a family member"><kbd>⌘ K</kbd></div><div id="search-results" class="search-results" hidden></div></div><div class="topbar-right"><span class="private-label">${icon('lock',15)} Family archive</span>${btn('new-person',icon('plus',18)+'<span>Add person</span>','aria-label="Add person"','button primary top-add')}</div></header><div class="workspace"><aside class="sidebar ${state.mobileMenu?'mobile-open':''}"><div class="side-label">EXPLORE</div><nav aria-label="Archive">${nav.map(([view,i,title])=>`<button class="nav-item ${state.view===view?'active':''}" data-action="navigate" data-view="${view}" ${state.view===view?'aria-current="page"':''}>${icon(i,19)}<span>${title}</span>${view==='research'?`<small>${data.open_questions.filter(q=>q.status==='open').length}</small>`:''}</button>`).join('')}</nav><div class="side-separator"></div><div class="side-label">FOCAL COUPLE</div><div class="focus-card"><div class="focus-avatars">${focus.map(p=>avatar(p,'focus-avatar')).join('')}</div>${focus.map(p=>personLink(p.id)).join('<span class="couple-amp">&</span>')}${btn('focus-couple','View shared ancestry '+icon('arrow',15),'','focus-link')}</div><div class="sidebar-bottom"><div class="local-indicator"><span></span> Stored in this browser</div><div class="archive-count">${data.people.length} records · ${data.relationships.length} links</div></div></aside><main id="main">${content}</main></div>`;}
function heading(title,subtitle,actions=''){return `<div class="page-heading"><div><h1>${title}</h1><p>${subtitle}</p></div><div class="heading-actions">${actions}</div></div>`;}
function relationText(result){return html(result.label.replace(/^3rd cousins/,'Third cousins').replace(/^2nd cousins/,'Second cousins').replace(/^1st cousins/,'First cousins'));}
function graphSubset(){
  let edges=visibleRelationships(data,state.showTentative), ids;
  const result=kinship(data,...state.compare,state.showTentative);
  if(state.mode==='shared'){ids=new Set(result.graphIds);edges=result.pathEdges;}
  else if(state.mode==='all'){const linked=new Set(edges.flatMap(r=>[r.source_id,r.target_id]));ids=new Set(data.people.filter(p=>state.showTentative||!uncertain(p.record_status)&&(p.record_status!=='placeholder'||linked.has(p.id))).map(p=>p.id));}
  else if(state.mode==='family'){ids=new Set([state.branch]);for(const r of edges)if([r.source_id,r.target_id].includes(state.branch)){ids.add(r.source_id);ids.add(r.target_id);}const parents=edges.filter(r=>parentEdge(r)&&r.target_id===state.branch).map(r=>r.source_id);for(const r of edges)if(parentEdge(r)&&parents.includes(r.source_id))ids.add(r.target_id);}
  else ids=relatives(data,state.branch,state.mode==='ancestors'?'up':'down',state.showTentative);
  for(const collapsed of state.collapsed){const descendants=relatives(data,collapsed,'down',state.showTentative);descendants.delete(collapsed);for(const id of descendants)ids.delete(id);}
  edges=edges.filter(r=>ids.has(r.source_id)&&ids.has(r.target_id));
  return {list:data.people.filter(p=>ids.has(p.id)),edges,result};
}
function edgeMarkup(edges,positions){
  const parentGroups=new Map(), output=[];
  const path=(d,r,highlight=false)=>`<path d="${d}" class="edge ${r.type==='adoptive_parent'?'adoptive':''} ${uncertain(r.status)?'uncertain':''} ${highlight?'highlight':''}"><title>${html(label(r.type))} · ${html(label(r.status))}</title></path>`;
  for(const r of edges){const a=positions.get(r.source_id),b=positions.get(r.target_id);if(!a||!b)continue;
    if(parentEdge(r)){if(!parentGroups.has(r.target_id))parentGroups.set(r.target_id,[]);parentGroups.get(r.target_id).push(r);continue;}
    const same=a.y===b.y;const left=a.x<b.x?a:b,right=a.x<b.x?b:a;
    const x1=same?left.x+CARD_W:a.x+CARD_W/2,y1=same?left.y+CARD_H/2:a.y+CARD_H/2,x2=same?right.x:b.x+CARD_W/2,y2=same?right.y+CARD_H/2:b.y+CARD_H/2;
    output.push(`<path d="M${x1} ${y1} L${x2} ${y2}" class="edge ${r.type==='spouse'?'spouse':'sibling'} ${uncertain(r.status)?'uncertain':''}"><title>${html(label(r.type))} · ${html(label(r.status))}</title></path>`);
    if(r.type==='spouse'&&same)output.push(`<circle cx="${(x1+x2)/2-3}" cy="${y1}" r="5" class="union-ring"/><circle cx="${(x1+x2)/2+3}" cy="${y1}" r="5" class="union-ring"/>`);
  }
  const families=new Map();
  for(const [child,links] of parentGroups){const key=JSON.stringify(links.map(r=>[r.source_id,r.type,r.status]).sort());if(!families.has(key))families.set(key,{links,children:[]});families.get(key).children.push(child);}
  for(const {links,children} of families.values()){
    const parentPoints=links.map(r=>{const a=positions.get(r.source_id);return {x:a.x+CARD_W/2,y:a.y+CARD_H,r};});
    const childPoints=children.map(id=>{const b=positions.get(id);return {x:b.x+CARD_W/2,y:b.y,id};});
    const consistent=parentPoints.every(p=>p.y===parentPoints[0].y&&p.r.type===links[0].type&&p.r.status===links[0].status)&&childPoints.every(p=>p.y>parentPoints[0].y);
    if(consistent){const junction=parentPoints[0].y+15,mid=(Math.min(...parentPoints.map(p=>p.x))+Math.max(...parentPoints.map(p=>p.x)))/2,rail=Math.min(...childPoints.map(p=>p.y))-16;
      for(const p of parentPoints)output.push(path(`M${p.x} ${p.y} V${junction} H${mid}`,p.r,state.mode==='shared'));
      output.push(path(`M${mid} ${junction} V${rail} H${Math.min(mid,...childPoints.map(p=>p.x))} M${mid} ${rail} H${Math.max(mid,...childPoints.map(p=>p.x))}`,links[0],state.mode==='shared'));
      for(const p of childPoints)output.push(path(`M${p.x} ${rail} V${p.y}`,links[0],state.mode==='shared'));
      if(parentPoints.length>1)output.push(`<circle cx="${mid}" cy="${junction}" r="3" class="union-dot"/>`);
    }else for(const p of parentPoints)for(const c of childPoints)output.push(path(`M${p.x} ${p.y} C${p.x} ${(p.y+c.y)/2} ${c.x} ${(p.y+c.y)/2} ${c.x} ${c.y}`,p.r,state.mode==='shared'));
  }
  return output.join('');
}
const treeModes = [['shared','Shared ancestry'],['all','Full tree'],['family','Immediate family'],['ancestors','Ancestors'],['descendants','Descendants']];
function selectMode(mode) {
  inspector=false;
  state.mode=mode;
  state.branch=state.selected;
  state.collapsed.clear();
  state.camera=null;
  render();
}
function graphView(){
  const subset=graphSubset(), {list,edges,result}=subset;
  graphLayout=layoutGraph(list,edges);
  const shared=new Set(result.common.map(c=>c.id)), focus=new Set(data.focus_ids);
  const children=new Set(edges.filter(parentEdge).map(r=>r.source_id));
  const graphNodes=list.map(p=>{const pos=graphLayout.positions.get(p.id);return `<div class="graph-node ${p.id===state.selected?'selected':''} ${focus.has(p.id)?'focal':''} ${shared.has(p.id)&&state.mode==='shared'?'ancestor':''} ${uncertain(p.record_status)?'candidate':''}" style="left:${pos.x}px;top:${pos.y}px;width:${CARD_W}px;height:${CARD_H}px"><button type="button" class="node-main" data-action="person" data-id="${html(p.id)}" aria-label="View ${html(p.display_name)}">${avatar(p)}<span class="node-info"><strong>${html(p.display_name)}</strong><small>${shared.has(p.id)&&state.mode==='shared'?'Shared ancestor':focus.has(p.id)?'Focal person':uncertain(p.record_status)?html(label(p.record_status)):html(years(p))}</small></span></button>${(state.mode!=='shared'&&(children.has(p.id)||state.collapsed.has(p.id)))?btn('collapse',state.collapsed.has(p.id)?icon('plus',14):icon('minus',14),`data-id="${html(p.id)}" aria-label="${state.collapsed.has(p.id)?'Expand':'Collapse'} descendants of ${html(p.display_name)}" aria-expanded="${!state.collapsed.has(p.id)}"`,'collapse-node'):''}</div>`;}).join('');
  return `<div class="tree-layout ${inspector?'inspecting':''}"><section class="graph-section"><div class="graph-toolbar">
    ${btn('fullscreen',icon(expanded?'close':'expand',17)+(expanded?' Exit full screen':' Full screen'),'aria-pressed="'+expanded+'"','button primary expand-button')}
    <select class="mobile-mode" aria-label="Tree view">${treeModes.map(([mode,title])=>`<option value="${mode}" ${state.mode===mode?'selected':''}>${title}</option>`).join('')}</select>
    <div class="segmented" aria-label="Tree view">${treeModes.map(([m,t])=>btn('mode',html(t),`data-mode="${m}" aria-pressed="${state.mode===m}"`,`segment ${state.mode===m?'current':''}`)).join('')}</div><label class="switch-label"><input id="tentative" type="checkbox" ${state.showTentative?'checked':''}><span class="switch"></span><span>Research links</span></label></div>${['family','ancestors','descendants'].includes(state.mode)?`<div class="branch-select"><label>Explore branch <select id="branch">${personOptions(state.branch)}</select></label>${btn('clear-collapse','Expand all','','button small')}</div>`:''}<div class="graph-meta"><span><span class="live-dot"></span> ${list.length} people <span class="separator-dot">·</span> ${state.mode==='shared'?'Shared ancestral paths':'Family graph'}</span>${state.mode==='shared'?`<button class="graph-relation" data-action="navigate" data-view="compare">${icon('link',15)} ${relationText(result)} ${icon('chevron',15)}</button>`:btn('clear-collapse','Expand all','','quiet-button')}</div><div id="graph-viewport" class="graph-viewport" tabindex="0" aria-label="Interactive family graph. Drag to pan, use plus and minus keys to zoom."><div id="graph-stage" class="graph-stage" style="width:${graphLayout.width}px;height:${graphLayout.height}px"><svg class="edges" width="${graphLayout.width}" height="${graphLayout.height}" aria-label="Family relationship connectors">${edgeMarkup(edges,graphLayout.positions)}</svg>${graphNodes}</div>${overviewMap()}${list.length?'':'<div class="empty-graph">No people in this view.</div>'}<div class="zoom-tools">
    ${btn('locate',icon('locate',19)+'<span>Find selected</span>','aria-label="Centre selected person" title="Centre selected person"','icon-button locate-button')}
    ${btn('zoom-in',icon('plus',20),'aria-label="Zoom in"','icon-button')}${btn('zoom-out',icon('minus',20),'aria-label="Zoom out"','icon-button')}${btn('fit',icon('fit',19)+'<span>Fit</span>','aria-label="Fit tree to view" title="Fit entire tree"','icon-button')}<span id="zoom-value">100%</span></div><div class="graph-help">Drag to pan · Scroll or pinch to zoom</div></div><div class="legend"><span><i class="legend-line"></i> Biological</span><span><i class="legend-line spouse"></i> Marriage</span><span><i class="legend-line adoptive"></i> Adoptive</span><span><i class="legend-line uncertain"></i> Unconfirmed</span><span><i class="legend-square"></i> Shared ancestor</span></div></section>${profile()}</div>`;
}
function profile(){const p=people.get(state.selected);if(!p)return '<aside class="profile-panel"><p>Select a family member.</p></aside>';
  const links=data.relationships.filter(r=>r.source_id===p.id||r.target_id===p.id), notes=data.notes.filter(n=>n.person_ids.includes(p.id)), events=data.events.filter(e=>e.person_ids.includes(p.id));
  const connected=links.map(r=>{const other=r.source_id===p.id?r.target_id:r.source_id;const title=parentEdge(r)?`${r.type==='adoptive_parent'?'Adoptive ':''}${r.target_id===p.id?'Parent':'Child'}`:label(r.type);return `<div class="connection-row">${avatar(people.get(other),'small-avatar')}<div><span class="muted tiny">${html(title)}${uncertain(r.status)?' · '+html(label(r.status)):''}</span>${personLink(other)}</div>${btn('edit-relationship',icon('edit',15),`data-id="${html(r.id)}" aria-label="Edit ${html(title)} link"`,'icon-button flat')}</div>`;});
  const overview=`<div class="profile-section"><h3>Personal details</h3><dl><dt>Life status</dt><dd>${html(label(p.life_status))}</dd><dt>Born</dt><dd>${html(formatDate(p.birth_date,p.birth_precision))}</dd>${p.death_date||p.life_status==='deceased'?`<dt>Died</dt><dd>${html(formatDate(p.death_date,p.death_precision))}</dd>`:''}${p.aliases?`<dt>Also known as</dt><dd>${html(p.aliases)}</dd>`:''}${p.maiden_name?`<dt>Maiden name</dt><dd>${html(p.maiden_name)}</dd>`:''}${p.occupation?`<dt>Occupation</dt><dd>${html(p.occupation)}</dd>`:''}${p.source?`<dt>Source</dt><dd>${html(p.source)}</dd>`:''}</dl>${p.notes?`<p class="bio">${html(p.notes)}</p>`:''}</div><div class="profile-section"><div class="section-heading"><h3>Family connections</h3><button class="text-link" data-action="profile-tab" data-tab="connections">${links.length} links ${icon('chevron',14)}</button></div>${connected.slice(0,4).join('')||'<p class="muted">No recorded links.</p>'}${links.length>4?btn('profile-tab','See all connections',`data-tab="connections"`,'text-link'):''}</div>`;
  return `<aside class="profile-panel"><div class="profile-top"><div class="profile-kicker">SELECTED PERSON ${inspector?btn('dismiss-panel',icon('close',20),'aria-label="Close profile"','icon-button flat'):''} ${btn('edit-person',icon('edit',16),`data-id="${html(p.id)}" aria-label="Edit person"`,'icon-button flat')}</div>${avatar(p,'profile-avatar')}<h2>${html(p.display_name)}</h2>${badge(p.record_status)}${data.focus_ids.includes(p.id)?'<span class="focal-badge">Focal person</span>':''}</div><div class="profile-tabs" role="tablist">${[['overview','Overview'],['connections','Links'],['records','Records']].map(([id,t])=>`<button role="tab" aria-selected="${state.profileTab===id}" data-action="profile-tab" data-tab="${id}" class="${state.profileTab===id?'active':''}">${t}</button>`).join('')}</div><div class="profile-content">${state.profileTab==='overview'?overview:state.profileTab==='connections'?`<div class="profile-section"><div class="section-heading"><h3>Relationships</h3>${btn('new-relationship',icon('plus',15),'aria-label="Add relationship"','icon-button flat')}</div>${connected.join('')||'<p class="muted">No recorded links.</p>'}</div>`:`<div class="profile-section"><div class="section-heading"><h3>Life events</h3>${btn('new-event',icon('plus',15),'aria-label="Add event"','icon-button flat')}</div>${events.map(eventCard).join('')||'<p class="muted">No life events recorded.</p>'}</div><div class="profile-section"><div class="section-heading"><h3>Notes & sources</h3>${btn('new-note',icon('plus',15),'aria-label="Add note"','icon-button flat')}</div>${notes.map(noteCard).join('')||'<p class="muted">No linked notes.</p>'}</div>`}</div><div class="profile-footer">${btn('branch-selected',icon('tree',16)+' View family branch','','button full')}${btn('compare-selected',icon('link',16)+' Compare relationship','','button full pale')}</div></aside>`;
}
function peoplePage(){return heading('Family members','Browse, search and maintain individual records.',btn('new-person',icon('plus')+' Add person','','button primary'))+`<div class="directory-layout"><section class="surface directory"><div class="directory-controls"><div class="search-box">${icon('search')}<input id="person-query" placeholder="Search names or aliases" value="${html(state.personQuery)}" aria-label="Search people"></div><label>Life status <select id="life-filter">${options(['all','living','deceased','unknown'],state.life)}</select></label><label>Record status <select id="status-filter">${options(['all',...statuses],state.personStatus)}</select></label></div><div id="directory-results">${directoryResults()}</div></section>${profile()}</div>`;}
function directoryResults(){const list=searchPeople(data,state.personQuery).filter(p=>(state.life==='all'||p.life_status===state.life)&&(state.personStatus==='all'||p.record_status===state.personStatus)).sort((a,b)=>a.display_name.localeCompare(b.display_name));return `<div class="directory-count">${list.length} family records</div><div class="directory-table"><div class="table-head"><span>Name</span><span>Life status</span><span>Record status</span><span></span></div>${list.map(p=>`<div class="table-row ${p.id===state.selected?'row-selected':''}"><button data-action="person" data-id="${html(p.id)}" class="table-person">${avatar(p)}<span><strong>${html(p.display_name)}</strong><small>${html(p.aliases||years(p))}</small></span></button><span>${html(label(p.life_status))}</span><span>${badge(p.record_status)}</span>${btn('edit-person',icon('edit',16),`data-id="${html(p.id)}" aria-label="Edit ${html(p.display_name)}"`,'icon-button flat')}</div>`).join('')||'<div class="empty-state">No matching family members.</div>'}</div>`;}
function comparePage(){const [a,b]=state.compare, result=kinship(data,a,b,state.showTentative), connection=familyConnection(data,a,b,state.showTentative), pa=people.get(a),pb=people.get(b);return heading('Relationships','Explore biological kinship and family connections between two people.',btn('new-relationship',icon('plus')+' Add relationship','','button primary'))+`<section class="surface compare-panel"><div class="compare-inputs"><label>First person<div class="compare-person">${avatar(pa)}<select id="compare-a">${personOptions(a)}</select></div></label><span class="compare-symbol">${icon('link',23)}</span><label>Second person<div class="compare-person">${avatar(pb)}<select id="compare-b">${personOptions(b)}</select></div></label></div><label class="switch-label compare-toggle"><input type="checkbox" id="tentative" ${state.showTentative?'checked':''}><span class="switch"></span> Include unconfirmed research links</label><div class="result-banner"><div><div class="eyebrow">BIOLOGICAL RELATIONSHIP</div><h2>${relationText(result)}</h2><p>${result.unverified?'Hypothetical path includes uncertain research links.':'Calculated from family-reported biological parent records.'}${result.common.some(c=>people.get(c.id)?.record_status==='placeholder')?' Shared ancestor identities are incomplete.':''}</p></div>${btn('show-comparison',icon('tree',18)+' Show on tree','','button primary')}</div>${result.connections.length?`<div class="direct-links"><h3>Recorded connections</h3>${result.connections.map(r=>`<span>${html(label(r.type))} ${badge(r.status)} ${btn('edit-relationship',icon('edit',14),`data-id="${html(r.id)}" aria-label="Edit relationship"`,'icon-button flat')}</span>`).join('')}</div>`:''}${connection?.length?`<div class="family-path"><h3>Recorded family connection</h3><div class="path-chain connection-chain">${personLink(a)}${connection.map(step=>`<span class="connection-step">${html(stepLabel(step))}${uncertain(step.relationship.status)?' · '+html(label(step.relationship.status)):''} ${icon('arrow',13)}</span>${personLink(step.to)}`).join('')}</div></div>`:''}<h3 class="path-heading">Nearest common ancestors</h3>${result.common.map(c=>`<article class="ancestor-card"><div class="ancestor-card-title">${avatar(people.get(c.id))}<div>${personLink(c.id)}<div class="muted">${c.n} generations from ${html(name(a))} · ${c.m} from ${html(name(b))}</div></div>${badge(people.get(c.id).record_status)}<span class="badge">${html(c.label)}</span></div><div class="path-columns">${[c.left,c.right].map(paths=>`<div>${paths.map(path=>`<div class="path-chain">${path.map((id,i)=>`${i?'<span class="path-arrow">↑</span>':''}${personLink(id)}`).join('')}</div>`).join('')}</div>`).join('')}</div></article>`).join('')||'<div class="empty-state">No common biological ancestor is recorded for this pair.</div>'}</section>`;}
function eventCard(e){return `<article class="record-card"><div class="record-top"><span class="record-type">${html(label(e.type))}</span>${btn('edit-event',icon('edit',15),`data-id="${html(e.id)}" aria-label="Edit event"`,'icon-button flat')}</div><strong>${html(formatDate(e.date,e.date_precision))}</strong> ${badge(e.status)}${e.place?`<p>${html(e.place)}</p>`:''}${e.detail?`<p>${html(e.detail)}</p>`:''}<div class="linked-people">${e.person_ids.map(personLink).join(' · ')}</div></article>`;}
function noteCard(n){return `<article class="record-card"><div class="record-top"><span class="record-type">${html(label(n.kind))}</span>${btn('edit-note',icon('edit',15),`data-id="${html(n.id)}" aria-label="Edit note"`,'icon-button flat')}</div>${badge(n.status)}<p class="note-text">${html(n.text)}</p>${n.source?`<div class="source-text">Source · ${html(n.source)}</div>`:''}<div class="linked-people">${n.person_ids.map(personLink).join(' · ')}</div></article>`;}
function storiesPage(){return heading('Stories & events','Preserve the memories, milestones and sources behind the family records.',btn('new-note',icon('plus')+' Add note','','button primary')+btn('new-event',icon('plus')+' Add event','','button'))+`<div class="story-grid"><section class="surface story-section"><div class="section-heading"><h2>Life events</h2><span class="muted">${data.events.length} records</span></div>${[...data.events].sort((a,b)=>a.date.localeCompare(b.date)).map(eventCard).join('')||'<p class="muted">No events recorded.</p>'}</section><section class="surface story-section"><div class="section-heading"><h2>Family notes</h2><span class="muted">${data.notes.length} records</span></div>${data.notes.map(noteCard).join('')||'<p class="muted">No notes recorded.</p>'}</section></div>`;}
function researchPage(){const candidates=data.people.filter(p=>uncertain(p.record_status)||p.record_status==='placeholder'), links=data.relationships.filter(r=>uncertain(r.status));return heading('Research queue','Track unresolved questions and the evidence behind provisional relationships.',btn('new-question',icon('plus')+' Add question','','button primary'))+`<section class="surface research-section"><div class="section-heading"><h2>Open questions</h2><span class="muted">${data.open_questions.filter(q=>q.status==='open').length} open</span></div>${data.open_questions.map(q=>`<div class="question"><div><div class="record-top"><h3>${html(q.topic)}</h3><span class="badge ${q.status==='open'?'tentative':''}">${html(label(q.status))}</span></div><p>${html(q.detail)}</p></div>${btn('edit-question',icon('edit',16),`data-id="${html(q.id)}" aria-label="Edit question"`,'icon-button flat')}</div>`).join('')}</section><div class="story-grid research-lists"><section class="surface story-section"><h2>Incomplete and archival identities</h2>${candidates.map(p=>`<div class="candidate-row">${avatar(p)}<div>${personLink(p.id)}${badge(p.record_status)}${p.notes?`<p>${html(p.notes)}</p>`:''}</div></div>`).join('')}</section><section class="surface story-section"><h2>Unconfirmed links</h2>${links.map(r=>`<article class="record-card"><div class="record-top">${badge(r.status)}${btn('edit-relationship',icon('edit',15),`data-id="${html(r.id)}" aria-label="Edit unconfirmed relationship"`,'icon-button flat')}</div><div>${personLink(r.source_id)} <span class="muted">${html(label(r.type))} →</span> ${personLink(r.target_id)}</div>${r.notes?`<p>${html(r.notes)}</p>`:''}</article>`).join('')}</section></div>`;}
function storagePage(){return heading('Archive & backups','The published family records load automatically. Manage local edits, backups and JSON exports.')+`<div class="storage-grid"><section class="surface storage-section"><div class="storage-icon">${icon('database',25)}</div><h2>Archive data</h2><p>The complete archive includes people, links, events, notes, research questions and photographs. Export local changes to preserve them outside this browser.</p><div class="storage-stats"><div><strong>${data.people.length}</strong><span>People</span></div><div><strong>${data.relationships.length}</strong><span>Relationships</span></div><div><strong>${data.notes.length}</strong><span>Notes</span></div></div>${btn('export',icon('download')+' Export complete archive','','button primary full')}${btn('redacted-export',icon('download')+' Export redacted graph','','button full')}<p class="tiny muted">Redacted export replaces identities, removes dates, notes and photos, and retains relationship structure.</p></section><section class="surface storage-section"><div class="storage-icon">${icon('upload',25)}</div><h2>Import archive</h2><p>Restore from a full JSON export, including the original canonical seed. The current archive is backed up before replacement.</p><label class="file-label">${icon('upload')} Choose JSON file<input type="file" id="import-file" accept="application/json,.json"></label><p class="tiny muted">Data is validated for stable IDs, references, duplicates and biological ancestry cycles before saving.</p></section><section class="surface storage-section backup-section"><div class="section-heading"><div><h2>Automatic backups</h2><p>Every successful edit keeps the previous archive version in this browser.</p></div>${btn('refresh-backups',icon('clock')+' Refresh','','button')}</div>${state.backups.length?state.backups.map(n=>`<div class="backup-row"><div>${icon('clock')} <span>${html(n.slice(0,10))} · ${html(n.slice(11,19).replaceAll('-',':'))} UTC</span></div>${btn('restore', 'Restore',`data-name="${html(n)}"`,'button small')}</div>`).join(''):'<div class="empty-state">Backups will appear after the first saved change.</div>'}</section></div>`;}
function welcomePage(){return heading('Your family archive','Explore the Ismail–Rajab family and its shared heritage.')+`<section class="surface welcome-panel"><div class="welcome-icon">${icon('tree',36)}</div><h2>Open your family archive</h2><p>Restore an archive export or reload the published family records. Imported edits stay in this browser.</p><label class="file-label welcome-import">${icon('upload',20)} Import family archive<input type="file" id="import-file" accept="application/json,.json"></label>${btn('navigate','Start with an empty archive',`data-view="people"`,'button')}<p class="welcome-tip">The published family archive is available to all visitors. Local edits and backups are saved in each browser.</p></section>`;}
function render(){if(!data)return;resizeObserver?.disconnect();if(!data.people.length&&state.view==='tree'){$('#app').innerHTML=shell(welcomePage());return;}const views={tree:()=>heading('Family tree','Explore generations, connections and the branches that bring the family together.',btn('focus-couple',icon('tree',17)+' Focal couple','','button')+btn('new-relationship',icon('plus',17)+' Add relationship','','button primary'))+graphView(),people:peoplePage,compare:comparePage,stories:storiesPage,research:researchPage,storage:storagePage};$('#app').innerHTML=shell(views[state.view]());if(state.view==='tree')initGraph();}
function go(view){if(view!=='tree'&&expanded)setExpanded(false);inspector=false;state.view=view;state.mobileMenu=false;state.camera=null;if(view==='storage')loadBackups();render();window.scrollTo(0,0);}
async function loadBackups(){try{state.backups=await api('backups');if(state.view==='storage')render();}catch(e){toast(e.message,true);}}
function choosePerson(id){
  if(state.view==='tree'){
    const card = graphLayout.positions.get(id);
    const view = $('#graph-viewport');
    const camera = state.camera;
    const x = card && camera.x+(card.x+CARD_W/2)*camera.scale;
    const y = card && camera.y+(card.y+CARD_H/2)*camera.scale;
    if(!card || camera.scale<.65 || x<0 || y<0 || x>view.clientWidth || y>view.clientHeight) locate(id);
    inspector=expanded || matchMedia('(max-width:1030px)').matches;
    state.mobileMenu=false;
  }
  state.selected=id;state.profileTab='overview';if(state.view!=='tree'&&state.view!=='people')go('people');else render();}
function showFocus(){state.compare=defaultPair();state.mode='shared';state.collapsed.clear();state.selected=state.compare[0];state.profileTab='overview';go('tree');}
function showBranch(){state.branch=state.selected;state.mode='family';state.collapsed.clear();go('tree');}
let expanded = false;
let inspector = false;
let jumpTarget;
let resizeObserver;

function setExpanded(value) {
  expanded = value;
  inspector = false;
  document.body.classList.toggle('expanded', value);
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

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || $('#record-dialog').open || event.target.id==='global-search') return;
  if (inspector) inspector = false;
  else if (expanded) setExpanded(false);
  else return;
  render();
});

function locate(id) {
  if (!graphLayout.positions.has(id)) {
    state.mode = 'all';
    state.collapsed.clear();
    if (uncertain(people.get(id)?.record_status) || people.get(id)?.record_status === 'placeholder') {
      state.showTentative = true;
    }
  }
  jumpTarget = id;
  state.selected = id;
  state.profileTab = 'overview';
  inspector = false;
  state.mobileMenu = false;
  render();
}

function centerPerson(id) {
  const point = graphLayout.positions.get(id);
  if (!point) return fitGraph();
  const v = $('#graph-viewport');
  const scale = Math.max(1, state.camera?.scale || 1);
  state.camera = {
    scale,
    x: v.clientWidth / 2 - (point.x + CARD_W / 2) * scale,
    y: Math.min(v.clientHeight - 110, Math.max(90,
      v.clientHeight/2 + ((point.y + CARD_H/2)/graphLayout.height - .5)*v.clientHeight*.64
    )) - (point.y + CARD_H / 2) * scale
  };
  applyCamera();
}

function overviewMap() {
  const {width, height, positions} = graphLayout;
  const cards = Array.from(positions, ([id, point]) =>
    `<rect x="${point.x}" y="${point.y}" width="${CARD_W}" height="${CARD_H}" rx="14" fill="${id===state.selected?'#ae7227':'#86a995'}"/>`
  );
  return `<svg class="overview-map" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-label="Tree overview. Drag to navigate.">${cards.join('')}<rect id="map-window" fill="#32614a23" stroke="#234c40" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>`;
}

function fitGraph() {
  const v = $('#graph-viewport');
  if (!v) return;
  const scale = Math.min(1.15, (v.clientWidth-12)/graphLayout.width, (v.clientHeight-64)/graphLayout.height);
  state.camera = {
    scale,
    x: (v.clientWidth - graphLayout.width * scale)/2,
    y: (v.clientHeight - 52 - graphLayout.height * scale)/2
  };
  applyCamera();
}

function applyCamera() {
  const v = $('#graph-viewport');
  const stage = $('#graph-stage');
  const c = state.camera;
  if (!stage || !c) return;
  const w = v.clientWidth, h = v.clientHeight;
  const margin = Math.min(100,w/3,h/3,graphLayout.width*c.scale/2,graphLayout.height*c.scale/2);
  c.x = Math.min(w-margin, Math.max(margin-graphLayout.width*c.scale,c.x));
  c.y = Math.min(h-margin, Math.max(margin-graphLayout.height*c.scale,c.y));
  stage.style.transform = `translate(${c.x}px,${c.y}px) scale(${c.scale})`;
  $('#zoom-value').textContent = Math.round(c.scale*100)+'%';
  const map = $('.overview-map');
  const fits = graphLayout.width*c.scale <= w && graphLayout.height*c.scale <= h;
  map.style.display = fits ? 'none' : '';
  const frame = $('#map-window');
  for (const [key,value] of Object.entries({x:-c.x/c.scale,y:-c.y/c.scale,width:w/c.scale,height:h/c.scale})) {
    frame.setAttribute(key,value);
  }
}

function zoom(factor,x,y) {
  const v = $('#graph-viewport'), c = state.camera;
  if (!v || !c) return;
  const nx = x ?? v.clientWidth/2, ny = y ?? v.clientHeight/2;
  const minimum = Math.min(.25,(v.clientWidth-12)/graphLayout.width,(v.clientHeight-64)/graphLayout.height);
  const scale = Math.max(minimum,Math.min(2.5,c.scale*factor));
  state.camera = {scale,x:nx-(nx-c.x)*scale/c.scale,y:ny-(ny-c.y)*scale/c.scale};
  applyCamera();
}

function initGraph() {
  const v = $('#graph-viewport');
  if (!v || v.dataset.ready) return;
  v.dataset.ready = 'yes';
  if (jumpTarget) centerPerson(jumpTarget);
  else if (state.camera) applyCamera();
  else if (state.mode==='all') centerPerson(state.selected);
  else fitGraph();
  jumpTarget = null;
  let width = v.clientWidth, height = v.clientHeight;
  resizeObserver?.disconnect();
  resizeObserver = new ResizeObserver(() => {
    if (!v.isConnected || !state.camera) return;
    const wasFitted = Math.abs(state.camera.scale - Math.min(1.15,(width-12)/graphLayout.width,(height-64)/graphLayout.height)) < .00001;
    state.camera.x += (v.clientWidth-width)/2;
    state.camera.y += (v.clientHeight-height)/2;
    width = v.clientWidth;
    height = v.clientHeight;
    if(wasFitted) fitGraph();
    else applyCamera();
  });
  resizeObserver.observe(v);

  const map = $('.overview-map');
  function moveMap(event) {
    const rect = map.getBoundingClientRect();
    state.camera.x = v.clientWidth/2 - (event.clientX-rect.left)/rect.width*graphLayout.width*state.camera.scale;
    state.camera.y = v.clientHeight/2 - (event.clientY-rect.top)/rect.height*graphLayout.height*state.camera.scale;
    applyCamera();
  }
  map.onpointerdown = event => {
    map.setPointerCapture(event.pointerId);
    moveMap(event);
  };
  map.onpointermove = event => {
    if (map.hasPointerCapture(event.pointerId)) moveMap(event);
  };

  v.addEventListener('wheel', event => {
    event.preventDefault();
    const rect = v.getBoundingClientRect();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    zoom(Math.exp(-delta*(event.ctrlKey ? .01 : .002)), event.clientX-rect.left, event.clientY-rect.top);
  }, {passive:false});

  const pointers = new Map();
  let dragging = false;
  function gesture() {
    const [a,b=a] = pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  v.onpointerdown = event => {
    if (event.button !== 0 || event.target.closest('.zoom-tools,.overview-map,.collapse-node')) return;
    const target = event.target.closest('button') || v;
    target.setPointerCapture(event.pointerId);
    if (!pointers.size) dragging = false;
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if (pointers.size>1) dragging = true;
  };
  v.onpointermove = event => {
    const last = pointers.get(event.pointerId);
    if (!last) return;
    if (!dragging && Math.hypot(event.clientX-last.x,event.clientY-last.y)<5) return;
    dragging = true;
    v.classList.add('dragging');
    const before = gesture();
    pointers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    const after = gesture();
    state.camera.x += after.x-before.x;
    state.camera.y += after.y-before.y;
    if (before.distance && after.distance) {
      const rect = v.getBoundingClientRect();
      zoom(after.distance/before.distance,after.x-rect.left,after.y-rect.top);
    } else applyCamera();
  };
  v.onpointerup = v.onpointercancel = event => {
    pointers.delete(event.pointerId);
    if (!pointers.size) v.classList.remove('dragging');
  };
  v.addEventListener('click', event => {
    if (dragging && event.detail && event.target.closest('.node-main')) event.stopPropagation();
  },true);
  v.onkeydown = event => {
    const deltas = {ArrowLeft:[80,0],ArrowRight:[-80,0],ArrowUp:[0,80],ArrowDown:[0,-80]};
    if (deltas[event.key]) {
      event.preventDefault();
      state.camera.x += deltas[event.key][0];
      state.camera.y += deltas[event.key][1];
      applyCamera();
    } else if (['+','=','-','0'].includes(event.key)) {
      event.preventDefault();
      if (event.key==='0') fitGraph();
      else zoom(event.key==='-' ? .8 : 1.25);
    }
  };
}
function searchDropdown(value){const el=$('#search-results');if(!el)return;const query=value.trim();el.hidden=!query;if(!query)return;const found=searchPeople(data,query).slice(0,12);el.innerHTML=found.map(p=>`<button class="search-result" data-action="search-select" data-id="${html(p.id)}">${avatar(p,'small-avatar')}<span><strong>${html(p.display_name)}</strong><small>${html(p.aliases||label(p.record_status))}</small></span>${icon('chevron',14)}</button>`).join('')||'<p class="muted">No matching people.</p>';}
const fields={
  person:[['display_name','Full name','text',true],['aliases','Other names / aliases','text'],['maiden_name','Maiden name','text'],['occupation','Occupation / profession','text'],['life_status','Life status',['unknown','living','deceased']],['record_status','Record status',statuses],['birth_date','Birth date','text'],['birth_precision','Birth date precision',['','day','month','year','approx_year']],['death_date','Death date','text'],['death_precision','Death date precision',['','day','month','year','approx_year']],['source','Source / provenance','text'],['notes','Biographical notes','textarea']],
  relationship:[['source_id','First person / parent','person',true],['target_id','Second person / child','person',true],['type','Relationship type',types],['status','Record status',statuses],['child_order','Child birth order (if known)','number'],['source','Source / provenance','text'],['notes','Relationship notes','textarea']],
  event:[['type','Event type','text',true],['person_ids','Linked people','people',true],['date','Date','text'],['date_precision','Date precision',['','day','month','year','approx_year']],['place','Place','text'],['status','Record status',statuses],['detail','Event details','textarea']],
  note:[['kind','Note kind','text',true],['person_ids','Linked people','people',true],['status','Record status',statuses],['text','Note','textarea',true],['source','Source / provenance','textarea']],
  question:[['topic','Research topic','text',true],['detail','Question and research findings','textarea',true],['status','Progress',['open','resolved']]]
};
const collections={person:'people',relationship:'relationships',event:'events',note:'notes',question:'open_questions'};
function blank(kind){switch(kind){case'person':return {display_name:'',aliases:'',maiden_name:'',occupation:'',life_status:'unknown',record_status:'family_reported',birth_date:'',birth_precision:'',death_date:'',death_precision:'',notes:'',source:''};case'relationship':return {source_id:state.selected||'',target_id:'',type:'biological_parent',status:'family_reported',child_order:'',notes:'',source:''};case'event':return {type:'',person_ids:state.selected?[state.selected]:[],date:'',date_precision:'',place:'',status:'family_reported',detail:''};case'note':return {kind:'oral_history',person_ids:state.selected?[state.selected]:[],status:'family_reported',text:'',source:''};default:return {topic:'',detail:'',status:'open'};}}
function fieldMarkup([key,title,type,required],entry){const value=entry[key]??'', req=required?'required':'';let control;
  if(Array.isArray(type))control=`<select name="${key}" ${req}>${type.map(v=>`<option value="${html(v)}" ${v===value?'selected':''}>${html(v?label(v):'Unknown / blank')}</option>`).join('')}</select>`;
  else if(type==='person')control=`<select name="${key}" ${req}>${personOptions(value,true)}</select>`;
  else if(type==='people')control=`<select name="${key}" multiple size="5" ${req}>${personOptions(value)}</select><small>Hold Cmd or Ctrl to select multiple people.</small>`;
  else if(type==='textarea')control=`<textarea name="${key}" rows="4" ${req}>${html(value)}</textarea>`;
  else control=`<input name="${key}" type="${type}" value="${html(value)}" ${type==='number'?'min="1" step="1"':''} ${key.endsWith('_date')||key==='date'?'placeholder="YYYY, YYYY-MM or YYYY-MM-DD"':''} ${req}>`;
  return `<label class="form-field ${type==='textarea'||type==='people'?'wide':''}"><span>${title}${required?' *':''}</span>${control}</label>`;
}
let editing=null;
function openEditor(kind,id){const dialog=$('#record-dialog'), collection=collections[kind], original=id?data[collection].find(i=>i.id===id):null;const entry=original||blank(kind);editing={kind,collection,original};dialog.innerHTML=`<form id="editor-form"><div class="dialog-head"><div><div class="eyebrow">ARCHIVE RECORD</div><h2 id="dialog-title">${original?'Edit':'Add'} ${kind==='question'?'research question':kind}</h2></div>${btn('close-dialog',icon('close',22),'aria-label="Close editor"','icon-button flat')}</div><div class="form-body">${kind==='relationship'?'<p class="form-hint">For biological and adoptive links, choose parent first and child second. Marriage and sibling links are symmetric.</p>':''}<div class="form-grid">${fields[kind].map(f=>fieldMarkup(f,entry)).join('')}${kind==='person'?`<div class="form-field wide"><span>Photograph</span><div class="photo-editor">${entry.photo?avatar(entry,'profile-avatar'):icon('camera',28)}<div><input type="file" id="photo-file" accept="image/jpeg,image/png,image/webp"><small>Optional local image, max 3 MB. Included in backups.</small>${entry.photo?'<label class="checkbox-label"><input type="checkbox" name="remove_photo"> Remove photograph</label>':''}</div></div></div>`:''}</div><div id="form-error" role="alert" class="form-error" hidden></div></div><div class="dialog-footer">${original?btn('delete-record','Delete record','','button danger'):''}<div class="dialog-actions">${btn('close-dialog','Cancel')}<button class="button primary" type="submit">${icon('check',17)} Save record</button></div></div></form>`;dialog.showModal();}
async function saveEditor(event){event.preventDefault();const form=event.target, {kind,collection,original}=editing, entry={...(original||blank(kind)),id:original?.id||crypto.randomUUID()};const values=new FormData(form);for(const [key,,type] of fields[kind])entry[key]=type==='people'?values.getAll(key):String(values.get(key)||'').trim();const error=$('#form-error');error.hidden=true;const save=form.querySelector('button[type="submit"]');save.disabled=true;
  try{
    if(kind==='person'){
      if(!original&&data.people.some(p=>p.display_name.toLowerCase()===entry.display_name.toLowerCase())&&!confirm('A person with this name already exists. Create a separate record?'))return;
      if(values.get('remove_photo'))delete entry.photo;
      const file=$('#photo-file').files[0];if(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>3*1024*1024)throw new Error('Choose a JPEG, PNG or WebP image under 3 MB.');entry.photo=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});}
    }
    const next=structuredClone(data);if(original)next[collection][next[collection].findIndex(i=>i.id===original.id)]=entry;else next[collection].push(entry);
    await persist(next);$('#record-dialog').close();if(kind==='person'){state.selected=entry.id;state.profileTab='overview';go('people');}
  }catch(e){error.textContent=e.message||'Unable to save record.';error.hidden=false;}finally{save.disabled=false;}
}
async function deleteRecord(){const {kind,collection,original}=editing;if(!original)return;const error=$('#form-error');if(kind==='person'&&(data.focus_ids.includes(original.id)||data.relationships.some(r=>r.source_id===original.id||r.target_id===original.id)||[...data.notes,...data.events].some(n=>n.person_ids.includes(original.id)))){error.textContent='This person is linked to other records or is a focal person. Remove those references before deleting.';error.hidden=false;return;}if(!confirm('Delete this record? The current version will be saved in a backup.'))return;try{const next=structuredClone(data);next[collection]=next[collection].filter(r=>r.id!==original.id);await persist(next);$('#record-dialog').close();}catch(e){error.textContent=e.message;error.hidden=false;}}
function download(content,file){const url=URL.createObjectURL(new Blob([JSON.stringify(content,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function importFile(file){if(!file)return;try{const incoming=JSON.parse(await file.text()),next=incoming.data&&incoming.revision?incoming.data:incoming;const errors=validate(next);if(errors.length)throw new Error(errors.join('\n'));if(data.people.length&&!confirm(`Replace current archive with ${next.people.length} people and ${next.relationships.length} relationships? The current version will be backed up.`))return;await persist(next);state.compare=defaultPair();loadBackups();}catch(e){toast(e.message,true);}}
async function restoreBackup(backup){if(!confirm('Restore this backup? The current archive will be backed up first.'))return;try{setRecord(await api('restore','POST',{name:backup,revision:record.revision}));state.compare=defaultPair();state.camera=null;render();loadBackups();toast('Backup restored.');}catch(e){toast(e.message,true);}}
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b){if(!event.target.closest('.global-search')&&$('#search-results'))$('#search-results').hidden=true;return;}const action=b.dataset.action;if(b.tagName==='A')event.preventDefault();if(action.startsWith('new-'))return openEditor(action.slice(4));if(action.startsWith('edit-'))return openEditor(action.slice(5),b.dataset.id);
  switch(action){
    case 'fullscreen':
      setExpanded(!expanded);
      state.mobileMenu=false;
      window.scrollTo(0,0);
      if(expanded && state.mode==='shared'){
        state.mode='all';
        state.collapsed.clear();
        state.camera=null;
      }
      render();
      break;
    case 'dismiss-panel': inspector=false; render(); break;
    case 'locate': locate(state.selected); break;
    case 'navigate':go(b.dataset.view);break;case'mobile-menu':state.mobileMenu=!state.mobileMenu;render();break;case'person':choosePerson(b.dataset.id);break;case'search-select':state.selected=b.dataset.id;state.profileTab='overview';if(state.view==='tree'){locate(b.dataset.id);}else go('people');break;case'focus-couple':showFocus();break;case'branch-selected':showBranch();break;case'compare-selected':state.compare=[state.selected,data.focus_ids.find(id=>id!==state.selected)||data.people.find(p=>p.id!==state.selected)?.id||state.selected];go('compare');break;case'profile-tab':state.profileTab=b.dataset.tab;render();break;case'mode':selectMode(b.dataset.mode);break;case'collapse':jumpTarget=b.dataset.id;if(state.collapsed.has(b.dataset.id))state.collapsed.delete(b.dataset.id);else state.collapsed.add(b.dataset.id);state.camera=null;render();break;case'clear-collapse':state.collapsed.clear();state.camera=null;render();break;case'zoom-in':zoom(1.25);break;case'zoom-out':zoom(.8);break;case'fit':fitGraph();break;case'show-comparison':state.mode='shared';state.collapsed.clear();state.selected=state.compare[0];go('tree');break;case'close-dialog':$('#record-dialog').close();break;case'delete-record':deleteRecord();break;case'export':download(data,`ismail-rajab-archive-${new Date().toISOString().slice(0,10)}.json`);toast('Complete archive exported.');break;case'redacted-export':download(redact(data),'family-graph-redacted.json');toast('Redacted graph exported.');break;case'refresh-backups':loadBackups();break;case'restore':restoreBackup(b.dataset.name);break;}
});
document.addEventListener('input',event=>{const t=event.target;if(t.id==='global-search')searchDropdown(t.value);if(t.id==='person-query'){state.personQuery=t.value;$('#directory-results').innerHTML=directoryResults();}});
document.addEventListener('change',event=>{const t=event.target;if(t.matches('.mobile-mode'))return selectMode(t.value);switch(t.id){case'tentative':state.showTentative=t.checked;if(state.mode!=='all')state.camera=null;render();break;case'branch':state.branch=t.value;state.selected=t.value;state.collapsed.clear();state.camera=null;render();break;case'life-filter':state.life=t.value;$('#directory-results').innerHTML=directoryResults();break;case'status-filter':state.personStatus=t.value;$('#directory-results').innerHTML=directoryResults();break;case'compare-a':state.compare[0]=t.value;render();break;case'compare-b':state.compare[1]=t.value;render();break;case'import-file':importFile(t.files[0]);t.value='';break;}});
document.addEventListener('submit',event=>{if(event.target.id==='editor-form')saveEditor(event);});
document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();$('#global-search')?.focus();}if(event.key==='Escape'&&$('#search-results'))$('#search-results').hidden=true;});
try{setRecord(await api('archive'));state.compare=defaultPair();state.selected=state.compare[0];state.branch=state.selected;render();}catch(e){$('#app').innerHTML=`<div class="loading"><h1>Unable to open archive</h1><p>${html(e.message)}</p><a href="./" class="button">Try again</a></div>`;}
