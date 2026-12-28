// Private same-origin mount. Only the owner can request an explicitly allowed
// app object, and upstream access never follows a redirect or forwards cookies.
export const BASE = '/abudhabi/realEstate/txns';
export const UPSTREAM = 'https://vagoel-adrec-research-desk.netlify.app';
export const MOUNT_HEADER = 'X-ADREC-Mount-Token';
const HOME_OBJECT = '/mount/index.html';
const FILES = new Set(['transactions.parquet','raw.parquet','catalog.json','quality.json']);
const MIME = {
 html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
 wasm:'application/wasm',json:'application/json; charset=utf-8',parquet:'application/octet-stream',
 svg:'image/svg+xml',png:'image/png',woff2:'font/woff2',ico:'image/x-icon'
};
export const SECURITY = {
 'Cache-Control':'private, no-store','Netlify-CDN-Cache-Control':'no-store','CDN-Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
};
const plain=(message,status,extra={})=>new Response(message,{status,headers:{...SECURITY,'Content-Type':'text/plain; charset=utf-8',...extra}});
export function upstreamPath(path) {
 if(path===BASE||path===BASE+'/'||path===BASE+'/index.html')return HOME_OBJECT;
 if(!path.startsWith(BASE+'/'))return null;
 const sub=path.slice(BASE.length);
 if(sub==='/data/manifest.json')return sub;
 const data=sub.match(/^\/data\/([a-f0-9]{32})\/([a-z_.]+)$/);
 if(data&&FILES.has(data[2]))return sub;
 const asset=sub.match(/^\/assets\/([A-Za-z0-9][A-Za-z0-9._-]*\.(?:js|css|wasm|svg|png|woff2|ico))$/);
 if(asset&&!asset[1].includes('..'))return sub;
 if(/^\/duckdb\/(?:duckdb-wasm\/)?v1\.4\.3\/(?:wasm_eh|wasm_mvp)\/parquet\.duckdb_extension\.wasm$/.test(sub))return sub;
 return null;
}
export function allowedHost(host) {
 return host==='www.vagoel.com'||/^deploy-preview-\d+--vagoel\.netlify\.app$/.test(host);
}
export async function readUpstream(path,method,range,token,fetcher=fetch) {
 // Reverse mapping revalidates even non-gateway callers. The mounted HTML path
 // is handled separately; no staging, arbitrary URL, or static root proxy.
 if(path!==HOME_OBJECT&&upstreamPath(BASE+path)!==path)throw Error('Invalid upstream path');
 if(!['GET','HEAD'].includes(method)||!/^([a-f0-9]{64})$/.test(token||''))throw Error('Mount unavailable');
 if(range&&!/^bytes=(?:\d+-\d*|-\d+)$/.test(range))throw Error('Invalid upstream range');
 const headers=new Headers({[MOUNT_HEADER]:token,'Accept-Encoding':'identity'});
 if(range)headers.set('Range',range);
 return fetcher(UPSTREAM+path,{method,headers,redirect:'error',cache:'no-store',credentials:'omit'});
}
export async function gateway(request,{user,ownerEmail,readObject,signIn}) {
 const url=new URL(request.url),path=upstreamPath(url.pathname);
 if(url.protocol!=='https:'||!allowedHost(url.hostname)||!path||url.search)return plain('Not found',404);
 if(!['GET','HEAD'].includes(request.method))return plain('Method not allowed',405,{Allow:'GET, HEAD'});
 if(!ownerEmail)return plain('Dashboard not configured',503);
 if(!user){
  if(path===HOME_OBJECT&&request.method==='GET')return signIn();
  return plain('Authentication required',401);
 }
 if(typeof user.email!=='string'||user.email.toLowerCase()!==ownerEmail.toLowerCase())return plain('Access denied',403);
 const range=request.headers.get('range');
 if(range&&!/^bytes=(?:\d+-\d*|-\d+)$/.test(range))return plain('Range not satisfiable',416);
 try{
  const upstream=await readObject(path,request.method,range);
  if(upstream.status===404)return plain('Not found',404);
  if(upstream.status===416){const cr=upstream.headers.get('content-range');return plain('Range not satisfiable',416,cr?{'Content-Range':cr}:{});}
  if(![200,206].includes(upstream.status))return plain('Data temporarily unavailable',502);
  const h=new Headers({...SECURITY,'Content-Type':MIME[path.split('.').pop()]||'application/octet-stream','Accept-Ranges':'bytes'});
  // An unexpected upstream compression may be transparently decoded by fetch.
  // Do not return a compressed length paired with a decoded body.
  const encoded=upstream.headers.get('content-encoding');
  for(const k of ['content-length','content-range','etag','last-modified']){
   const v=upstream.headers.get(k);
   if(v!==null&&!(encoded&&k==='content-length'))h.set(k,v);
  }
  return new Response(request.method==='HEAD'?null:upstream.body,{status:upstream.status,headers:h});
 }catch{return plain('Data temporarily unavailable',502);}
}
