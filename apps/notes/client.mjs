import {SearchIndex} from './search-index.mjs';
import {parseSearch,tagKey,statusMatches,selectedMatches,buildTagCatalog,TagSearchIndex} from './search-scope.mjs';
import {UnifiedSearch} from '../../packages/ui/unified-search.mjs';
import MarkdownIt from 'markdown-it';
import {noteMarkdown,filename,exportBackup,allowedUrl,validateBackup,insertReferenceLink} from './model.mjs';

const BASE='/tools/notes',API=BASE+'/api',byId=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node};
const md=new MarkdownIt({html:false,linkify:false,typographer:false,breaks:false});
md.disable('image');md.validateLink=allowedUrl;
const defaultLink=md.renderer.rules.link_open;
md.renderer.rules.link_open=(tokens,index,options,env,self)=>{tokens[index].attrSet('rel','noopener noreferrer');tokens[index].attrSet('target','_blank');return defaultLink?defaultLink(tokens,index,options,env,self):self.renderToken(tokens,index,options)};
const notes=new Map(),selectedIds=new Set(),tagFilters=new Set(),filterButtons=[...document.querySelectorAll('[data-filter]')];
let worker=null,fallback=null,revision=0,sequence=0,searchKey='',searchResults=[],searchPending=false;
function fallbackIndex(){if(fallback)return;worker?.terminate();worker=null;fallback=new SearchIndex();fallback.upsert([...notes.values()]);searchKey='';renderList()}
try{worker=new Worker(BASE+'/search.js');worker.onerror=fallbackIndex;worker.onmessage=event=>{const data=event.data;if(data.error){fallbackIndex();return}if(data.id!==sequence)return;searchResults=data.results;searchPending=false;renderList()}}catch{fallback=new SearchIndex()}

