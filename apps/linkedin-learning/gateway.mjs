import {PRIVATE_SECURITY,ownerDenial,privatePlain} from '../../packages/auth/owner.mjs';
import {BASE,renderPage,CSS,THEME} from './page.mjs';
import client from './generated-client.mjs';
import worker from './generated-search.mjs';
import {LearningError} from './model.mjs';
import {LearningService} from './service.mjs';
export {BASE};
const ORIGIN='https://www.vagoel.com',headers={...PRIVATE_SECURITY,Vary:'Cookie','Content-Security-Policy':PRIVATE_SECURITY['Content-Security-Policy']+"; worker-src 'self'"};
const data=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
async function body(request){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new LearningError('Expected JSON',415);
 const reader=request.body?.getReader();if(!reader)throw new LearningError('Missing request body');let size=0,value='';const decoder=new TextDecoder();
 try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>1250000){await reader.cancel();throw new LearningError('Request is too large',413)}value+=decoder.decode(part.value,{stream:true})}value+=decoder.decode();return JSON.parse(value)}catch(e){if(e instanceof LearningError)throw e;throw new LearningError('Invalid JSON')}
}
export async function gateway(request,{user,ownerEmail,signIn,repository}={}){
 const url=new URL(request.url),p=url.pathname,doc=p===BASE||p===BASE+'/',api=p===BASE+'/api',css=p===BASE+'/app.css',js=p===BASE+'/app.js',search=p===BASE+'/search.js';
 if(url.origin!==ORIGIN||url.username||url.password||!doc&&!api&&!css&&!js&&!search||url.search&&(!api||request.method!=='GET'||[...url.searchParams.keys()].some(k=>k!=='after')||url.searchParams.getAll('after').length!==1))return privatePlain('Not found',404);
 const denial=await ownerDenial(request,{user,ownerEmail,signIn,html:doc});if(denial)return denial;
 const allowed=api?['GET','POST']:['GET','HEAD'];if(!allowed.includes(request.method))return privatePlain('Method not allowed',405,{Allow:allowed.join(', ')});
 if(request.method==='POST'&&request.headers.get('origin')!==ORIGIN)return privatePlain('Invalid origin',403);
 const asset=(value,type)=>new Response(request.method==='HEAD'?null:value,{headers:{...headers,'Content-Type':type}});
 if(doc)return asset(renderPage(),'text/html; charset=utf-8');
 if(css)return asset(CSS,'text/css; charset=utf-8');
 if(js)return asset(THEME+'\n'+client,'text/javascript; charset=utf-8');
 if(search)return asset(worker,'text/javascript; charset=utf-8');
 if(!repository)return data({error:'LinkedIn Learning storage is not configured.'},503);
 const service=new LearningService(repository);
 try{return data(request.method==='GET'?await service.list(url.searchParams.get('after')??''):await service.apply(await body(request)))}
 catch(error){return data({error:error instanceof LearningError?error.message:'Learning storage temporarily unavailable. Retry safely.'},error instanceof LearningError?error.status:503)}
}
