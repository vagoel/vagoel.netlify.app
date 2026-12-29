import {redirectToSignIn} from '@netlify/access';
import {BASE, gateway, readAnalytics} from '../../apps/analytics/gateway.mjs';

export default function handler(request, context) {
 return gateway(request, {
   user: context.user,
   ownerEmail: Netlify.env.get('DLD_OWNER_EMAIL'),
   signIn: () => redirectToSignIn({redirectPath:BASE}),
   readAnalytics: days => readAnalytics(days, {
     accountId:Netlify.env.get('CLOUDFLARE_ANALYTICS_ACCOUNT_ID'),
     siteTag:Netlify.env.get('CLOUDFLARE_ANALYTICS_SITE_TAG'),
     apiToken:Netlify.env.get('CLOUDFLARE_ANALYTICS_API_TOKEN')
   })
 });
}
export const config={path:['/analytics','/analytics/*']};
