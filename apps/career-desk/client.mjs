import Fuse from 'fuse.js';
import {getUser as restoreIdentitySession} from '@netlify/identity';
if(document.body.dataset.careerCollaborator==='true')void restoreIdentitySession().catch(()=>{});
import {UnifiedSearch} from '../../packages/ui/unified-search.mjs';
import {parseSearch,TagSearchIndex,tagKey} from '../../packages/ui/search-facets.mjs';
import {emptyProfile,profile,fit,matchCoverage,requirementCredit,opportunity,dedupKeys,statuses,taskBundle,mailto,emptyDiscovery,profileReady,hasProfileInput,suggestRoleTracks,discoveryRank,isActiveOpportunity,normalizeSearchPreferences} from './model.mjs';
import {readCv,readDocxParagraphs} from './cv.mjs';
import {buildComparison} from './resume-comparison.mjs';
import {verifiedPdf,canSharePdf,sharePdf,privateDownload} from './pdf-sharing.mjs';
import {encode,MAX_TEMPLATE,MAX_PACK,validateWord,signature,hash,templateId,packId} from './resume-assets.mjs';
import {COVER_TEMPLATE,coverPackId,coverSignature,coverPending,coverStyle,coverStyleName} from './cover-letter.mjs';
const BASE='/tools/career-desk',$=id=>document.getElementById(id),node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const icons={settings:'<path d="M4 7h16M4 17h16M9 4v6m6 4v6"/>',share:'<path d="M12 15V3m-5 5 5-5 5 5M5 11H3v10h18V11h-2"/>',refresh:'<path d="M20 10a8 8 0 1 0-.7 6M20 4v6h-6"/>',diff:'<path d="M8 3v18M5 7h6M16 3h4v18h-4M14 9h4m-2-2v4m-2 5h4"/>',play:'<path d="m8 5 12 7-12 7V5Z"/>',check:'<path d="m5 12 4 4L19 6"/>',alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>',copy:'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',print:'<path d="M7 8V3h10v5M7 17H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-3"/><rect x="7" y="14" width="10" height="7" rx="1"/><path d="M17 11h1"/>',upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',preview:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',edit:'<path d="M16 3l5 5-12 12-6 1 1-6L16 3Z"/><path d="m13.5 5.5 5 5M4 15l5 5"/>',delete:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6M14 11v6"/>'};
const svg=k=>'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
const button=(text,fn,cls='')=>{const b=node('button',cls,text);b.type='button';b.onclick=fn;return b};
const icon=(k,title,fn)=>{const b=button('',fn,'icon-action '+(k==='delete'?'danger':''));b.title=title;b.setAttribute('aria-label',title);b.innerHTML=svg(k);return b};
const list=s=>String(s??'').split(/[,\n]/).map(x=>x.trim()).filter(Boolean);
const formatDate=s=>s?new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:'UTC'}).format(new Date(s)):'Unknown';
let p={id:'profile',revision:0,data:profile(emptyProfile)},rows=new Map(),view='opportunities',scope='active',loaded=false,busy=false,selected=null,selectedTags=[],index=new Fuse([]),tagIndex=new TagSearchIndex([]),limit=40,saveAction=null,editorReady=()=>true,deleteAction=null,pending=[],assets=new Map(),pendingTemplates=new Map();
let opportunityLayout='cards';try{const layout=localStorage.getItem('career-opportunity-layout');if(['cards','list'].includes(layout))opportunityLayout=layout}catch{}
const workerTarget=document.body.dataset.workerTarget==='true'?new URLSearchParams(location.search).get('worker'):'';
function scopedURL(path,after=''){const params=new URLSearchParams();if(after)params.set('after',after);if(workerTarget)params.set('worker',workerTarget);return path+(params.size?'?'+params:'')}
async function api(command,after=''){const r=await fetch(scopedURL(BASE+'/api',after),command?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command)}:{});const d=await r.json().catch(()=>({error:'Authentication or storage unavailable.'}));if(!r.ok)throw Error(d.error||'Request failed');return d}
function announce(msg){$('status').textContent=msg;$('status').classList.toggle('status-normal',msg==='Private workspace · no automatic sends')}
function facets(j){return [...new Set([...j.tags,j.roleTrack,j.location,j.company].filter(Boolean))]}
function rebuild(){const all=[...rows.values()];index=new Fuse(all,{keys:['data.title','data.company','data.location','data.roleTrack','data.jd','data.rationale','data.tags','data.requirements.text'],threshold:.36,ignoreLocation:true});const m=new Map();for(const r of all)for(const t of facets(r.data)){let k=tagKey(t),item=m.get(k)??{key:k,label:t,count:0};item.count++;m.set(k,item)}tagIndex=new TagSearchIndex([...m.values()]);render()}
async function load(){loaded=false;announce('Loading private workspace…');try{await refreshData();loaded=true;announce('Private workspace · no automatic sends');rebuild();if(workerTarget){renderWorker();$('worker').showModal();$('worker-title').focus({preventScroll:true});return}if(profileReady(p.data)&&p.data.dailyDiscovery&&discovery.data.state==='idle')try{await requestDiscovery({mode:'daily'})}catch(e){announce(e.message)}}catch(e){announce(e.message);const retry=button('Retry',load);$('status').append(' ',retry)}finally{render()}}
async function saveProfile(data){p=await api({action:'save-profile',revision:p.revision,data});rebuild();return p}
async function saveJob(data,r=null){const result=await api({action:'save-job',id:r?.id,revision:r?.revision??0,data});result.draftHash=result.data.draft?await signature(result.data.draft):'';result.coverHash=result.data.draft?.cover?await coverSignature(result.data):'';rows.set(result.id,result);rebuild();return result}
function tagToggle(t){if(selectedTags.some(x=>x.key===t.key))selectedTags=selectedTags.filter(x=>x.key!==t.key);else selectedTags.push({key:t.key,label:t.label});const q=parseSearch($('search').value);if(q.tagMode)$('search').value=q.text;limit=40;render()}
const unified=new UnifiedSearch({root:$('unified-search'),input:$('search'),chips:$('search-chips'),clear:$('clear'),popover:$('popover'),listbox:$('suggestions'),onInput:()=>{limit=40;render()},onTag:tagToggle,onRemove:key=>{selectedTags=selectedTags.filter(t=>t.key!==key);limit=40;render()},onNote:openReader,onClear:()=>{selectedTags=[];$('search').value='';limit=40;render()}});
function sorted(){const parsed=parseSearch($('search').value),base=parsed.text?index.search(parsed.text).map(x=>x.item):[...rows.values()];const s=$('sort').value,f=$('filter').value,items=base.filter(r=>(!f||r.data.status===f)&&selectedTags.every(t=>facets(r.data).some(v=>tagKey(v)===t.key))&&(scope==='all'||isActiveOpportunity(r.data,p.data)));const byDate=(a,b)=>{let x=a.data.postedAt||a.updatedAt,y=b.data.postedAt||b.updatedAt;return x.localeCompare(y)||a.id.localeCompare(b.id)};return items.sort((a,b)=>{if(s==='newest')return byDate(b,a);if(s==='oldest')return byDate(a,b);const x=discoveryRank(a.data,p.data),y=discoveryRank(b.data,p.data);return Number(y.active)-Number(x.active)||Number(y.confirmed)-Number(x.confirmed)||(y.score??-1)-(x.score??-1)||y.priority-x.priority||byDate(b,a)})}
function jobTags(j){const tags=node('div','tag-list');for(const v of j.tags.slice(0,3))tags.append(button('#'+v,()=>tagToggle({key:tagKey(v),label:v})));return tags}
function jobOpen(r,cls){const open=button(r.data.title,()=>openReader(r.id),cls);open.dataset.record=r.id;open.setAttribute('aria-label',r.data.title);return open}
function jobCard(r){const j=r.data,rank=discoveryRank(j,p.data),c=node('article','soft-card job-card');c.dataset.tone=rank.confirmed||j.researchPriority==='promising'?'teal':'blue';c.dataset.priority=j.researchPriority;c.onclick=e=>{if(!e.target.closest('button,a,input,select'))openReader(r.id)};const open=jobOpen(r,'card-open');c.append(node('span','muted',j.company+' · '+(j.location||'Location unspecified')),open,node('span','badge',rank.label),...(rank.score===null?[]:[node('span','opportunity-cv-coverage',Math.round(rank.score)+'% CV match')]),node('p','muted',j.rationale?j.rationale.slice(0,170):j.jd?j.jd.slice(0,150):'Review job requirements and source.'));const foot=node('div','card-foot');foot.append(node('span','muted',j.status+' · '+formatDate(j.postedAt)),node('span','muted',rank.confirmed?'Requirements confirmed':'Open details →'));c.append(jobTags(j),foot);return c}
function jobListRow(r){
 const j=r.data,rank=discoveryRank(j,p.data),coverage=matchCoverage(j,p.data),row=node('div','opportunity-row');row.setAttribute('role','row');row.dataset.recordRow=r.id;
 row.onclick=e=>{if(!e.target.closest('button,a,input,select'))openReader(r.id)};
 const cell=(label,...children)=>{const c=node('div','opportunity-cell');c.setAttribute('role','cell');const caption=node('span','opportunity-cell-label',label);caption.setAttribute('aria-hidden','true');c.append(caption,...children);return c};
 const open=jobOpen(r,'opportunity-open');open.replaceChildren(node('span','opportunity-role',j.title),node('span','opportunity-company',j.company||'Company unspecified'));
 const match=node('div');match.append(node('span','badge',rank.label));if(coverage.percent!==null){const evidence=node('span','opportunity-cv-coverage',coverage.percent+'% CV match');evidence.title='Weighted required-criteria fit, not a hiring probability';match.append(evidence)}
 row.append(cell('Role & company',open),cell('Location',node('span','',j.location||'Location unspecified')),cell('Match assessment',match),cell('Status',node('span','badge',j.status)),cell('Posted',node('span','',formatDate(j.postedAt))),cell('Tags',j.tags.length?jobTags(j):node('span','muted','—')));return row;
}
function renderOpportunityLayout(items){
 const shown=items.slice(0,limit),cards=opportunityLayout==='cards',focusId=document.activeElement?.dataset.record;
 $('card-view').setAttribute('aria-pressed',String(cards));$('list-view').setAttribute('aria-pressed',String(!cards));
 $('cards').hidden=!cards||!shown.length;$('opportunity-list').hidden=cards||!shown.length;
 $('cards').replaceChildren(...(cards?shown.map(jobCard):[]));$('opportunity-rows').replaceChildren(...(cards?[]:shown.map(jobListRow)));
 if(focusId){[...document.querySelectorAll('[data-record]')].find(x=>x.dataset.record===focusId)?.focus({preventScroll:true})}
}
function setOpportunityLayout(layout){opportunityLayout=layout;try{localStorage.setItem('career-opportunity-layout',layout)}catch{}render()}
$('list-view').onclick=()=>setOpportunityLayout('list');$('card-view').onclick=()=>setOpportunityLayout('cards');

