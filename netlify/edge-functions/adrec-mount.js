import {redirectToSignIn} from '@netlify/access';
import {BASE,gateway,readUpstream} from '../lib/adrec-mount.mjs';
export default async function handler(request,context) {
 return gateway(request,{
  // Both private research desks share the same existing owner identity.
  user:context.user,ownerEmail:Netlify.env.get('DLD_OWNER_EMAIL'),
  signIn:()=>redirectToSignIn({redirectPath:BASE}),
  readObject:(path,method,range)=>readUpstream(path,method,range,Netlify.env.get('ADREC_MOUNT_TOKEN'))
 });
}
export const config={path:['/abudhabi/realEstate/txns','/abudhabi/realEstate/txns/*']};