let selected=null,filter='all',editing=null,dirty=false,saving=false,loading=true,loaded=false,failed=false,selecting=false,limit=80,results=[],searchTimer,loadGeneration=0,pendingImport=null;
const q=byId('search'),list=byId('note-list'),workspace=byId('workspace');
let tagCatalog=null,tagIndex=null,catalogKey='',draftTagKey='',rankedTags=[],draftTagMatches=null;
const searchUI=new UnifiedSearch({root:byId('unified-search'),input:q,chips:byId('search-chips'),clear:byId('clear'),popover:byId('search-popover'),listbox:byId('search-suggestions'),onInput:()=>{clearTimeout(searchTimer);limit=80;const parsed=refreshTagScope();syncSearch();if(parsed.tagMode&&!parsed.text||!q.value.trim())renderList();else searchTimer=setTimeout(renderList,60)},onTag:chooseTag,onRemove:removeTag,onNote:id=>openNote(id),onClear:clearSearch});
const sorted=x=>x.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updatedAt.localeCompare(a.updatedAt)||a.title.localeCompare(b.title));
const date=iso=>new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'2-digit',year:'2-digit'}).format(new Date(iso));
function status(text='',error=false){for(const id of ['message','gallery-message']){const node=byId(id);node.textContent=text;node.dataset.error=String(error)}}
let galleryScroll=0;function mobile(mode){if(mode==='detail')searchUI.close();const old=workspace.dataset.mobile;if(old===mode)return;if(old==='list')galleryScroll=window.scrollY;workspace.dataset.mobile=mode;document.body.classList.toggle('note-open',mode==='detail');if(mode==='detail')window.scrollTo(0,0);else requestAnimationFrame(()=>window.scrollTo(0,galleryScroll))}
function updateIndex(note){updateBatch([note])}
function updateBatch(items){for(const note of items)notes.set(note.id,note);revision++;if(worker)worker.postMessage({type:'upsert',notes:items});else fallback.upsert(items)}
async function api(path='',method='GET',data){
 const res=await fetch(API+path,{method,credentials:'same-origin',headers:data?{'Content-Type':'application/json'}:{},body:data?JSON.stringify(data):undefined,cache:'no-store'});
 let value;try{value=await res.json()}catch{throw new Error(res.status===401||res.status===403?'Your session expired. Sign in again.':'Unable to reach your notes.')}
 if(!res.ok){const error=new Error(value.error||'Unable to reach your notes.');error.status=res.status;throw error}return value;
}
function refreshTagScope(){
 const key=JSON.stringify([revision,filter,[...tagFilters]]);
 if(key!==catalogKey){catalogKey=key;tagCatalog=buildTagCatalog(notes.values(),filter,tagFilters);tagIndex=new TagSearchIndex(tagCatalog.entries);draftTagKey='';
  const datalist=byId('existing-tags');datalist.replaceChildren(...[...tagCatalog.all.values()].sort((a,b)=>a.localeCompare(b)).map(tag=>{const opt=el('option');opt.value=tag;return opt}));
 }
 const parsed=parseSearch(q.value),needle=parsed.tagMode?parsed.tagQuery:parsed.text,searchKey=JSON.stringify([key,needle,parsed.tagMode]);
 if(draftTagKey!==searchKey){draftTagKey=searchKey;rankedTags=tagIndex.search(needle);draftTagMatches=parsed.tagMode&&needle?new Set(rankedTags.map(r=>r.item.key)):null}
 return parsed;
}
function renderTags(){refreshTagScope();syncSearch()}
function syncSearch(){
 const parsed=refreshTagScope(),selected=[...tagFilters].map(key=>({key,label:tagCatalog.all.get(key)??key}));
 const matches=rankedTags.slice(0,12).map(({item,ranges})=>({type:'tag',...item,ranges,selected:tagFilters.has(item.key),meta:item.count+' '+(item.count===1?'note':'notes')}));
 // Note suggestions must correspond to this query, not a stale worker response.
 const ready=!searchPending&&(!parsed.text||searchKey===parsed.text+'\u0000'+revision);
 const noteSuggestions=parsed.text&&!parsed.tagMode&&ready?results.slice(0,3).map(r=>({type:'note',key:r.item.id,label:r.item.title,ranges:matchRanges(r,'title',r.item.title,parsed.text)})):[];
 searchUI.setState({selected,tags:matches,notes:noteSuggestions,tagMode:parsed.tagMode,pending:searchPending||!!parsed.text&&!ready});
}
function updateSearch(){clearTimeout(searchTimer);limit=80;renderList()}
function chooseTag(item){const parsed=parseSearch(q.value);if(item.selected){tagFilters.delete(item.key)}else{tagFilters.add(item.key);q.value=parsed.tagMode?parsed.text:''}updateSearch()}
function removeTag(key){tagFilters.delete(key);updateSearch()}
function clearSearch(){q.value='';tagFilters.clear();updateSearch()}
function matchesFilter(n){return !!n?.tags&&statusMatches(n,filter)&&selectedMatches(n,tagFilters)&&(!draftTagMatches||n.tags.some(t=>draftTagMatches.has(tagKey(t))))}
function highlight(node,text,indices=[]){
 const normalized=[];for(const pair of indices){const start=Math.max(0,pair[0]),end=Math.min(text.length-1,pair[1]);if(end>=start)normalized.push([start,end])}normalized.sort((a,b)=>a[0]-b[0]);const merged=[];for(const p of normalized){const prev=merged.at(-1);if(prev&&p[0]<=prev[1]+1)prev[1]=Math.max(prev[1],p[1]);else merged.push(p)}
 let pos=0;for(const [start,end] of merged){node.append(document.createTextNode(text.slice(pos,start)),el('mark','',text.slice(start,end+1)));pos=end+1}node.append(document.createTextNode(text.slice(pos)));
}
function exactRanges(text,query){const index=text.toLowerCase().indexOf(query.toLowerCase());return query&&index>=0?[[index,index+query.length-1]]:[]}
function matchRanges(result,key,text,query){return exactRanges(text,query).length?exactRanges(text,query):result.matches?.find(m=>m.key===key)?.indices??[]}
function snippet(result,query){
 const n=result.item;if(query){const hit=result.matches?.find(m=>m.key==='content');if(hit&&!n.description.toLowerCase().includes(query.toLowerCase())&&!n.title.toLowerCase().includes(query.toLowerCase())){const start=Math.max(0,(hit.indices?.[0]?.[0]??0)-32),end=Math.min(n.content.length,start+145),prefix=start?'…':'',suffix=end<n.content.length?'…':'';return {text:prefix+n.content.slice(start,end)+suffix,ranges:hit.indices.map(([a,b])=>[a-start+prefix.length,b-start+prefix.length])}}}
 const txt=n.description||n.content.slice(0,180)||'No description';return {text:txt,ranges:matchRanges(result,n.description?'description':'content',txt,query)};
}
function getResults(){
 const {text:query}=refreshTagScope();
 if(!query){searchPending=false;searchKey='';sequence++;return sorted([...notes.values()].filter(matchesFilter)).map(item=>({item}))}
 const key=query+'\u0000'+revision;
 if(key!==searchKey){
  searchKey=key;if(worker){searchResults=[];searchPending=true;worker.postMessage({type:'search',id:++sequence,query})}
  else{searchResults=fallback.search(query);searchPending=false}
 }
 const found=searchResults.map(r=>({...r,item:notes.get(r.id)})).filter(r=>r.item&&matchesFilter(r.item));
 // Promote literal title/tag matches above approximate hits.
 return found.sort((a,b)=>{const rank=r=>r.item.title.toLowerCase()===query.toLowerCase()?0:r.item.tags.some(t=>t.toLowerCase()===query.toLowerCase())?1:r.item.title.toLowerCase().includes(query.toLowerCase())?2:3;return rank(a)-rank(b)||(a.score??0)-(b.score??0)})
}
function renderList(){
 const {text:query}=refreshTagScope(),nextResults=getResults();
 // Keep prior cards visible while the worker resolves a new query: no blank/flicker frame.
 if(searchPending&&loaded&&list.children.length){byId('count').textContent='Searching…';list.setAttribute('aria-busy','true');byId('select').disabled=true;syncSearch();return}
 results=nextResults;
 const previousFocus=document.activeElement?.dataset.noteId;
 list.replaceChildren();
 for(const result of results.slice(0,limit)){
  const n=result.item,row=el('div','note-row soft-card');row.dataset.selected=String(selected===n.id);
  const colors=['teal','amber','lilac','blue'];let hash=0;for(const c of n.id)hash=(hash*31+c.charCodeAt(0))>>>0;row.dataset.tone=colors[hash%colors.length];
  const top=el('div','note-card-top'),glyph=el('span','card-glyph');glyph.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v6h5M8 13h7M8 16h7"/></svg>';top.append(glyph);
  const actions=el('div','note-card-actions');
  if(selecting){const checkbox=el('input');checkbox.type='checkbox';checkbox.checked=selectedIds.has(n.id);checkbox.setAttribute('aria-label','Select '+n.title);checkbox.onchange=()=>{checkbox.checked?selectedIds.add(n.id):selectedIds.delete(n.id);selectionStatus()};actions.append(checkbox)}
  else if(!n.deletedAt){for(const [label,icon,fn] of [['Copy '+n.title,'<rect x="8" y="7" width="12" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2"/>',()=>handleCopy(noteMarkdown(n))],['Edit '+n.title,'<path d="m14 5 5 5M4 20l4.7-1 12-12a1.6 1.6 0 0 0 0-2.2l-1.4-1.4a1.6 1.6 0 0 0-2.2 0l-12 12L4 20Z"/>',()=>enterEditor(n)]]){const a=el('button');a.type='button';a.setAttribute('aria-label',label);a.title=label;a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg>';a.onclick=fn;actions.append(a)}}
  top.append(actions);row.append(top);
  const button=el('button','card-open');button.type='button';button.dataset.noteId=n.id;button.setAttribute('aria-current',selected===n.id?'true':'false');button.setAttribute('aria-label','Open note '+n.title);
  const title=el('strong');highlight(title,n.title,matchRanges(result,'title',n.title,query));if(n.pinned){const pin=el('span','muted',' ★');pin.setAttribute('aria-label','Pinned');title.append(pin)}
  const sn=snippet(result,query),excerpt=el('span','excerpt');highlight(excerpt,sn.text,sn.ranges);
  const meta=el('div','row-meta'),tags=el('span','tags');for(const t of n.tags.slice(0,3)){const tag=el('span','tag');highlight(tag,t,exactRanges(t,query));tags.append(tag)}meta.append(tags);const footer=el('div','card-footer'),time=el('time','',date(n.updatedAt));time.dateTime=n.updatedAt;footer.append(time);if(n.links.length)footer.append(el('span','','↗ '+n.links.length+' '+(n.links.length===1?'link':'links')));button.append(title,excerpt,meta,footer);
  button.onclick=()=>openNote(n.id);row.append(button);list.append(row);
 }
 if(previousFocus){const next=[...list.querySelectorAll('button[data-note-id]')].find(b=>b.dataset.noteId===previousFocus);next?.focus({preventScroll:true})}
 if(!results.length){const message=el('p','muted',failed?'Could not load notes.':loading?'Loading notes…':searchPending?'Searching…':query||tagFilters.size||draftTagMatches?'No matching notes.':filter==='trash'?'Trash is empty.':filter==='pinned'?'No pinned notes.':'No notes yet. Create your first note.');message.style.removeProperty('margin');list.append(message)}
 byId('count').textContent=(loading?'Loading · ':searchPending?'Searching · ':'')+results.length+' '+(results.length===1?'note':'notes');byId('more').hidden=results.length<=limit;
 list.setAttribute('aria-busy',String(loading||searchPending));byId('select').disabled=!loaded||!results.length||filter==='trash';selectionStatus();syncSearch();
}
function selectionStatus(){byId('selection-actions').hidden=!selecting;byId('select').textContent=selecting?'Done':'Select';byId('copy-selected').disabled=!selectedIds.size;byId('export-selected').disabled=!selectedIds.size;byId('export-selected').textContent='Markdown ('+selectedIds.size+')'}
function allowLeave(){return !saving&&(!dirty||window.confirm('Discard unsaved changes?'))}
function openNote(id,{force=false}={}){
 if(!force&&!allowLeave())return;selected=id;editing=null;dirty=false;byId('editor').hidden=true;byId('note').hidden=!notes.has(id);
 byId('empty-note').hidden=notes.has(id);status();renderDetail();renderList();if(id){mobile('detail');byId('mobile-back').focus({preventScroll:true})}else mobile('list')
}
function renderDetail(){
 const n=notes.get(selected),live=n&&!n.deletedAt&&!editing;
 for(const id of ['edit','copy','pin','trash'])byId(id).hidden=!live;
 byId('restore').hidden=!n||!n.deletedAt||!!editing;
 byId('note-more').hidden=!n||!!editing;byId('note-more').open=false;byId('editor-actions').hidden=!editing;
 if(!n||editing)return;
 byId('title').textContent=n.title;byId('updated').textContent=(n.deletedAt?'Moved to Trash ':'Updated ')+date(n.deletedAt||n.updatedAt);byId('description').textContent=n.description;
 byId('note-tags').replaceChildren(...n.tags.map(t=>el('span','tag',t)));byId('body').innerHTML=md.render(n.content);
 const linkList=byId('links');linkList.replaceChildren();for(const link of n.links){if(!allowedUrl(link.url))continue;const li=el('li'),a=el('a','',link.label+' ↗');a.href=link.url;a.target='_blank';a.rel='noopener noreferrer';li.append(a);linkList.append(li)}
 byId('references').hidden=!linkList.children.length;byId('pin').textContent=n.pinned?'Unpin':'Pin';byId('pin').setAttribute('aria-pressed',String(n.pinned));byId('share').hidden=!!n.deletedAt;byId('markdown').hidden=!!n.deletedAt;
}
function enterEditor(n){
 if(!allowLeave())return;editing=n||{id:null,version:null,title:'',description:'',content:'',tags:[],links:[],pinned:false};dirty=false;selected=n?.id??null;
 byId('note').hidden=true;byId('empty-note').hidden=true;byId('editor').hidden=false;byId('editor-heading').textContent=n?'Edit note':'New note';byId('note-title').value=editing.title;byId('note-description').value=editing.description;byId('note-body').value=editing.content;byId('note-tags-input').value=editing.tags.join(', ');byId('note-pinned').checked=editing.pinned;
 byId('link-fields').replaceChildren();for(const link of editing.links)addLink(link,false);setPreview(false);status();renderDetail();renderList();mobile('detail');byId('note-title').focus();
}
function addLink(link={label:'',url:''},focus=true){const root=byId('link-fields');if(root.children.length>=20){status('Maximum 20 links.',true);return}const row=el('div','link-row'),label=el('input'),url=el('input'),remove=el('button','','×'),insert=el('button','insert-reference');label.placeholder='Link label';label.setAttribute('aria-label','Link label');label.maxLength=180;label.value=link.label;url.type='url';url.placeholder='https://…';url.setAttribute('aria-label','Link URL');url.maxLength=2048;url.value=link.url;remove.type='button';remove.setAttribute('aria-label','Remove link');remove.onclick=()=>{row.remove();dirty=true};insert.type='button';insert.title='Insert reference into Markdown';insert.setAttribute('aria-label','Insert reference into Markdown');insert.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-2 2m3 5a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l2-2"/></svg>';insert.onclick=()=>{const body=byId('note-body');try{const result=insertReferenceLink(body.value,body.selectionStart,body.selectionEnd,label.value,url.value);body.value=result.value;setPreview(false);dirty=true;status();body.focus();body.setSelectionRange(result.caret,result.caret)}catch(error){status(error.message,true);url.focus()}};row.append(label,url,insert,remove);root.append(row);if(focus){dirty=true;label.focus()}}
function setPreview(value){byId('note-body').hidden=value;byId('editor-preview').hidden=!value;byId('mode-write').setAttribute('aria-pressed',String(!value));byId('mode-preview').setAttribute('aria-pressed',String(value));if(value)byId('editor-preview').innerHTML=md.render(byId('note-body').value)}
function draft(){return {title:byId('note-title').value,description:byId('note-description').value,content:byId('note-body').value,tags:byId('note-tags-input').value.split(',').map(s=>s.trim()).filter(Boolean),links:[...byId('link-fields').children].map(row=>({label:row.children[0].value,url:row.children[1].value})).filter(l=>l.url||l.label),pinned:byId('note-pinned').checked}}
function setSaving(value){saving=value;byId('save').disabled=value;byId('save').textContent=value?'Saving…':'Save note';byId('cancel').disabled=value;byId('new').disabled=value||!loaded}
async function save(event){event.preventDefault();if(saving||!editing)return;const original=editing,data=draft();setSaving(true);status('Saving…');try{const saved=await api(original.id?'/'+original.id:'',original.id?'PATCH':'POST',original.id?{...data,version:original.version}:data);updateIndex(saved);dirty=false;editing=null;filter=saved.deletedAt?'trash':'all';tagFilters.clear();q.value='';updateFilters();openNote(saved.id,{force:true});status('Saved');renderTags()}catch(error){status(error.message,true)}finally{setSaving(false)}}
async function change(action){const n=notes.get(selected);if(!n||saving)return;setSaving(true);for(const id of ['pin','trash','restore'])byId(id).disabled=true;status('Saving…');try{const saved=await api('/'+n.id+(action==='restore'?'/restore':''),action==='trash'?'DELETE':action==='restore'?'POST':'PATCH',action==='pin'?{...n,pinned:!n.pinned,version:n.version}:{version:n.version});updateIndex(saved);renderTags();renderList();renderDetail();status(action==='trash'?'Moved to Trash':action==='restore'?'Restored':'Saved');if(action==='trash'||action==='restore'){filter=action==='trash'?'trash':'all';tagFilters.clear();updateFilters();renderTags();renderList()}}catch(error){status(error.message,true)}finally{setSaving(false);for(const id of ['pin','trash','restore'])byId(id).disabled=false}}
function updateFilters(){for(const b of filterButtons)b.setAttribute('aria-pressed',String(b.dataset.filter===filter))}
async function load(){
 const generation=++loadGeneration;loading=true;failed=false;status();let after='',first=true;try{
  do{const page=await api(after?'?after='+encodeURIComponent(after):'');if(generation!==loadGeneration)return;updateBatch(page.notes);after=page.next||'';if(first){first=false;loaded=true;byId('new').disabled=false;const deep=location.hash.slice(1);if(deep&&notes.has(deep))openNote(deep,{force:true});}renderTags();renderList();if(after)await new Promise(r=>setTimeout(r,0))}while(after);
  if(location.hash&&notes.has(location.hash.slice(1))&&!editing&&selected!==location.hash.slice(1))openNote(location.hash.slice(1),{force:true});
 }catch(error){failed=true;status(error.message,true);const retry=el('button','','Retry loading');retry.onclick=()=>{retry.remove();load()};list.replaceChildren(retry)}finally{if(generation===loadGeneration){loading=false;byId('export').disabled=!loaded||failed;if(!failed)renderList();else{list.setAttribute('aria-busy','false');byId('count').textContent='Loading failed';if(!loaded)byId('new').disabled=true}}}
}
async function copy(text){try{await navigator.clipboard.writeText(text)}catch{const field=el('textarea');field.value=text;document.body.append(field);field.select();const ok=document.execCommand('copy');field.remove();if(!ok)throw Error('Copy unavailable. Download Markdown instead.')}status('Copied to clipboard')}
function download(bytes,name,type='text/markdown;charset=utf-8'){const blob=new Blob([bytes],{type}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Export ready')}
function contextPack(items){return items.map(noteMarkdown).join('\n\n---\n\n')}
const selectedNotes=()=>[...selectedIds].map(id=>notes.get(id)).filter(n=>n&&!n.deletedAt);
const current=()=>notes.get(selected);
function handleCopy(text){copy(text).catch(e=>status(e.message,true))}
for(const b of filterButtons)b.onclick=()=>{if(!allowLeave())return;searchUI.close();filter=b.dataset.filter;tagFilters.clear();selectedIds.clear();limit=80;selecting=false;updateFilters();renderTags();renderList();if(selected&&!matchesFilter(notes.get(selected)??{})){selected=null;dirty=false;editing=null;byId('editor').hidden=true;byId('note').hidden=true;byId('empty-note').hidden=false;renderDetail();mobile('list')}};
byId('more').onclick=()=>{limit+=80;renderList()};
byId('select').onclick=()=>{selecting=!selecting;if(!selecting)selectedIds.clear();renderList()};
byId('select-all').onclick=()=>{const eligible=results.filter(r=>!r.item.deletedAt);const all=eligible.every(r=>selectedIds.has(r.item.id));for(const r of eligible)all?selectedIds.delete(r.item.id):selectedIds.add(r.item.id);renderList()};
byId('copy-selected').onclick=()=>handleCopy(contextPack(selectedNotes()));
byId('export-selected').onclick=()=>download(contextPack(selectedNotes()),'selected-notes.md');
byId('new').onclick=()=>enterEditor(null);byId('edit').onclick=()=>enterEditor(current());
byId('copy').onclick=()=>handleCopy(noteMarkdown(current()));
byId('pin').onclick=()=>{byId('note-more').open=false;change('pin')};byId('trash').onclick=()=>{byId('note-more').open=false;byId('trash-dialog').showModal()};byId('restore').onclick=()=>{byId('note-more').open=false;change('restore')};
byId('cancel-trash').onclick=()=>byId('trash-dialog').close();byId('confirm-trash').onclick=()=>{byId('trash-dialog').close();change('trash')};
byId('markdown').onclick=()=>download(noteMarkdown(current()),filename(current()));

// Public access is opt-in for one note. A read-only status request never creates a link.
let shareId=null,shareTokenUrl=null,shareBusy=false,shareReady=false,shareGeneration=0;
const shareDialog=byId('share-dialog');
function shareState(message,error=false){const node=byId('share-state');node.textContent=message;node.dataset.error=String(error)}
function shareControls(){
 byId('public-link').disabled=!shareReady||shareBusy;
 byId('private-link').disabled=shareBusy;
 byId('revoke-share').hidden=!shareTokenUrl;
 byId('revoke-share').disabled=shareBusy;
 byId('close-share').disabled=shareBusy;
 byId('copy-share-again').disabled=shareBusy;
}
function showShareUrl(url){byId('share-copy-field').hidden=!url;byId('share-url').value=url||''}
function validShareUrl(url){return typeof url==='string'&&url.startsWith(location.origin+BASE+'/share/')&&/^[0-9a-f]{64}\.md$/.test(url.slice((location.origin+BASE+'/share/').length))}
function updateShare(result){if(result.url!==null&&!validShareUrl(result.url))throw Error('Invalid sharing response.');shareTokenUrl=result.url;shareReady=true;shareControls()}
async function copyShare(url){
 showShareUrl(url);
 try{await navigator.clipboard.writeText(url);shareState('Link copied to clipboard.')}
 catch{const field=byId('share-url');field.focus();field.select();let copied=false;try{copied=document.execCommand('copy')}catch{}shareState(copied?'Link copied to clipboard.':'Select and copy the URL above.')}
}
byId('share').onclick=async()=>{
 const note=current();if(!note||note.deletedAt)return;
 const generation=++shareGeneration;shareId=note.id;shareTokenUrl=null;shareBusy=false;shareReady=false;showShareUrl(null);shareState('Checking sharing status…');shareControls();shareDialog.showModal();
 try{const result=await api('/'+note.id+'/share');if(generation!==shareGeneration)return;updateShare(result);shareState(shareTokenUrl?'Public sharing is active. Revoke it anytime.':'This note is private. Public link creates read-only access.')}
 catch(error){if(generation!==shareGeneration)return;shareState(error.message,true)}
};
byId('private-link').onclick=()=>copyShare(location.origin+BASE+'/note/'+shareId+'.md');
byId('public-link').onclick=async()=>{
 if(!shareReady||shareBusy||!shareId)return;
 shareBusy=true;shareControls();
 try{shareState(shareTokenUrl?'Checking public link…':'Creating public link…');updateShare(await api('/'+shareId+'/share','POST',{confirmed:true}));await copyShare(shareTokenUrl)}
 catch(error){shareState(error.message,true)}finally{shareBusy=false;shareControls()}
};
byId('copy-share-again').onclick=()=>{const url=byId('share-url').value;if(url)copyShare(url)};
byId('revoke-share').onclick=async()=>{
 if(!shareTokenUrl||shareBusy)return;
 shareBusy=true;shareControls();shareState('Revoking link…');
 try{updateShare(await api('/'+shareId+'/share','DELETE',{confirmed:true}));showShareUrl(null);shareState('Public link revoked. This note is private.')}
 catch(error){shareState(error.message,true)}finally{shareBusy=false;shareControls()}
};
byId('close-share').onclick=()=>{if(!shareBusy)shareDialog.close()};
shareDialog.addEventListener('cancel',event=>{if(shareBusy)event.preventDefault()});
shareDialog.addEventListener('close',()=>{++shareGeneration;shareId=null;shareTokenUrl=null;showShareUrl(null)});

byId('mobile-back').onclick=()=>{if(allowLeave()){dirty=false;editing=null;byId('editor').hidden=true;mobile('list');renderDetail();const target=[...list.querySelectorAll('[data-note-id]')].find(b=>b.dataset.noteId===selected);(target||q).focus({preventScroll:true})}};
byId('editor').addEventListener('input',()=>{dirty=true});byId('editor').addEventListener('submit',save);
byId('cancel').onclick=()=>{if(allowLeave()){dirty=false;openNote(editing?.id??null,{force:true});if(!selected)mobile('list')}};
byId('mode-write').onclick=()=>setPreview(false);byId('mode-preview').onclick=()=>setPreview(true);byId('add-link').onclick=()=>addLink();
byId('export').onclick=()=>byId('export-dialog').showModal();byId('close-export').onclick=()=>byId('export-dialog').close();
byId('export-md').onclick=()=>{download(contextPack(sorted([...notes.values()].filter(n=>!n.deletedAt))),'my-notes.md');byId('export-dialog').close()};
byId('export-json').onclick=()=>{download(JSON.stringify(exportBackup([...notes.values()]),null,2),'my-notes-backup.json','application/json');byId('export-dialog').close()};
byId('import-json').onclick=()=>byId('import-file').click();
byId('import-file').onchange=async()=>{
 const file=byId('import-file').files[0];byId('import-file').value='';if(!file)return;
 try{if(file.size>20*1024*1024)throw Error('Import file is larger than 20 MB. Split the backup first.');pendingImport=validateBackup(JSON.parse(await file.text()));const missing=pendingImport.filter(n=>!notes.has(n.id)).length;if(pendingImport.some(n=>new TextEncoder().encode(JSON.stringify({schema:1,notes:[n]})).length>250000))throw Error('A note exceeds the import size limit.');byId('import-summary').textContent=missing+' new notes; '+(pendingImport.length-missing)+' existing notes will be kept unchanged.';byId('export-dialog').close();byId('import-dialog').showModal()}catch(error){pendingImport=null;byId('export-dialog').close();status(error.message,true)}
};
byId('cancel-import').onclick=()=>{pendingImport=null;byId('import-dialog').close()};
byId('confirm-import').onclick=async()=>{
 if(!pendingImport||saving)return;const items=pendingImport;pendingImport=null;byId('import-dialog').close();setSaving(true);let inserted=0,skipped=0;status('Importing notes…');
 try{let batch=[],bytes=32;const encoder=new TextEncoder();const send=async()=>{if(!batch.length)return;const response=await api('/import','POST',{schema:1,notes:batch});inserted+=response.inserted;skipped+=response.skipped;batch=[];bytes=32;status('Imported '+inserted+' notes…')};for(const n of items){const size=encoder.encode(JSON.stringify(n)).length+1;if(bytes+size>250000)await send();batch.push(n);bytes+=size}await send();await load();status('Imported '+inserted+' · kept '+skipped+' existing notes.')}catch(error){await load();status('Import stopped after '+inserted+' imports. Retry the same file safely. '+error.message,true)}finally{setSaving(false)}
};
document.addEventListener('click',event=>{const menu=byId('note-more');if(menu.open&&!menu.contains(event.target))menu.open=false});
document.addEventListener('keydown',event=>{if(shareDialog.open)return;if(event.key==='Escape'&&byId('note-more').open){byId('note-more').open=false;byId('note-more').querySelector('summary').focus()}if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){event.preventDefault();if(allowLeave()){dirty=false;editing=null;byId('editor').hidden=true;byId('note').hidden=!notes.has(selected);byId('empty-note').hidden=notes.has(selected);renderDetail();mobile('list');q.focus();searchUI.show()}}});
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=''}});
load();