function render(){const ready=loaded&&profileReady(p.data);$('onboarding').hidden=!loaded||ready;$('workspace-intro').hidden=!ready;document.querySelector('.tabs').hidden=!ready;$('backup').hidden=!ready;$('discovery').hidden=!ready||view==='profile';$('job-view').hidden=!ready||view==='profile';$('profile-view').hidden=!ready||view!=='profile';$('new-job').hidden=!ready||view==='profile';$('new-job').disabled=!ready;if(!ready){if(loaded)fillIntake();return}$('workspace-title').textContent=view==='profile'?'Your profile':'Opportunities';$('workspace-subtitle').textContent=view==='profile'?'Your experience and job search preferences.':'Discover, review and track your opportunities.';$('list-heading').textContent='Opportunities';$('list-heading').classList.add('sr');renderDiscovery();for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===view));if(view==='profile'){renderProfile();return}for(const b of document.querySelectorAll('[data-job-scope]'))b.setAttribute('aria-pressed',String(b.dataset.jobScope===scope));let items=sorted(),q=parseSearch($('search').value);$('result-count').textContent=items.length+' '+(items.length===1?'opportunity':'opportunities');renderOpportunityLayout(items);$('empty').hidden=items.length>0;$('empty').querySelector('h2').textContent=discoveryPending()?'Your first search is underway':'No matching opportunities yet';$('empty').querySelector('p').textContent=discoveryPending()?'New opportunities will appear here when the discovery worker completes.':scope==='active'?'Scan for jobs, adjust your filters or switch to All to see your history.':'Add a role or change your search filters.';$('empty-add').hidden=false;$('more').hidden=items.length<=limit;unified.setState({selected:selectedTags,tags:tagIndex.search(q.tagMode?q.tagQuery:q.text).slice(0,8).map(({item,ranges})=>({type:'tag',...item,ranges,selected:selectedTags.some(x=>x.key===item.key)})),notes:q.text?items.slice(0,4).map(r=>({type:'note',key:r.id,label:r.data.title,meta:r.data.company,ranges:[]})):[],tagMode:q.tagMode,pending:false,singular:'opportunity',plural:'opportunities',facetHeading:'Suggested filters',resultHeading:'Matching jobs'})}
document.querySelector('.tabs').onclick=e=>{const b=e.target.closest('[data-view]');if(!b)return;view=b.dataset.view;unified.close();render()};const historicalStatuses=['Applied','Rejected','Archived'];$('job-scope').onclick=e=>{const b=e.target.closest('[data-job-scope]');if(!b)return;scope=b.dataset.jobScope;if(scope==='active'&&historicalStatuses.includes($('filter').value))$('filter').value='';limit=40;unified.close();render()};$('sort').onchange=()=>{limit=40;render()};$('filter').onchange=()=>{if(historicalStatuses.includes($('filter').value))scope='all';limit=40;render()};$('more').onclick=()=>{limit+=40;render()};document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&profileReady(p.data)&&view!=='profile'&&!document.querySelector('dialog[open]')){e.preventDefault();$('search').focus()}});
const profileLabels={linkedinUrl:'LinkedIn profile URL',name:'Candidate name',headline:'Professional headline',coverContact:'Cover letter contact line (optional)',summary:'Profile summary',roles:'Role tracks',locations:'Target locations (in priority order)',seniority:'Seniority',industries:'Industries',workMode:'Work arrangements',workAuthorization:'Work authorization / relocation',salary:'Salary preference (optional)',targetCompanies:'Target companies',excludedCompanies:'Excluded companies',schedule:'Preferred search time',timezone:'Time zone'};
const listFields=new Set(['roles','locations','seniority','industries','workMode','targetCompanies','excludedCompanies']);
const field=(name,label,value='',type='text',wide=false,opts=[])=>{
 const wrapper=node('label','label '+(wide?'wide':'')),caption=node('span','',label),control=document.createElement(type==='textarea'?'textarea':type==='select'?'select':'input');
 control.name=name;control.setAttribute('aria-label',label);
 if(type==='textarea'){control.rows=5;control.value=value??''}
 else if(type==='select'){for(const v of opts){const option=node('option','',v);option.value=v;control.append(option)}control.value=value??''}
 else{control.type=type;control.value=value??''}
 wrapper.append(caption,control);return wrapper;
};
function formFields(fields){const grid=node('div','form-grid');grid.append(...fields);return grid}
function statusControl(value){const control=field('status','Application status',value,'select',false,statuses);control.className='status-control';return control}
function syncEditorSave(){$('save').disabled=busy||!editorReady()}
function showEditor(title,fields,fn,headerField=null,ready=()=>true){if(!loaded)return;const slot=$('editor-status-control');slot.replaceChildren(...(headerField?[headerField]:[]));slot.hidden=!headerField;saveAction=fn;editorReady=ready;$('save').textContent='Save';$('editor-title').textContent=title;$('editor-fields').replaceChildren(fields);$('editor-status').textContent='';syncEditorSave();$('editor').showModal();$('editor-title').focus({preventScroll:true})}
$('editor-form').onsubmit=async e=>{e.preventDefault();if(busy||!editorReady())return;busy=true;syncEditorSave();try{await saveAction(Object.fromEntries(new FormData(e.currentTarget)),e.currentTarget);$('editor').close();if($('reader').open&&selected)renderReader();announce(['Scan companies','Check job'].includes($('save').textContent)?'Private workspace · no automatic sends':'Saved privately')}catch(err){$('editor-status').textContent=err.message}finally{busy=false;syncEditorSave()}};
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>$(b.dataset.close).close();
const templateFor=id=>assets.get(templateId(id)),packFor=r=>{const t=templateFor(r.data.draft?.resumeVariantId),a=assets.get(packId(r.id));return t&&a&&a.draftHash===r.draftHash&&a.templateHash===t.templateHash?a:null};
async function fileBase64(file,limit){if(!file||file.size<1||file.size>limit)throw Error('Choose a file within '+Math.floor(limit/1000)+' KB.');return encode(new Uint8Array(await file.arrayBuffer()))}
async function attachTemplate(cv,file){const data={name:file.name,docx:await fileBase64(file,MAX_TEMPLATE)},a=await api({action:'save-template',id:cv.id,revision:templateFor(cv.id)?.revision??0,data});assets.set(a.id,a);return a}
async function persistPendingTemplates(){for(const cv of p.data.resumes){const file=pendingTemplates.get(cv.id);if(file){try{await attachTemplate(cv,file);pendingTemplates.delete(cv.id)}catch{announce('CV text saved. Attach the editable Word source from Profile & preferences if needed.')}}}}
function chooseTemplate(cv){const input=node('input');input.type='file';input.accept='.docx';input.hidden=true;document.body.append(input);input.onchange=async()=>{const f=input.files[0];input.remove();if(!f)return;try{await attachTemplate(cv,f);render();if($('reader').open)renderReader();announce('Editable source saved privately');}catch(e){announce(e.message)}};input.click()}
const fileLink=(label,path,cls='',preview=false)=>{const a=node('a','file-action '+cls,label);a.href=scopedURL(BASE+'/'+path);if(preview){a.target='_blank';a.rel='noopener noreferrer'}else{a.setAttribute('download','');a.dataset.mobileFile='true'}return a};
const jobFile=(r,label,name,cls='',preview=false)=>fileLink(label,'documents/'+r.id+'/'+name,cls,preview);
const originalLink=cv=>fileLink('Download original','templates/'+encodeURIComponent(cv.id)+'/original.docx');
const mobileFiles=matchMedia('(max-width: 767px)');
function fileActionLabel(el,kind,label,accessible){el.replaceChildren();el.insertAdjacentHTML('beforeend',svg(kind));el.append(node('span','',label));el.setAttribute('aria-label',accessible);if(!el.disabled)el.title=accessible}
function syncFileAction(el){const {fileLabel,labelDesktop,labelMobile}=el.dataset;if(mobileFiles.matches)fileActionLabel(el,'share','Share '+fileLabel,labelMobile);else fileActionLabel(el,'download',fileLabel,labelDesktop)}
const compactAction=(el,kind,label,accessible)=>{el.classList.add('compact-file');if(kind==='download'&&el.dataset.mobileFile){el.dataset.fileLabel=label;el.dataset.labelDesktop=accessible;el.dataset.labelMobile='Share '+accessible.replace(/^(Download|Export) /i,'');syncFileAction(el)}else fileActionLabel(el,kind,label,accessible);return el};
const desktopDownload=el=>{el.classList.add('desktop-download');return el};
mobileFiles.addEventListener('change',()=>{document.querySelectorAll('[data-file-label]').forEach(syncFileAction);syncGeneratedLabels()});

// Only retain verified PDF bytes while the current Application Studio is open.
// Prefetch on capable devices so a tap can invoke the native share sheet synchronously.
const pdfEntries=new Map();
function pdfEntry(r,kind,asset){
 const resume=kind==='resume',downloadName=resume?'resume.pdf':'cover-letter.pdf',label=resume?'Resume':'Cover letter';
 const entry={kind,label,download:scopedURL(BASE+'/documents/'+r.id+'/'+downloadName),expected:asset.pdfHash,controller:new AbortController(),file:null,promise:null};
 pdfEntries.set(kind,entry);if(typeof navigator.share==='function'&&typeof navigator.canShare==='function')void loadPdf(entry).catch(()=>{});
 return entry;
}
function loadPdf(entry){
 if(entry.file)return Promise.resolve(entry.file);
 if(!entry.promise)entry.promise=verifiedPdf(entry.download,entry.expected,entry.controller.signal).then(file=>{entry.file=file;return file}).catch(e=>{entry.promise=null;throw e});
 return entry.promise;
}
function pdfActions(r,kind,asset){
 const entry=pdfEntry(r,kind,asset),resume=kind==='resume',link=compactAction(jobFile(r,resume?'Preview PDF':'Preview cover letter PDF',resume?'resume-preview.pdf':'cover-preview.pdf','',true),'preview','Preview',resume?'Preview PDF':'Preview cover letter PDF');
 const share=compactAction(button('Share PDF',()=>shareFromStudio(entry,share)),'share','Share',resume?'Share resume PDF':'Share cover letter PDF');
 return [link,share];
}
function clearPdfEntries(){for(const entry of pdfEntries.values())entry.controller.abort();pdfEntries.clear()}
$('reader').addEventListener('close',clearPdfEntries);
async function nativeShare(entry,status){
 if(!entry.file||!canSharePdf(entry.file)){status.textContent='File sharing is unavailable in this browser. Use Download or Preview PDF.';return false}
 try{await sharePdf(entry.file);return true}catch(e){if(e?.name==='AbortError')return true;status.textContent='Sharing could not open. Try again or download the PDF.';return false}
}
function shareFromStudio(entry,trigger){
 const status=$('reader-status'),fallback=()=>openMobileShare({title:entry.label+' PDF',load:()=>loadPdf(entry),download:entry.download,trigger});
 if(entry.file&&canSharePdf(entry.file)){void nativeShare(entry,status).then(ok=>{if(!ok&&pdfEntries.get(entry.kind)===entry&&$('reader').open)void fallback()});return}
 // Fetching can outlive user activation. Preserve the explicit Share/Save fallback.
 void fallback();
}

