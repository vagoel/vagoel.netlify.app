import {PRIVATE_SECURITY,ownerDenial,privatePlain} from '../../packages/auth/owner.mjs';
import {BASE,renderPage,CSS,THEME} from './page.mjs';
import client from './generated-client.mjs';
import searchWorker from './generated-search.mjs';
import {NotesService} from './service.mjs';
import {NoteError,isId,noteMarkdown} from './model.mjs';
export {BASE};
const ORIGIN='https://www.vagoel.com';
const shareUrl=token=>token?ORIGIN+BASE+'/share/'+token+'.md':null;
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...PRIVATE_SECURITY,Vary:'Cookie','Content-Type':'application/json; charset=utf-8'}});
const response=(body,type,head=false)=>new Response(head?null:body,{headers:{...PRIVATE_SECURITY,'Content-Security-Policy':PRIVATE_SECURITY['Content-Security-Policy']+"; worker-src 'self'",Vary:'Cookie','Content-Type':type}});
async function body(request){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new NoteError('Expected JSON',415);
 const reader=request.body?.getReader();if(!reader)throw new NoteError('Missing request body');const decoder=new TextDecoder();let result='',size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>262144){await reader.cancel();throw new NoteError('Note is too large',413)}result+=decoder.decode(value,{stream:true})}result+=decoder.decode();return JSON.parse(result)}catch(error){if(error instanceof NoteError)throw error;throw new NoteError('Invalid JSON')}
}
export async function gateway(request,{user,ownerEmail,signIn,repository}={}){
 const url=new URL(request.url),path=url.pathname;
 if(url.origin!==ORIGIN||url.username||url.password)return privatePlain('Not found',404);
 const document=path===BASE||path===BASE+'/',css=path===BASE+'/app.css',js=path===BASE+'/app.js',search=path===BASE+'/search.js',collection=path===BASE+'/api',importRoute=path===BASE+'/api/import';
 const shared=path.match(/^\/tools\/notes\/share\/([0-9a-f]{64})\.md$/);
 // Sole anonymous route. No note IDs, listing, redirects, authentication or writes.
 if(shared){
  const headers={...PRIVATE_SECURITY,'X-Robots-Tag':'noindex, nofollow, noarchive','Content-Type':'text/plain; charset=utf-8','Content-Disposition':'inline','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; sandbox"};
  const plain=(text,status=200,extra={})=>new Response(request.method==='HEAD'?null:text,{status,headers:{...headers,...extra}});
  if(url.search)return plain('Not found',404);
  if(!['GET','HEAD'].includes(request.method))return plain('Method not allowed',405,{Allow:'GET, HEAD'});
  if(!repository||typeof ownerEmail!=='string'||!ownerEmail.trim())return plain('Temporarily unavailable',503);
  try{return plain(noteMarkdown(await new NotesService(repository).getShared(shared[1]),{publicShare:true}))}
  catch(error){return error instanceof NoteError&&error.status===404?plain('Not found',404):plain('Temporarily unavailable',503)}
 }
 const share=path.match(/^\/tools\/notes\/api\/([0-9a-f-]+)\/share$/);
 const match=path.match(/^\/tools\/notes\/api\/([0-9a-f-]+)(\/restore)?$/),md=path.match(/^\/tools\/notes\/note\/([0-9a-f-]+)\.md$/);
 if(!document&&!css&&!js&&!search&&!collection&&!importRoute&&!match&&!md&&!share)return privatePlain('Not found',404);
 if(url.search&&(!collection||request.method!=='GET'||[...url.searchParams.keys()].some(k=>k!=='after')||url.searchParams.getAll('after').length!==1))return privatePlain('Not found',404);
 const denial=await ownerDenial(request,{user,ownerEmail,signIn,html:document});if(denial)return denial;
 const allowed=document||css||js||search||md?['GET','HEAD']:collection?['GET','POST']:importRoute?['POST']:share?['GET','POST','DELETE']:match[2]?['POST']:['GET','PATCH','DELETE'];
 if(!allowed.includes(request.method))return privatePlain('Method not allowed',405,{Allow:allowed.join(', ')});
 if(!['GET','HEAD'].includes(request.method)&&request.headers.get('origin')!==ORIGIN)return privatePlain('Invalid origin',403);
 if(document)return response(renderPage(),'text/html; charset=utf-8',request.method==='HEAD');
 if(css)return response(CSS,'text/css; charset=utf-8',request.method==='HEAD');
 if(js)return response(THEME+'\n'+client,'text/javascript; charset=utf-8',request.method==='HEAD');
 if(search)return response(searchWorker,'text/javascript; charset=utf-8',request.method==='HEAD');
 if(!repository)return json({error:'Notes storage is not configured.'},503);
 const service=new NotesService(repository);
 try{
  if(share){
   const id=share[1];if(!isId(id))throw new NoteError('Not found',404);
   if(request.method==='GET')return json({url:shareUrl(await service.shareStatus(id))});
   // Explicit owner intent, JSON and same-origin protection before any mutation.
   const input=await body(request);if(input?.confirmed!==true)throw new NoteError('Explicit confirmation required',400);
   if(request.method==='DELETE'){await service.revoke(id);return json({url:null})}
   return json({url:shareUrl(await service.share(id))});
  }
  if(md){if(!isId(md[1]))throw new NoteError('Not found',404);const note=await service.get(md[1]);if(note.deletedAt)throw new NoteError('Not found',404);return response(noteMarkdown(note),'text/plain; charset=utf-8',request.method==='HEAD')}
  if(collection&&request.method==='GET')return json(await service.list(url.searchParams.get('after')??''));
  if(collection)return json(await service.create(await body(request)),201);
  if(importRoute)return json(await service.importBackup(await body(request)));
  const id=match[1];if(!isId(id))throw new NoteError('Not found',404);
  if(request.method==='GET')return json(await service.get(id));
  const input=await body(request);
  return json(await service.update(id,input.version,input,match[2]?'restore':request.method==='DELETE'?'trash':'edit'));
 }catch(error){return json({error:error instanceof NoteError?error.message:'Notes temporarily unavailable. Please retry.'},error instanceof NoteError?error.status:503)}
}
