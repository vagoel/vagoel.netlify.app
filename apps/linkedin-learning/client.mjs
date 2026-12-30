import {UnifiedSearch} from '../../packages/ui/unified-search.mjs';
import {parseSearch,TagSearchIndex,tagKey} from '../../packages/ui/search-facets.mjs';
import {recordMarkdown,normalizeRecord} from './model.mjs';
import {publicationLabel,comparePublicationDates} from './publication-date.mjs';
const BASE='/tools/linkedin-learning',$=id=>document.getElementById(id),make=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const records=new Map();let loading=true,saving=false,selected=null,editId=null,scope='all',reviewFilter='all',dateOrder='newest',selectedTags=[],limit=60,searchResult=null,sequence=0,queryTimer,worker=null,view=innerWidth<=640?'cards':'table',lastFocus=null,ready=false,tagIndex=new TagSearchIndex([]);
const byDate=(a,b)=>b.capturedAt.localeCompare(a.capturedAt)||a.title.localeCompare(b.title)||a.id.localeCompare(b.id);
try{const stored=localStorage.getItem('learning-layout');if(['table','cards'].includes(stored))view=stored}catch{}
const fmtDate=value=>{if(!value)return '';if(/^\d{4}-\d\d-\d\d(?:T.*)?$/.test(value)){const d=new Date(value);if(!Number.isNaN(+d))return new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:'UTC'}).format(d)}return value};
function highlight(parent,text,query){const q=query.trim().toLowerCase();if(!q){parent.append(document.createTextNode(text));return}const lower=text.toLowerCase();let pos=0,index;while((index=lower.indexOf(q,pos))!==-1){parent.append(document.createTextNode(text.slice(pos,index)),make('mark','',text.slice(index,index+q.length)));pos=index+q.length}parent.append(document.createTextNode(text.slice(pos)))}
function safeAnchor(label,url,source){const a=make('a','source-link');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.append(make('span','',label||url));if(source)a.append(make('small','',source));return a}
function avatar(r){return make('span','avatar',r.author.split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase()).join(''))}
function activity(r){const el=make('div','activity');for(const a of r.activity)el.append(make('span','activity-item',a==='reacted'?(r.reaction||'Reacted'):a==='reposted'?'Reposted':'Manual'));return el}
function badge(r){const b=make('span','badge',r.reviewed?'Reviewed':'For review');b.dataset.reviewed=String(r.reviewed);return b}
function tags(r,max=4){const el=make('div','tags');for(const t of r.tags.slice(0,max)){const b=make('button','tag','#'+t);b.type='button';b.title='Filter by '+t;b.setAttribute('aria-label','Filter by tag '+t);b.onclick=()=>toggleTag({key:tagKey(t),label:t});el.append(b)}if(r.tags.length>max)el.append(make('span','muted','+'+(r.tags.length-max)));return el}
function visibleRecords(){return [...records.values()].filter(r=>(scope==='all'||r.activity.includes(scope))&&(reviewFilter==='all'||r.reviewed===(reviewFilter==='reviewed'))&&selectedTags.every(t=>r.tags.some(v=>tagKey(v)===t.key)))}
function filtered(){
 const q=parseSearch($('learning-search').value).text,items=visibleRecords(),order=(a,b)=>comparePublicationDates(a,b,dateOrder);
 if(!q)return items.sort(order);
 // Search identifies relevant matches; the explicit publication-date sort
 // orders those matches, instead of silently reverting to relevance order.
 if(searchResult?.query===q){const ids=new Set(searchResult.ids);return items.filter(r=>ids.has(r.id)).sort(order)}
 return items.filter(r=>[r.title,r.author,r.summary,r.content,...r.tags,...r.links.flatMap(l=>[l.label,l.url])].join('\n').toLowerCase().includes(q.toLowerCase())).sort(order);
}
function refreshSearchIndex(){
 const counts=new Map();for(const r of records.values())for(const tag of r.tags){const key=tagKey(tag),entry=counts.get(key)??{key,label:tag,count:0};entry.count++;counts.set(key,entry)}
 tagIndex=new TagSearchIndex([...counts.values()].sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label)));
 try{if(!worker){worker=new Worker(BASE+'/search.js');worker.onmessage=({data})=>{if(data.seq!==sequence)return;searchResult={query:parseSearch($('learning-search').value).text,ids:data.ids};render()};worker.onerror=()=>{worker?.terminate();worker=null};}
 worker.postMessage({type:'set',items:[...records.values()]});
 }catch{worker=null}
 scheduleSearch(false);
}
function scheduleSearch(reset=true){
 if(reset)limit=60;const q=parseSearch($('learning-search').value).text;clearTimeout(queryTimer);sequence++;searchResult=null;render();
 if(q&&worker&&!loading){const seq=sequence;queryTimer=setTimeout(()=>worker?.postMessage({type:'search',query:q,seq}),65)}
}
function toggleTag(t){if(selectedTags.some(x=>x.key===t.key))selectedTags=selectedTags.filter(x=>x.key!==t.key);else selectedTags.push({key:t.key,label:t.label});const parsed=parseSearch($('learning-search').value);if(parsed.tagMode)$('learning-search').value=parsed.text;limit=60;render()}
const unified=new UnifiedSearch({root:$('unified-search'),input:$('learning-search'),chips:$('search-chips'),clear:$('clear'),popover:$('search-popover'),listbox:$('search-suggestions'),onInput:scheduleSearch,onTag:toggleTag,onRemove:key=>{selectedTags=selectedTags.filter(x=>x.key!==key);limit=60;render()},onNote:openRecord,onClear:()=>{selectedTags=[];$('learning-search').value='';scheduleSearch()}});
function updateSuggestions(items){
 const p=parseSearch($('learning-search').value);
 const suggestions=tagIndex.search(p.tagMode?p.tagQuery:p.text).slice(0,10).map(({item,ranges})=>({type:'tag',...item,ranges,selected:selectedTags.some(x=>x.key===item.key)}));
 unified.setState({selected:selectedTags,tags:suggestions,notes:p.text?items.slice(0,4).map(r=>({type:'note',key:r.id,label:r.title,meta:r.author,ranges:[]})):[],tagMode:p.tagMode,pending:false,singular:'learning',plural:'learnings',facetHeading:'Suggested tags',resultHeading:'Matching posts'});
}
function openButton(r,mode){
 const b=make('button',mode==='table'?'open-row':'card-open');b.type='button';b.setAttribute('aria-label','Open learning '+r.title);b.dataset.recordId=r.id;b.onclick=()=>openRecord(r.id);
 const text=make('span','record-text'),title=make('span','record-title'),author=make('span','record-author');const q=parseSearch($('learning-search').value).text;
 highlight(title,r.title,q);highlight(author,r.author,q);text.append(title,author);
 const published=publicationLabel(r),date=make('span','record-date',published.label);date.title=published.title;text.append(date);
 b.append(avatar(r),text);return b;
}
function row(r){const tr=make('tr');tr.dataset.current=String(selected===r.id);const first=make('td');first.append(openButton(r,'table'));const a=make('td');a.append(activity(r));const t=make('td','tags-cell');t.append(tags(r));const l=make('td','links-cell',String(r.links.length));const s=make('td');s.append(badge(r));tr.append(first,a,t,l,s);return tr}
function card(r){const c=make('article','soft-card learning-card');c.dataset.current=String(selected===r.id);c.dataset.tone=r.reviewed?'blue':'teal';c.append(openButton(r,'cards'));const summary=make('p','card-summary');highlight(summary,r.summary||r.content||'No description yet.',parseSearch($('learning-search').value).text);c.append(summary,tags(r));const meta=make('div','card-meta');meta.append(activity(r),badge(r));if(r.links.length)meta.append(make('span','muted',r.links.length+' '+(r.links.length===1?'link':'links')));c.append(meta);return c}
function render(){
 const list=filtered(),loaded=records.size,shown=list.slice(0,limit);
 $('result-count').textContent=(!loaded&&loading?'Loading library…':list.length+' '+(list.length===1?'learning':'learnings')+' · '+list.filter(x=>!x.reviewed).length+' for review'+(loading?' · loading more…':''));
 $('table-view').setAttribute('aria-pressed',String(view==='table'));$('card-view').setAttribute('aria-pressed',String(view==='cards'));
 $('table-wrap').hidden=view!=='table'||!shown.length;$('cards').hidden=view!=='cards'||!shown.length;
 const focusId=document.activeElement?.dataset.recordId;
 $('rows').replaceChildren(...(view==='table'?shown.map(row):[]));$('cards').replaceChildren(...(view==='cards'?shown.map(card):[]));
 if(focusId){const b=[...document.querySelectorAll('[data-record-id]')].find(x=>x.dataset.recordId===focusId);b?.focus({preventScroll:true})}
 $('empty').hidden=loading||!!shown.length;$('empty-title').textContent=loaded?'No matching learnings':'Your learning library starts here';$('empty-copy').textContent=loaded?'Try a different keyword, tag or filter.':'Add a learning manually or import a portable JSON file.';$('empty-new').hidden=loaded>0;
 $('show-more').hidden=list.length<=limit;$('skeleton').hidden=loaded>0||!loading;$('results').setAttribute('aria-busy',String(loading&&!loaded));$('new-learning').disabled=!ready;$('empty-new').disabled=!ready;
 updateSuggestions(list);
}
function setView(next){view=next;try{localStorage.setItem('learning-layout',next)}catch{}render()}
$('table-view').onclick=()=>setView('table');$('card-view').onclick=()=>setView('cards');
$('scope').onclick=e=>{const button=e.target.closest('[data-scope]');if(!button)return;scope=button.dataset.scope;for(const b of $('scope').children)b.setAttribute('aria-pressed',String(b===button));limit=60;render()};
$('review-filter').onchange=e=>{reviewFilter=e.target.value;limit=60;render()};$('publication-sort').onchange=e=>{dateOrder=e.target.value==='oldest'?'oldest':'newest';limit=60;render()};$('show-more').onclick=()=>{limit+=60;render()};
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog[open]')){e.preventDefault();$('learning-search').focus()}if(e.key==='Escape'&&!unified.open&&!document.querySelector('dialog[open]')&&selected)closeReader()});
const api=async(command,after='')=>{
 const response=await fetch(BASE+'/api'+(!command&&after?'?after='+encodeURIComponent(after):''),command?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{});
 const data=await response.json().catch(()=>({error:'Authentication or storage unavailable.'}));if(!response.ok)throw Error(data.error||'Request failed');return data;
};
async function load(){
 loading=true;ready=false;records.clear();$('retry').hidden=true;$('library-status').textContent='';refreshSearchIndex();let after='',seen=new Set();
 try{do{const data=await api(null,after);for(const r of data.records)records.set(r.id,r);if(!after)refreshSearchIndex();else render();if(data.next&&seen.has(data.next))throw Error('Repeated storage cursor');seen.add(data.next);after=data.next}while(after);
 ready=true;
 }catch(e){$('library-status').textContent=e.message;$('retry').hidden=false}
 finally{loading=false;refreshSearchIndex();$('export-json').disabled=!ready;$('export-markdown').disabled=!ready;$('choose-import').disabled=!ready}
}
$('retry').onclick=load;
function section(title,text,cls=''){const s=make('section','reader-section '+cls);s.append(make('h3','',title));if(text)s.append(make('p','',text));return s}
function openRecord(id){if(!records.has(id))return;lastFocus=id;selected=id;unified.close();$('reader').hidden=false;$('workspace').dataset.drawer='open';renderReader();render();$('close-reader').focus({preventScroll:true})}
function closeReader(){selected=null;$('reader').hidden=true;$('workspace').dataset.drawer='closed';$('reader-status').textContent='';render();[...document.querySelectorAll('[data-record-id]')].find(x=>x.dataset.recordId===lastFocus)?.focus({preventScroll:true})}
$('close-reader').onclick=closeReader;
function renderReader(){
 const r=records.get(selected);if(!r)return closeReader();
 const body=$('reader-body');body.replaceChildren();const author=make('div','reader-author'),details=make('div');details.append(r.authorUrl?safeAnchor(r.author,r.authorUrl):make('strong','',r.author),activity(r));author.append(avatar(r),details);body.append(author,make('h2','',r.title));body.lastChild.id='reader-title';
 body.append(section('AI summary / personal notes',r.summary||'No summary yet.','summary'));
 if(r.content)body.append(section('Original post',r.content));
 if(r.tags.length){const s=section('Tags');s.append(tags(r,30));body.append(s)}
 if(r.postUrl||r.links.length){const s=section('Source links');if(r.postUrl)s.append(safeAnchor('Open original post',r.postUrl,'post'));for(const l of r.links)s.append(safeAnchor(l.label,l.url,l.source==='comment'?'Comment':l.source==='post'?'Post':'Manual'));body.append(s)}
 const note=section('Provenance',['Published: '+publicationLabel(r).label+(r.publishedAt&&!r.publishedAt.match(/^\d{4}-\d{2}-\d{2}/)&&publicationLabel(r).label==='Date unknown'?' (source: '+r.publishedAt+')':''),'Captured: '+fmtDate(r.capturedAt),'Source completeness: '+r.completeness,r.completenessNote||'',!r.postUrl?'Original permalink not verified.':''].filter(Boolean).join('\n'));body.append(note);
 $('mark-reviewed').textContent=r.reviewed?'↶ Mark for review':'✓ Mark reviewed';$('reader-status').textContent='';
}
$('mark-reviewed').onclick=async()=>{const r=records.get(selected);if(!r||saving)return;await mutate({action:'review',id:r.id,revision:r.revision,reviewed:!r.reviewed},$('reader-status'),renderReader)};
$('copy-markdown').onclick=async()=>{const r=records.get(selected);if(!r)return;try{await navigator.clipboard.writeText(recordMarkdown(r));$('reader-status').textContent='Markdown copied'}catch{download(r.title+'.md',recordMarkdown(r),'text/markdown');$('reader-status').textContent='Markdown downloaded'}};
function addResource(link={}){
 const row=make('div','resource-row'),label=make('input','resource-label'),url=make('input','resource-url'),source=make('select'),remove=make('button','','×');
 label.placeholder='Label';label.maxLength=300;label.setAttribute('aria-label','Link label');label.value=link.label??'';
 url.type='url';url.placeholder='https://…';url.maxLength=2048;url.setAttribute('aria-label','Link URL');url.value=link.url??'';
 source.setAttribute('aria-label','Link source');for(const value of ['manual','post','comment']){const opt=make('option','',value[0].toUpperCase()+value.slice(1));opt.value=value;source.append(opt)}source.value=link.source??'manual';
 remove.type='button';remove.setAttribute('aria-label','Remove link');remove.onclick=()=>row.remove();row.append(label,url,source,remove);$('resource-fields').append(row);
}
$('add-resource').onclick=()=>addResource();
function editor(id=null){if(!ready){$('library-status').textContent='Wait for the library to finish loading, or retry.';return}editId=id;const r=records.get(id);$('editor-heading').textContent=r?'Edit learning':'New learning';$('learning-form').reset();$('resource-fields').replaceChildren();$('editor-status').textContent='';$('learn-url').value=r?.postUrl??'';$('learn-author').value=r?.author??'';$('learn-author-url').value=r?.authorUrl??'';$('learn-title').value=r?.title??'';$('learn-summary').value=r?.summary??'';$('learn-content').value=r?.content??'';$('learn-tags').value=r?.tags.join(', ')??'';$('learn-published').value=r?.publishedAt??'';$('learn-completeness').value=r?.completeness??'unverified';$('learn-completeness-note').value=r?.completenessNote??'';$('learn-reaction').value=r?.reaction??'';for(const input of document.querySelectorAll('[name=learn-activity]'))input.checked=(r?.activity??['manual']).includes(input.value);for(const l of r?.links??[])addResource(l);$('editor').showModal()}
$('new-learning').onclick=()=>editor();$('empty-new').onclick=()=>editor();$('edit-learning').onclick=()=>editor(selected);
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>$(b.dataset.close).close();
async function mutate(command,status,success){
 if(saving)return false;if(!ready){status.textContent='Wait for the library to finish loading, or retry.';return false}saving=true;status.textContent='Saving…';$('save-learning').disabled=true;$('mark-reviewed').disabled=true;$('confirm-delete').disabled=true;
 try{const data=await api(command);if(data.record)records.set(data.record.id,data.record);if(data.deleted)records.delete(data.deleted);refreshSearchIndex();status.textContent='Saved';success?.(data);return true}
 catch(e){status.textContent=e.message;return false}
 finally{saving=false;$('save-learning').disabled=false;$('mark-reviewed').disabled=false;$('confirm-delete').disabled=false}
}
$('learning-form').onsubmit=async e=>{e.preventDefault();const links=[...$('resource-fields').children].map(x=>({label:x.querySelector('.resource-label').value,url:x.querySelector('.resource-url').value,source:x.querySelector('select').value})).filter(l=>l.url.trim());const record={author:$('learn-author').value,authorUrl:$('learn-author-url').value,postUrl:$('learn-url').value,title:$('learn-title').value,summary:$('learn-summary').value,content:$('learn-content').value,tags:$('learn-tags').value.split(',').map(t=>t.trim()).filter(Boolean),publishedAt:$('learn-published').value,completeness:$('learn-completeness').value,completenessNote:$('learn-completeness-note').value,activity:[...document.querySelectorAll('[name=learn-activity]:checked')].map(x=>x.value),reaction:$('learn-reaction').value,links};
 const prior=records.get(editId);await mutate(prior?{action:'update',id:prior.id,revision:prior.revision,record}:{action:'create',record},$('editor-status'),data=>{$('editor').close();openRecord(data.record.id);$('reader-status').textContent='Saved'})
};
$('delete-learning').onclick=()=>{$('confirm-message').textContent='Remove “'+records.get(selected)?.title+'” from your private library? LinkedIn is unaffected.';$('confirm-dialog').showModal()};
$('cancel-delete').onclick=()=>$('confirm-dialog').close();
$('confirm-delete').onclick=()=>{const r=records.get(selected);if(r)mutate({action:'delete',id:r.id,revision:r.revision},$('confirm-message'),()=>{$('confirm-dialog').close();closeReader();$('library-status').textContent='Learning deleted.'})};
function download(name,content,type){const url=URL.createObjectURL(new Blob([content],{type})),a=make('a');a.href=url;a.download=name.replace(/[\\/:*?"<>|]/g,'-');document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),500)}
$('backup').onclick=()=>{$('backup-status').textContent=!ready?'Library not fully loaded; retry if needed.':'';$('export-json').disabled=!ready;$('export-markdown').disabled=!ready;$('choose-import').disabled=!ready;$('backup-dialog').showModal()};
function exportList(){return [...records.values()].sort(byDate)}
$('export-json').onclick=()=>download('linkedin-learning.json',JSON.stringify({schema:1,records:exportList()},null,2),'application/json');
$('export-markdown').onclick=()=>download('linkedin-learning.md',exportList().map(recordMarkdown).join('\n---\n\n'),'text/markdown');
$('choose-import').onclick=()=>$('import-file').click();
$('import-file').onchange=async()=>{
 const file=$('import-file').files[0];$('import-file').value='';if(!file||saving)return;const status=$('backup-status');saving=true;$('choose-import').disabled=true;
 try{
  if(file.size>100*1024*1024)throw Error('Import file exceeds 100 MB. Split it into smaller files.');
  const parsed=JSON.parse(await file.text()),list=Array.isArray(parsed)?parsed:parsed.schema===1?parsed.records:null;
  if(!Array.isArray(list)||list.length>100000)throw Error('Expected a portable learning JSON file with records.');
  // Validate before committing any of this file; batch by count and encoded length.
  for(const item of list)normalizeRecord(item);
  let added=0,merged=0,batch=[],bytes=0,processed=0;const flush=async()=>{if(!batch.length)return;const data=await api({action:'import',records:batch});for(const r of data.records)records.set(r.id,r);added+=data.inserted;merged+=data.merged;processed+=batch.length;status.textContent='Imported '+processed+' of '+list.length+'…';batch=[];bytes=0};
  for(const item of list){const n=new TextEncoder().encode(JSON.stringify(item)).length;if(batch.length>=40||bytes+n>1000000)await flush();batch.push(item);bytes+=n}await flush();status.textContent=added+' added · '+merged+' already present or updated';refreshSearchIndex();
 }catch(e){status.textContent=e.message+' Retry is safe; any completed records are retained.';refreshSearchIndex()}
 finally{saving=false;$('choose-import').disabled=false}
};
load();
