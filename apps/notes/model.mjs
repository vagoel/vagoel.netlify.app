// Provider-neutral note contract. UUIDs, UTC timestamps, Markdown, JSON arrays.
export const SCHEMA=1, MAX_BODY=32768, PAGE_SIZE=50;
export const isId=value=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
export class NoteError extends Error {constructor(message,status=400){super(message);this.status=status}}
function str(value,max,label,required=false){if(typeof value!=='string'||value.length>max||required&&!value.trim())throw new NoteError('Invalid '+label);return required?value.trim():value}
export function allowedUrl(value){try{const url=new URL(value);return ['http:','https:'].includes(url.protocol)&&!url.username&&!url.password}catch{return false}}
// Markdown link insertions are explicit editor actions, not automatic rewrites.
export function insertReferenceLink(body,start,end,label,url){
 if(!allowedUrl(url))throw new NoteError('Enter a valid HTTP or HTTPS reference URL.');
 const text=(body.slice(start,end)||label.trim()||url).replace(/[\r\n]+/g,' ').replace(/[\\\[\]]/g,'\\$&');
 const destination=new URL(url).href.replace(/[<>]/g,c=>c==='<'?'%3C':'%3E');
 const prefix=start===end&&start===body.length&&body&&!body.endsWith('\n')?'\n\n':'';
 const link=prefix+'['+text+'](<'+destination+'>)';
 const value=body.slice(0,start)+link+body.slice(end);
 if(value.length>MAX_BODY)throw new NoteError('Note is too long to insert this reference.');
 return {value,caret:start+link.length};
}
export function validateInput(input){
 if(!input||typeof input!=='object'||Array.isArray(input))throw new NoteError('Invalid note');
 const title=str(input.title,180,'title',true),description=str(input.description??'',500,'description'),content=str(input.content??'',MAX_BODY,'content');
 if(!Array.isArray(input.tags??[])||(input.tags??[]).length>24)throw new NoteError('Maximum 24 tags');
 const tags=[],seen=new Set();for(const raw of input.tags??[]){const tag=str(raw,48,'tag',true);if(!seen.has(tag.toLocaleLowerCase())){seen.add(tag.toLocaleLowerCase());tags.push(tag)}}
 if(!Array.isArray(input.links??[])||(input.links??[]).length>20)throw new NoteError('Maximum 20 links');
 const links=(input.links??[]).map(link=>{const url=str(link?.url,2048,'link URL',true),label=str(link?.label??'',180,'link label');if(!allowedUrl(url))throw new NoteError('Links must be HTTP or HTTPS');return {url,label:label.trim()||url}});
 if(input.pinned!==undefined&&typeof input.pinned!=='boolean')throw new NoteError('Invalid pinned state');
 return {title,description,content,tags,links,pinned:input.pinned===true};
}
export function newNote(input,{id=crypto.randomUUID(),now=new Date().toISOString()}={}){
 return {id,...validateInput(input),createdAt:now,updatedAt:now,version:1,deletedAt:null};
}
export function nextNote(note,input,{now=new Date().toISOString(),action='edit'}={}){
 if(action==='trash'&&note.deletedAt||action==='restore'&&!note.deletedAt||action==='edit'&&note.deletedAt)throw new NoteError('Note state changed',409);
 return {...note,...(action==='edit'?validateInput(input):{}),deletedAt:action==='trash'?now:action==='restore'?null:note.deletedAt,updatedAt:now,version:note.version+1};
}
export function validateBackup(value){
 if(value?.schema!==SCHEMA||!Array.isArray(value.notes)||value.notes.length>10000)throw new NoteError('Unsupported backup format');
 const ids=new Set();
 return value.notes.map(note=>{
  if(!isId(note?.id)||ids.has(note.id)||!Number.isSafeInteger(note.version)||note.version<1)throw new NoteError('Invalid or duplicate note ID/version');
  ids.add(note.id);for(const field of ['createdAt','updatedAt','deletedAt']){if(field==='deletedAt'&&note[field]===null)continue;if(typeof note[field]!=='string'||!Number.isFinite(Date.parse(note[field]))||new Date(note[field]).toISOString()!==note[field])throw new NoteError('Invalid timestamp')}
  return {id:note.id,...validateInput(note),createdAt:note.createdAt,updatedAt:note.updatedAt,version:note.version,deletedAt:note.deletedAt};
 });
}
export function exportBackup(notes){return {schema:SCHEMA,exportedAt:new Date().toISOString(),notes}}
export const isShareToken=value=>typeof value==='string'&&/^[0-9a-f]{64}$/.test(value);
export const newShareToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
export function noteMarkdown(note,{publicShare=false}={}){
 const metadata=publicShare?{title:note.title,description:note.description,tags:note.tags,links:note.links,updatedAt:note.updatedAt}:{id:note.id,title:note.title,description:note.description,tags:note.tags,links:note.links,pinned:note.pinned,createdAt:note.createdAt,updatedAt:note.updatedAt,version:note.version,deletedAt:note.deletedAt};
 // JSON scalar/array/object values are valid YAML 1.2 and preserve quotes, escapes and Unicode.
 return '---\n'+Object.entries(metadata).map(([key,value])=>key+': '+JSON.stringify(value)).join('\n')+'\n---\n\n# '+note.title.replace(/[\r\n]+/g,' ')+'\n\n'+(note.description?note.description+'\n\n':'')+note.content+'\n'+(note.links.length?'\n## References\n'+note.links.map(l=>'- '+l.label.replace(/[\r\n]+/g,' ')+' — '+l.url).join('\n')+'\n':'');
}
export function filename(note){return (note.title.normalize('NFKD').replace(/[^a-zA-Z0-9]+/g,'-').replace(/^-|-$/g,'').toLowerCase().slice(0,80)||'note')+'-'+note.id.slice(0,8)+'.md'}
