// Portable owner-curated records. The database stores no provider-specific types.
export class LearningError extends Error {
 constructor(message,status=400){super(message);this.name='LearningError';this.status=status}
}
const string=(value,max,name,required=false)=>{
 if(value==null)value='';if(typeof value!=='string'||value.length>max)throw new LearningError('Invalid '+name);
 const clean=value.trim();if(required&&!clean)throw new LearningError(name+' is required');return clean;
};
export const ACTIVE=['reacted','reposted','manual'];
export const SOURCES=['post','comment','manual'];
export const COMPLETENESS=['complete','partial','unverified'];
const unique=(list)=>[...new Set(list)];
export function safeURL(value='',name='URL'){
 value=string(value,2048,name);if(!value)return '';
 let u;try{u=new URL(value)}catch{throw new LearningError('Invalid '+name)}
 if(!['https:','http:'].includes(u.protocol)||u.username||u.password)throw new LearningError('Invalid '+name);
 return u.href;
}
export function linkedinIdentity(value=''){
 const safe=safeURL(value,'post URL');if(!safe)return {url:'',canonical:''};
 const u=new URL(safe);
 if(/(^|\.)linkedin\.com$/i.test(u.hostname)){
  let pathname;try{pathname=decodeURIComponent(u.pathname)}catch{throw new LearningError('Invalid post URL')}
  const id=pathname.match(/(?:urn:li:activity:|activity-)(\d{8,30})/i)?.[1];
  if(id)return {url:safe,canonical:'linkedin:'+id};
  u.search='';u.hash='';u.hostname='www.linkedin.com';u.protocol='https:';
 }else{u.hash='';for(const key of [...u.searchParams.keys()])if(/^utm_|^trk$|^ref$/i.test(key))u.searchParams.delete(key)}
 return {url:safe,canonical:u.href.replace(/\/$/,'')};
}
const norm=value=>value.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim();
export function fingerprint(record){
 // Exact normalized visible author and content anchor. Do not guess a missing post identifier.
 return norm(record.author)+'\u001f'+norm(record.content||record.title).slice(0,500);
}
function timestamp(v,name,defaultValue=''){
 if(v==null||v==='')return defaultValue;
 const t=string(v,80,name);
 // Preserve relative dates from LinkedIn; never silently assign an invented date.
 return t;
}
function tags(value){
 if(!Array.isArray(value)||value.length>30)throw new LearningError('Invalid tags');
 const byKey=new Map();for(const tag of value){const t=string(tag,80,'tag').replace(/^#/,'').trim();if(t&&!byKey.has(norm(t)))byKey.set(norm(t),t)}return [...byKey.values()];
}
function links(value){
 if(!Array.isArray(value)||value.length>80)throw new LearningError('Invalid links');
 const m=new Map();for(const link of value){
  if(!link||typeof link!=='object')throw new LearningError('Invalid link');
  const url=safeURL(link.url,'resource URL');if(!url)continue;
  const source=link.source??'manual';if(!SOURCES.includes(source))throw new LearningError('Invalid link source');
  const item={url,label:string(link.label,300,'link label')||url.slice(0,300),source};
  const key=source+'\u001f'+url;if(!m.has(key))m.set(key,item);
 }return [...m.values()];
}
export function normalizeRecord(input={},now=new Date().toISOString()){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new LearningError('Invalid learning record');
 const {url:postUrl,canonical}=linkedinIdentity(input.postUrl??'');
 const id=string(input.id,100,'record ID')||crypto.randomUUID();
 if(!/^[a-zA-Z0-9_-]+$/.test(id))throw new LearningError('Invalid record ID');
 const activity=input.activity??['manual'];if(!Array.isArray(activity)||!activity.length||activity.some(a=>!ACTIVE.includes(a)))throw new LearningError('Invalid activity');
 let completeness=input.completeness??(postUrl?'complete':'unverified'),completenessNote=string(input.completenessNote,500,'completeness note');
 // Existing collector reports descriptive evidence. Preserve it verbatim,
 // and conservatively classify anything other than the exact enum as partial.
 if(!COMPLETENESS.includes(completeness)){
  const description=string(completeness,500,'completeness',true);
  completenessNote=completenessNote||description;completeness='partial';
 }
 if(input.reviewed!=null&&typeof input.reviewed!=='boolean')throw new LearningError('Invalid review status');
 const record={id,author:string(input.author,180,'Author',true),authorUrl:safeURL(input.authorUrl,'author URL'),title:string(input.title,300,'Title',true),
  postUrl,content:string(input.content,40000,'content'),summary:string(input.summary,8000,'summary'),tags:tags(input.tags??[]),links:links(input.links??[]),
  activity:unique(activity),reaction:string(input.reaction,80,'reaction'),publishedAt:timestamp(input.publishedAt??input.postedAge,'published date'),capturedAt:timestamp(input.capturedAt,'captured date',now),
  reviewed:input.reviewed===true,completeness,completenessNote,updatedAt:timestamp(input.updatedAt,'update date',now)};
 return {...record,canonical,fingerprint:fingerprint(record)};
}
export function mergeRecord(existing,incoming,now=new Date().toISOString()){
 // Import is additive. Author edits, review state, title and curated descriptions win.
 const merged={...existing};
 for(const key of ['authorUrl','postUrl','content','summary','reaction','publishedAt'])if(!merged[key]&&incoming[key])merged[key]=incoming[key];
 merged.activity=unique([...existing.activity,...incoming.activity]);
 merged.tags=tags([...existing.tags,...incoming.tags].slice(0,30));
 merged.links=links([...existing.links,...incoming.links].slice(0,80));
 if(!existing.postUrl&&incoming.postUrl)merged.completeness=incoming.completeness;
 if(!merged.completenessNote&&incoming.completenessNote)merged.completenessNote=incoming.completenessNote;
 merged.updatedAt=now;return normalizeRecord(merged,now);
}
export function publicRecord(record){
 const {canonical,fingerprint,...view}=record;return view;
}
const heading=s=>String(s).replace(/[\r\n]+/g,' ');
const esc=s=>heading(s).replace(/[\\[\]]/g,'\\$&');
export function recordMarkdown(record){
 let md='# '+heading(record.title)+'\n\nAuthor: '+heading(record.author)+'\n';
 if(record.authorUrl)md+='Author profile: '+record.authorUrl+'\n';
 if(record.postUrl)md+='Original post: '+record.postUrl+'\n';
 md+='Activity: '+record.activity.join(', ')+(record.reaction?' ('+heading(record.reaction)+')':'')+'\nReview: '+(record.reviewed?'Reviewed':'For review')+'\n';
 if(record.publishedAt)md+='Published: '+heading(record.publishedAt)+'\n';
 md+='Captured: '+heading(record.capturedAt)+'\nCompleteness: '+record.completeness+(record.completenessNote?' ('+heading(record.completenessNote)+')':'')+'\nTags: '+record.tags.map(t=>'#'+heading(t)).join(' ')+'\n';
 if(record.summary)md+='\n## AI summary / personal notes\n\n'+record.summary+'\n';
 if(record.content)md+='\n## Original post\n\n'+record.content+'\n';
 if(record.links.length)md+='\n## Resources\n\n'+record.links.map(l=>'- ['+esc(l.label)+']('+l.url.replace(/[()]/g,c=>c==='('?'%28':'%29')+') ('+l.source+')').join('\n')+'\n';
 return md;
}
