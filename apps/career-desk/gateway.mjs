import {PRIVATE_SECURITY,privatePlain} from '../../packages/auth/owner.mjs';
import {BASE,CSS,THEME,renderPage} from './page.mjs';
import client from './generated-client.mjs';
import pdf from './generated-pdf.mjs';
import pdfWorker from './generated-pdf-worker.mjs';
import {careerAllowed,careerConfigured,careerCollaborator} from './access.mjs';
import {AUTH_BASE,AUTH_CSS,AUTH_THEME,renderSignIn} from './sign-in.mjs';
import authClient from './generated-auth-client.mjs';
import {isOwner} from '../../packages/auth/owner.mjs';
import {CareerService} from './service.mjs';
import {DeskError} from './model.mjs';
import {exportFile,fileResponse} from './downloads.mjs';
export {BASE};
const ORIGIN='https://www.vagoel.com',headers={...PRIVATE_SECURITY,'Content-Security-Policy':PRIVATE_SECURITY['Content-Security-Policy']+"; worker-src 'self'",Vary:'Cookie'};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
async function readBody(r){
 if(!r.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new DeskError('Expected JSON',415);
 const reader=r.body?.getReader();if(!reader)throw new DeskError('Missing body');const decoder=new TextDecoder();let bytes=0,s='';
 for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>1500000){await reader.cancel();throw new DeskError('Request too large',413)}s+=decoder.decode(part.value,{stream:true})}
 try{return JSON.parse(s+decoder.decode())}catch{throw new DeskError('Invalid JSON')}
}
export async function gateway(request,{user,identityUser,ownerEmail,collaboratorEmail,signIn,repository}={}){
 const u=new URL(request.url),download=u.pathname.match(/^\/tools\/career-desk\/(documents|templates)\/([a-zA-Z0-9_-]{1,80})\/(resume\.docx|resume\.pdf|resume-preview\.pdf|resume-draft\.txt|cover-letter\.docx|cover-letter\.txt|cover-letter-print\.html|email\.txt|application-pack\.zip|original\.docx)$/),doc=u.pathname===BASE||u.pathname===BASE+'/',api=u.pathname===BASE+'/api',css=u.pathname===BASE+'/app.css',coverCss=u.pathname===BASE+'/cover-print.css',js=u.pathname===BASE+'/app.js',pdfJs=u.pathname===BASE+'/pdf.mjs',pdfWorkerJs=u.pathname===BASE+'/pdf.worker.mjs',auth=u.pathname===AUTH_BASE,authCss=u.pathname===AUTH_BASE+'/app.css',authJs=u.pathname===AUTH_BASE+'/app.js',ownerLogin=u.pathname===BASE+'/owner-sign-in';
 if(u.origin!==ORIGIN||u.username||u.password||!doc&&!api&&!css&&!coverCss&&!js&&!pdfJs&&!pdfWorkerJs&&!auth&&!authCss&&!authJs&&!ownerLogin&&!download||u.search&&(!api||request.method!=='GET'||[...u.searchParams.keys()].some(k=>k!=='after')||u.searchParams.getAll('after').length!==1))return privatePlain('Not found',404);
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
 if(doc)return asset(renderPage({collaborator:!isOwner(user,ownerEmail)&&careerCollaborator(identityUser,collaboratorEmail)}),'text/html; charset=utf-8');if(css)return asset(CSS,'text/css; charset=utf-8');if(coverCss)return asset('body{margin:0;color:#222;background:#fff;font:16px/1.55 system-ui,sans-serif}main{max-width:720px;margin:auto;padding:24px}article{white-space:pre-wrap;overflow-wrap:anywhere}.instruction{color:#555;border-bottom:1px solid #ddd;padding-bottom:12px}@media print{.instruction{display:none}main{padding:0;margin:0;max-width:none}article{font:11pt/1.5 Calibri,Arial,sans-serif}@page{size:A4;margin:18mm}}','text/css; charset=utf-8');if(js)return asset(THEME+'\n'+client,'text/javascript; charset=utf-8');
 if(pdfJs||pdfWorkerJs)return asset(pdfJs?pdf:pdfWorker,'text/javascript; charset=utf-8');
 if(!repository)return json({error:'Career Desk storage is not configured.'},503);
 try{const service=new CareerService(repository);if(download)return fileResponse(request,await exportFile(service,download[1],download[2],download[3]),headers);return json(request.method==='GET'?await service.list(u.searchParams.get('after')??''):await service.apply(await readBody(request),{worker:isOwner(user,ownerEmail)}))}
 catch(e){const message=e instanceof DeskError?e.message:'Storage temporarily unavailable. Retry safely.',status=e instanceof DeskError?e.status:503;return download?privatePlain(message,status):json({error:message},status)}
}
