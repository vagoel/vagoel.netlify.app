import {redirectToSignIn} from '@netlify/access';
import {BASE,gateway} from '../../apps/tools/gateway.mjs';
export default function handler(request,context){
 return gateway(request,{user:context.user,ownerEmail:Netlify.env.get('DLD_OWNER_EMAIL'),signIn:()=>redirectToSignIn({redirectPath:BASE})});
}
export const config={path:['/tools','/tools/*']};
