import {StackSearchIndex} from './search-index.mjs';
import {emptyWorkspace,freshTech,freshCategory,freshBlueprint,groupFromCategory,pickTechnology,duplicateBlueprint,blueprintMarkdown,exportWorkspace,validateBackup,urlOk,snapshot} from './model.mjs';
const BASE='/tools/tech-stack',API=BASE+'/api', $=id=>document.getElementById(id), make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e},clone=x=>structuredClone(x);
const root=$('workspace'),sidebar=$('item-list'),search=$('sidebar-search');
let ws=emptyWorkspace(),view='blueprints',draft=null,dirty=false,saving=false,loaded=false,failed=false,archived=false,outputOpen=innerWidth>1080,limit=80,categoryFilter='',editingCategory=null,selectionEdit=null,pickerSelections=new Map(),pickerGroup='',confirmHandler=null,sidebarSeq=0,pickerSeq=0,indexRecords=[],worker=null,fallback=null,sequence=0;
const queue=new Map();
try{worker=new Worker(BASE+'/search.js');worker.onmessage=e=>{const d=e.data,p=queue.get(d.id);if(!p)return;queue.delete(d.id);if(d.error){fallbackToLocal();p(resolveLocal(p.query))}else p(d.results)};worker.onerror=fallbackToLocal}catch{fallback=new StackSearchIndex()}
function resolveLocal(q){return fallback.search(q)}
function fallbackToLocal(){worker?.terminate();worker=null;fallback=new StackSearchIndex(indexRecords);for(const [id,p] of queue){queue.delete(id);p(resolveLocal(p.query))}}
function indexWorkspace(){
 indexRecords=[...ws.technologies.map(t=>({id:'t:'+t.id,title:t.name,description:t.purpose,tags:[...t.tags,...t.categoryIds.map(id=>ws.categories.find(c=>c.id===id)?.name||'')],content:[t.experience,t.useWhen,t.avoidWhen,t.version,t.licenseCost].join(' '),links:t.links})),...ws.blueprints.map(b=>({id:'b:'+b.id,title:b.title,description:b.goal,tags:[b.mode,...b.groups.map(g=>g.name)],content:[b.constraints,b.currentStack,b.migrationPlan,...b.groups.flatMap(g=>g.entries.map(e=>e.snapshot.name+' '+e.rationale+' '+e.instructions))].join(' '),links:b.groups.flatMap(g=>g.entries.flatMap(e=>e.snapshot.links))}))];
 if(worker)worker.postMessage({type:'set',items:indexRecords});else fallback.set(indexRecords);
}
function queryIndex(query){if(!query)return Promise.resolve(null);if(!worker)return Promise.resolve(resolveLocal(query));return new Promise(resolve=>{const id=++sequence;resolve.query=query;queue.set(id,resolve);worker.postMessage({type:'search',id,query})})}
function status(text='',error=false){const node=$('status');node.replaceChildren(document.createTextNode(text));node.dataset.error=String(error);if(error&&/changed elsewhere/i.test(text)){const b=make('button','','Reload workspace');b.onclick=()=>ask('Reload workspace?','Unsaved changes will be discarded.',async()=>{draft=null;dirty=false;await load()});node.append(b)}}
function currentList(){return view==='blueprints'?ws.blueprints:ws.technologies}
function recordTitle(record){return view==='blueprints'?record.title:record.name}
function byCategory(id){return ws.categories.find(c=>c.id===id)}
function activeCategories(){return ws.categories.filter(c=>!c.archived).sort((a,b)=>a.order-b.order)}
function eligible(list){return list.filter(x=>x.archived===archived&&(view==='blueprints'||!categoryFilter||x.categoryIds.includes(categoryFilter)))}
function updateSave(){
 $('save-state').textContent=saving?'Saving…':dirty?'Unsaved changes':draft&&ws.blueprints.some(b=>b.id===draft.id)?'Saved':'Draft';
 $('save-blueprint').disabled=saving||!draft||draft.archived||!draft.title?.trim()||!dirty;
 $('save-tech').disabled=saving||!draft||draft.archived||!draft.name?.trim()||!dirty;
 for(const id of ['edit-project','global-picker','add-group'])$(id).disabled=saving||!!draft?.archived;
 $('new-item').disabled=!loaded||saving;$('empty-registry').disabled=!loaded||saving;$('empty-blueprint').disabled=!loaded||saving;$('backup').disabled=!loaded||saving;
}
function setDirty(){dirty=true;updateSave()}
function discardIfNeeded(){return !saving&&(!dirty||window.confirm('Discard unsaved changes?'))}
function mobile(mode){root.dataset.mobile=mode}
function setView(next,{force=false}={}){
 if(next!==view){if(!force&&!discardIfNeeded())return;view=next;draft=null;dirty=false;archived=false;categoryFilter='';search.value='';limit=80;mobile('list')}
 root.dataset.view=view;$('tab-registry').setAttribute('aria-pressed',String(view==='registry'));$('tab-blueprints').setAttribute('aria-pressed',String(view==='blueprints'));$('sidebar-title').textContent=view==='blueprints'?'Blueprints':'Registry';$('new-item').textContent=view==='blueprints'?'＋ New blueprint':'＋ Add technology';search.placeholder=view==='blueprints'?'Search blueprints…':'Search technologies…';$('registry-categories').hidden=view!=='registry';$('toggle-archived').setAttribute('aria-pressed',String(archived));renderCategoryFilter();renderSidebar();renderMain();
}
function renderCategoryFilter(){const s=$('category-filter'),prior=categoryFilter;s.replaceChildren(new Option('All classifications',''));for(const c of activeCategories())s.append(new Option(c.name,c.id));s.value=prior;if(!s.value)categoryFilter=''}
function rankTitle(query,title){const a=query.toLowerCase(),b=title.toLowerCase();return a===b?0:b.includes(a)?1:2}
function highlight(el,text,ranges=[]){const combined=[];for(const [a,b] of ranges.sort((x,y)=>x[0]-y[0])){if(a<0||b>=text.length)continue;const last=combined.at(-1);if(last&&a<=last[1]+1)last[1]=Math.max(last[1],b);else combined.push([a,b])}let pos=0;for(const [a,b] of combined){el.append(document.createTextNode(text.slice(pos,a)),make('mark','',text.slice(a,b+1)));pos=b+1}el.append(document.createTextNode(text.slice(pos)))}
function ranges(text,query,hit){const a=text.toLowerCase().indexOf(query.toLowerCase());return query&&a>=0?[[a,a+query.length-1]]:hit?.matches?.find(m=>m.key==='title')?.indices??[]}
async function renderSidebar(){
 const seq=++sidebarSeq,query=search.value.trim(),mode=view;
 $('clear-sidebar-search').disabled=!query;
 let items=eligible(currentList()).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||recordTitle(a).localeCompare(recordTitle(b))),hits=null;
 if(query){$('result-count').textContent='Searching…';hits=await queryIndex(query);if(seq!==sidebarSeq||mode!==view)return;const map=new Map(hits.map(x=>[x.id,x]));items=items.filter(x=>map.has((view==='blueprints'?'b:':'t:')+x.id));items.sort((a,b)=>rankTitle(query,recordTitle(a))-rankTitle(query,recordTitle(b))||(map.get((view==='blueprints'?'b:':'t:')+a.id).score??0)-(map.get((view==='blueprints'?'b:':'t:')+b.id).score??0))}
 const focused=document.activeElement?.dataset.recordId;
 sidebar.replaceChildren();for(const item of items.slice(0,limit)){
  const b=make('button','item');b.dataset.recordId=item.id;b.setAttribute('aria-current',String(draft?.id===item.id));const title=make('strong'),name=recordTitle(item);highlight(title,name,ranges(name,query,hits?.find(x=>x.id===(view==='blueprints'?'b:':'t:')+item.id)));const sub=make('small','',view==='blueprints'?(item.mode==='migration'?'Migration':'Scaffold')+' · '+item.groups.reduce((n,g)=>n+g.entries.length,0)+' technologies':item.purpose||item.tags.join(' · ')||'Technology');b.append(title,sub);b.onclick=()=>openRecord(item);sidebar.append(b)
 }
 if(focused)[...sidebar.children].find(x=>x.dataset.recordId===focused)?.focus({preventScroll:true});
 if(!items.length)sidebar.append(make('p','muted',failed?'Could not load workspace.':query?'No matching results.':archived?'No archived items.':view==='blueprints'?'No blueprints yet.':'No technologies yet.'));
 $('result-count').textContent=loaded?items.length+' '+(view==='blueprints'?(items.length===1?'blueprint':'blueprints'):(items.length===1?'technology':'technologies')):'Loading…';$('show-more').hidden=items.length<=limit;sidebar.setAttribute('aria-busy',String(!loaded&&!failed));
}
function openRecord(record){if(!discardIfNeeded())return;draft=clone(record);dirty=false;mobile('detail');status();renderMain();renderSidebar();if(matchMedia('(max-width:760px)').matches)$('mobile-back').focus({preventScroll:true})}
function showNew(){
 if(!loaded||!discardIfNeeded())return;
 draft=view==='blueprints'?freshBlueprint(ws.categories):freshTech(categoryFilter?[categoryFilter]:[]);dirty=true;mobile('detail');renderMain();renderSidebar();if(view==='blueprints')openProject();else $('tech-name').focus();
}
function renderOutput(){const panel=$('output-pane');const visible=view==='blueprints'&&!!draft&&outputOpen;root.dataset.output=visible?'open':'closed';panel.hidden=!visible;$('toggle-output').setAttribute('aria-expanded',String(visible));if(draft&&view==='blueprints'){$('markdown-output').textContent=blueprintMarkdown({...draft,title:draft.title||'Untitled blueprint'});$('output-count').textContent=draft.groups.reduce((n,g)=>n+g.entries.length,0)+' selected'}}
function renderBoard(){
 if(!draft||view!=='blueprints')return;const board=$('board');board.replaceChildren();
 $('blueprint-title').textContent=draft.title||'New blueprint';$('project-goal').textContent=draft.goal||'Add project details, then choose technologies.';$('mode-badge').textContent=draft.mode==='migration'?'Migration':'Scaffold';$('archive-blueprint').textContent=draft.archived?'Restore':'Archive';$('archive-blueprint').hidden=!ws.blueprints.some(b=>b.id===draft.id);$('duplicate').hidden=!ws.blueprints.some(b=>b.id===draft.id);for(const id of ['edit-project','global-picker','add-group'])$(id).disabled=draft.archived||saving;
 for(const g of draft.groups){
  const card=make('section','category-card');card.dataset.categoryId=g.categoryId;
  const header=make('div','category-head'),copy=make('div','category-head-copy'),title=make('h3','',g.name),description=make('p','',g.description),choose=make('button','','＋ Choose');choose.setAttribute('aria-label','Choose technologies for '+g.name);choose.disabled=draft.archived;choose.onclick=()=>openPicker(g.categoryId);copy.append(title,description);header.append(copy,choose);card.append(header);
  const rows=make('div','category-entries');
  if(!g.entries.length){const empty=make('button','empty-category','＋ Add technology');empty.disabled=draft.archived;empty.setAttribute('aria-label','Add technology to '+g.name);empty.onclick=()=>openPicker(g.categoryId);rows.append(empty)}
  for(const e of g.entries){
   const row=make('div','tech-entry'),detail=make('button','entry-details');detail.setAttribute('aria-label','Edit selection '+e.snapshot.name+' in '+g.name);detail.disabled=draft.archived;detail.onclick=()=>openSelection(g,e);detail.append(make('strong','',e.snapshot.name),make('span','badge',e.version||e.snapshot.version||'No version'));
   const tech=ws.technologies.find(t=>t.id===e.snapshot.technologyId);const changed=tech&&tech.updatedAt!==e.snapshot.capturedAt;const info=[e.rationale,changed?'Registry updated':null,tech?.archived?'Archived in registry':null].filter(Boolean).join(' · ');if(info)detail.append(make('small','',info));const remove=make('button','remove-entry','×');remove.setAttribute('aria-label','Remove '+e.snapshot.name+' from '+g.name);remove.disabled=draft.archived;remove.onclick=()=>{g.entries=g.entries.filter(x=>x.id!==e.id);setDirty();renderBoard()};row.append(detail,remove);rows.append(row)
  }
  card.append(rows);if(!g.entries.length&&!draft.archived){const foot=make('div','category-foot'),removeGroup=make('button','remove-group','Remove category');removeGroup.setAttribute('aria-label','Remove empty '+g.name+' classification');removeGroup.onclick=()=>{draft.groups=draft.groups.filter(x=>x.categoryId!==g.categoryId);setDirty();renderBoard()};foot.append(removeGroup);card.append(foot)}board.append(card);
 }
 $('board-empty').hidden=draft.groups.length>0;updateSave();renderOutput();
}
function renderMain(){
 $('empty').hidden=!!draft;$('retry').hidden=!failed;$('blueprint-panel').hidden=!draft||view!=='blueprints';$('registry-panel').hidden=!draft||view!=='registry';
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
 $('tech-title').textContent=draft.name||'New technology';for(const [key,id] of Object.entries(techFields))$(id).value=draft[key]??'';$('tech-tags').value=draft.tags.join(', ');techCategories();$('reference-fields').replaceChildren();for(const link of draft.links)addReference(link,false);$('archive-tech').textContent=draft.archived?'Restore':'Archive';$('archive-tech').hidden=!ws.technologies.some(t=>t.id===draft.id);
 for(const input of $('tech-editor').querySelectorAll('input,textarea,button'))if(input.id!=='cancel-tech')input.disabled=!!draft.archived;
}
function collectTech(){if(!draft||view!=='registry')return;for(const [key,id] of Object.entries(techFields))draft[key]=$(id).value;draft.tags=$('tech-tags').value.split(',').map(x=>x.trim()).filter(Boolean);draft.categoryIds=[...$('tech-classifications').querySelectorAll('input:checked')].map(x=>x.value);draft.links=[...$('reference-fields').children].map(r=>({label:r.children[0].value,url:r.children[1].value})).filter(x=>x.label||x.url);updateSave()}
function addReference(link={label:'',url:''},focus=true){const root=$('reference-fields');if(root.children.length>=20){status('Maximum 20 reference links.',true);return}const row=make('div','link-row'),label=make('input'),url=make('input'),remove=make('button','','×');label.placeholder='Link label';label.setAttribute('aria-label','Link label');label.value=link.label;label.maxLength=160;url.type='url';url.placeholder='https://…';url.setAttribute('aria-label','Link URL');url.value=link.url;url.maxLength=2048;remove.type='button';remove.setAttribute('aria-label','Remove reference');remove.onclick=()=>{row.remove();setDirty();collectTech()};row.append(label,url,remove);root.append(row);if(focus){setDirty();label.focus()}}
function openPicker(catId=''){
 if(!draft||draft.archived)return;pickerSelections=new Map();const categorySelect=$('picker-category');categorySelect.replaceChildren(...activeCategories().map(c=>new Option(c.name,c.id)));categorySelect.value=catId||activeCategories()[0]?.id||'';categorySelect.disabled=!!catId;pickerGroup=categorySelect.value;
 if(!pickerGroup){status('Add a classification first.',true);return}
 $('picker-heading').textContent=catId?'Choose technologies for '+(byCategory(catId)?.name||draft.groups.find(g=>g.categoryId===catId)?.name):'Find technologies';$('picker-search').value='';renderPicker();showDialog('picker-dialog');$('picker-search').focus();
}
function staged(id){if(!pickerSelections.has(id))pickerSelections.set(id,new Set(draft.groups.find(g=>g.categoryId===id)?.entries.map(e=>e.snapshot.technologyId)??[]));return pickerSelections.get(id)}
async function renderPicker(){
 const seq=++pickerSeq,query=$('picker-search').value.trim(),id=$('picker-category').value,selected=staged(id);let items=ws.technologies.filter(t=>t.categoryIds.includes(id)&&(!t.archived||selected.has(t.id)));for(const eid of selected){const t=ws.technologies.find(t=>t.id===eid);if(t&&!items.some(x=>x.id===eid))items.push(t)}let matches=null;
 if(query){matches=await queryIndex(query);if(seq!==pickerSeq)return;const rank=new Map(matches.map((x,i)=>[x.id,i]));items=items.filter(t=>rank.has('t:'+t.id)).sort((a,b)=>rankTitle(query,a.name)-rankTitle(query,b.name)||rank.get('t:'+a.id)-rank.get('t:'+b.id))}else items.sort((a,b)=>Number(selected.has(b.id))-Number(selected.has(a.id))||a.name.localeCompare(b.name));
 const list=$('picker-results');list.replaceChildren();for(const t of items.slice(0,100)){
  const row=make('label','picker-line'),c=make('input');c.type='checkbox';c.checked=selected.has(t.id);c.disabled=t.archived&&!c.checked;c.setAttribute('aria-label','Select '+t.name);const detail=make('span'),title=make('strong');highlight(title,t.name,ranges(t.name,query,matches?.find(x=>x.id==='t:'+t.id)));const meta=make('small','',[(t.purpose||'Technology'),t.version,t.archived?'Archived':null].filter(Boolean).join(' · '));detail.append(title,meta);c.onchange=()=>{c.checked?selected.add(t.id):selected.delete(t.id);$('picker-status').textContent=selected.size+' selected · '+items.length+' results'};row.append(c,detail);list.append(row)
 }if(!items.length)list.append(make('p','muted',query?'No matching technologies.':'No technologies in this classification. Add them to your Registry first.'));
 $('picker-status').textContent=selected.size+' selected · '+items.length+' results'+(items.length>100?' (refine your search)':'');
}
$('picker-category').onchange=()=>{pickerGroup=$('picker-category').value;renderPicker()};let pickerTimer;$('picker-search').oninput=()=>{clearTimeout(pickerTimer);pickerTimer=setTimeout(renderPicker,65)};
$('apply-picker').onclick=()=>{for(const [categoryId,ids] of pickerSelections){let g=draft.groups.find(g=>g.categoryId===categoryId);if(!g){if(!ids.size)continue;const c=byCategory(categoryId);if(!c)continue;g=groupFromCategory(c);draft.groups.push(g)}g.entries=g.entries.filter(e=>ids.has(e.snapshot.technologyId));for(const id of ids)if(!g.entries.some(e=>e.snapshot.technologyId===id)){const t=ws.technologies.find(t=>t.id===id&&!t.archived);if(t)g.entries.push(pickTechnology(t))}}setDirty();closeDialog('picker-dialog');renderBoard()};
function openGroup(){const list=$('group-options');list.replaceChildren();for(const c of activeCategories().filter(c=>!draft.groups.some(g=>g.categoryId===c.id))){const b=make('button','picker-line','＋ '+c.name);b.onclick=()=>{draft.groups.push(groupFromCategory(c));setDirty();closeDialog('group-dialog');renderBoard()};list.append(b)}if(!list.children.length)list.append(make('p','muted','All active classifications are already on this board.'));showDialog('group-dialog')}
function openSelection(g,e){selectionEdit={groupId:g.categoryId,value:clone(e)};$('selection-heading').textContent=e.snapshot.name;$('selection-summary').textContent=e.snapshot.purpose||'Registry snapshot';$('selection-version').value=e.version;$('selection-rationale').value=e.rationale;$('selection-instructions').value=e.instructions;const t=ws.technologies.find(t=>t.id===e.snapshot.technologyId);$('refresh-snapshot').disabled=!t||t.updatedAt===e.snapshot.capturedAt;$('refresh-snapshot').textContent=t&&t.updatedAt!==e.snapshot.capturedAt?'Refresh updated registry details':'Registry snapshot is current';showDialog('selection-dialog')}
$('refresh-snapshot').onclick=()=>{const t=ws.technologies.find(t=>t.id===selectionEdit?.value.snapshot.technologyId);if(!t)return;selectionEdit.value.snapshot=snapshot(t);$('selection-heading').textContent=t.name;$('selection-summary').textContent=t.purpose||'Updated registry snapshot';$('refresh-snapshot').disabled=true;$('refresh-snapshot').textContent='Snapshot refreshed (save to apply)'};
$('selection-form').onsubmit=e=>{e.preventDefault();if(!selectionEdit||!draft)return;const g=draft.groups.find(g=>g.categoryId===selectionEdit.groupId),i=g?.entries.findIndex(x=>x.id===selectionEdit.value.id);if(i===undefined||i<0)return;g.entries[i]={...selectionEdit.value,version:$('selection-version').value,rationale:$('selection-rationale').value,instructions:$('selection-instructions').value};setDirty();closeDialog('selection-dialog');renderBoard()};
function ask(title,message,fn){$('confirm-title').textContent=title;$('confirm-message').textContent=message;confirmHandler=fn;showDialog('confirm-dialog')}
$('confirm-cancel').onclick=()=>{confirmHandler=null;closeDialog('confirm-dialog')};$('confirm-action').onclick=()=>{const fn=confirmHandler;confirmHandler=null;closeDialog('confirm-dialog');fn?.()};
async function api(command){const res=await fetch(API,{method:command?'POST':'GET',credentials:'same-origin',cache:'no-store',headers:command?{'Content-Type':'application/json'}:{},body:command?JSON.stringify({...command,expectedRevision:ws.revision}):undefined});let data;try{data=await res.json()}catch{throw Error('Unable to load workspace. Sign in again if your session expired.')}if(!res.ok)throw Error(data.error||'Workspace unavailable');return data}
async function mutate(command,{after,quiet=false}={}){
 if(saving)return false;saving=true;updateSave();if(!quiet)status('Saving…');if($('categories-dialog').open)$('category-status').textContent='Saving…';
 try{ws=await api(command);indexWorkspace();if(after)after();renderCategoryFilter();renderSidebar();if(view==='blueprints'&&draft)renderBoard();renderOutput();if(!quiet)status('Saved');if($('categories-dialog').open)$('category-status').textContent='Saved';return true}catch(error){status(error.message,true);if($('categories-dialog').open)$('category-status').textContent=error.message;return false}finally{saving=false;updateSave()}
}
async function saveRecord(){
 if(!draft||saving)return;if(view==='registry')collectTech();
 const collection=view==='blueprints'?'blueprints':'technologies',id=draft.id;
 await mutate({action:'put',collection,record:draft},{after:()=>{draft=clone(ws[collection].find(x=>x.id===id));dirty=false;renderMain()}});
}
function archiveRecord(){
 if(!draft||!ws[view==='blueprints'?'blueprints':'technologies'].some(x=>x.id===draft.id))return;
 if(dirty&&!discardIfNeeded())return;const collection=view==='blueprints'?'blueprints':'technologies',id=draft.id,restore=draft.archived,name=recordTitle(draft);
 const run=()=>mutate({action:'archive',collection,id,archived:!restore},{after:()=>{draft=clone(ws[collection].find(x=>x.id===id));dirty=false;archived=!restore;$('toggle-archived').setAttribute('aria-pressed',String(archived));renderMain()}});
 if(restore)run();else ask('Archive '+name+'?','You can restore it later. Existing saved blueprint snapshots will remain unchanged.',run)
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
$('edit-project').onclick=openProject;$('duplicate').onclick=()=>{if(!draft||!discardIfNeeded())return;draft=duplicateBlueprint(draft);dirty=true;renderMain();renderSidebar();openProject()};$('archive-blueprint').onclick=archiveRecord;$('save-blueprint').onclick=saveRecord;$('global-picker').onclick=()=>openPicker();$('add-group').onclick=openGroup;
$('tech-editor').oninput=()=>{setDirty();collectTech()};$('tech-editor').onsubmit=e=>{e.preventDefault();saveRecord()};$('archive-tech').onclick=archiveRecord;$('add-reference').onclick=()=>addReference();$('cancel-tech').onclick=()=>{if(discardIfNeeded()){const saved=ws.technologies.find(t=>t.id===draft.id);draft=saved?clone(saved):null;dirty=false;renderMain();renderSidebar();if(!draft)mobile('list')}};
$('tab-registry').onclick=()=>setView('registry');$('tab-blueprints').onclick=()=>setView('blueprints');$('mobile-back').onclick=()=>{mobile('list');search.focus()};$('category-filter').onchange=()=>{categoryFilter=$('category-filter').value;limit=80;renderSidebar()};$('toggle-archived').onclick=()=>{archived=!archived;$('toggle-archived').setAttribute('aria-pressed',String(archived));renderSidebar()};let sidebarTimer;search.oninput=()=>{clearTimeout(sidebarTimer);limit=80;sidebarTimer=setTimeout(renderSidebar,65)};$('clear-sidebar-search').onclick=()=>{search.value='';renderSidebar();search.focus()};$('show-more').onclick=()=>{limit+=80;renderSidebar()};
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(view==='blueprints'&&draft&&!draft.archived&&!document.querySelector('dialog[open]'))openPicker();else{mobile('list');search.focus()}}});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
async function load(){loaded=false;failed=false;status('Loading workspace…');try{ws=await api();loaded=true;indexWorkspace();status();if(innerWidth>760&&!draft){const first=currentList().filter(x=>!x.archived).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))[0];if(first){draft=clone(first);mobile('detail')}}setView(view,{force:true})}catch(error){failed=true;status(error.message,true);renderMain();renderSidebar()}}
$('retry').onclick=load;load();