// Share fallback for all user-facing files. No duplicate download in the normal
// toolbar; unsupported MIME/browser or expired activation has an explicit fallback.
let mobileShareSession=null;
function saveFile(file){const url=URL.createObjectURL(file),a=node('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function closeMobileShare(){const c=mobileShareSession;mobileShareSession=null;c?.abort.abort();$('mobile-share-go').disabled=true;$('mobile-share-save').hidden=true;if(c?.trigger?.isConnected)c.trigger.focus({preventScroll:true})}
$('mobile-share-dialog').addEventListener('close',()=>{if(!$('mobile-share-dialog').open)closeMobileShare()});
async function offerShare(c){if(mobileShareSession!==c||!c.file||c.sharing)return;c.sharing=true;const status=$('mobile-share-status'),go=$('mobile-share-go');go.disabled=true;try{await sharePdf(c.file);if(mobileShareSession===c)$('mobile-share-dialog').close()}catch(e){if(mobileShareSession!==c)return;if(e?.name==='AbortError')$('mobile-share-dialog').close();else{status.textContent='Sharing could not open. Try again or save the file.';$('mobile-share-save').hidden=false;go.disabled=false}}finally{c.sharing=false}}
async function openMobileShare({title,load,download,trigger,file}){
 if(mobileShareSession)return;const abort=new AbortController(),c={abort,trigger,download,file};mobileShareSession=c;
 const dialog=$('mobile-share-dialog'),status=$('mobile-share-status'),go=$('mobile-share-go'),save=$('mobile-share-save');
 $('mobile-share-title').textContent=title;status.textContent='Preparing file…';go.disabled=true;save.hidden=true;dialog.showModal();$('mobile-share-title').focus({preventScroll:true});
 try{c.file=file||await load(abort.signal);if(mobileShareSession!==c||abort.signal.aborted)return;
  if(canSharePdf(c.file)){go.disabled=false;status.textContent='Ready to share the actual file.';if(navigator.userActivation?.isActive)void offerShare(c)}
  else{status.textContent='File sharing is unavailable in this browser. Save a copy instead.';save.hidden=false}
 }catch{if(mobileShareSession===c){status.textContent='Could not prepare the file. Save a copy or try again.';save.hidden=!download}}
}
compactAction($('mobile-share-go'),'share','Share','Share prepared file');
compactAction($('mobile-share-save'),'download','Save file','Save file');
$('mobile-share-go').onclick=()=>{if(mobileShareSession)void offerShare(mobileShareSession)};
$('mobile-share-save').onclick=()=>{const c=mobileShareSession;if(!c)return;if(c.download){const a=node('a');a.href=c.download;a.download='';document.body.append(a);a.click();a.remove()}else if(c.file)saveFile(c.file);$('mobile-share-dialog').close()};
document.addEventListener('click',e=>{const a=e.target.closest('a[data-mobile-file]');if(!mobileFiles.matches||!a||a.classList.contains('desktop-download')||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();const path=a.getAttribute('href');void openMobileShare({title:a.dataset.labelMobile||'Share file',load:signal=>privateDownload(path,signal),download:path,trigger:a})});
function syncGeneratedLabels(){for(const [id,label,desktop] of [['draft-task','tailoring task','Export tailoring task'],['export-all','workspace JSON','Download JSON'],['export-md','Markdown','Download Markdown']]){const el=$(id);if(!mobileFiles.matches&&id!=='draft-task'){el.replaceChildren(document.createTextNode(desktop));el.removeAttribute('aria-label');el.removeAttribute('title');el.classList.remove('compact-file')}else{el.classList.add('compact-file');fileActionLabel(el,mobileFiles.matches?'share':'download',mobileFiles.matches?'Share '+label:desktop,mobileFiles.matches?'Share '+label:desktop)}}}

const disabledFile=label=>{const b=button(label,()=>{},'file-pending');b.disabled=true;b.title='Waiting for verified formatted files';return b};
let copySequence=0;function copyField(input,label){const value=input.value,request=++copySequence;const fallback=()=>{if(request===copySequence)selectForCopy(input,label)};try{if(navigator.clipboard?.writeText){navigator.clipboard.writeText(value).then(()=>{if(request===copySequence)$('reader-status').textContent=label+' copied'}).catch(fallback);return}}catch{}fallback()}
function selectForCopy(input,label){input.focus();input.select();if(input.setSelectionRange)input.setSelectionRange(0,input.value.length);$('reader-status').textContent=label+' selected. Use your device’s Copy action.'}
function readOnlyField(label,value,multi=false){const wrapper=node('label','label mail-field');wrapper.append(node('span','',label));const el=node(multi?'textarea':'input');el.value=value;el.readOnly=true;el.setAttribute('aria-label',label);if(multi)el.rows=5;wrapper.append(el);return {wrapper,el}}
function templateStatus(cv){const t=templateFor(cv.id),el=node('div','template-status');el.append(node('p','muted',t?'Original editable Word attached · '+t.name:'No editable Word source attached'));el.append(node('p','muted','The Word template preserves export formatting. Replacing it keeps your saved CV text unchanged.'));const actions=node('div','actions wrap');actions.append(compactAction(button(t?'Replace template':'Attach original Word',()=>chooseTemplate(cv)),'upload',t?'Replace template':'Attach template',t?'Replace template':'Attach original Word'));if(t)actions.append(compactAction(originalLink(cv),'download','Original Word','Download original'));el.append(actions);return el}
const coverPreference=()=>assets.get(COVER_TEMPLATE),customCover=()=>coverPreference()?.templateHash?coverPreference():null,currentCoverStyle=()=>coverStyle(coverPreference()),currentCoverName=()=>coverStyleName(coverPreference());
const coverFor=r=>{const a=assets.get(coverPackId(r.id));return a?.pdfHash&&a.draftHash===r.coverHash?a:null};
const isCoverPending=r=>coverPending(r,assets.get(coverPackId(r.id)));
async function updateCoverTemplate(style){if(busy)return;busy=true;try{const a=await api({action:'set-cover-template-style',revision:coverPreference()?.revision??0,data:{style}});assets.set(a.id,a);render();announce('Cover letter template preference saved. Existing exported letters are unchanged.')}catch(e){announce(e.message)}finally{busy=false}}
function chooseCoverTemplate(){
 const input=node('input');input.type='file';input.accept='.docx';input.hidden=true;document.body.append(input);
 input.onchange=async()=>{const f=input.files[0];input.remove();if(!f||busy)return;busy=true;try{const a=await api({action:'save-cover-template',revision:coverPreference()?.revision??0,data:{name:f.name,docx:await fileBase64(f,MAX_TEMPLATE)}});assets.set(a.id,a);render();announce('Cover template saved privately and selected for future letters.')}catch(e){announce(e.message)}finally{busy=false}};
 input.click();
}
function renderCoverTemplates(){
 const el=$('cover-template-cards');if(!el)return;const t=customCover(),active=currentCoverStyle();
 function builtIn(style,route,title,description){
  const card=node('article','soft-card cover-template-card'),head=node('div','section-head'),actions=node('div','actions wrap');
  head.append(node('h3','',title),node('span','badge',active===style?'Current template':'Available'));card.append(head,node('p','muted',description));
  const label=style==='professional'?'default':'Editorial';
  actions.append(compactAction(fileLink('Preview '+label,'cover-templates/'+route+'/preview.html','',true),'preview','Preview','Preview '+label+' cover letter'),compactAction(fileLink('Download sample','cover-templates/'+route+'/original.docx'),'download','Word sample',style==='professional'?'Download editable cover template sample':'Download Editorial cover template sample'));
  if(active!==style)actions.append(compactAction(button('Use template',()=>updateCoverTemplate(style)),'check','Use template',style==='professional'?'Use professional default':'Use Editorial cover letter template'));
  card.append(actions);return card;
 }
 const def=builtIn('professional','default','Professional default','A clean business letter with a subtle navy letterhead and traditional typography.');
 const editorial=builtIn('editorial','editorial','Editorial','Warm ivory paper, a refined 36 pt name and airy two-column letterhead.');
 const custom=node('article','soft-card cover-template-card'),ch=node('div','section-head'),ca=node('div','actions wrap');ch.append(node('h3','','Use my own template'));if(t)ch.append(node('span','badge',active==='custom'?'Current template':'Saved template'));custom.append(ch,node('p','muted',t?t.name:'Upload an editable Word template with your preferred letterhead, type and colors.'));
 custom.append(node('p','muted','Use the editable sample or add a standalone {{cover_letter}} paragraph. Existing rendered letters remain unchanged unless regenerated.'));
 ca.append(compactAction(button(t?'Replace template':'Upload template',chooseCoverTemplate),'upload',t?'Replace template':'Upload template',t?'Replace cover letter template':'Upload cover letter template'));
 if(t){ca.append(compactAction(fileLink('Original Word','cover-templates/custom/original.docx'),'download','Original Word','Download custom cover letter template'));if(active!=='custom')ca.append(compactAction(button('Use template',()=>updateCoverTemplate('custom')),'check','Use template','Use custom cover letter template'))}
 custom.append(ca);el.replaceChildren(def,editorial,custom);
}
async function regenerateCover(r){if(busy)return;busy=true;try{const a=await api({action:'request-cover-format',id:r.id,revision:r.revision});assets.set(a.id,a);renderReader();$('reader-status').textContent='Cover letter regeneration queued. Current downloads remain available.'}catch(e){$('reader-status').textContent=e.message}finally{busy=false}}
function renderProfile(){const panel=node('article','soft-card profile-panel');panel.append(node('h2','',p.data.name||'Your professional profile'),node('p','muted',p.data.headline||'Add role tracks, locations and candidate evidence.'));const dl=node('dl');for(const [k,label] of Object.entries(profileLabels)){if(['name','headline'].includes(k))continue;const item=node('div');item.append(node('dt','',label),node('dd','',Array.isArray(p.data[k])?p.data[k].join(' · ')||'Not set':p.data[k]||'Not set'));dl.append(item)}panel.append(dl);$('profile-content').replaceChildren(panel);$('edit-profile').disabled=$('profile-import').disabled=!loaded;
 const card=(r,type)=>{const c=node('article','soft-card profile-card');c.append(node('h2','',type==='evidence'?r.source:r.name),node('p','',type==='evidence'?r.claim:r.text.slice(0,360)));if(type==='evidence')c.append(node('span','badge',r.basis==='cv-backed'?'CV-backed':r.verified?'Candidate confirmed':'Unverified'));const a=node('div','actions');a.append(icon('edit','Edit '+type,()=>editProfileItem(type,r)),icon('delete','Delete '+type,()=>confirmDelete('Remove this '+type+' from the profile? Existing drafts may reference it.',()=>saveProfile({...p.data,[type==='evidence'?'evidence':'resumes']:p.data[type==='evidence'?'evidence':'resumes'].filter(x=>x.id!==r.id)}))));c.append(a);if(type==='resume')c.append(templateStatus(r));return c};
 $('evidence-cards').replaceChildren(...p.data.evidence.map(x=>card(x,'evidence')));$('resume-cards').replaceChildren(...p.data.resumes.map(x=>card(x,'resume')));if(!p.data.evidence.length)$('evidence-cards').append(node('p','muted','No evidence yet. CV-backed claims will be added during discovery, or add an exact CV excerpt.'));if(!p.data.resumes.length)$('resume-cards').append(node('p','muted','No resume variants yet. Paste text from a candidate-approved CV.'));$('add-evidence').disabled=$('add-resume').disabled=!loaded;renderCoverTemplates()}
$('profile-import').onclick=()=>$('profile-file').click();
$('profile-file').onchange=async()=>{const f=$('profile-file').files[0];$('profile-file').value='';if(!f)return;try{if(f.size>1000000)throw Error('Profile file exceeds 1 MB');const payload=JSON.parse(await f.text());if(payload.schema!==1||!['career-desk-profile','career-desk-workspace'].includes(payload.type)||!payload.profile)throw Error('Expected a Career Desk profile or workspace JSON file');const next=profile(payload.profile);for(const e of next.evidence)if(e.basis!=='cv-backed')e.verified=false;const preview=node('div');preview.append(node('h2','',next.name||'Imported candidate'),node('p','muted',next.evidence.length+' evidence claims · '+next.resumes.length+' resume variants'),node('p','','Existing profile and preferences will be replaced. Exact CV-backed evidence is verified automatically; other imported confirmations are reset. Opportunities and drafts remain unchanged.'));const c=node('input');c.type='checkbox';c.required=true;c.name='replace';const l=node('label','inline-check');l.append(c,'Replace current profile with this file');preview.append(l);showEditor('Review profile import',preview,async()=>{intakeInitialized=false;await saveProfile(next);if(profileReady(p.data)&&discovery.data.state==='idle')await requestDiscovery({mode:'daily'})})}catch(e){announce(e.message)}};
$('edit-profile').onclick=()=>{const fields=formFields(Object.entries(profileLabels).map(([k,l])=>field(k,l,Array.isArray(p.data[k])?p.data[k].join(', '):p.data[k],k==='summary'?'textarea':k==='schedule'?'time':k==='linkedinUrl'?'url':'text',k==='summary')));const label=node('label','inline-check wide'),check=node('input');check.type='checkbox';check.name='dailyDiscovery';check.checked=p.data.dailyDiscovery;label.append(check,' Automatic daily discovery');fields.append(label);showEditor('Profile & preferences',fields,async data=>{for(const k of listFields)data[k]=list(data[k]);await saveProfile({...p.data,...data,dailyDiscovery:data.dailyDiscovery==='on'})})};
function editResumeVariant(r={}){
 const id=r.id||crypto.randomUUID(),grid=formFields([]),nameField=field('name','Variant name',r.name),textField=field('text','Resume text',r.text,'textarea',true);
 const name=nameField.querySelector('input'),text=textField.querySelector('textarea'),upload=node('div','wide resume-upload-panel'),file=node('input'),status=node('p','muted'),use=button('Use extracted text',()=>{if(extracted)text.value=extracted;use.hidden=true;status.textContent='Resume text updated from the selected file.';syncEditorSave()});
 let extractingFile=false,extracted='',wordFile=null;
 const resumeContent=()=>text.value.trim()||extracted;
 const resumeName=()=>name.value.trim()||'Pasted resume';
 const ready=()=>!extractingFile&&!!resumeContent()&&resumeContent().length<=22000&&resumeName().length<=200;
 name.maxLength=200;text.maxLength=22000;
 for(const input of [name,text])input.addEventListener('input',syncEditorSave);
 file.type='file';file.id='resume-upload-file';file.accept='.pdf,.docx,.txt,.md';file.hidden=true;file.setAttribute('aria-label','Resume file');use.hidden=true;
 const choose=compactAction(button('Upload resume file',()=>file.click()),'upload','Upload resume file','Upload resume file');
 const actions=node('div','actions wrap');actions.append(choose,use);
 status.setAttribute('role','status');status.textContent='PDF, DOCX or text up to 10 MB. An editable DOCX up to 600 KB can also be attached as the formatting template.';
 upload.append(node('strong','','Upload a resume'),actions,file,status);
 grid.append(upload,nameField,textField,node('p','muted wide','Upload a readable file, paste the resume text, or provide both. A file is not required if text is supplied. If left empty, the name comes from the filename or defaults to Pasted resume.'));
 file.onchange=async()=>{
  const f=file.files[0];file.value='';if(!f||extractingFile||busy)return;
  extractingFile=true;choose.disabled=true;wordFile=null;extracted='';syncEditorSave();use.hidden=true;status.textContent='Reading '+f.name+' privately…';
  try{
   const t=await readCv(f);if(!grid.isConnected||!$('editor').open)return;
   extracted=t;if(!name.value.trim())name.value=f.name.slice(0,200);
   if(!text.value.trim()||text.value.trim()===t){text.value=t;status.textContent='Text extracted from '+f.name+'. Review before saving.'}
   else{use.hidden=false;status.textContent='Read '+f.name+'. Existing text is preserved; choose Use extracted text to replace it.'}
   if(/\.docx$/i.test(f.name)){
    if(f.size<=MAX_TEMPLATE){try{validateWord(new Uint8Array(await f.arrayBuffer()));wordFile=f;status.textContent+=' Original Word will be attached.'}catch{status.textContent+=' The original Word template is unsupported; text can still be saved.'}}
    else status.textContent+=' Original Word exceeds the 600 KB template limit; text can still be saved.';
   }
  }catch(e){if(grid.isConnected)status.textContent=e.message+' Paste readable resume text to continue.'}
  finally{extractingFile=false;if(grid.isConnected&&$('editor').open){choose.disabled=false;syncEditorSave()}}
 };
 showEditor(r.id?'Edit resume':'Add resume',grid,async d=>{
  if(extractingFile)throw Error('Wait until the file has been read.');
  const value=resumeContent();if(!ready())throw Error('Upload a readable resume file or paste the resume text.');
  const cv={id,name:resumeName(),text:value};
  await saveProfile({...p.data,resumes:[...p.data.resumes.filter(x=>x.id!==id),cv]});
  if(wordFile){try{await attachTemplate(cv,wordFile)}catch(e){throw Error('Resume text saved privately. The original Word attachment failed; click Save to retry, or attach it from the resume card.')}render()}
 },null,ready);
}
function editProfileItem(type,r={}){
 if(type==='resume')return editResumeVariant(r);
 const fields=[field('source','Source resume / document',r.source),field('claim','Exact evidence / achievement',r.claim,'textarea',true)],label=node('label','inline-check wide'),check=node('input');
 check.type='checkbox';check.name='verified';check.checked=r.basis!=='cv-backed'&&!!r.verified;label.append(check,'Confirm manually only if this claim is not in a CV');fields.push(label);
 showEditor((r.id?'Edit ':'Add ')+'evidence',formFields(fields),async d=>{
  const x={...d,id:r.id||crypto.randomUUID(),verified:d.verified==='on',cvProof:d.claim===r.claim&&d.source===r.source?r.cvProof:[]};
  await saveProfile({...p.data,evidence:[...p.data.evidence.filter(x=>x.id!==r.id),x]})
 })
}
$('add-evidence').onclick=()=>editProfileItem('evidence');$('add-resume').onclick=()=>editProfileItem('resume');
function requirementRow(r={}){const wrap=node('div','requirement');const grid=formFields([field('requirement','Requirement',r.text,'text',true),field('kind','Type',r.kind||'required','select',false,['required','preferred']),field('state','Match',r.state||'unknown','select',false,['unknown','met','gap'])]);const credit=field('partialCredit','Partial credit',r.partialCredit==null?'auto':String(r.partialCredit),'select',false,['auto','0','25','50','75']);const select=credit.querySelector('select');for(const o of select.options)o.textContent=o.value==='auto'?'Auto (legacy 50%)':o.value+'%';const state=grid.querySelector('[name=state]');const sync=()=>{credit.hidden=state.value!=='unknown';select.disabled=state.value!=='unknown'};state.addEventListener('change',sync);sync();grid.append(credit);const ev=node('div','wide');ev.append(node('p','muted','Select applicable CV-backed claims. Existing unverified context is retained but is not a full match.'));for(const x of p.data.evidence.filter(x=>x.verified||(r.evidenceIds||[]).includes(x.id))){const l=node('label','inline-check'),c=node('input');c.type='checkbox';c.dataset.evidence=x.id;c.checked=(r.evidenceIds||[]).includes(x.id);l.append(c,node('span','',x.claim.slice(0,160)));ev.append(l)}grid.append(ev);wrap.append(grid,button('Remove requirement',()=>wrap.remove(),'danger'));return wrap}
function editJob(r=null){let j=r?.data??{};const fields=formFields([field('title','Job title',j.title),field('company','Employer',j.company),field('location','Location',j.location),field('roleTrack','Role track',j.roleTrack),field('seniority','Seniority',j.seniority),field('externalId','Employer job ID (optional)',j.externalId),field('url','Source URL',j.url,'url',true),field('source','Discovery mode',j.source||'manual','select',false,['manual','daily','company']),field('sourceStatus','Source status',j.sourceStatus||'unverified','select',false,['unverified','open','closed']),field('postedAt','Posted date',j.postedAt,'date'),field('checkedAt','Source checked date',j.checkedAt,'date'),field('tags','Tags (comma separated)',j.tags?.join(', ')),field('jd','Job description',j.jd,'textarea',true),field('rationale','Fit rationale / notes',j.rationale,'textarea',true),field('contactName','Contact name (optional)',j.contactName)]);const section=node('div','wide'),requirements=node('div');section.append(node('h2','','Requirements'),node('p','muted','Use Met only for full source-backed coverage. For Unknown, assign partial credit proportional to documented support; use 0% for missing mandatory qualifications.'),requirements,button('＋ Add requirement',()=>requirements.append(requirementRow())));for(const q of j.requirements||[])requirements.append(requirementRow(q));fields.append(section);showEditor(r?'Edit opportunity':'New opportunity',fields,async d=>{const req=[...requirements.children].map(el=>({text:el.querySelector('[name=requirement]').value,kind:el.querySelector('[name=kind]').value,state:el.querySelector('[name=state]').value,partialCredit:el.querySelector('[name=partialCredit]').value==='auto'?null:Number(el.querySelector('[name=partialCredit]').value),evidenceIds:[...el.querySelectorAll('[data-evidence]:checked')].map(x=>x.dataset.evidence)}));delete d.requirement;delete d.kind;delete d.state;delete d.partialCredit;const saved=await saveJob({...j,...d,tags:list(d.tags),requirements:req},r);if(!r){view='opportunities';if(!isActiveOpportunity(saved.data,p.data))scope='all';render()}},statusControl(j.status||'For review'))}
$('new-job').onclick=$('empty-add').onclick=()=>editJob();
$('manual-task').onclick=()=>{if(!loaded)return;$('scan-options').open=false;const fields=formFields([field('url','Existing job URL (optional)','','url',true),field('jd','Paste job description (optional)','','textarea',true)]);fields.prepend(node('p','muted wide','Found a job elsewhere? Add its link or description. We’ll compare it with your profile and save it for review.'));fields.append(button('Enter details manually',()=>{$('editor').close();editJob()},'wide'));showEditor('Check a job',fields,async d=>{if(!d.url&&!d.jd)throw Error('Provide a URL or job description');await requestDiscovery({mode:'specific',url:d.url,jd:d.jd})});$('save').textContent='Check job'};

function section(title,content){const s=node('section','reader-section');s.append(node('h2','',title));if(typeof content==='string')s.append(node('p','',content));else if(content)s.append(content);return s}
function renderReaderStatus(r){const slot=$('reader-status-control');let select=slot.querySelector('select');if(!select){const control=statusControl(r.data.status);select=control.querySelector('select');slot.replaceChildren(control);select.onchange=async()=>{const current=rows.get(selected);if(!current)return;const value=select.value;if(busy){select.value=current.data.status;return}busy=true;select.disabled=true;try{const result=await saveJob({...current.data,status:value},current);if(selected===result.id&&$('reader').open){const scroll=$('reader-body').scrollTop;renderReader();$('reader-body').scrollTop=scroll;$('reader-status').textContent='Application status updated.'}}catch(e){select.value=rows.get(selected)?.data.status||current.data.status;$('reader-status').textContent=e.message}finally{busy=false;select.disabled=false}}}select.value=r.data.status}
function openReader(id){if(!rows.has(id))return;selected=id;unified.close();$('draft-options').open=false;renderReader();$('reader').showModal();$('reader-title').focus({preventScroll:true})}
function expandable(title,content){const d=node('details','brief-details');d.append(node('summary','',title),content);return d}
function coverageView(f){
 const box=node('div','match-block'),svg=node('div','match-ring coverage-'+(f.percent??0));svg.setAttribute('role','img');svg.setAttribute('aria-label',f.percent===null?'Match not yet verified':f.percent+' percent weighted CV match');svg.append(node('span','match-number',f.percent===null?'—':f.percent+'%'));
 const copy=node('div','match-explanation');copy.append(node('strong','',f.percent===null?'Match awaits evidence':'CV match'),node('p','',f.met+' matched · '+f.linked+' partial evidence · '+f.gaps+' gaps · '+(f.unknown-f.linked)+' unknown'),node('p','',f.required?'Based on '+f.required+' required '+(f.required===1?'criterion':'criteria')+'. Full matches = 100%, partial = 25–75%, gaps/unknown = 0%.'+(f.provisional?' '+f.provisional+' partial estimates use the default 50%.':''):'Requirements not yet listed.'));box.append(svg,copy);return box
}
const compareDesktop=matchMedia('(min-width: 900px)');
let comparison=null;
function stopComparison(restoreFocus=false){
 const c=comparison;comparison=null;if(!c)return;
 c.controller.abort();c.trigger.setAttribute('aria-expanded','false');c.slot.hidden=true;c.slot.replaceChildren();$('compare-body').replaceChildren();$('compare-actions').replaceChildren();
 if($('resume-compare').open)$('resume-compare').close();
 if(restoreFocus&&c.trigger.isConnected)c.trigger.focus({preventScroll:true});
}
function positionComparison(){
 const c=comparison;if(!c)return;
 if(compareDesktop.matches){
  c.slot.hidden=true;$('compare-body').replaceChildren(c.content);
  if(!$('resume-compare').open){$('resume-compare').showModal();$('compare-title').focus({preventScroll:true})}
 }else{
  if($('resume-compare').open)$('resume-compare').close();
  c.slot.hidden=false;c.slot.replaceChildren(c.content);
  c.content.scrollIntoView({block:'nearest',behavior:'instant'});
 }
}
compareDesktop.addEventListener('change',positionComparison);
$('resume-compare').addEventListener('close',()=>{if(comparison&&compareDesktop.matches&&!$('resume-compare').open)stopComparison(true)});
$('reader').addEventListener('close',()=>stopComparison());
async function verifiedComparisonWord(path,expected,signal){
 const response=await fetch(scopedURL(BASE+'/'+path),{credentials:'same-origin',cache:'no-store',signal});
 if(!response.ok)throw Error('The resume files changed or are unavailable. Close and reopen Compare.');
 const bytes=new Uint8Array(await response.arrayBuffer());
 if(bytes.length>MAX_TEMPLATE||!expected||await hash(bytes)!==expected)throw Error('The resume file could not be verified. Close and reopen Compare.');
 const paragraphs=readDocxParagraphs(validateWord(bytes));
 if(!paragraphs.some(t=>t.trim()))throw Error('No readable text found in this Word file.');
 return paragraphs;
}
async function openComparison(r,variant,formatted,trigger,slot,actions){
 if(comparison){if(comparison.trigger===trigger){stopComparison(true);return}stopComparison()}
 const content=node('div','diff-content-root'),status=node('p','muted','Preparing private comparison…');status.setAttribute('role','status');content.append(status);
 const c={id:r.id,trigger,slot,content,controller:new AbortController()};comparison=c;trigger.setAttribute('aria-expanded','true');
 $('compare-job').textContent=r.data.title+' · '+r.data.company;
 $('compare-actions').replaceChildren(...[...actions.querySelectorAll('a')].map(a=>a.cloneNode(true)));
 const selectedAction=compactAction(button('Compare resume',()=>stopComparison(true)),'diff','Compare','Hide comparison');selectedAction.classList.add('diff-open');selectedAction.setAttribute('aria-expanded','true');$('compare-actions').append(selectedAction);
 positionComparison();
 try{
  let original,tailored,sourceLabel,baseName,tailoredLabel;
  if(formatted){
   [original,tailored]=await Promise.all([
    verifiedComparisonWord('templates/'+encodeURIComponent(variant.id)+'/original.docx',formatted.templateHash,c.controller.signal),
    verifiedComparisonWord('documents/'+r.id+'/resume.docx',formatted.docxHash,c.controller.signal)
   ]);
   const current=rows.get(r.id);
   if(!current||packFor(current)?.docxHash!==formatted.docxHash||packFor(current)?.templateHash!==formatted.templateHash)throw Error('The formatted resume changed. Reopen Compare.');
   sourceLabel='Verified Word files · Original to tailored · Text only';baseName=variant.name;tailoredLabel='Formatted Word · current verified export';
  }else{
   if(!variant.text?.trim())throw Error('No saved base CV text is available for this draft.');
   original=variant.text;tailored=r.data.draft.resume;sourceLabel='Draft text comparison · Current saved base CV · Formatted Word/PDF not ready';baseName=variant.name;tailoredLabel='Tailored draft text';
  }
  if(comparison!==c)return;
  const {panel,title}=buildComparison({original,tailored,baseName,sourceLabel,tailoredLabel,onClose:()=>stopComparison(true)});content.replaceChildren(panel);
  if(!compareDesktop.matches){title.focus({preventScroll:true});content.scrollIntoView({block:'nearest',behavior:'instant'})}
 }catch(e){if(comparison===c)status.textContent=e.name==='AbortError'?'Comparison cancelled.':e.message||'Comparison unavailable.'}
}
compactAction($('compare-edit'),'edit','Edit pack','Edit application pack');$('compare-edit').onclick=()=>{stopComparison();if(rows.has(selected))editPack()};
function renderReader(){stopComparison();clearPdfEntries();const r=rows.get(selected);if(!r){$('reader').close();return}const j=r.data,f=matchCoverage(j,p.data);$('reader-title').textContent=j.title;renderReaderStatus(r);const body=$('reader-body');body.replaceChildren(node('p','muted',j.company+' · '+(j.location||'Location unspecified')),coverageView(f),node('p','badge',discoveryRank(j,p.data).label),node('p','intro-copy',j.rationale||'Not assessed yet.'));
 const req=node('div');for(const q of opportunity(j,p.data).requirements){const a=node('div','requirement');a.append(node('strong','',q.kind+' · '+(q.state==='unknown'&&requirementCredit(q,p.data)>0?'partial · '+requirementCredit(q,p.data)+'% credit':q.state)),node('p','',q.text));for(const id of q.evidenceIds){const ev=p.data.evidence.find(x=>x.id===id);a.append(node('p','muted',ev?(ev.basis==='cv-backed'?'CV-backed evidence: ':ev.verified?'Candidate-confirmed evidence: ':'Unverified context: ')+ev.claim:'Evidence not available'))}req.append(a)}
 let source=node('div');source.append(node('p','',j.sourceStatus+' · posted '+formatDate(j.postedAt)+' · checked '+formatDate(j.checkedAt)));
 if(j.url){const direct=node('a','source-link','Open original vacancy ↗');direct.href=j.url;direct.target='_blank';direct.rel='noopener noreferrer';body.append(direct)}body.append(expandable('Requirements ('+j.requirements.length+')',section('Required and preferred',req)),expandable('Job description & source',section('Source',source)));body.lastElementChild.append(section('Job description',j.jd||'Open the original source to review the JD.'));
 const d=j.draft;
 if(d){
  const missing=d.evidenceIds.some(id=>!p.data.evidence.find(x=>x.id===id&&x.verified)),pack=node('div','application-pack');
  const variant=p.data.resumes.find(x=>x.id===d.resumeVariantId),formatted=packFor(r),template=templateFor(d.resumeVariantId);
  pack.append(node('h2','','Your application pack'));
  if(variant)pack.append(node('p','copy-muted','Based on '+variant.name));else if(d.resumeVariantId)pack.append(node('p','copy-muted','Original CV variant was removed. Review the draft.'));
  pack.append(node('p','muted',missing?'Some draft evidence is no longer verified. Review and correct before using.':'Draft only. Review every statement and manually submit. Nothing is sent.'));
  if(d.resume){
   const card=section('Resume files'),status=node('p','copy-muted',formatted?'Ready · Original Word design preserved in both files.':template?'Formatted exports are pending the private document worker.':'Attach the original editable Word source to preserve its design.');
   status.setAttribute('role','status');card.append(status);
   const actions=node('div','actions wrap file-actions resume-file-actions');
   if(formatted)actions.append(desktopDownload(compactAction(jobFile(r,'Download Word','resume.docx'),'download','Word','Download Word')),desktopDownload(compactAction(jobFile(r,'Download PDF','resume.pdf'),'download','PDF','Download PDF')),...pdfActions(r,'resume',formatted));
   else actions.append(desktopDownload(compactAction(disabledFile('Download Word'),'download','Word','Download Word')),desktopDownload(compactAction(disabledFile('Download PDF'),'download','PDF','Download PDF')));
   if(!formatted&&variant&&!template)actions.append(compactAction(button('Attach original Word',()=>chooseTemplate(variant)),'upload','Attach Word','Attach original Word'));
   if(!formatted)actions.append(compactAction(jobFile(r,'Download draft text','resume-draft.txt'),'download','Draft text','Download draft text'));
   const comparisonSlot=node('div','diff-inline');comparisonSlot.hidden=true;comparisonSlot.id='inline-resume-compare';
   if(variant){
    const compare=compactAction(button('Compare resume',()=>openComparison(r,variant,formatted,compare,comparisonSlot,actions)),'diff','Compare','Compare resume');compare.classList.add('diff-open');compare.setAttribute('aria-expanded','false');actions.append(compare);
   }else{const unavailable=compactAction(disabledFile('Compare resume'),'diff','Compare','Compare resume');unavailable.title='No base CV is selected or available';actions.append(unavailable)}
   card.append(actions,node('p','muted',formatted?'On phone, use Share to send or save the PDF. Word is included in the application pack.':'The Word and PDF buttons become available together when the original-format files are verified.'),comparisonSlot,expandable('Review resume text',node('pre','document-preview',d.resume)));
   pack.append(card);
  }
  if(d.cover){
   const card=section('Cover letter'),heading=node('div','section-head cover-letter-head'),copy=node('textarea','document-preview cover-letter-text');copy.value=d.cover;copy.readOnly=true;copy.rows=6;copy.setAttribute('aria-label','Cover letter text');heading.append(card.querySelector('h2'),icon('copy','Copy cover letter',()=>copyField(copy,'Cover letter')));card.append(heading);
   const ready=coverFor(r),pending=isCoverPending(r),templateName=ready?.templateName||currentCoverName(),status=node('p','copy-muted',templateName+' · '+(ready?(pending?'Ready · replacement queued':'Ready'):'Word ready; PDF preparing'));status.setAttribute('role','status');card.append(status,copy);
   const actions=node('div','actions wrap file-actions');const word=compactAction(jobFile(r,'Download cover letter Word','cover-letter.docx'),'download','Word','Download cover letter Word');actions.append(ready?desktopDownload(word):word);
   if(ready)actions.append(desktopDownload(compactAction(jobFile(r,'Download cover letter PDF','cover-letter.pdf'),'download','PDF','Download cover letter PDF')),...pdfActions(r,'cover',ready));
   else actions.append(desktopDownload(compactAction(disabledFile('Download cover letter PDF'),'download','PDF','Download cover letter PDF')),desktopDownload(compactAction(disabledFile('Preview cover letter PDF'),'preview','Preview','Preview cover letter PDF')));
   if(ready&&!pending)actions.append(compactAction(button('Regenerate cover letter',()=>regenerateCover(r)),'refresh','Regenerate','Regenerate cover letter with current template'));
   card.append(actions);pack.append(card)
  }
  if(d.email){
   const card=section('Email draft'),subject=readOnlyField('Email subject',d.subject),mail=readOnlyField('Email body',d.email,true);
   card.append(node('p','muted',d.recipient?'Recipient: '+d.recipient:'Recipient not set. Enter it in your email app after verification.'),subject.wrapper,mail.wrapper);
   const actions=node('div','actions wrap file-actions'),a=node('a','file-action','Open email app');a.href=mailto(d);
   actions.append(compactAction(a,'mail','Email app','Open email app'),compactAction(button('Copy subject',()=>copyField(subject.el,'Subject')),'copy','Copy subject','Copy subject'),compactAction(button('Copy body',()=>copyField(mail.el,'Body')),'copy','Copy body','Copy body'),compactAction(jobFile(r,'Download email text','email.txt'),'download','Email text','Download email text'));
   card.append(actions,node('p','muted','Your email app opens a draft only. If it does not open, copy the subject and body. Attach the saved PDF manually. Nothing is sent automatically.'));
   pack.append(card)
  }
  pack.append(compactAction(jobFile(r,'Download application pack','application-pack.zip'),'download','Application pack (ZIP)','Download application pack'));body.append(pack)
 }else{const next=node('div','application-next');next.append(node('h2','','Prepare your application'),node('p','copy-muted','Generate a tailored resume, cover letter and email draft from your saved profile and CVs. Review everything before using it. Nothing is sent.'));body.append(next)}renderPrepareState(r);}
function renderPrepareState(r){const d=discovery.data,own=d.mode==='tailor'&&d.intent?.opportunityId===r.id,waiting=discoveryPending(),b=$('prepare-pack');b.disabled=!r.data.draft&&waiting;if(r.data.draft){b.classList.remove('primary');compactAction(b,'edit','Edit pack','Edit application pack')}else{b.classList.remove('compact-file');b.classList.add('primary');b.removeAttribute('aria-label');b.removeAttribute('title');b.textContent=own&&waiting?(d.state==='queued'?'Preparation queued':'Preparing…'):'Prepare application'}$('edit-pack').hidden=!!r.data.draft;$('reader-status').textContent=own&&waiting?'Drafts appear here after the next worker check.':own&&d.state==='failed'?d.note:waiting&&!r.data.draft?'Another scan or preparation is running.':r.data.draft?'Draft ready for review.':'';}
$('prepare-pack').onclick=async()=>{const r=rows.get(selected);if(!r||busy)return;if(r.data.draft){editPack();return}busy=true;try{await requestDiscovery({mode:'tailor',opportunityId:r.id});renderPrepareState(r)}catch(e){$('reader-status').textContent=e.message}finally{busy=false}};
$('reader-edit').innerHTML=svg('edit');$('reader-edit').className='icon-action';$('reader-edit').onclick=()=>editJob(rows.get(selected));$('reader-delete').innerHTML=svg('delete');$('reader-delete').className='icon-action danger';$('reader-delete').onclick=()=>{const r=rows.get(selected);confirmDelete('Delete '+r.data.title+'? This does not affect the employer or any application.',async()=>{await api({action:'delete-job',id:r.id,revision:r.revision});rows.delete(r.id);$('reader').close();rebuild()})};
function confirmDelete(copy,fn){deleteAction=fn;$('confirm-copy').textContent=copy;$('confirm').showModal()}
$('confirm-delete').onclick=async()=>{if(busy)return;busy=true;try{await deleteAction();$('confirm').close();announce('Deleted')}catch(e){$('confirm-copy').textContent=e.message}finally{busy=false}};
function editPack(imported=null){const r=rows.get(selected),d=imported??r.data.draft??{};const fields=formFields([field('resume','Tailored resume (plain text)',d.resume,'textarea',true),field('cover','Cover letter',d.cover,'textarea',true),field('recipient','Recipient (optional, verified manually)',d.recipient,'email'),field('subject','Email subject',d.subject),field('email','Email body',d.email,'textarea',true)]);const ev=node('div','wide');ev.append(node('p','muted','Evidence used in draft'));for(const x of p.data.evidence.filter(x=>x.verified)){const l=node('label','inline-check'),c=node('input');c.type='checkbox';c.dataset.ev=x.id;c.checked=(d.evidenceIds||[]).includes(x.id);l.append(c,x.claim.slice(0,160));ev.append(l)}fields.append(ev);showEditor('Edit application pack',fields,async v=>{await saveJob({...r.data,draft:{...v,resumeVariantId:d.resumeVariantId||r.data.draft?.resumeVariantId||'',evidenceIds:[...ev.querySelectorAll('[data-ev]:checked')].map(x=>x.dataset.ev)}},r)})}
compactAction($('draft-task'),'download','Export tailoring task','Export tailoring task');compactAction($('draft-import'),'upload','Import draft JSON','Import draft JSON');compactAction($('edit-pack'),'edit','Edit application pack','Edit application pack');
$('edit-pack').onclick=()=>{$('draft-options').open=false;editPack()};
$('draft-import').onclick=()=>{$('draft-options').open=false;$('draft-file').click()};
$('draft-file').onchange=async()=>{const f=$('draft-file').files[0];$('draft-file').value='';if(!f)return;try{if(f.size>100000)throw Error('Draft file is too large');const d=JSON.parse(await f.text());if(d.schema!==1||d.type!=='career-desk-draft'||!d.draft||!rows.has(selected))throw Error('Expected a Career Desk draft JSON file');const r=rows.get(selected);if(d.opportunityId!==r.id)throw Error('Draft belongs to another opportunity');const reviewed=opportunity({...r.data,draft:d.draft},p.data);editPack(reviewed.draft);$('editor-status').textContent='Review imported draft and evidence before saving.'}catch(e){$('reader-status').textContent=e.message}};
function download(name,value,type='application/json'){
 const file=new File([value],name,{type});
 if(!mobileFiles.matches){saveFile(file);return}
 const trigger=document.activeElement;
 if(canSharePdf(file)){void sharePdf(file).catch(e=>{if(e?.name!=='AbortError')void openMobileShare({title:'Share '+name,file,trigger})});return}
 void openMobileShare({title:'Share '+name,file,trigger})
}
syncGeneratedLabels();
const jobs=()=>[...rows.values()].map(r=>r.data);
function exportTask(intent){const bundle=taskBundle(p.data,jobs(),intent);bundle.resultFormat={schema:1,type:'career-desk-results',opportunities:[{title:'',company:'',location:'',url:'',externalId:'',jd:'',postedAt:'YYYY-MM-DD or empty',checkedAt:'YYYY-MM-DD',sourceStatus:'open',source:intent.mode==='company'?'company':intent.mode==='specific'?'manual':'daily',requirements:[{text:'',kind:'required',state:'unknown',partialCredit:0,evidenceIds:[]}],rationale:'',tags:[]}]};download('career-desk-task.json',JSON.stringify(bundle,null,2));announce('Private task exported. Provide it only to an authorized AI.')}
// Search preferences are optional, tenant-local, and apply to discovery only.
function editSearchPreferences(){
 if(!loaded||workerTarget||discoveryPending())return;
 const saved=normalizeSearchPreferences(p.data.searchPreferences),panel=node('div','search-settings-panel'),sources=node('div','saved-source-list'),hint=node('p','muted','Use public career sites or permitted job boards. No private access links.'),error=node('p','muted'),broader=node('input'),toggle=node('label','inline-check'),instructions=field('searchInstructions','Additional search instructions (optional)',saved.instructions,'textarea',true),input=instructions.querySelector('textarea');input.maxLength=3000;input.placeholder='Prioritize financial services and avoid hands-on developer roles…';
 broader.type='checkbox';broader.checked=saved.broaderSearch;toggle.append(broader,' Search other relevant sources too');
 const add=button('+ Add source',()=>appendSource('',true),'compact-file');
 error.setAttribute('role','status');
 const current=()=>normalizeSearchPreferences({sources:[...sources.querySelectorAll('input')].map(e=>e.value.trim()),broaderSearch:broader.checked,instructions:input.value});
 function check(){let next;try{next=current();error.textContent=''}catch(e){error.textContent=e.message;return false}return JSON.stringify(next)!==JSON.stringify(saved)}
 function refresh(){add.disabled=sources.children.length>=20;syncEditorSave()}
 function appendSource(value,focus=false){const row=node('div','saved-source-row'),u=node('input');u.type='url';u.value=value;u.placeholder='https://company.com/careers';u.maxLength=2048;u.setAttribute('aria-label','Source URL');u.addEventListener('input',refresh);const remove=button('×',()=>{row.remove();refresh()},'icon-action');remove.setAttribute('aria-label','Remove source');remove.title='Remove source';row.append(u,remove);sources.append(row);if(focus){u.focus();refresh()}}
 for(const url of saved.sources)appendSource(url);
 panel.append(node('p','muted','Used for your automatic and manual discovery scans.'),node('h3','','Sources to always check'),hint,sources,add,toggle,node('p','muted','Turn this off to limit discovery to saved sources. A specific job link can still be checked directly.'),instructions,node('p','muted','Use instructions for job preferences only; saved role tracks, locations and exclusions remain authoritative. Your settings stay private.'),error);
 input.addEventListener('input',refresh);broader.addEventListener('change',refresh);add.disabled=sources.children.length>=20;
 showEditor('Search preferences',panel,async()=>{await saveProfile({...p.data,searchPreferences:current()})},null,check);$('save').textContent='Save preferences';
}
compactAction($('search-settings'),'settings','Search settings','Search settings');$('search-settings').onclick=editSearchPreferences;
function renderScanReport(d){
 const report=d.lastScan,detail=$('last-scan'),body=$('scan-report-body');detail.hidden=!report;body.replaceChildren();if(!report)return;
 const state=report.state==='failed'?'Needs attention':report.state==='partial'?'Completed with blocked sources':'Completed';
 const when=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:p.data.timezone}).format(new Date(report.completedAt));
 body.className='scan-report-body';body.append(node('p','scan-report-title',state+' · '+when),node('p','muted',report.savedChecked+'/'+report.sourceCoverage.length+' saved sources checked · '+report.otherSourcesChecked+' other sources checked · '+report.newCount+' new · '+report.duplicateCount+' duplicates'));
 for(const e of report.sourceCoverage){const row=node('div','scan-report-row');row.dataset.outcome=e.status;row.append(node('span','',e.url),node('span','',e.status==='blocked'?'Blocked':e.status==='no-matches'?'No matching jobs':'Checked · '+e.matches+' matching listings'));if(e.detail)row.append(node('small','',e.detail));body.append(row)}
 if(report.instructionsApplied)body.append(node('p','muted','Instructions applied: '+report.instructionsApplied));
}
$('daily-task').onclick=async()=>{try{await requestDiscovery({mode:'daily'})}catch(e){announce(e.message)}};
$('company-task').onclick=()=>{if(!loaded)return;$('scan-options').open=false;showEditor('Search specific companies',formFields([node('p','muted wide','We’ll search these employers for roles that match your profile. Your regular daily scan stays unchanged.'),field('companies','Company names (comma separated)',p.data.targetCompanies.join(', '),'text',true),field('locations','Locations override (optional)',p.data.locations.join(', '),'text',true)]),async d=>{if(!list(d.companies).length)throw Error('Enter at least one company');await requestDiscovery({mode:'company',companies:list(d.companies),locations:list(d.locations)})});$('save').textContent='Scan companies'};
$('draft-task').onclick=()=>{$('draft-options').open=false;const r=rows.get(selected);const b=taskBundle(p.data,[],{mode:'tailor',opportunity:r.data});b.resultFormat={schema:1,type:'career-desk-draft',opportunityId:r.id,draft:{resume:'',cover:'',email:'',subject:'',recipient:'',resumeVariantId:r.data.draft?.resumeVariantId||'',evidenceIds:[]}};download('career-desk-tailor.json',JSON.stringify(b,null,2));$('reader-status').textContent='Tailoring task exported. Import the returned draft JSON or paste drafts manually.'};
$('backup').onclick=()=>{if(loaded){$('portable').showModal();$('import-status').textContent=''}};$('export-all').onclick=()=>download('career-desk-workspace.json',JSON.stringify({schema:1,type:'career-desk-workspace',profile:p.data,opportunities:jobs()},null,2));
$('export-md').onclick=()=>download('career-desk.md','# Career Desk\n\n'+jobs().map(j=>'## '+j.title+' · '+j.company+'\n\n'+(j.url||'No source URL')+'\n\n'+j.rationale+'\n\n'+j.jd).join('\n\n'),'text/markdown');
$('import-results').onclick=()=>$('import-file').click();$('import-file').onchange=async()=>{const f=$('import-file').files[0];$('import-file').value='';pending=[];$('import-preview').replaceChildren();$('confirm-import').hidden=true;if(!f)return;try{if(f.size>1500000)throw Error('File exceeds 1.5 MB');const data=JSON.parse(await f.text());if(data.schema!==1||!['career-desk-results','career-desk-workspace'].includes(data.type)||!Array.isArray(data.opportunities)||data.opportunities.length>100)throw Error('Expected a Career Desk results file with at most 100 opportunities');const keys=new Set(jobs().flatMap(dedupKeys));let duplicate=0;for(const x of data.opportunities){const j=opportunity(x,p.data),ks=dedupKeys(j);if(ks.some(key=>keys.has(key))){duplicate++;continue}for(const key of ks)keys.add(key);pending.push(j)}for(const [i,j] of pending.entries()){const l=node('label','import-row'),c=node('input');c.type='checkbox';c.checked=true;c.dataset.importIndex=i;l.append(c,node('span','',j.title+' · '+j.company+' · '+fit(j,p.data).label));$('import-preview').append(l)}$('import-status').textContent=pending.length+' new, '+duplicate+' duplicates skipped. Review before importing.';$('confirm-import').hidden=!pending.length}catch(e){$('import-status').textContent=e.message}};
$('confirm-import').onclick=async()=>{if(busy)return;busy=true;$('confirm-import').disabled=true;let n=0;try{for(const el of $('import-preview').querySelectorAll('input:checked')){await saveJob(pending[Number(el.dataset.importIndex)]);el.checked=false;n++}$('import-status').textContent=n+' imported privately';$('confirm-import').hidden=true;pending=[]}catch(e){$('import-status').textContent=n+' imported; '+e.message+'. Remaining selections were not imported.'}finally{busy=false;$('confirm-import').disabled=false}};

let discovery={id:'discovery',revision:0,data:{...emptyDiscovery}},intakeInitialized=false,intakeStep=1,cvVariants=[],draftProfile=null,roleChips=[],locationChips=[],extracting=false;
const discoveryPending=()=>discovery.data.state==='queued'||(discovery.data.state==='running'&&Date.now()-Date.parse(discovery.data.startedAt)<3600000);
async function requestDiscovery(intent={mode:'daily'}){if(refreshing)throw Error('Updating your workspace. Please try again in a moment.');discovery=await api({action:'request-discovery',revision:discovery.revision,data:intent});render();return discovery}
function renderDiscovery(){const d=discovery.data,waiting=discoveryPending(),tailor=d.mode==='tailor';$('search-settings').disabled=waiting||!loaded||Boolean(workerTarget);renderScanReport(d);$('daily-task').disabled=waiting||!loaded;$('company-task').disabled=waiting;$('manual-task').disabled=waiting;$('daily-task').textContent=waiting?(tailor?'Preparing application…':d.state==='queued'?'Scan queued':'Scanning…'):(d.lastDailyAt||d.completedAt?'Scan again':'Scan for jobs');
 const time=value=>value?new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:p.data.timezone}).format(new Date(value)):'';
 $('discovery-label').textContent=waiting?(tailor?'Application preparation':d.state==='queued'?'Search requested':'Scanning for opportunities'):d.state==='failed'?(tailor?'Preparation needs attention':'Scan needs attention'):d.state==='completed'&&!tailor&&d.mode!=='profile'?'Last scan '+time(d.completedAt):d.lastDailyAt?'Last daily scan '+time(d.lastDailyAt):'Ready to scan';
 $('discovery-copy').textContent=waiting?(tailor?'Your selected job’s drafts will appear automatically after the worker check.':d.state==='queued'?'Your scan is queued. Results appear automatically after the next worker check.':'Checking employer listings and matching your experience.'):d.state==='failed'?d.note:d.state==='completed'&&!tailor&&d.mode!=='profile'?d.newCount+' new opportunities · '+d.sourceCount+' sources checked'+(d.lastScan?.completedAt===d.completedAt&&d.lastScan.state==='partial'?' · some saved sources blocked':''):tailor&&d.state==='completed'?'Application draft ready for review.':'Search based on your profile and preferences.';
 const local=new Intl.DateTimeFormat('en-GB',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:p.data.timezone}),parts=value=>Object.fromEntries(local.formatToParts(new Date(value)).map(x=>[x.type,x.value])),now=parts(Date.now()),last=d.lastDailyAt?parts(d.lastDailyAt):null,doneToday=last&&['year','month','day'].every(k=>last[k]===now[k]),due=now.hour+':'+now.minute>=p.data.schedule;
 $('scan-schedule').textContent=p.data.dailyDiscovery?(doneToday?'Next daily scan tomorrow at ':due?'Daily scan due · scheduled at ':'Next daily scan today at ')+p.data.schedule+' · '+p.data.timezone:'Automatic daily scan off';
}
for(const menu of document.querySelectorAll('.action-menu')){menu.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){e.preventDefault();menu.open=false;menu.querySelector('summary').focus()}});document.addEventListener('click',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false})}
function showStep(step){intakeStep=step;$('intake-step').hidden=step!==1;$('preferences-step').hidden=step!==2;$('analysis-step').hidden=step!==0;$('step-label').textContent=step===2?'2 of 2':'1 of 2';$('step-fill').parentElement.dataset.step=String(step);$('onboarding-error').textContent=''}
function intakeError(e){$('onboarding-error').textContent=e instanceof Error?e.message:String(e)}
function cvRows(){const box=$('cv-list');box.replaceChildren();cvVariants.forEach((cv,i)=>{const row=node('div','cv-row');row.append(node('span','',cv.name),icon('delete','Remove CV '+cv.name,()=>{cvVariants.splice(i,1);cvRows()}));box.append(row)})}
function fillIntake(){if(intakeInitialized)return;intakeInitialized=true;$('intake-link').value=p.data.linkedinUrl||'';$('intake-summary').value=p.data.summary||'';cvVariants=structuredClone(p.data.resumes||[]);cvRows();if(discovery.data.mode==='profile'&&discovery.data.state==='completed'&&discovery.data.analysis){const a=discovery.data.analysis;draftProfile={...p.data,summary:a.summary,headline:a.headline,roles:a.roles};showPreferences(draftProfile,a.roles)}else if(discovery.data.mode==='profile'&&discoveryPending()){showStep(0)}else if(discovery.data.mode==='profile'&&discovery.data.state==='failed'){showStep(1);intakeError(discovery.data.note)}else showStep(1)}
$('choose-cv').onclick=()=>$('cv-files').click();$('paste-toggle').onclick=()=>{$('paste-panel').hidden=!$('paste-panel').hidden;$('paste-toggle').textContent=$('paste-panel').hidden?'Paste CV text instead':'Hide paste field';if(!$('paste-panel').hidden)$('intake-resume').focus()};
$('cv-files').onchange=async()=>{const files=[...$('cv-files').files];$('cv-files').value='';if(!files.length||extracting)return;extracting=true;$('intake-next').disabled=true;$('choose-cv').disabled=true;const errs=[];try{for(const f of files){if(cvVariants.length>=15){errs.push('Maximum 15 CV variants');break}$('cv-status').textContent='Reading '+f.name+' privately…';try{const t=await readCv(f);if(!cvVariants.some(x=>x.text===t)){const cv={id:crypto.randomUUID(),name:f.name.slice(0,200),text:t};cvVariants.push(cv);if(/\.docx$/i.test(f.name)&&f.size<=MAX_TEMPLATE){try{validateWord(new Uint8Array(await f.arrayBuffer()));pendingTemplates.set(cv.id,f)}catch{/* Text remains usable when the editable source is unsupported. */}}}}catch(e){errs.push(f.name+': '+e.message)}}cvRows();$('cv-status').textContent=errs.length?errs.join(' · '):cvVariants.length+' CV variant'+(cvVariants.length===1?'':'s')+' ready'}finally{extracting=false;$('intake-next').disabled=false;$('choose-cv').disabled=false}};
function addChip(kind,value){const target=kind==='role'?roleChips:locationChips,v=value.trim();if(v&&!target.some(x=>x.toLowerCase()===v.toLowerCase())&&target.length<30)target.push(v.slice(0,150));drawChips()}
function drawChips(){for(const [kind,values] of [['role',roleChips],['location',locationChips]]){const target=$(kind+'-chips');target.replaceChildren();for(const [i,v] of values.entries()){const c=node('span','choice-chip');const remove=button('×',()=>{values.splice(i,1);drawChips()});remove.setAttribute('aria-label','Remove '+v);c.append(node('span','',v),remove);target.append(c)}}}
for(const kind of ['role','location']){const f=$(kind+'-add'),add=()=>{addChip(kind,f.value);f.value=''};$(kind+'-add-button').onclick=add;f.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add()}}}
function showPreferences(value,suggested){draftProfile=value;roleChips=[...new Set(suggested.length?suggested:value.roles||[])];locationChips=[...value.locations];drawChips();const t=[value.headline,value.summary,...value.resumes.map(x=>x.name+' '+x.text.slice(0,1000))].join(' ');$('onboard-seniority').value=value.seniority?.some(x=>/senior|lead/i.test(x))?'Mid-senior / Senior':/senior|lead|manager|director/i.test(t)?'Mid-senior / Senior':'';$('onboard-time').value=value.schedule;$('onboard-timezone').value=value.timezone;$('onboard-daily').checked=value.dailyDiscovery;showStep(2)}
$('intake-form').onsubmit=async e=>{e.preventDefault();if(extracting||busy)return;busy=true;$('intake-next').disabled=true;try{const pasted=$('intake-resume').value.trim();const resumes=[...cvVariants];if(pasted&&!resumes.some(x=>x.text===pasted))resumes.push({id:crypto.randomUUID(),name:'Pasted CV',text:pasted});const name=p.data.name||'';const candidate=profile({...p.data,name,linkedinUrl:$('intake-link').value.trim(),summary:$('intake-summary').value.trim(),resumes,onboarded:false});if(!hasProfileInput(candidate))throw Error('Add a LinkedIn profile, summary or CV to continue.');draftProfile=candidate;const suggested=suggestRoleTracks(candidate);if(!suggested.length){await saveProfile(candidate);await persistPendingTemplates();if(discoveryPending()&&discovery.data.mode==='profile'){showStep(0);return}await requestDiscovery({mode:'profile'});showStep(0);return}showPreferences(candidate,suggested);}catch(err){intakeError(err)}finally{busy=false;$('intake-next').disabled=false}};
$('analysis-back').onclick=$('onboard-back').onclick=()=>showStep(1);
$('onboard-import').onclick=()=>$('profile-file').click();
$('preferences-form').onsubmit=async e=>{e.preventDefault();if(busy)return;busy=true;$('onboard-save').disabled=true;try{for(const kind of ['role','location'])if($(kind+'-add').value.trim()){addChip(kind,$(kind+'-add').value);$(kind+'-add').value=''}if(!roleChips.length||!locationChips.length)throw Error('Choose at least one role track and target location.');const candidate=profile({...draftProfile,roles:[...roleChips],locations:[...locationChips],seniority:$('onboard-seniority').value?[$('onboard-seniority').value]:[],schedule:$('onboard-time').value,timezone:$('onboard-timezone').value,dailyDiscovery:$('onboard-daily').checked,onboarded:true});await saveProfile(candidate);await persistPendingTemplates();view='opportunities';await requestDiscovery({mode:'daily'});render()}catch(err){intakeError(err);announce(err.message)}finally{busy=false;$('onboard-save').disabled=false}};
function renderWorker(){if(!$('worker-open'))return;renderFormatWorker();renderCoverWorker();const d=discovery.data;
 const stateLabel={idle:'Ready',queued:'Queued',running:'In progress',completed:'Completed',failed:'Needs attention'}[d.state]||'Unknown';
 const taskLabel={daily:'Daily discovery',company:'Company search',specific:'Job check',profile:'Profile analysis',tailor:'Application preparation'}[d.mode]||'No active task';
 $('worker-human-state').textContent=stateLabel;$('worker-human-mode').textContent=taskLabel;
 const scanDate=d.lastDailyAt?new Date(d.lastDailyAt):null;
 $('worker-human-last').textContent=scanDate&&Number.isFinite(scanDate.getTime())?new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:p.data.timezone}).format(scanDate):'Not yet run';
 $('worker-human-schedule').textContent=p.data.dailyDiscovery?'Daily at '+p.data.schedule+' · '+p.data.timezone:'Daily scan disabled';
 $('worker-human-pending').textContent=String([...rows.values()].filter(r=>r.data.draft&&templateFor(r.data.draft.resumeVariantId)&&!packFor(r)).length+[...rows.values()].filter(isCoverPending).length);
