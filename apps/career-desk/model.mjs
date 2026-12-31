export class DeskError extends Error { constructor(message,status=400){super(message);this.status=status} }
const fail=(m,s)=>{throw new DeskError(m,s)};
const str=(v,n=500)=>{if(v==null)return '';if(typeof v!=='string'||v.length>n)fail('Invalid or oversized text');return v.trim()};
const arr=(v,n)=>{if(v==null)return [];if(!Array.isArray(v)||v.length>n)fail('Invalid or oversized list');return v};
const strings=(v,n=50,len=200)=>[...new Set(arr(v,n).map(x=>str(x,len)).filter(Boolean))];
const choice=(v,options,def)=>{if(v==null||v==='')return def;if(!options.includes(v))fail('Invalid selection');return v};
const date=v=>{v=str(v,40);if(v&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v))fail('Invalid date');return v};
export const safeUrl=v=>{v=str(v,2048);if(!v)return '';let u;try{u=new URL(v)}catch{fail('Use a valid HTTPS link')};if(u.protocol!=='https:'||u.username||u.password)fail('Use a valid HTTPS link');return u.href};
export const canonicalUrl=v=>{if(!v)return null;const u=new URL(v);u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^(trk|trackingId|ref|source)$/i.test(k))u.searchParams.delete(k);u.searchParams.sort();return u.href.replace(/\/$/,'')};
export const emptyProfile={name:'',headline:'',summary:'',roles:[],locations:[],seniority:[],industries:[],workMode:[],workAuthorization:'',salary:'',targetCompanies:[],excludedCompanies:[],schedule:'09:00',timezone:'Asia/Dubai',evidence:[],resumes:[]};
const identifier=v=>{v=str(v,80);if(!/^[a-zA-Z0-9_-]{1,80}$/.test(v))fail('Invalid identifier');return v};
export function profile(v={}){
 const schedule=str(v.schedule,5)||'09:00',timezone=str(v.timezone,80)||'Asia/Dubai';if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(schedule))fail('Use a 24-hour time');try{new Intl.DateTimeFormat('en',{timeZone:timezone})}catch{fail('Invalid timezone')}
 const evidence=arr(v.evidence,100).map(x=>({id:identifier(x.id),claim:str(x.claim,3000),source:str(x.source,500),verified:x.verified===true}));if(evidence.some(x=>!x.claim||!x.source)||new Set(evidence.map(x=>x.id)).size!==evidence.length)fail('Evidence needs unique IDs, claims and sources');
 const resumes=arr(v.resumes,15).map(x=>({id:identifier(x.id),name:str(x.name,200),text:str(x.text,22000)}));if(resumes.some(x=>!x.name||!x.text)||new Set(resumes.map(x=>x.id)).size!==resumes.length)fail('Resume variants need unique IDs, names and text');
 return {name:str(v.name,150),headline:str(v.headline,250),summary:str(v.summary,5000),roles:strings(v.roles),locations:strings(v.locations),seniority:strings(v.seniority),industries:strings(v.industries),workMode:strings(v.workMode),workAuthorization:str(v.workAuthorization,500),salary:str(v.salary,200),targetCompanies:strings(v.targetCompanies),excludedCompanies:strings(v.excludedCompanies),schedule,timezone,evidence,resumes};
}
export const statuses=['For review','Shortlisted','Draft ready','Applied','Rejected','Archived'];
export function opportunity(v={},p=emptyProfile){
 const title=str(v.title,250),company=str(v.company,200),url=safeUrl(v.url),jd=str(v.jd,25000);
 if(!title||!company||(!url&&!jd))fail('Provide a title, employer and source URL or job description');
 const requirements=arr(v.requirements,40).map(x=>({text:str(x.text,1000),kind:choice(x.kind,['required','preferred'],'required'),state:choice(x.state,['met','gap','unknown'],'unknown'),evidenceIds:strings(x.evidenceIds,15,80)}));
 if(requirements.some(x=>!x.text))fail('Requirements cannot be empty');
 const confirmed=new Set(p.evidence.filter(x=>x.verified).map(x=>x.id));
 // A claim cannot be represented as a confirmed match unless actual verified evidence exists.
 for(const r of requirements)if(r.state==='met'&&(!r.evidenceIds.length||r.evidenceIds.some(id=>!confirmed.has(id))))r.state='unknown';
 const sourceStatus=choice(v.sourceStatus,['unverified','open','closed'],'unverified'),checkedAt=date(v.checkedAt);
 if(sourceStatus==='open'&&(!url||!checkedAt))fail('An open vacancy needs a verified source URL and checked date');
 const draft=v.draft?{resume:str(v.draft.resume,22000),cover:str(v.draft.cover,15000),email:str(v.draft.email,12000),subject:str(v.draft.subject,300).replace(/[\r\n]/g,' '),recipient:str(v.draft.recipient,254),evidenceIds:strings(v.draft.evidenceIds,100,80)}:null;
 if(draft?.recipient&&!/^[^\s@,;?&<>]+@[^\s@,;?&<>]+\.[^\s@,;?&<>]+$/.test(draft.recipient))fail('Enter one valid recipient email');
 return {title,company,location:str(v.location,200),roleTrack:str(v.roleTrack,200),seniority:str(v.seniority,100),url,externalId:str(v.externalId,200),jd,postedAt:date(v.postedAt),checkedAt,sourceStatus,source:choice(v.source,['daily','company','manual'],'manual'),status:choice(v.status,statuses,'For review'),tags:strings(v.tags,20,70),requirements,rationale:str(v.rationale,6000),contactName:str(v.contactName,150),draft};
}
export function fit(job,p=emptyProfile){
 const j=opportunity(job,p),required=j.requirements.filter(r=>r.kind==='required'),preferred=j.requirements.filter(r=>r.kind==='preferred'),met=required.filter(r=>r.state==='met').length,unknown=required.filter(r=>r.state==='unknown').length,gaps=required.filter(r=>r.state==='gap').length;
 const excluded=p.excludedCompanies.some(c=>c.toLowerCase()===j.company.toLowerCase());
 const stale=j.checkedAt&&(Date.now()-Date.parse(j.checkedAt)>7*86400000||Date.parse(j.checkedAt)>Date.now()+86400000);
 const eligible=j.sourceStatus==='open'&&!stale&&!excluded&&required.length>0&&gaps===0&&unknown===0;
 return {eligible,met,unknown,gaps,required:required.length,preferredMet:preferred.filter(r=>r.state==='met').length,label:excluded?'Excluded company':j.sourceStatus!=='open'?'Source '+j.sourceStatus:stale?'Source recheck required':gaps?'Requirement gaps':unknown||!required.length?'Needs verification':'Evidence matched'};
}
export function externalKey(j){return j.externalId?j.company.normalize('NFKC').toLowerCase().trim()+'|'+j.externalId.toLowerCase().trim():null}
export function dedupKey(j){return canonicalUrl(j.url)||externalKey(j)}
export function dedupKeys(j){return [...new Set([dedupKey(j),externalKey(j)].filter(Boolean))]}
export function taskBundle(p,jobs=[],intent={}){return {schema:1,type:'career-desk-task',instructions:['Search current public employer listings and permitted feeds. Do not log in, scrape restricted sites, contact employers, or submit applications.','Use role tracks, location and preferences; check every stated eligibility criterion and posting recency. Verify live source URL and date, exclude closed jobs, and deduplicate by canonical URL AND employer job ID.','Separate required and preferred criteria; link each met requirement to verified evidence IDs. Unknowns remain unknown. Never fabricate skills, titles, certificates, dates or metrics.','Return at most 5–10 strongest verified opportunities; fewer if no good fits. Use the career-desk-results JSON format.','For selected roles only, draft CV, cover letter and email from verified facts. Candidate reviews before sending.'],profile:p,existing:jobs.map(({title,company,url,externalId,status})=>({title,company,url,externalId,status})),intent}}
export function mailto(d){return 'mailto:'+encodeURIComponent(d.recipient||'')+'?subject='+encodeURIComponent(d.subject||'')+'&body='+encodeURIComponent(d.email||'')}
