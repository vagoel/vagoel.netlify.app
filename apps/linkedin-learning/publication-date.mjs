// Read-only date interpretation for display and order. Stored source dates remain intact.
// LinkedIn relative ages are rounded observations, not authoritative timestamps.
const day=86400000;
const relativeUnits=new Map([
 ...['m','min','mins','minute','minutes'].map(x=>[x,60000]),
 ...['h','hr','hrs','hour','hours'].map(x=>[x,3600000]),
 ...['d','day','days'].map(x=>[x,day]),
 ...['w','wk','wks','week','weeks'].map(x=>[x,7*day]),
 ...['mo','mos','month','months'].map(x=>[x,'month']),
 ...['y','yr','yrs','year','years'].map(x=>[x,'year'])
]);
function utcDate(y,m,d){
 if(y<1||m<1||m>12||d<1||d>31)return null;
 const value=new Date(0);value.setUTCFullYear(y,m-1,d);value.setUTCHours(0,0,0,0);
 return value.getUTCFullYear()===y&&value.getUTCMonth()===m-1&&value.getUTCDate()===d?+value:null;
}
export function exactDate(input){
 const raw=String(input??'').trim();
 const iso=raw.match(/^(\d{4})-(\d{2})-(\d{2})(.*)$/);
 if(iso){
  const date=utcDate(+iso[1],+iso[2],+iso[3]);if(date==null)return null;
  if(!iso[4])return date;
  if(!/^T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(iso[4]))return null;
  const stamp=Date.parse(raw);return Number.isFinite(stamp)?stamp:null;
 }
 const dm=raw.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
 if(dm){let y=+dm[3];if(dm[3].length===2)y+=y>=70?1900:2000;return utcDate(y,+dm[2],+dm[1])}
 return null;
}
function monthsBefore(capture,months){
 const date=new Date(capture),dom=date.getUTCDate();date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()-months);
 const end=new Date(date);end.setUTCMonth(end.getUTCMonth()+1,0);date.setUTCDate(Math.min(dom,end.getUTCDate()));
 return +date;
}
function derive(record){
 const raw=String(record.publishedAt||record.postedAge||'').trim(),exact=exactDate(raw);
 if(exact!=null)return {timestamp:exact,approximate:false,raw};
 const capture=exactDate(record.capturedAt);
 if(capture!=null){
  const normalized=raw.toLowerCase().trim().replace(/^posted\s+/,'').replace(/\s*[·•]\s*edited$/,'').replace(/^(?:a|an)\s+/,'1 ');
  const age=normalized.match(/^(\d+)\s*([a-z]+)\s*(?:ago)?$/);
  let estimate=null;
  if(['now','today','just now'].includes(normalized))estimate=capture;
  else if(normalized==='yesterday')estimate=capture-day;
  else if(age){
   const n=Number(age[1]),unit=relativeUnits.get(age[2]);
   if(Number.isSafeInteger(n)&&n>=0&&unit!==undefined){
    if(unit==='month'||unit==='year'){const m=n*(unit==='year'?12:1);if(m<=1200)estimate=monthsBefore(capture,m)}
    else if(n*unit<=36525*day)estimate=capture-n*unit;
   }
  }
  if(estimate!=null&&Number.isFinite(estimate))return {timestamp:estimate,approximate:true,raw};
 }
 return {timestamp:null,approximate:false,raw};
}
const cache=new WeakMap();
export function publicationDate(record){
 if(!cache.has(record))cache.set(record,derive(record));
 return cache.get(record);
}
const fmt=new Intl.DateTimeFormat('en-GB',{day:'2-digit',month:'2-digit',year:'2-digit',timeZone:'UTC'});
export function publicationLabel(record){
 const date=publicationDate(record);
 if(date.timestamp==null)return {label:'Date unknown',title:date.raw?'Source date not recognized: '+date.raw:'Original publication date unavailable'};
 const label=fmt.format(date.timestamp);
 if(date.approximate)return {label:'≈ '+label+' · '+date.raw,title:'Estimated from source age '+date.raw+' at capture '+fmt.format(exactDate(record.capturedAt))+'; exact date unknown.'};
 return {label,title:'Original publication date (DD/MM/YY)'};
}
const compareText=(a,b)=>a<b?-1:a>b?1:0;
export function comparePublicationDates(a,b,direction='newest'){
 const x=publicationDate(a).timestamp,y=publicationDate(b).timestamp;
 // An unknown publication date is never promoted by the oldest-first setting.
 if(x==null&&y!=null)return 1;if(y==null&&x!=null)return -1;
 if(x!=null&&y!=null&&x!==y)return direction==='oldest'?x-y:y-x;
 // Equal estimates and missing dates stay deterministic across both directions.
 return compareText(String(a.title??''),String(b.title??''))||compareText(String(a.id??''),String(b.id??''));
}
