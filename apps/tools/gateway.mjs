import {renderPage,CSS,JS} from './page.mjs';
import {PRIVATE_SECURITY,isOwner,ownerDenial,privatePlain} from '../../packages/auth/owner.mjs';
import {careerAllowed} from '../career-desk/access.mjs';
import {visibleTools,CAREER_TOOL} from './registry.mjs';
export const BASE='/tools';
const ORIGIN='https://www.vagoel.com';
const assets=new Map([[BASE+'/app.css',[CSS,'text/css; charset=utf-8']],[BASE+'/app.js',[JS,'text/javascript; charset=utf-8']]]);
const publicSecurity={...PRIVATE_SECURITY};delete publicSecurity['X-Robots-Tag'];
export async function gateway(request,{user,identityUser,ownerEmail,collaboratorEmail,signIn}){
 const url=new URL(request.url),asset=assets.get(url.pathname),document=url.pathname===BASE||url.pathname===BASE+'/',login=url.pathname===BASE+'/sign-in';
 if(url.origin!==ORIGIN||!document&&!asset&&!login||url.search||url.username||url.password)return privatePlain('Not found',404);
 if(!(login?request.method==='GET':['GET','HEAD'].includes(request.method)))return privatePlain('Method not allowed',405,{Allow:login?'GET':'GET, HEAD'});
 const owner=isOwner(user,ownerEmail),career=careerAllowed(user,ownerEmail,collaboratorEmail,identityUser),workspace=owner||career;
 if(login){
  const denial=career?null:await ownerDenial(request,{user,ownerEmail,signIn,html:true});
  if(denial)return denial;
  return new Response(null,{status:303,headers:{...PRIVATE_SECURITY,Location:BASE}});
 }
 // Generic assets are safe for everyone. Only server-rendered permitted tools
 // reach the browser; personalized responses are never cached publicly.
 const headers=workspace?PRIVATE_SECURITY:publicSecurity;
 if(asset)return new Response(request.method==='HEAD'?null:asset[0],{headers:{...headers,'Content-Type':asset[1]}});
 return new Response(request.method==='HEAD'?null:renderPage([...visibleTools(owner),...(career?[CAREER_TOOL]:[])],owner,workspace),{headers:{...headers,Vary:'Cookie','Content-Type':'text/html; charset=utf-8'}});
}
