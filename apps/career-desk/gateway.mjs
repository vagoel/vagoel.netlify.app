import {PRIVATE_SECURITY,privatePlain} from '../../packages/auth/owner.mjs';
import {BASE,CSS,THEME,renderPage} from './page.mjs';
import client from './generated-client.mjs';
import pdf from './generated-pdf.mjs';
import pdfWorker from './generated-pdf-worker.mjs';
import {careerAllowed,careerConfigured,careerCollaborator,careerWorkspace,OWNER_WORKSPACE,careerInviteEmails,validCareerWorkspace} from './access.mjs';
import {AUTH_BASE,AUTH_CSS,AUTH_THEME,renderSignIn} from './sign-in.mjs';
import authClient from './generated-auth-client.mjs';
import {isOwner} from '../../packages/auth/owner.mjs';
import {CareerService} from './service.mjs';
import {DeskError} from './model.mjs';
import {exportFile,fileResponse} from './downloads.mjs';
import {profileReady} from './model.mjs';
import {templateId,packId,signature} from './resume-assets.mjs';
import {coverPackId,coverSignature} from './cover-letter.mjs';
export {BASE};
const ORIGIN='https://www.vagoel.com',headers={...PRIVATE_SECURITY,'Content-Security-Policy':PRIVATE_SECURITY['Content-Security-Policy']+"; worker-src 'self'",Vary:'Cookie'};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
async function readBody(r){
 if(!r.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new DeskError('Expected JSON',415);
 const reader=r.body?.getReader();if(!reader)throw new DeskError('Missing body');const decoder=new TextDecoder();let bytes=0,s='';
 for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>1500000){await reader.cancel();throw new DeskError('Request too large',413)}s+=decoder.decode(part.value,{stream:true})}
 try{return JSON.parse(s+decoder.decode())}catch{throw new DeskError('Invalid JSON')}
}
// Determine only the work that the candidate requested. Daily enrollment is
// explicit in the profile; a pending export is itself a requested task.
async function workerTask(scoped){
 const p=await scoped.get('profile'),d=await scoped.get('discovery');
 if(!p)return null;
 const state=d?.data?.state??'idle',daily=!!p.data?.dailyDiscovery&&profileReady(p.data),active=['queued','running'].includes(state),recent=state==='completed'&&Date.now()-Date.parse(d?.data?.completedAt)<30*60*1000;
 let pendingFormat=false;
 if(!daily&&!active&&!recent){
  const assets=await scoped.assets(),map=new Map(assets.map(a=>[a.id,a]));
  {
   const rows=await new CareerService(scoped).all();
   for(const r of rows){const draft=r.data?.draft,t=map.get(templateId(draft?.resumeVariantId??'')),f=map.get(packId(r.id));const cl=map.get(coverPackId(r.id));if(draft&&t&&(!f||f.templateHash!==t.templateHash||f.draftHash!==await signature(draft))||draft?.cover&&(!cl?.pdfHash||cl.pending||cl.draftHash!==await coverSignature(r.data))){pendingFormat=true;break}}
  }
 }
 return {authorized:daily||active||recent||pendingFormat,state,daily,schedule:p.data?.schedule??'',timezone:p.data?.timezone??'',lastDailyAt:d?.data?.lastDailyAt??'',pendingFormat}
}
export async function gateway(request,{user,identityUser,ownerEmail,collaboratorEmail,signIn,repository,multiWorker=false}={}){
 const u=new URL(request.url),download=u.pathname.match(/^\/tools\/career-desk\/(documents|templates|cover-templates)\/([a-zA-Z0-9_-]{1,80})\/(resume\.docx|resume\.pdf|resume-preview\.pdf|resume-draft\.txt|cover-letter\.docx|cover-letter\.txt|cover-letter\.pdf|cover-preview\.pdf|cover-source\.docx|preview\.html|email\.txt|application-pack\.zip|original\.docx)$/),doc=u.pathname===BASE||u.pathname===BASE+'/',api=u.pathname===BASE+'/api',css=u.pathname===BASE+'/app.css',coverCss=u.pathname===BASE+'/cover-print.css',js=u.pathname===BASE+'/app.js',pdfJs=u.pathname===BASE+'/pdf.mjs',pdfWorkerJs=u.pathname===BASE+'/pdf.worker.mjs',auth=u.pathname===AUTH_BASE,authCss=u.pathname===AUTH_BASE+'/app.css',authJs=u.pathname===AUTH_BASE+'/app.js',ownerLogin=u.pathname===BASE+'/owner-sign-in',workerIndex=u.pathname===BASE+'/worker-workspaces',workerTarget=u.searchParams.get('worker'),owner=isOwner(user,ownerEmail);
 const allowedQuery=[...u.searchParams.keys()].every(k=>k==='worker'&&(doc||api||download)||k==='after'&&api&&request.method==='GET')&&u.searchParams.getAll('worker').length<=1&&u.searchParams.getAll('after').length<=1;
 if(u.origin!==ORIGIN||u.username||u.password||!doc&&!api&&!css&&!coverCss&&!js&&!pdfJs&&!pdfWorkerJs&&!auth&&!authCss&&!authJs&&!ownerLogin&&!download&&!workerIndex||!allowedQuery)return privatePlain('Not found',404);
 const asset=(s,type,status=200)=>new Response(request.method==='HEAD'?null:s,{status,headers:{...headers,'Content-Type':type}});
 // Sign-in assets contain no workspace or allowlist data. All protected paths fail closed.
 if(!(api?['GET','POST']:['GET','HEAD']).includes(request.method))return privatePlain('Method not allowed',405);
 if(auth||authCss||authJs){
  if(auth)return asset(renderSignIn(),'text/html; charset=utf-8');
  if(authCss)return asset(AUTH_CSS,'text/css; charset=utf-8');
  return asset(AUTH_THEME+'\n'+authClient,'text/javascript; charset=utf-8');
 }
 if(!careerConfigured(ownerEmail,collaboratorEmail))return privatePlain('Career Desk not configured',503);
 if(ownerLogin){if(request.method!=='GET')return privatePlain('Method not allowed',405);if(isOwner(user,ownerEmail))return new Response(null,{status:303,headers:{...headers,Location:BASE}});if(user)return privatePlain('Access denied',403);if(!signIn)return privatePlain('Authentication required',401);const login=await signIn(),h=new Headers(login.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);return new Response(login.body,{status:login.status,headers:h})}
 if(!careerAllowed(user,ownerEmail,collaboratorEmail,identityUser)){
  if(!user&&!identityUser){if(doc&&request.method==='GET')return new Response(null,{status:303,headers:{...headers,Location:AUTH_BASE}});return privatePlain('Authentication required',401)}
  return privatePlain('Access denied',403);
 }
 if(request.method==='POST'&&request.headers.get('origin')!==ORIGIN)return privatePlain('Invalid origin',403);
 // Only a separately enabled, authenticated portfolio operator can select a
 // tenant for worker operations. App identities cannot override their scope.
 if((workerTarget!==null||workerIndex)&&(!owner||!multiWorker))return privatePlain('Access denied',403);
 if(workerTarget!==null&&(!validCareerWorkspace(workerTarget)||workerTarget===OWNER_WORKSPACE))return privatePlain('Not found',404);
 if(workerIndex||workerTarget!==null){
  if(!repository)return privatePlain('Storage unavailable',503);
  try{
   const allow=careerInviteEmails(collaboratorEmail),accounts=(await repository.accounts()).filter(a=>allow.includes(a.email));
   if(workerIndex){
    if(request.method!=='GET')return privatePlain('Method not allowed',405);
    const workspaces=[];
    for(const a of accounts){
     const task=await workerTask(repository.scope(a.workspace));
     if(task?.authorized)workspaces.push({workspace:a.workspace,email:a.email,state:task.state,daily:task.daily,schedule:task.schedule,timezone:task.timezone,lastDailyAt:task.lastDailyAt,pendingFormat:task.pendingFormat});
    }
    return json({workspaces});
   }
   if(!accounts.some(a=>a.workspace===workerTarget))return privatePlain('Not found',404);
   const task=await workerTask(repository.scope(workerTarget));
   if(!task?.authorized)return privatePlain('No authorized worker task',403);
  }catch{return privatePlain('Storage unavailable',503)}
 }
 if(doc)return asset(renderPage({collaborator:!owner&&careerCollaborator(identityUser,collaboratorEmail),multiWorker:owner&&multiWorker,workerTarget:workerTarget!==null}),'text/html; charset=utf-8');if(css)return asset(CSS,'text/css; charset=utf-8');if(coverCss)return asset('body{margin:0;color:#222;background:#fff;font:16px/1.55 system-ui,sans-serif}main{max-width:720px;margin:auto;padding:24px}article{overflow-wrap:anywhere;background:#fff;border:1px solid #e4e7eb;padding:clamp(20px,5vw,48px);color:#263442}article header{border-bottom:2px solid #19365e;margin-bottom:28px;padding-bottom:12px;color:#19365e}article header h1{font-size:30px;margin:0 0 4px}article header p{font-size:12px;margin:6px 0}article h2{font-size:17px;color:#19365e}article p{margin:12px 0}.instruction{color:#555;border-bottom:1px solid #ddd;padding-bottom:12px}article.editorial{font-family:Arial,sans-serif;color:#161616;background:#f3f0e9;border:0;line-height:1.45}article.editorial header{display:grid;grid-template-columns:2fr 1fr;align-items:start;gap:12px;border:0;color:#161616;padding:0;margin:0 0 34px}article.editorial header h1{font-size:36pt;line-height:1.02;letter-spacing:-.03em;margin:0;color:#000}article.editorial header div{font-size:12px;color:#414141;padding-top:4px}article.editorial .editorial-date{margin:0 0 30px}article.editorial .editorial-recipient{margin-bottom:25px;color:#414141}article.editorial .editorial-recipient em{display:block;margin-top:6px}@media(max-width:420px){article.editorial header{grid-template-columns:1fr;gap:10px}article.editorial header h1{font-size:30pt}}@media print{.instruction{display:none}main{padding:0;margin:0;max-width:none}article{font:11pt/1.5 Calibri,Arial,sans-serif}@page{size:A4;margin:18mm}}','text/css; charset=utf-8');if(js)return asset(THEME+'\n'+client,'text/javascript; charset=utf-8');
 if(pdfJs||pdfWorkerJs)return asset(pdfJs?pdf:pdfWorker,'text/javascript; charset=utf-8');
 if(!repository)return json({error:'Career Desk storage is not configured.'},503);
 try{const workspace=workerTarget??careerWorkspace(user,ownerEmail,collaboratorEmail,identityUser);const scoped=repository.scope(workspace);if(!owner)await scoped.register(identityUser.email.trim().toLowerCase());const service=new CareerService(scoped);if(download)return fileResponse(request,await exportFile(service,download[1],download[2],download[3]),headers);
  if(request.method==='GET')return json(await service.list(u.searchParams.get('after')??''));
  const command=await readBody(request);
  if(workerTarget!==null&&!['start-discovery','complete-discovery','fail-discovery','save-formatted-resume','save-formatted-cover'].includes(command?.action))return privatePlain('Worker operation not permitted',403);
  return json(await service.apply(command,{worker:owner}))}
 catch(e){const message=e instanceof DeskError?e.message:'Storage temporarily unavailable. Retry safely.',status=e instanceof DeskError?e.status:503;return download?privatePlain(message,status):json({error:message},status)}
}
