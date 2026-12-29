// Shared strict owner authorization for private, same-origin app gateways.
// Each app must validate its own exact origin, routes and methods first.
export const PRIVATE_SECURITY={
 'Cache-Control':'private, no-store','Netlify-CDN-Cache-Control':'no-store','CDN-Cache-Control':'no-store',
 'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; font-src 'self'; frame-ancestors 'none'; form-action 'none'; object-src 'none'; base-uri 'none'",
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow'
};

export function privatePlain(message,status,extra={}){
 return new Response(message,{status,headers:{...PRIVATE_SECURITY,'Content-Type':'text/plain; charset=utf-8',...extra}});
}
export async function ownerDenial(request,{user,ownerEmail,signIn,html=false}){
 if(typeof ownerEmail!=='string'||!ownerEmail.trim())return privatePlain('Dashboard not configured',503);
 if(!user){
  if(html&&request.method==='GET'){
   const login=await signIn(),headers=new Headers(login.headers);
   for(const [name,value] of Object.entries(PRIVATE_SECURITY))headers.set(name,value);
   return new Response(login.body,{status:login.status,headers});
  }
  return privatePlain('Authentication required',401);
 }
 if(typeof user.email!=='string'||user.email.toLowerCase()!==ownerEmail.toLowerCase())return privatePlain('Access denied',403);
 return null;
}