$('worker-state').textContent=JSON.stringify({state:d.state,mode:d.mode,intent:d.intent,requestedAt:d.requestedAt,startedAt:d.startedAt,completedAt:d.completedAt,lastDailyAt:d.lastDailyAt,newCount:d.newCount,duplicateCount:d.duplicateCount,sourceCount:d.sourceCount,note:d.note,profileReady:profileReady(p.data),dailyEnabled:p.data.dailyDiscovery,schedule:p.data.schedule,timezone:p.data.timezone},null,2);
 $('worker-context').value=JSON.stringify({...taskBundle(p.data,[...rows.values()].map(r=>r.data),d.state==='queued'||d.state==='running'?d.intent:{mode:'daily'}),existing:[...rows.values()].map(r=>({id:r.id,title:r.data.title,company:r.data.company,url:r.data.url,externalId:r.data.externalId,status:r.data.status,sourceStatus:r.data.sourceStatus,checkedAt:r.data.checkedAt,requirements:r.data.requirements})),runId:d.runId,profileRevision:d.profileRevision,formatCandidates:[...rows.values()].filter(r=>r.data.draft&&templateFor(r.data.draft.resumeVariantId)&&!packFor(r)).map(r=>({id:r.id,revision:r.revision,title:r.data.title,company:r.data.company,variantId:r.data.draft.resumeVariantId,draftHash:r.draftHash,templateHash:templateFor(r.data.draft.resumeVariantId).templateHash,templateName:templateFor(r.data.draft.resumeVariantId).name})),coverFormatCandidates:[...rows.values()].filter(isCoverPending).map(r=>({id:r.id,revision:r.revision,title:r.data.title,company:r.data.company,draftHash:r.coverHash})),selectedOpportunity:d.mode==='tailor'&&rows.has(d.intent?.opportunityId)?{id:d.intent.opportunityId,...rows.get(d.intent.opportunityId).data}:null},null,2);
 $('worker-start').disabled=(d.state==='running'&&discoveryPending())||(!profileReady(p.data)&&!(d.state==='queued'&&d.mode==='profile'))||(d.state!=='queued'&&!p.data.dailyDiscovery);$('worker-complete').disabled=d.state!=='running';$('worker-fail').disabled=!['running','queued'].includes(d.state);}
