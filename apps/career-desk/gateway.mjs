import {PRIVATE_SECURITY,privatePlain} from '../../packages/auth/owner.mjs';
import {BASE,CSS,THEME,renderPage} from './page.mjs';
import client from './generated-client.mjs';
import {careerAllowed} from './access.mjs';
import {CareerService} from './service.mjs';
import {DeskError} from './model.mjs';
export {BASE};
const ORIGIN='https://www.vagoel.com',headers={...PRIVATE_SECURITY,Vary:'Cookie'};
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
async function readBody(r){
 if(!r.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new DeskError('Expected JSON',415);
 const reader=r.body?.getReader();if(!reader)throw new DeskError('Missing body');const decoder=new TextDecoder();let bytes=0,s='';
 for(;;){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>1500000){await reader.cancel();throw new DeskError('Request too large',413)}s+=decoder.decode(part.value,{stream:true})}
 try{return JSON.parse(s+decoder.decode())}catch{throw new DeskError('Invalid JSON')}
}
export async function gateway(request,{user,ownerEmail,collaboratorEmail,signIn,repository}={}){
 const u=new URL(request.url),doc=u.pathname===BASE||u.pathname===BASE+'/',api=u.pathname===BASE+'/api',css=u.pathname===BASE+'/app.css',js=u.pathname===BASE+'/app.js';
 if(u.origin!==ORIGIN||u.username||u.password||!doc&&!api&&!css&&!js||u.search&&(!api||request.method!=='GET'||[...u.searchParams.keys()].some(k=>k!=='after')||u.searchParams.getAll('after').length!==1))return privatePlain('Not found',404);
 if(!ownerEmail||!collaboratorEmail||ownerEmail.toLowerCase()===collaboratorEmail.toLowerCase())return privatePlain('Career Desk not configured',503);
 if(!user){if(doc&&request.method==='GET'&&signIn){const login=await signIn(),h=new Headers(login.headers);for(const [k,v] of Object.entries(headers))h.set(k,v);return new Response(login.body,{status:login.status,headers:h})}return privatePlain('Authentication required',401)}
 if(!careerAllowed(user,ownerEmail,collaboratorEmail))return privatePlain('Access denied',403);
 if(!(api?['GET','POST']:['GET','HEAD']).includes(request.method))return privatePlain('Method not allowed',405);
 if(request.method==='POST'&&request.headers.get('origin')!==ORIGIN)return privatePlain('Invalid origin',403);
 const asset=(s,type)=>new Response(request.method==='HEAD'?null:s,{headers:{...headers,'Content-Type':type}});
 if(doc)return asset(renderPage(),'text/html; charset=utf-8');if(css)return asset(CSS,'text/css; charset=utf-8');if(js)return asset(THEME+'\n'+client,'text/javascript; charset=utf-8');
 if(!repository)return json({error:'Career Desk storage is not configured.'},503);
 try{const service=new CareerService(repository);return json(request.method==='GET'?await service.list(u.searchParams.get('after')??''):await service.apply(await readBody(request)))}
 catch(e){return json({error:e instanceof DeskError?e.message:'Storage temporarily unavailable. Retry safely.'},e instanceof DeskError?e.status:503)}
}
