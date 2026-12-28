// Only authenticated requests for the DLD mount can read a fixed set of R2 objects.
export const BASE = '/dubai/realEstate/txns';
const RENTAL_FILE = /^(?:rental-(?:quality|index|hot)\.json|(?:rentals|rental-raw)(?:-empty|-y(?:20[0-9]{2}|future)(?:-p(?:0[0-9]|[12][0-9]|3[01]))?)\.parquet)$/;
const RENTAL_KEY = /^data\/rentals\/([a-f0-9]{32})\/([^/]+)$/;
const DATA_FILES = new Set(['transactions.parquet','raw.parquet','quality.json','catalog.json','overview.json','screening.json']);
const MIME = {html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',wasm:'application/wasm',json:'application/json; charset=utf-8',parquet:'application/octet-stream',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2',ico:'image/x-icon'};
const PRIVATE_HEADERS = {
 'Cache-Control':'private, no-store', 'Netlify-CDN-Cache-Control':'no-store', 'CDN-Cache-Control':'no-store',
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
 'Content-Security-Policy':"default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'"
};
const plain = (body,status,extra={}) => new Response(body,{status,headers:{...PRIVATE_HEADERS,'Content-Type':'text/plain; charset=utf-8',...extra}});
export function objectKey(path) {
 if(path===BASE||path===BASE+'/'||path===BASE+'/index.html')return 'web/netlify/index.html';
 if(!path.startsWith(BASE+'/'))return null;
 const sub=path.slice(BASE.length);
 if(sub==='/data/manifest.json')return 'data/manifest.json';
 if(sub==='/data/rental-manifest.json')return 'data/rental-manifest.json';
 const rental=sub.match(/^\/data\/rentals\/([a-f0-9]{32})\/([^/]+)$/);
 if(rental&&RENTAL_FILE.test(rental[2]))return 'data/rentals/'+rental[1]+'/'+rental[2];
 const data=sub.match(/^\/data\/([a-f0-9]{32})\/([a-z_.]+)$/);
 if(data&&DATA_FILES.has(data[2]))return 'data/'+data[1]+'/'+data[2];
 const asset=sub.match(/^\/assets\/([a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:js|css|wasm|svg|png|woff2|ico))$/);
 if(asset&&!asset[1].includes('..'))return 'web/assets/'+asset[1];
 const ext=sub.match(/^\/duckdb\/(?:duckdb-wasm\/)?(v1\.4\.3)\/(wasm_eh|wasm_mvp)\/(parquet\.duckdb_extension\.wasm)$/);
 if(ext)return 'web/duckdb/'+ext.slice(1).join('/');
 return null;
}
export function allowedHost(host) {
 return host==='www.vagoel.com'||/^deploy-preview-\d+--vagoel\.netlify\.app$/.test(host);
}
export function makeR2URL(account,bucket,key) {
 if(!/^[a-f0-9]{32}$/.test(account)||!/^dld-investment-private$/.test(bucket))throw Error('Invalid R2 configuration');
 return new URL('https://'+account+'.r2.cloudflarestorage.com/'+bucket+'/'+key.split('/').map(encodeURIComponent).join('/'));
}
export async function gateway(request,{user,ownerEmail,readObject,signIn,hostAllowed=allowedHost}) {
 const url=new URL(request.url),key=objectKey(url.pathname);
 if(!hostAllowed(url.hostname)||!key)return plain('Not found',404);
 if(request.method!=='GET'&&request.method!=='HEAD')return plain('Method not allowed',405,{Allow:'GET, HEAD'});
 if(!ownerEmail)return plain('Dashboard not configured',503);
 if(!user){
  // Only top-level HTML navigation is sent through Netlify's team-login flow.
  if(key==='web/netlify/index.html'&&request.method==='GET')return signIn();
  return plain('Authentication required',401);
 }
 if(typeof user.email!=='string'||user.email.toLowerCase()!==ownerEmail.toLowerCase())return plain('Access denied',403);
 const range=request.headers.get('range');
 if(range&&!/^bytes=(?:\d+-\d*|-\d+)$/.test(range))return plain('Range not satisfiable',416);
 try {
  // Only the authenticated owner may cause a version descriptor read. The
  // internal release descriptor itself is never exposed by objectKey.
  const rental=key.match(RENTAL_KEY);
  if(rental){
   const descriptor=await readObject('data/rentals/'+rental[1]+'/release.json','GET',null);
   if(descriptor.status===404)return plain('Not found',404);
   if(descriptor.status!==200){console.warn('DLD rental descriptor upstream status',descriptor.status);return plain('Data temporarily unavailable',502);}
   // Permit absent transport Content-Length (edge Fetch can stream decoded
   // bodies), but bound memory irrespective of server headers.
   const declared=descriptor.headers.get('content-length');
   if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>1_000_000))return plain('Data temporarily unavailable',502);
   const reader=descriptor.body?.getReader();
   if(!reader)return plain('Data temporarily unavailable',502);
   let length=0;const decoder=new TextDecoder('utf-8',{fatal:true});let text='';
   try{
    for(;;){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>1_000_000){await reader.cancel();return plain('Data temporarily unavailable',502)}text+=decoder.decode(value,{stream:true})}
    text+=decoder.decode();
   }finally{reader.releaseLock()}
   const release=JSON.parse(text);
   if(release.schema!==1||release.version!==rental[1]||!release.files||Array.isArray(release.files)||typeof release.files!=='object')return plain('Data temporarily unavailable',502);
   if(!Object.hasOwn(release.files,rental[2]))return plain('Not found',404);
   const file=release.files[rental[2]];
   if(!file||!Number.isSafeInteger(file.bytes)||file.bytes<=0||!/^([a-f0-9]{64})$/.test(file.sha256))return plain('Data temporarily unavailable',502);
  }
  const upstream=await readObject(key,request.method,range);
  // Never pass upstream redirect, authentication/error text, cookies or credential headers.
  if(upstream.status===404)return plain('Not found',404);
  if(upstream.status===416){const cr=upstream.headers.get('content-range');return plain('Range not satisfiable',416,cr?{'Content-Range':cr}:{});}
  if(upstream.status!==200&&upstream.status!==206)return plain('Data temporarily unavailable',502);
  const h=new Headers({...PRIVATE_HEADERS,'Content-Type':MIME[key.split('.').pop()]||'application/octet-stream','Accept-Ranges':'bytes'});
  for(const k of ['content-length','content-range','etag','last-modified']){const v=upstream.headers.get(k);if(v!==null)h.set(k,v);}
  return new Response(request.method==='HEAD'?null:upstream.body,{status:upstream.status,headers:h});
 }catch{if(RENTAL_KEY.test(key))console.warn('DLD rental gateway rejected unreadable response');return plain('Data temporarily unavailable',502);}
}