let formatSelection='';
function renderFormatWorker(){const select=$('format-job');if(!select)return;const previous=select.value||formatSelection;select.replaceChildren();for(const r of rows.values())if(r.data.draft&&templateFor(r.data.draft.resumeVariantId)){const o=node('option','',r.data.title+' · '+r.data.company+(packFor(r)?' (formatted)':' (pending)'));o.value=r.id;select.append(o)}if([...select.options].some(o=>o.value===previous))select.value=previous;formatSelection=select.value;$('format-context').value=JSON.stringify((()=>{const r=rows.get(formatSelection);if(!r?.data.draft)return null;const t=templateFor(r.data.draft.resumeVariantId);return {id:r.id,revision:r.revision,title:r.data.title,company:r.data.company,variantId:r.data.draft.resumeVariantId,draftHash:r.draftHash,templateHash:t?.templateHash,templateName:t?.name,resume:r.data.draft.resume}})(),null,2);const source=$('format-template');if(formatSelection){const cv=rows.get(formatSelection)?.data?.draft?.resumeVariantId;source.href=scopedURL(BASE+'/templates/'+encodeURIComponent(cv)+'/original.docx');source.removeAttribute('aria-disabled')}else{source.removeAttribute('href');source.setAttribute('aria-disabled','true')}$('format-publish').disabled=!formatSelection;}
if($('format-job')){
 $('format-job').onchange=()=>{formatSelection=$('format-job').value;renderFormatWorker();$('format-word').value='';$('format-pdf').value=''};
 $('format-publish').onclick=async()=>{const r=rows.get(formatSelection),t=templateFor(r?.data.draft?.resumeVariantId);if(!r||!t||busy)return;busy=true;try{const word=$('format-word').files[0],pdf=$('format-pdf').files[0];const a=await api({action:'save-formatted-resume',id:r.id,revision:r.revision,data:{docx:await fileBase64(word,MAX_TEMPLATE),pdf:await fileBase64(pdf,MAX_PACK),draftHash:r.draftHash,templateHash:t.templateHash}});assets.set(a.id,a);$('format-word').value='';$('format-pdf').value='';renderWorker();$('format-message').textContent='Formatted Word and PDF published privately.'}catch(e){$('format-message').textContent=e.message}finally{busy=false}};
}
let coverSelection='';
function renderCoverWorker(){
 const select=$('cover-format-job');if(!select)return;const prior=select.value||coverSelection;select.replaceChildren();
 for(const r of rows.values())if(isCoverPending(r)){const o=node('option','',r.data.title+' · '+r.data.company);o.value=r.id;select.append(o)}
 if([...select.options].some(x=>x.value===prior))select.value=prior;coverSelection=select.value;const r=rows.get(coverSelection),link=$('cover-format-source');
 $('cover-format-context').value=JSON.stringify(r?{id:r.id,revision:r.revision,title:r.data.title,company:r.data.company,draftHash:r.coverHash,cover:r.data.draft.cover,templateName:currentCoverName()}:null,null,2);
 if(r){link.href=scopedURL(BASE+'/documents/'+r.id+'/cover-source.docx');link.removeAttribute('aria-disabled')}else{link.removeAttribute('href');link.setAttribute('aria-disabled','true')}
 $('cover-format-publish').disabled=!r;
}
if($('cover-format-job')){
 $('cover-format-job').onchange=()=>{coverSelection=$('cover-format-job').value;renderCoverWorker();$('cover-format-pdf').value='';$('cover-format-hash').value=''};
 $('cover-format-publish').onclick=async()=>{const r=rows.get(coverSelection);if(!r||busy)return;busy=true;try{const a=await api({action:'save-formatted-cover',id:r.id,revision:r.revision,data:{draftHash:r.coverHash,sourceHash:$('cover-format-hash').value.trim(),pdf:await fileBase64($('cover-format-pdf').files[0],MAX_PACK)}});assets.set(a.id,a);$('cover-format-pdf').value='';$('cover-format-hash').value='';renderWorker();$('cover-format-message').textContent='Cover letter Word and PDF published privately.'}catch(e){$('cover-format-message').textContent=e.message}finally{busy=false}};
}
async function loadWorkerUsers(){const panel=$('worker-user-links');if(!panel)return;try{const r=await fetch(BASE+'/worker-workspaces'),data=await r.json();if(!r.ok)throw Error('Unable to load authorized workspaces');panel.replaceChildren(...data.workspaces.map(w=>{const a=node('a','file-action',w.email+' · '+w.state);a.href=BASE+'?worker='+encodeURIComponent(w.workspace);return a}));if(!data.workspaces.length)panel.textContent='No invited user tasks.'}catch(e){panel.textContent=e.message}}
if($('worker-open')){
 for(const [id,kind,label,accessible] of [['worker-start','play','Start search','Start search'],['worker-complete','upload','Publish results','Publish discovery results'],['worker-fail','alert','Report blocker','Report search blocker'],['format-template','download','Original Word','Download original Word source'],['format-publish','upload','Publish Word + PDF','Publish formatted files'],['cover-format-source','download','Generated Word','Download generated cover Word'],['cover-format-publish','upload','Publish cover PDF','Publish formatted cover letter']])compactAction($(id),kind,label,accessible);
 compactAction($('worker').querySelector('.worker-footer button'),'check','Done','Done');
 $('worker-open').onclick=()=>{if(!loaded)return;renderWorker();$('worker-message').textContent='';$('worker-result').value='';$('worker-advanced').open=false;$('worker-body').scrollTop=0;$('worker').showModal();$('worker-title').focus({preventScroll:true});void loadWorkerUsers()};
}
if(workerTarget)$('worker').addEventListener('close',()=>location.assign(BASE));
async function workerAction(action,data){if(busy)return;busy=true;try{discovery=await api({action,revision:discovery.revision,runId:discovery.data.runId,data});$('worker-message').textContent=action==='complete-discovery'?(discovery.data.state==='failed'?discovery.data.note:discovery.data.mode==='tailor'?'Published privately · application draft ready':'Published privately · '+discovery.data.newCount+' new opportunities'):action==='start-discovery'?'Search started':'Search blocker recorded';if(action==='complete-discovery'){await refreshData();intakeInitialized=false}render();renderWorker()}catch(e){$('worker-message').textContent=e.message}finally{busy=false}}
$('worker-start').onclick=()=>workerAction('start-discovery',{mode:'daily'});$('worker-complete').onclick=()=>{try{workerAction('complete-discovery',JSON.parse($('worker-result').value))}catch{ $('worker-message').textContent='Enter valid discovery result JSON'}};$('worker-fail').onclick=()=>workerAction('fail-discovery',{note:$('worker-result').value.trim()});
async function refreshData(guard=false){let cursor='',seen=new Set(),next=new Map(),nextProfile,nextDiscovery,nextAssets;do{const d=await api(null,cursor);if(!cursor){nextProfile=d.profile;nextAssets=new Map((d.assets||[]).map(a=>[a.id,a]));nextDiscovery=d.discovery??{id:'discovery',revision:0,data:{...emptyDiscovery}}}for(const r of d.records)next.set(r.id,r);if(d.next&&seen.has(d.next))throw Error('Repeated cursor');seen.add(d.next);cursor=d.next}while(cursor);if(guard&&(busy||document.querySelector('dialog[open]:not(#reader)')))return false;p=nextProfile;discovery=nextDiscovery;rows=next;assets=nextAssets}
const assetVersion=()=>[...assets.values()].map(a=>a.id+':'+a.revision).sort().join('|');
const feedVersion=()=>[p.revision,discovery.revision,assetVersion(),...[...rows.values()].map(r=>r.id+':'+r.revision)].join('|');
let refreshing=false;async function refreshFeed(){if(refreshing||busy||!loaded||document.hidden||document.querySelector('dialog[open]:not(#reader)'))return;refreshing=true;try{const prior=discovery.data.state,before=feedVersion(),oldJob=rows.get(selected)?.revision,oldProfile=p.revision,oldDiscovery=discovery.revision,oldAssets=assetVersion();await refreshData(true);if(before===feedVersion())return;if(!profileReady(p.data)&&intakeStep===0&&prior!==discovery.data.state&&!discoveryPending())intakeInitialized=false;rebuild();if($('reader').open){if(oldJob!==rows.get(selected)?.revision||oldProfile!==p.revision||oldAssets!==assetVersion()){const scroll=$('reader-body').scrollTop;renderReader();$('reader-body').scrollTop=scroll}else if(oldDiscovery!==discovery.revision&&rows.has(selected))renderPrepareState(rows.get(selected))}}catch(e){announce(e.message)}finally{refreshing=false}}
setInterval(()=>{if(loaded&&!busy&&!document.hidden&&(view==='opportunities'||discoveryPending()||intakeStep===0||$('reader').open))void refreshFeed()},30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshFeed()});window.addEventListener('focus',()=>void refreshFeed());

load();
