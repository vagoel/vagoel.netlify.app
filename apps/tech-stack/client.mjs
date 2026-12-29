import {UnifiedSearch} from '../../packages/ui/unified-search.mjs';
import {parseSearch,tagKey,TagSearchIndex} from '../../packages/ui/search-facets.mjs';
import {StackSearchIndex} from './search-index.mjs';
import {emptyWorkspace,freshTech,freshCategory,freshBlueprint,groupFromCategory,pickTechnology,duplicateBlueprint,blueprintMarkdown,exportWorkspace,validateBackup,urlOk,snapshot} from './model.mjs';
const BASE='/tools/tech-stack',API=BASE+'/api', $=id=>document.getElementById(id), make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e},clone=x=>structuredClone(x);
const root=$('workspace'),sidebar=$('item-list'),search=$('sidebar-search');
const glyphs={
 frontend:['blue','<path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 4l-4 16"/>'],
 ui:['lilac','<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M9 9v11"/>'],
 api:['teal','<path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4"/>'],
 storage:['amber','<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>'],
 testing:['blue','<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/>'],
 hosting:['teal','<path d="M7 19h11a5 5 0 0 0 0-10 6 6 0 0 0-11-2 6 6 0 0 0 0 12Z"/>'],
 auth:['amber','<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>'],
 realtime:['teal','<path d="M20 8a8 8 0 0 0-14-3L3 8m0-5v5h5M4 16a8 8 0 0 0 14 3l3-3m0 5v-5h-5"/>'],
 charts:['lilac','<path d="M4 4v16h17M8 16v-5M13 16V7M18 16V4"/>'],
 runtime:['blue','<rect x="3" y="5" width="18" height="14" rx="3"/><path d="m7 9 3 3-3 3M13 15h4"/>'],
 monitoring:['amber','<path d="M2 12h5l3-7 4 14 3-7h5"/>'],
 state:['blue','<rect x="9" y="3" width="6" height="6" rx="1"/><rect x="3" y="15" width="6" height="6" rx="1"/><rect x="15" y="15" width="6" height="6" rx="1"/><path d="M12 9v3H6v3m6-3h6v3"/>'],
 motion:['lilac','<path d="M5 17 19 3M10 3h9v9M4 11l-2 2m9 7-2 2"/>'],
 vcs:['amber','<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="7" r="2"/><path d="M6 7v10M8 15c7 0 10-2 10-6"/>']
};
function categoryGlyph(item){const aliases={'ui-components':'ui',headless:'ui',fetch:'api',forms:'testing',meta:'frontend',devtools:'runtime',models:'state'};const keys=item.categoryIds.map(x=>x.replace(/^cat-/,''));const key=keys.find(x=>aliases[x]||glyphs[x]);return glyphs[aliases[key]||key]??['lilac','<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>']}
document.addEventListener('pointerdown',()=>{document.documentElement.dataset.inputModality='pointer'},{capture:true});
document.addEventListener('keydown',e=>{if(e.key==='Tab'||((e.key==='Enter'||e.key===' ')&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)))document.documentElement.dataset.inputModality='keyboard'},{capture:true});
let ws=emptyWorkspace(),view='blueprints',draft=null,dirty=false,saving=false,loaded=false,failed=false,archived=false,outputOpen=innerWidth>1080,limit=80,editingCategory=null,selectionEdit=null,pickerSelections=new Map(),pickerGroup='',confirmHandler=null,sidebarSeq=0,pickerSeq=0,indexRecords=[],worker=null,fallback=null,sequence=0;
const tagFilters=new Set();
let sidebarTimer,facetCache=null;
const searchUI=new UnifiedSearch({root:$('unified-search'),input:search,chips:$('search-chips'),clear:$('clear'),popover:$('search-popover'),listbox:$('search-suggestions'),onInput:()=>{clearTimeout(sidebarTimer);limit=80;sidebarSeq++;syncSearch([],true);sidebarTimer=setTimeout(renderSidebar,65)},onTag:item=>{const parsed=parseSearch(search.value);if(item.selected)tagFilters.delete(item.key);else{tagFilters.add(item.key);search.value=parsed.tagMode?parsed.text:''}refreshSearch()},onRemove:key=>{tagFilters.delete(key);refreshSearch()},onNote:id=>{const rec=currentList().find(x=>x.id===id);if(rec)openRecord(rec)},onClear:()=>{search.value='';tagFilters.clear();refreshSearch()}});
function refreshSearch(){clearTimeout(sidebarTimer);limit=80;facetCache=null;renderSidebar()}
function facets(record){return view==='registry'?[...record.categoryIds.map(id=>byCategory(id)?.name).filter(Boolean),...record.tags]:[record.mode==='migration'?'Migration':'Scaffold',...record.groups.filter(g=>g.entries.length).map(g=>g.name),...record.groups.flatMap(g=>g.entries.map(e=>e.snapshot.name))]}
function keysOf(record){return new Set(facets(record).map(tagKey))}
function facetMatches(record){const keys=keysOf(record);return [...tagFilters].every(k=>keys.has(k))}
function facetCatalog(){
 const key=JSON.stringify([ws.revision,view,archived,[...tagFilters]]);if(facetCache?.key===key)return facetCache;
 const all=new Map(),entries=new Map();
 for(const record of currentList().filter(x=>x.archived===archived)){const match=facetMatches(record);for(const label of [...new Map(facets(record).map(t=>[tagKey(t),t])).values()]){const k=tagKey(label);all.set(k,label);if(match){const entry=entries.get(k);if(entry)entry.count++;else entries.set(k,{key:k,label,count:1})}}}
 for(const k of tagFilters)if(!entries.has(k))entries.set(k,{key:k,label:all.get(k)??k,count:0});
 return facetCache={key,all,index:new TagSearchIndex([...entries.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label)))};
}
function syncSearch(matches=[],pending=false){
 const parsed=parseSearch(search.value),catalog=facetCatalog(),singular=view==='registry'?'technology':'blueprint',plural=view==='registry'?'technologies':'blueprints';
 const results=catalog.index.search(parsed.tagMode?parsed.tagQuery:parsed.text);
 searchUI.setState({selected:[...tagFilters].map(key=>({key,label:catalog.all.get(key)??key})),tags:results.slice(0,12).map(({item,ranges})=>({type:'tag',...item,ranges,selected:tagFilters.has(item.key),meta:item.count+' '+(item.count===1?singular:plural)})),notes:parsed.text&&!parsed.tagMode&&!pending?matches.slice(0,3).map(({item,hit})=>({type:'note',key:item.id,label:recordTitle(item),ranges:ranges(recordTitle(item),parsed.text,hit)})):[],tagMode:parsed.tagMode,pending,singular,plural,facetHeading:view==='registry'?'Classifications & tags':'Stack filters',resultHeading:view==='registry'?'Technologies':'Blueprints',facetHint:view==='registry'?'classifications and tags':'stack filters'});
 return {parsed,results};
}
const queue=new Map();
try{worker=new Worker(BASE+'/search.js');worker.onmessage=e=>{const d=e.data,p=queue.get(d.id);if(!p)return;queue.delete(d.id);if(d.error){fallbackToLocal();p(resolveLocal(p.query))}else p(d.results)};worker.onerror=fallbackToLocal}catch{fallback=new StackSearchIndex()}
function resolveLocal(q){return fallback.search(q)}
function fallbackToLocal(){worker?.terminate();worker=null;fallback=new StackSearchIndex(indexRecords);for(const [id,p] of queue){queue.delete(id);p(resolveLocal(p.query))}}
function indexWorkspace(){
 indexRecords=[...ws.technologies.map(t=>({id:'t:'+t.id,title:t.name,description:t.purpose,tags:[...t.tags,...t.categoryIds.map(id=>ws.categories.find(c=>c.id===id)?.name||'')],content:[t.experience,t.useWhen,t.avoidWhen,t.version,t.licenseCost].join(' '),links:t.links})),...ws.blueprints.map(b=>({id:'b:'+b.id,title:b.title,description:b.goal,tags:[b.mode,...b.groups.map(g=>g.name)],content:[b.constraints,b.currentStack,b.migrationPlan,...b.groups.flatMap(g=>g.entries.map(e=>e.snapshot.name+' '+e.rationale+' '+e.instructions))].join(' '),links:b.groups.flatMap(g=>g.entries.flatMap(e=>e.snapshot.links))}))];
 if(worker)worker.postMessage({type:'set',items:indexRecords});else fallback.set(indexRecords);
}
function queryIndex(query){if(!query)return Promise.resolve(null);if(!worker)return Promise.resolve(resolveLocal(query));return new Promise(resolve=>{const id=++sequence;resolve.query=query;queue.set(id,resolve);worker.postMessage({type:'search',id,query})})}
function status(text='',error=false){for(const id of ['status','registry-status','tech-status']){const node=$(id);node.replaceChildren(document.createTextNode(text));node.dataset.error=String(error);if(error&&/changed elsewhere/i.test(text)){const b=make('button','','Reload workspace');b.onclick=()=>ask('Reload workspace?','Unsaved changes will be discarded.',async()=>{if($('registry-panel').open)closeTechDrawer(true);draft=null;dirty=false;await load()});node.append(b)}}}
function currentList(){return view==='blueprints'?ws.blueprints:ws.technologies}
function recordTitle(record){return view==='blueprints'?record.title:record.name}
function byCategory(id){return ws.categories.find(c=>c.id===id)}
function activeCategories(){return ws.categories.filter(c=>!c.archived).sort((a,b)=>a.order-b.order)}
function eligible(list){return list.filter(x=>x.archived===archived&&facetMatches(x))}
function updateSave(){
 $('save-state').textContent=saving?'Saving…':dirty?'Unsaved changes':draft&&ws.blueprints.some(b=>b.id===draft.id)?'Saved':'Draft';
 $('save-blueprint').disabled=saving||!draft||draft.archived||!draft.title?.trim()||!dirty;
 $('save-tech').disabled=saving||!draft||draft.archived||!draft.name?.trim()||!dirty;
 for(const id of ['edit-project','global-picker','add-group'])$(id).disabled=saving||!!draft?.archived;
 for(const id of ['delete-tech','delete-blueprint','archive-tech','archive-blueprint','close-tech','cancel-tech'])$(id).disabled=saving;$('new-item').disabled=!loaded||saving;$('empty-registry').disabled=!loaded||saving;$('empty-blueprint').disabled=!loaded||saving;$('backup').disabled=!loaded||saving;
}
function setDirty(){dirty=true;updateSave()}
function discardIfNeeded(){return !saving&&(!dirty||window.confirm('Discard unsaved changes?'))}
function mobile(mode){root.dataset.mobile=mode}
function setView(next,{force=false}={}){
 if(next!==view){if(!force&&!discardIfNeeded())return;view=next;draft=null;dirty=false;archived=false;tagFilters.clear();facetCache=null;searchUI.close();search.value='';limit=80;mobile('list')}
 root.dataset.view=view;$('tab-registry').setAttribute('aria-pressed',String(view==='registry'));$('tab-blueprints').setAttribute('aria-pressed',String(view==='blueprints'));$('sidebar-title').textContent=view==='blueprints'?'Blueprints':'Registry';$('new-item').textContent=view==='blueprints'?'＋ New blueprint':'＋ Add technology';search.placeholder=view==='blueprints'?'Search blueprints, technologies or filters':'Search technologies, classifications or tags';search.labels[0].textContent=search.placeholder;$('registry-categories').hidden=view!=='registry';$('registry-intro').textContent=view==='registry'?'Explore your research and build with the right technology.':'Browse reusable project stacks, ready for your next idea.';$('toggle-archived').setAttribute('aria-pressed',String(archived));renderCategoryFilter();renderSidebar();renderMain();
}
function renderCategoryFilter(){facetCache=null}
function rankTitle(query,title){const a=query.toLowerCase(),b=title.toLowerCase();return a===b?0:b.includes(a)?1:2}
function highlight(el,text,ranges=[]){const combined=[];for(const [a,b] of ranges.sort((x,y)=>x[0]-y[0])){if(a<0||b>=text.length)continue;const last=combined.at(-1);if(last&&a<=last[1]+1)last[1]=Math.max(last[1],b);else combined.push([a,b])}let pos=0;for(const [a,b] of combined){el.append(document.createTextNode(text.slice(pos,a)),make('mark','',text.slice(a,b+1)));pos=b+1}el.append(document.createTextNode(text.slice(pos)))}
function ranges(text,query,hit){const a=text.toLowerCase().indexOf(query.toLowerCase());return query&&a>=0?[[a,a+query.length-1]]:hit?.matches?.find(m=>m.key==='title')?.indices??[]}
async function renderSidebar(){
 const seq=++sidebarSeq,mode=view,{parsed,results}=syncSearch([],true),query=parsed.text;
 let items=eligible(currentList()).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||recordTitle(a).localeCompare(recordTitle(b))),hits=null;
 if(parsed.tagMode&&parsed.tagQuery){const match=new Set(results.map(r=>r.item.key));items=items.filter(x=>[...keysOf(x)].some(k=>match.has(k)))}
 if(query){hits=await queryIndex(query);if(seq!==sidebarSeq||mode!==view)return;const map=new Map(hits.map(x=>[x.id,x]));items=items.filter(x=>map.has((view==='blueprints'?'b:':'t:')+x.id));items.sort((a,b)=>rankTitle(query,recordTitle(a))-rankTitle(query,recordTitle(b))||(map.get((view==='blueprints'?'b:':'t:')+a.id).score??0)-(map.get((view==='blueprints'?'b:':'t:')+b.id).score??0))}
 syncSearch(items.map(item=>({item,hit:hits?.find(x=>x.id===(view==='blueprints'?'b:':'t:')+item.id)})));
 const focused=document.activeElement?.dataset.recordId;
 sidebar.replaceChildren();for(const item of items.slice(0,limit)){
  const name=recordTitle(item),hit=hits?.find(x=>x.id===(view==='blueprints'?'b:':'t:')+item.id),title=make('strong');highlight(title,name,ranges(name,query,hit));
  const blueprint=view==='blueprints',collection=blueprint?'blueprints':'technologies';
  const card=make('article','soft-card registry-card'+(blueprint?' blueprint-card':''));const [tone,paths]=blueprint?['teal','<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M9 9v11m5-7h4m-4 3h4"/>']:categoryGlyph(item);card.dataset.tone=tone;
  const top=make('div','registry-card-top'),glyph=make('span','card-glyph');glyph.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';top.append(glyph);
  const actions=make('div','registry-card-actions');for(const [label,icon,fn,cls] of [[(item.archived?'View archived ':'Edit ')+name,'<path d="m14 5 5 5M4 20l4.7-1 12-12a1.6 1.6 0 0 0 0-2.2l-1.4-1.4a1.6 1.6 0 0 0-2.2 0l-12 12L4 20Z"/>',()=>openRecord(item),''],['Delete '+name,'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>',()=>deleteRecord(item,collection),'delete-action']]){const a=make('button',cls);a.type='button';a.title=label;a.setAttribute('aria-label',label);a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg>';a.onclick=fn;actions.append(a)}top.append(actions);card.append(top);
  const b=make('button','card-open');b.type='button';b.dataset.recordId=item.id;b.setAttribute('aria-label','Open '+(blueprint?'blueprint ':'technology ')+name);if(!blueprint)b.setAttribute('aria-haspopup','dialog');const sub=make('span','card-purpose',(blueprint?item.goal:item.purpose)||'No description yet.');const tags=make('span','card-tags'),labels=blueprint?[item.mode==='migration'?'Migration':'Scaffold',...item.groups.flatMap(g=>g.entries.map(e=>e.snapshot.name))]:facets(item);
  const uniqueLabels=[...new Map(labels.map(t=>[t.toLowerCase(),t])).values()],shown=uniqueLabels.slice(0,4);for(const t of shown)tags.append(make('span','badge',t));if(uniqueLabels.length>shown.length)tags.append(make('span','badge','+'+(uniqueLabels.length-shown.length)));const footer=make('span','card-footer');footer.append(make('span','',blueprint?item.groups.reduce((n,g)=>n+g.entries.length,0)+' technologies':item.version?'Version '+item.version:''),make('span','',item.archived?'Archived':blueprint?new Date(item.updatedAt).toLocaleDateString('en-GB',{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:'Asia/Dubai'}):item.links.length?item.links.length+' '+(item.links.length===1?'link':'links'):''));b.append(title,sub,tags,footer);b.onclick=()=>openRecord(item);card.append(b);sidebar.append(card)

 }
 if(focused)[...sidebar.querySelectorAll('[data-record-id]')].find(x=>x.dataset.recordId===focused)?.focus({preventScroll:true});
 if(!items.length)sidebar.append(make('p','muted',failed?'Could not load workspace.':(query||tagFilters.size||parsed.tagQuery)?'No matching results.':archived?'No archived items.':view==='blueprints'?'No blueprints yet.':'No technologies yet.'));
 $('result-count').textContent=loaded?items.length+' '+(view==='blueprints'?(items.length===1?'blueprint':'blueprints'):(items.length===1?'technology':'technologies')):'Loading…';$('show-more').hidden=items.length<=limit;sidebar.setAttribute('aria-busy',String(!loaded&&!failed));
}
function openRecord(record){if(!discardIfNeeded())return;searchUI.close();draft=clone(record);dirty=false;status();if(view==='registry'){renderMain();showDialog('registry-panel');$('tech-name').focus({preventScroll:true});return}mobile('detail');renderMain();renderSidebar();$('mobile-back').focus({preventScroll:true});window.scrollTo(0,0)}
function closeTechDrawer(force=false){if(!force&&!discardIfNeeded())return false;const id=draft?.id;closeDialog('registry-panel');draft=null;dirty=false;renderMain();renderSidebar();requestAnimationFrame(()=>{const target=[...sidebar.querySelectorAll('[data-record-id]')].find(x=>x.dataset.recordId===id);(target||$('new-item')).focus({preventScroll:true})});return true}
function showNew(){
 if(!loaded||!discardIfNeeded())return;searchUI.close();
 draft=view==='blueprints'?freshBlueprint(ws.categories):freshTech(activeCategories().filter(c=>tagFilters.has(tagKey(c.name))).map(c=>c.id));dirty=view==='blueprints';status();renderMain();renderSidebar();if(view==='blueprints'){mobile('detail');openProject()}else{showDialog('registry-panel');$('tech-name').focus()}
}
function renderOutput(){const panel=$('output-pane');const visible=view==='blueprints'&&!!draft&&outputOpen;root.dataset.output=visible?'open':'closed';panel.hidden=!visible;$('toggle-output').setAttribute('aria-expanded',String(visible));if(draft&&view==='blueprints'){$('markdown-output').textContent=blueprintMarkdown({...draft,title:draft.title||'Untitled blueprint'});$('output-count').textContent=draft.groups.reduce((n,g)=>n+g.entries.length,0)+' selected'}}
function renderBoard(){
 if(!draft||view!=='blueprints')return;const board=$('board');board.replaceChildren();
 $('blueprint-title').textContent=draft.title||'New blueprint';$('project-goal').textContent=draft.goal||'Add project details, then choose technologies.';$('mode-badge').textContent=draft.mode==='migration'?'Migration':'Scaffold';$('archive-blueprint').textContent=draft.archived?'Restore':'Archive';$('archive-blueprint').hidden=!ws.blueprints.some(b=>b.id===draft.id);$('duplicate').hidden=!ws.blueprints.some(b=>b.id===draft.id);$('delete-blueprint').hidden=!ws.blueprints.some(b=>b.id===draft.id);for(const id of ['edit-project','global-picker','add-group'])$(id).disabled=draft.archived||saving;
 for(const g of draft.groups){
  const card=make('section','category-card');card.dataset.categoryId=g.categoryId;
  const header=make('div','category-head'),copy=make('div','category-head-copy'),title=make('h3','',g.name),description=make('p','',g.description),choose=make('button','','＋ Choose');choose.setAttribute('aria-label','Choose technologies for '+g.name);choose.disabled=draft.archived;choose.onclick=()=>openPicker(g.categoryId);copy.append(title,description);header.append(copy,choose);card.append(header);
  const rows=make('div','category-entries');
  if(!g.entries.length){const empty=make('button','empty-category','＋ Add technology');empty.disabled=draft.archived;empty.setAttribute('aria-label','Add technology to '+g.name);empty.onclick=()=>openPicker(g.categoryId);rows.append(empty)}
  for(const e of g.entries){
   const row=make('div','tech-entry'),detail=make('button','entry-details');detail.setAttribute('aria-label','Edit selection '+e.snapshot.name+' in '+g.name);detail.disabled=draft.archived;detail.onclick=()=>openSelection(g,e);detail.append(make('strong','',e.snapshot.name),make('span','badge',e.version||e.snapshot.version||'No version'));
   const tech=ws.technologies.find(t=>t.id===e.snapshot.technologyId);const changed=tech&&tech.updatedAt!==e.snapshot.capturedAt;const info=[e.rationale,changed?'Registry updated':null,tech?.archived?'Archived in registry':!tech?'Deleted from registry · saved snapshot':null].filter(Boolean).join(' · ');if(info)detail.append(make('small','',info));const remove=make('button','remove-entry','×');remove.setAttribute('aria-label','Remove '+e.snapshot.name+' from '+g.name);remove.disabled=draft.archived;remove.onclick=()=>{g.entries=g.entries.filter(x=>x.id!==e.id);setDirty();renderBoard()};row.append(detail,remove);rows.append(row)
  }
  card.append(rows);if(!g.entries.length&&!draft.archived){const foot=make('div','category-foot'),removeGroup=make('button','remove-group','Remove category');removeGroup.setAttribute('aria-label','Remove empty '+g.name+' classification');removeGroup.onclick=()=>{draft.groups=draft.groups.filter(x=>x.categoryId!==g.categoryId);setDirty();renderBoard()};foot.append(removeGroup);card.append(foot)}board.append(card);
 }
 $('board-empty').hidden=draft.groups.length>0;updateSave();renderOutput();
}
function renderMain(){
 if(view==='blueprints'&&!draft)mobile('list');
 $('empty').hidden=!!draft;$('retry').hidden=!failed;$('blueprint-panel').hidden=!draft||view!=='blueprints';$('registry-retry').hidden=!failed;
 if(draft&&view==='blueprints')renderBoard();
 if(draft&&view==='registry')fillTechForm();
 renderOutput();updateSave();
}
function showDialog(id){const d=$(id);if(!d.open)d.showModal()}
function closeDialog(id){const d=$(id);if(d.open)d.close()}
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>closeDialog(b.dataset.close);
function openProject(){if(!draft)return;$('project-title').value=draft.title;$('project-mode').value=draft.mode;$('project-goal-input').value=draft.goal;$('project-constraints').value=draft.constraints;$('current-stack').value=draft.currentStack;$('migration-plan').value=draft.migrationPlan;$('migration-fields').hidden=draft.mode!=='migration';showDialog('project-dialog')}
$('project-mode').onchange=()=>{$('migration-fields').hidden=$('project-mode').value!=='migration'};
$('project-form').onsubmit=e=>{e.preventDefault();if(!draft)return;Object.assign(draft,{title:$('project-title').value.trim(),mode:$('project-mode').value,goal:$('project-goal-input').value,constraints:$('project-constraints').value,currentStack:$('current-stack').value,migrationPlan:$('migration-plan').value});setDirty();closeDialog('project-dialog');renderBoard()};
function techCategories(){const root=$('tech-classifications'),checked=new Set(draft?.categoryIds??[]);root.replaceChildren();for(const c of ws.categories.filter(c=>!c.archived||checked.has(c.id)).sort((a,b)=>a.order-b.order)){const label=make('label'),input=make('input');input.type='checkbox';input.value=c.id;input.checked=checked.has(c.id);input.disabled=!!draft?.archived;label.append(input,document.createTextNode(c.name+(c.archived?' (archived)':'')));root.append(label)}}
const techFields={name:'tech-name',purpose:'tech-purpose',version:'tech-version',licenseCost:'tech-cost',useWhen:'tech-use',avoidWhen:'tech-avoid',experience:'tech-experience'};
function fillTechForm(){
 $('tech-title').textContent=draft.name||'New technology';for(const [key,id] of Object.entries(techFields))$(id).value=draft[key]??'';$('tech-tags').value=draft.tags.join(', ');techCategories();$('reference-fields').replaceChildren();for(const link of draft.links)addReference(link,false);$('archive-tech').textContent=draft.archived?'Restore':'Archive';$('archive-tech').hidden=!ws.technologies.some(t=>t.id===draft.id);$('delete-tech').hidden=$('archive-tech').hidden;$('save-tech').hidden=draft.archived;
 for(const input of $('tech-editor').querySelectorAll('input,textarea,button'))if(input.id!=='cancel-tech')input.disabled=!!draft.archived;
}
function collectTech(){if(!draft||view!=='registry')return;for(const [key,id] of Object.entries(techFields))draft[key]=$(id).value;draft.tags=$('tech-tags').value.split(',').map(x=>x.trim()).filter(Boolean);draft.categoryIds=[...$('tech-classifications').querySelectorAll('input:checked')].map(x=>x.value);draft.links=[...$('reference-fields').children].map(r=>({label:r.children[0].value,url:r.children[1].value})).filter(x=>x.label||x.url);updateSave()}
function addReference(link={label:'',url:''},focus=true){const root=$('reference-fields');if(root.children.length>=20){status('Maximum 20 reference links.',true);return}const row=make('div','link-row'),label=make('input'),url=make('input'),remove=make('button','','×');label.placeholder='Link label';label.setAttribute('aria-label','Link label');label.value=link.label;label.maxLength=160;url.type='url';url.placeholder='https://…';url.setAttribute('aria-label','Link URL');url.value=link.url;url.maxLength=2048;remove.type='button';remove.setAttribute('aria-label','Remove reference');remove.onclick=()=>{row.remove();setDirty();collectTech()};row.append(label,url,remove);root.append(row);if(focus){setDirty();label.focus()}}
function openPicker(catId=''){
 if(!draft||draft.archived)return;pickerSelections=new Map();const categorySelect=$('picker-category');const available=activeCategories();const archivedCategory=catId&&byCategory(catId)?.archived?byCategory(catId):null;if(archivedCategory)available.push(archivedCategory);categorySelect.replaceChildren(...available.map(c=>new Option(c.name+(c.archived?' (archived)':''),c.id)));categorySelect.value=catId||activeCategories()[0]?.id||'';categorySelect.disabled=!!catId;pickerGroup=categorySelect.value;
 if(!pickerGroup){status('Add a classification first.',true);return}
 $('picker-heading').textContent=catId?'Choose technologies for '+(byCategory(catId)?.name||draft.groups.find(g=>g.categoryId===catId)?.name):'Find technologies';$('picker-search').value='';renderPicker();showDialog('picker-dialog');$('picker-search').focus();
}
function staged(id){if(!pickerSelections.has(id))pickerSelections.set(id,new Set(draft.groups.find(g=>g.categoryId===id)?.entries.map(e=>e.snapshot.technologyId)??[]));return pickerSelections.get(id)}
async function renderPicker(){
 const seq=++pickerSeq,query=$('picker-search').value.trim(),id=$('picker-category').value,selected=staged(id);let items=ws.technologies.filter(t=>t.categoryIds.includes(id)&&(!t.archived||selected.has(t.id)));for(const eid of selected){const t=ws.technologies.find(t=>t.id===eid),snap=draft.groups.find(g=>g.categoryId===id)?.entries.find(e=>e.snapshot.technologyId===eid)?.snapshot;if(t&&!items.some(x=>x.id===eid))items.push(t);else if(!t&&snap)items.push({...snap,id:eid,archived:true,deleted:true})}let matches=null;
 if(query){matches=await queryIndex(query);if(seq!==pickerSeq)return;const rank=new Map(matches.map((x,i)=>[x.id,i]));items=items.filter(t=>rank.has('t:'+t.id)||(t.deleted&&t.name.toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>rankTitle(query,a.name)-rankTitle(query,b.name)||(rank.get('t:'+a.id)??9999)-(rank.get('t:'+b.id)??9999))}else items.sort((a,b)=>Number(selected.has(b.id))-Number(selected.has(a.id))||a.name.localeCompare(b.name));
 const list=$('picker-results');list.replaceChildren();for(const t of items.slice(0,100)){
  const row=make('label','picker-line'),c=make('input');c.type='checkbox';c.checked=selected.has(t.id);c.disabled=t.archived&&!c.checked;c.setAttribute('aria-label','Select '+t.name);const detail=make('span'),title=make('strong');highlight(title,t.name,ranges(t.name,query,matches?.find(x=>x.id==='t:'+t.id)));const meta=make('small','',[(t.purpose||'Technology'),t.version,t.deleted?'Deleted from registry · saved snapshot':t.archived?'Archived':null].filter(Boolean).join(' · '));detail.append(title,meta);c.onchange=()=>{c.checked?selected.add(t.id):selected.delete(t.id);$('picker-status').textContent=selected.size+' selected · '+items.length+' results'};row.append(c,detail);list.append(row)
 }if(!items.length)list.append(make('p','muted',query?'No matching technologies.':'No technologies in this classification. Add them to your Registry first.'));
 $('picker-status').textContent=selected.size+' selected · '+items.length+' results'+(items.length>100?' (refine your search)':'');
}
$('picker-category').onchange=()=>{pickerGroup=$('picker-category').value;renderPicker()};let pickerTimer;$('picker-search').oninput=()=>{clearTimeout(pickerTimer);pickerTimer=setTimeout(renderPicker,65)};
$('apply-picker').onclick=()=>{for(const [categoryId,ids] of pickerSelections){let g=draft.groups.find(g=>g.categoryId===categoryId);if(!g){if(!ids.size)continue;const c=byCategory(categoryId);if(!c)continue;g=groupFromCategory(c);draft.groups.push(g)}g.entries=g.entries.filter(e=>ids.has(e.snapshot.technologyId));for(const id of ids)if(!g.entries.some(e=>e.snapshot.technologyId===id)){const t=ws.technologies.find(t=>t.id===id&&!t.archived);if(t)g.entries.push(pickTechnology(t))}}setDirty();closeDialog('picker-dialog');renderBoard()};
function openGroup(){const list=$('group-options');list.replaceChildren();for(const c of activeCategories().filter(c=>!draft.groups.some(g=>g.categoryId===c.id))){const b=make('button','picker-line','＋ '+c.name);b.onclick=()=>{draft.groups.push(groupFromCategory(c));setDirty();closeDialog('group-dialog');renderBoard()};list.append(b)}if(!list.children.length)list.append(make('p','muted','All active classifications are already on this board.'));showDialog('group-dialog')}
function openSelection(g,e){selectionEdit={groupId:g.categoryId,value:clone(e)};$('selection-heading').textContent=e.snapshot.name;$('selection-summary').textContent=e.snapshot.purpose||'Registry snapshot';$('selection-version').value=e.version;$('selection-rationale').value=e.rationale;$('selection-instructions').value=e.instructions;const t=ws.technologies.find(t=>t.id===e.snapshot.technologyId);$('refresh-snapshot').disabled=!t||t.updatedAt===e.snapshot.capturedAt;$('refresh-snapshot').textContent=!t?'Registry record deleted — saved snapshot retained':t.updatedAt!==e.snapshot.capturedAt?'Refresh updated registry details':'Registry snapshot is current';showDialog('selection-dialog')}
$('refresh-snapshot').onclick=()=>{const t=ws.technologies.find(t=>t.id===selectionEdit?.value.snapshot.technologyId);if(!t)return;selectionEdit.value.snapshot=snapshot(t);$('selection-heading').textContent=t.name;$('selection-summary').textContent=t.purpose||'Updated registry snapshot';$('refresh-snapshot').disabled=true;$('refresh-snapshot').textContent='Snapshot refreshed (save to apply)'};
$('selection-form').onsubmit=e=>{e.preventDefault();if(!selectionEdit||!draft)return;const g=draft.groups.find(g=>g.categoryId===selectionEdit.groupId),i=g?.entries.findIndex(x=>x.id===selectionEdit.value.id);if(i===undefined||i<0)return;g.entries[i]={...selectionEdit.value,version:$('selection-version').value,rationale:$('selection-rationale').value,instructions:$('selection-instructions').value};setDirty();closeDialog('selection-dialog');renderBoard()};
function ask(title,message,fn,{danger=false,label='Confirm'}={}){$('confirm-title').textContent=title;$('confirm-message').textContent=message;$('confirm-action').dataset.danger=String(danger);$('confirm-action').textContent=label;confirmHandler=fn;showDialog('confirm-dialog');$('confirm-cancel').focus()}
$('confirm-cancel').onclick=()=>{confirmHandler=null;closeDialog('confirm-dialog')};$('confirm-action').onclick=()=>{const fn=confirmHandler;confirmHandler=null;closeDialog('confirm-dialog');fn?.()};
async function api(command){const res=await fetch(API,{method:command?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:command?{'Content-Type':'application/json'}:{},body:command?JSON.stringify({...command,expectedRevision:ws.revision}):undefined});let data;try{data=await res.json()}catch{throw Error('Unable to load workspace. Sign in again if your session expired.')}if(!res.ok)throw Error(data.error||'Workspace unavailable');return data}
async function mutate(command,{after,quiet=false}={}){
 if(saving)return false;saving=true;updateSave();if(!quiet)status('Saving…');if($('categories-dialog').open)$('category-status').textContent='Saving…';
 try{ws=await api(command);indexWorkspace();if(after)after();renderCategoryFilter();renderSidebar();if(view==='blueprints'&&draft)renderBoard();renderOutput();if(!quiet)status('Saved');if($('categories-dialog').open)$('category-status').textContent='Saved';return true}catch(error){status(error.message,true);if($('categories-dialog').open)$('category-status').textContent=error.message;return false}finally{saving=false;updateSave()}
}
async function saveRecord(){
 if(!draft||saving)return;if(view==='registry')collectTech();
 const collection=view==='blueprints'?'blueprints':'technologies',id=draft.id;
 await mutate({action:'put',collection,record:draft},{after:()=>{draft=clone(ws[collection].find(x=>x.id===id));dirty=false;if(view==='registry')closeTechDrawer(true);else renderMain()}});
}
function archiveRecord(){
 if(!draft||!ws[view==='blueprints'?'blueprints':'technologies'].some(x=>x.id===draft.id))return;
 if(dirty&&!discardIfNeeded())return;const collection=view==='blueprints'?'blueprints':'technologies',id=draft.id,restore=draft.archived,name=recordTitle(draft);
 const run=()=>mutate({action:'archive',collection,id,archived:!restore},{after:()=>{draft=clone(ws[collection].find(x=>x.id===id));dirty=false;archived=!restore;$('toggle-archived').setAttribute('aria-pressed',String(archived));if(view==='registry')closeTechDrawer(true);else renderMain()}});
 if(restore)run();else ask('Archive '+name+'?','You can restore it later. Existing saved blueprint snapshots will remain unchanged.',run)
}
function deleteRecord(record,collection){
 if(!record||saving||!ws[collection]?.some(x=>x.id===record.id))return;
 const technology=collection==='technologies',name=technology?record.name:record.title;const references=technology?ws.blueprints.filter(b=>b.groups.some(g=>g.entries.some(e=>e.snapshot.technologyId===record.id))).length:0;
 const message=technology?'This permanently removes the technology from your registry. '+(references?references+' saved '+(references===1?'blueprint retains its':'blueprints retain their')+' exact snapshot; it cannot be refreshed from the deleted registry record.':'No saved blueprints reference this technology.'):'This permanently deletes the blueprint and its selections. Your technology registry and all other blueprints remain unchanged.';
 ask('Delete '+name+' permanently?',message+(draft?.id===record.id&&dirty?' Unsaved changes to this record will be discarded.':''),()=>mutate({action:'delete',collection,id:record.id,confirmed:true},{after:()=>{if(draft?.id===record.id){if(technology)closeTechDrawer(true);else{draft=null;dirty=false;mobile('list');renderMain()}}}}),{danger:true,label:'Delete permanently'});
}

function renderCategories(){
 const root=$('category-list');root.replaceChildren();const items=[...ws.categories].sort((a,b)=>a.order-b.order);
 for(const [index,c] of items.entries()){
  const row=make('div','category-line'),edit=make('button','category-edit',c.name);edit.setAttribute('aria-label','Edit classification '+c.name);edit.append(make('small','',c.archived?'Archived':c.description||'Classification'));edit.onclick=()=>{editingCategory=clone(c);$('category-name').value=c.name;$('category-description').value=c.description;$('save-category').textContent='Save classification'};
  const up=make('button','','↑'),down=make('button','','↓'),archive=make('button','',c.archived?'Restore':'Archive');up.setAttribute('aria-label','Move '+c.name+' up');down.setAttribute('aria-label','Move '+c.name+' down');up.disabled=index===0;down.disabled=index===items.length-1;
  const reorder=direction=>{const ids=items.map(c=>c.id);[ids[index],ids[index+direction]]=[ids[index+direction],ids[index]];mutate({action:'reorder',ids},{after:renderCategories})};
  up.onclick=()=>reorder(-1);down.onclick=()=>reorder(1);archive.onclick=()=>mutate({action:'archive',collection:'categories',id:c.id,archived:!c.archived},{after:()=>{renderCategories();if(draft&&view==='registry')techCategories()}});
  row.append(edit,up,down,archive);root.append(row)
 }
}
function resetCategory(){editingCategory=null;$('category-name').value='';$('category-description').value='';$('save-category').textContent='Add category'}
function manageCategories(){$('category-status').textContent='';resetCategory();renderCategories();showDialog('categories-dialog')}
$('category-form').onsubmit=e=>{e.preventDefault();const c=editingCategory??freshCategory(Math.max(-1,...ws.categories.map(c=>c.order))+1);c.name=$('category-name').value.trim();c.description=$('category-description').value;mutate({action:'put',collection:'categories',record:c},{after:()=>{resetCategory();renderCategories();if(draft&&view==='registry')techCategories()}})};
$('reset-category').onclick=resetCategory;$('manage-categories').onclick=manageCategories;$('group-manage').onclick=()=>{closeDialog('group-dialog');manageCategories()};
function download(text,name,type){const url=URL.createObjectURL(new Blob([text],{type})),a=make('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Export ready')}
async function copy(text){try{await navigator.clipboard.writeText(text)}catch{const area=make('textarea');area.value=text;document.body.append(area);area.select();const ok=document.execCommand('copy');area.remove();if(!ok)throw Error('Copy unavailable; download Markdown instead.')}status('Copied Markdown')}
$('copy-markdown').onclick=()=>copy(blueprintMarkdown(draft)).catch(e=>status(e.message,true));$('download-markdown').onclick=()=>download(blueprintMarkdown(draft),(draft.title||'blueprint').normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').toLowerCase()+'.md','text/markdown;charset=utf-8');
$('toggle-output').onclick=()=>{outputOpen=!outputOpen;renderOutput();if(outputOpen&&innerWidth<=1080)$('output-pane').scrollIntoView({block:'start'})};$('close-output').onclick=()=>{outputOpen=false;renderOutput();$('toggle-output').focus({preventScroll:true})};
$('backup').onclick=()=>showDialog('backup-dialog');$('export-json').onclick=()=>{download(JSON.stringify(exportWorkspace(ws),null,2),'tech-stack-backup.json','application/json');closeDialog('backup-dialog')};$('import-json').onclick=()=>$('import-file').click();
$('import-file').onchange=async()=>{const file=$('import-file').files[0];$('import-file').value='';if(!file)return;try{if(file.size>2000000)throw Error('Backup is too large; migrate with the repository adapter.');const backup=JSON.parse(await file.text()),incoming=validateBackup(backup);closeDialog('backup-dialog');ask('Import backup?','Import '+incoming.technologies.length+' technologies and '+incoming.blueprints.length+' blueprints. Existing IDs remain unchanged.',()=>mutate({action:'import',backup},{after:renderMain}))}catch(e){closeDialog('backup-dialog');status(e.message,true)}};
$('new-item').onclick=showNew;$('empty-registry').onclick=()=>{setView('registry');showNew()};$('empty-blueprint').onclick=()=>{setView('blueprints');showNew()};
$('edit-project').onclick=openProject;$('duplicate').onclick=()=>{if(!draft||!discardIfNeeded())return;draft=duplicateBlueprint(draft);dirty=true;renderMain();renderSidebar();openProject()};$('archive-blueprint').onclick=archiveRecord;$('delete-blueprint').onclick=()=>deleteRecord(draft,'blueprints');$('save-blueprint').onclick=saveRecord;$('global-picker').onclick=()=>openPicker();$('add-group').onclick=openGroup;
$('tech-editor').oninput=()=>{setDirty();collectTech()};$('tech-editor').onsubmit=e=>{e.preventDefault();saveRecord()};$('archive-tech').onclick=archiveRecord;$('delete-tech').onclick=()=>deleteRecord(draft,'technologies');$('close-tech').onclick=()=>closeTechDrawer();$('registry-panel').addEventListener('cancel',e=>{e.preventDefault();closeTechDrawer()});$('add-reference').onclick=()=>addReference();$('cancel-tech').onclick=()=>closeTechDrawer();
$('tab-registry').onclick=()=>setView('registry');$('tab-blueprints').onclick=()=>setView('blueprints');$('mobile-back').onclick=()=>{if(!discardIfNeeded())return;const id=draft?.id;draft=null;dirty=false;mobile('list');renderMain();renderSidebar();requestAnimationFrame(()=>{const target=[...sidebar.querySelectorAll('[data-record-id]')].find(x=>x.dataset.recordId===id);(target||search).focus({preventScroll:true})})};$('toggle-archived').onclick=()=>{archived=!archived;$('toggle-archived').setAttribute('aria-pressed',String(archived));renderSidebar()};$('show-more').onclick=()=>{limit+=80;renderSidebar()};
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(view==='blueprints'&&draft&&!draft.archived&&!document.querySelector('dialog[open]'))openPicker();else if(!document.querySelector('dialog[open]')){if(view==='blueprints'&&draft){$('mobile-back').click();if(draft)return}search.focus();searchUI.show()}}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
async function load(){loaded=false;failed=false;status('Loading workspace…');try{ws=await api();loaded=true;indexWorkspace();status();setView(view,{force:true})}catch(error){failed=true;status(error.message,true);renderMain();renderSidebar()}}
$('retry').onclick=load;$('registry-retry').onclick=load;load();
