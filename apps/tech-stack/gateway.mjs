import {PRIVATE_SECURITY,ownerDenial,privatePlain} from '../../packages/auth/owner.mjs';
import {BASE,renderPage,CSS,THEME} from './page.mjs';
import client from './generated-client.mjs';
import worker from './generated-search.mjs';
import {StackError} from './model.mjs';
import {StackService} from './service.mjs';
const ORIGIN='https://www.vagoel.com';
export {BASE};
const headers={...PRIVATE_SECURITY,Vary:'Cookie','Content-Security-Policy':PRIVATE_SECURITY['Content-Security-Policy']+"; worker-src 'self'"};
const data=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const asset=(value,type,head)=>new Response(head?null:value,{headers:{...headers,'Content-Type':type}});
async function body(request){
 if(!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))throw new StackError('Expected JSON',415);
 const reader=request.body?.getReader();if(!reader)throw new StackError('Missing request body');
 let size=0,value='';const decoder=new TextDecoder();
 try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.byteLength;if(size>1550000){await reader.cancel();throw new StackError('Request is too large',413)}value+=decoder.decode(part.value,{stream:true})}value+=decoder.decode();return JSON.parse(value)}catch(e){if(e instanceof StackError)throw e;throw new StackError('Invalid JSON')}
}
export async function gateway(request,{user,ownerEmail,signIn,repository}={}){
 const url=new URL(request.url),p=url.pathname,doc=p===BASE||p===BASE+'/',api=p===BASE+'/api',css=p===BASE+'/app.css',js=p===BASE+'/app.js',search=p===BASE+'/search.js';
 if(url.origin!==ORIGIN||url.username||url.password||url.search||!doc&&!api&&!css&&!js&&!search)return privatePlain('Not found',404);
 const denial=await ownerDenial(request,{user,ownerEmail,signIn,html:doc});if(denial)return denial;
 const allowed=api?['GET','POST']:['GET','HEAD'];if(!allowed.includes(request.method))return privatePlain('Method not allowed',405,{Allow:allowed.join(', ')});
 if(request.method==='POST'&&request.headers.get('origin')!==ORIGIN)return privatePlain('Invalid origin',403);
 if(doc)return asset(renderPage(),'text/html; charset=utf-8',request.method==='HEAD');
 if(css)return asset(CSS,'text/css; charset=utf-8',request.method==='HEAD');
 if(js)return asset(THEME+'\n'+client,'text/javascript; charset=utf-8',request.method==='HEAD');
 if(search)return asset(worker,'text/javascript; charset=utf-8',request.method==='HEAD');
 if(!repository)return data({error:'Tech Stack storage is not configured.'},503);
 const service=new StackService(repository);
 try{return data(request.method==='GET'?await service.get():await service.apply(await body(request)))}
 catch(error){return data({error:error instanceof StackError?error.message:'Tech Stack storage temporarily unavailable. Please retry.'},error instanceof StackError?error.status:503)}
}
