import {redirectToSignIn} from '@netlify/access';
import {BASE,gateway} from '../../apps/tools/gateway.mjs';
import {BASE as NOTES_BASE,gateway as notesGateway} from '../../apps/notes/gateway.mjs';
import {d1Repository} from '../../apps/notes/sql-repository.mjs';
export default function handler(request,context){
 const path=new URL(request.url).pathname;
 if(path===NOTES_BASE||path.startsWith(NOTES_BASE+'/')){
  const repository=d1Repository({accountId:Netlify.env.get('NOTES_D1_ACCOUNT_ID'),databaseId:Netlify.env.get('NOTES_D1_DATABASE_ID'),token:Netlify.env.get('NOTES_D1_TOKEN')});
  return notesGateway(request,{user:context.user,ownerEmail:Netlify.env.get('DLD_OWNER_EMAIL'),signIn:()=>redirectToSignIn({redirectPath:NOTES_BASE}),repository});
 }
 return gateway(request,{user:context.user,ownerEmail:Netlify.env.get('DLD_OWNER_EMAIL'),signIn:()=>redirectToSignIn({redirectPath:BASE})});
}
export const config={path:['/tools','/tools/*']};
