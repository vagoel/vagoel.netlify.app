import {HTML,CSS,JS} from './page.mjs';
import {PRIVATE_SECURITY,ownerDenial,privatePlain} from '../../packages/auth/owner.mjs';
export const BASE='/tools';
const ORIGIN='https://www.vagoel.com';
const assets=new Map([[BASE,[HTML,'text/html; charset=utf-8']],[BASE+'/',[HTML,'text/html; charset=utf-8']],[BASE+'/app.css',[CSS,'text/css; charset=utf-8']],[BASE+'/app.js',[JS,'text/javascript; charset=utf-8']]]);
export async function gateway(request,{user,ownerEmail,signIn}){
 const url=new URL(request.url),asset=assets.get(url.pathname);
 if(url.origin!==ORIGIN||!asset||url.search||url.username||url.password)return privatePlain('Not found',404);
 if(!['GET','HEAD'].includes(request.method))return privatePlain('Method not allowed',405,{Allow:'GET, HEAD'});
 const denial=await ownerDenial(request,{user,ownerEmail,signIn,html:asset[0]===HTML});
 if(denial)return denial;
 return new Response(request.method==='HEAD'?null:asset[0],{headers:{...PRIVATE_SECURITY,'Content-Type':asset[1]}});
}
