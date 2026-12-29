// Portable, provider-independent workspace and deterministic blueprint exports.
export const SCHEMA=1, MAX_WORKSPACE=1400000;
export class StackError extends Error{constructor(message,status=400){super(message);this.status=status}}
export const idOk=v=>typeof v==='string'&&/^(?:cat-[a-z0-9-]{1,48}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/.test(v);
const now=()=>new Date().toISOString();
const stamp=v=>{if(typeof v!=='string'||!Number.isFinite(Date.parse(v))||new Date(v).toISOString()!==v)throw new StackError('Invalid timestamp');return v};
const str=(v,max,name,required=false)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())throw new StackError('Invalid '+name);return required?v.trim():v};
const bool=v=>{if(typeof v!=='boolean')throw new StackError('Invalid archived status');return v};
const ident=v=>{if(!idOk(v))throw new StackError('Invalid identifier');return v};
const array=(a,max,name)=>{if(!Array.isArray(a)||a.length>max)throw new StackError('Invalid '+name);return a};
const unique=(a,name)=>{if(new Set(a).size!==a.length)throw new StackError('Duplicate '+name);return a};
export function urlOk(v){try{const u=new URL(v);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password}catch{return false}}
const linkList=a=>array(a??[],20,'links').map(x=>{const url=str(x?.url,2048,'link URL',true);if(!urlOk(url))throw new StackError('Reference URLs must be HTTP or HTTPS');return {label:str(x.label??'',160,'link label').trim()||url,url}});
const tagsList=a=>{const seen=new Set();return array(a??[],30,'tags').map(t=>str(t,48,'tag',true)).filter(t=>{const k=t.toLowerCase();if(seen.has(k))return false;seen.add(k);return true})};
const meta=x=>({id:ident(x.id),createdAt:stamp(x.createdAt),updatedAt:stamp(x.updatedAt),archived:bool(x.archived)});
export function category(x){return {...meta(x),name:str(x.name,90,'classification',true),description:str(x.description??'',300,'classification description'),order:Number.isSafeInteger(x.order)&&x.order>=0&&x.order<10000?x.order:0}}
function technologyFields(x){return {name:str(x.name,140,'technology name',true),purpose:str(x.purpose??'',1000,'purpose'),useWhen:str(x.useWhen??'',2000,'when to use'),avoidWhen:str(x.avoidWhen??'',2000,'when to avoid'),experience:str(x.experience??'',12000,'experience'),version:str(x.version??'',100,'version preference'),licenseCost:str(x.licenseCost??'',500,'license or cost'),tags:tagsList(x.tags),links:linkList(x.links),categoryIds:unique(array(x.categoryIds??[],30,'classifications').map(ident),'classifications')}}
export function technology(x){return {...meta(x),...technologyFields(x)}}
export function snapshot(x){return {technologyId:ident(x.id??x.technologyId),capturedAt:stamp(x.updatedAt??x.capturedAt),...technologyFields(x)}}
function selection(x){return {id:ident(x.id),snapshot:snapshot(x.snapshot),version:str(x.version??'',100,'project version'),rationale:str(x.rationale??'',2500,'selection rationale'),instructions:str(x.instructions??'',5000,'integration instructions')}}
function group(x){const entries=array(x.entries??[],60,'selected technologies').map(selection);unique(entries.map(x=>x.id),'selection IDs');unique(entries.map(x=>x.snapshot.technologyId),'technologies in a classification');return {categoryId:ident(x.categoryId),name:str(x.name,90,'classification name',true),description:str(x.description??'',300,'classification description'),entries}}
export function blueprint(x){
 if(!['scaffold','migration'].includes(x.mode))throw new StackError('Choose scaffold or migration');
 const groups=array(x.groups??[],80,'blueprint classifications').map(group);unique(groups.map(g=>g.categoryId),'blueprint classifications');
 return {...meta(x),title:str(x.title,180,'blueprint title',true),mode:x.mode,goal:str(x.goal??'',5000,'goal'),constraints:str(x.constraints??'',6000,'constraints'),currentStack:str(x.currentStack??'',6000,'current stack'),migrationPlan:str(x.migrationPlan??'',12000,'migration plan'),groups};
}
const DEFAULTS=[
 ['frontend','Frontend framework','Primary framework for the interface.'],
 ['ui','UI & styling','Component libraries, design systems and styling.'],
 ['api','API & communication','Service interfaces, protocols and integration.'],
 ['storage','Storage','Databases and persistent data.'],
 ['testing','Testing','Automated testing and quality checks.'],
 ['hosting','Hosting','Deployment, hosting and CI/CD.'],
 ['auth','Authentication','Identity, access and session management.'],
 ['realtime','Realtime / Sync','Event streams and synchronization.'],
 ['charts','Charts & tables','Visualization, charting and data grids.'],
 ['runtime','Runtime & build','Languages, runtimes and build tooling.'],
 ['monitoring','Monitoring','Analytics, observability and logging.']
];
export function emptyWorkspace(){return {schema:SCHEMA,revision:0,categories:DEFAULTS.map(([slug,name,description],order)=>({id:'cat-'+slug,name,description,order,archived:false,createdAt:'2026-01-01T00:00:00.000Z',updatedAt:'2026-01-01T00:00:00.000Z'})),technologies:[],blueprints:[]}}
export function validateWorkspace(raw){
 if(!raw||raw.schema!==SCHEMA||!Number.isSafeInteger(raw.revision)||raw.revision<0)throw new StackError('Unsupported workspace format');
 const categories=array(raw.categories,100,'classifications').map(category),technologies=array(raw.technologies,2500,'technologies').map(technology),blueprints=array(raw.blueprints,1000,'blueprints').map(blueprint);
 for(const [name,items] of [['classification',categories],['technology',technologies],['blueprint',blueprints]])unique(items.map(x=>x.id),name+' IDs');
 const cats=new Set(categories.map(c=>c.id));
 for(const t of technologies)for(const c of t.categoryIds)if(!cats.has(c))throw new StackError('Technology refers to a missing classification');
 // Selections contain independent snapshots. A deleted registry record must not invalidate or mutate a saved blueprint.
 for(const b of blueprints)for(const g of b.groups)if(!cats.has(g.categoryId))throw new StackError('Blueprint refers to a missing classification');
 for(const [list,key] of [[categories,'name'],[technologies,'name']])unique(list.filter(x=>!x.archived).map(x=>x[key].trim().toLocaleLowerCase()),'active '+key);
 const result={schema:SCHEMA,revision:raw.revision,categories,technologies,blueprints};
 if(new TextEncoder().encode(JSON.stringify(result)).length>MAX_WORKSPACE)throw new StackError('Workspace storage limit reached. Export a backup before migrating.',413);
 return result;
}
export function freshTech(categoryIds=[]){const t=now();return {id:crypto.randomUUID(),createdAt:t,updatedAt:t,archived:false,name:'',purpose:'',useWhen:'',avoidWhen:'',experience:'',version:'',licenseCost:'',tags:[],links:[],categoryIds}}
export function freshCategory(order=0){const t=now();return {id:crypto.randomUUID(),createdAt:t,updatedAt:t,archived:false,name:'',description:'',order}}
export const groupFromCategory=c=>({categoryId:c.id,name:c.name,description:c.description,entries:[]});
export function freshBlueprint(categories){const t=now();return {id:crypto.randomUUID(),createdAt:t,updatedAt:t,archived:false,title:'',mode:'scaffold',goal:'',constraints:'',currentStack:'',migrationPlan:'',groups:categories.filter(c=>!c.archived).sort((a,b)=>a.order-b.order).map(groupFromCategory)}}
export function pickTechnology(tech){return {id:crypto.randomUUID(),snapshot:snapshot(tech),version:'',rationale:'',instructions:''}}
export function duplicateBlueprint(b){const t=now();return {...structuredClone(b),id:crypto.randomUUID(),title:b.title.slice(0,173)+' (copy)',createdAt:t,updatedAt:t,archived:false}}
export function exportWorkspace(w){return {schema:SCHEMA,exportedAt:now(),workspace:w}}
export function validateBackup(b){if(b?.schema!==SCHEMA)throw new StackError('Unsupported backup');return validateWorkspace(b.workspace)}
export function applyCommand(current,command){
 if(!command||typeof command!=='object')throw new StackError('Invalid command');
 const next=structuredClone(current),timestamp=now();
 if(command.action==='import'){
  const incoming=validateBackup(command.backup);
  for(const key of ['categories','technologies','blueprints']){const existing=new Set(next[key].map(x=>x.id));for(const item of incoming[key])if(!existing.has(item.id))next[key].push(item)}
 }else if(command.action==='put'){
  const validators={categories:category,technologies:technology,blueprints:blueprint},validate=validators[command.collection];
  if(!Object.hasOwn(validators,command.collection))throw new StackError('Invalid collection');
  const list=next[command.collection],index=list.findIndex(x=>x.id===command.record?.id),before=list[index];
  const value=validate({...command.record,createdAt:before?.createdAt??timestamp,updatedAt:timestamp});
  if(index>=0)list[index]=value;else list.push(value);
 }else if(command.action==='archive'){
  if(!['categories','technologies','blueprints'].includes(command.collection))throw new StackError('Invalid collection');
  const found=next[command.collection].find(x=>x.id===command.id);if(!found)throw new StackError('Not found',404);found.archived=bool(command.archived);found.updatedAt=timestamp;
 }else if(command.action==='delete'){
  if(!['technologies','blueprints'].includes(command.collection)||command.confirmed!==true||!idOk(command.id))throw new StackError('Explicit deletion confirmation is required');
  const list=next[command.collection],index=list.findIndex(x=>x.id===command.id);if(index<0)throw new StackError('Not found',404);list.splice(index,1);
 }else if(command.action==='reorder'){
  const list=unique(array(command.ids,100,'classification order').map(ident),'classification order');
  if(list.length!==next.categories.length||list.some(id=>!next.categories.some(c=>c.id===id)))throw new StackError('Classification order must include each classification');
  const order=new Map(list.map((id,i)=>[id,i]));for(const c of next.categories)c.order=order.get(c.id);
 }else throw new StackError('Invalid command');
 next.revision++;return validateWorkspace(next);
}
const flat=v=>v.replace(/\r?\n/g,' ').trim();
const text=v=>v.trim();
export function blueprintMarkdown(b){
 const out=['# '+flat(b.title)+' — Tech Stack','', '**Mode:** '+(b.mode==='migration'?'Migration':'Scaffold'),'','## Project goal',text(b.goal)||'Not specified. Ask the owner before scaffolding.','','## Constraints',text(b.constraints)||'Not specified. Do not assume additional requirements.',''];
 if(b.mode==='migration')out.push('## Current stack',text(b.currentStack)||'Not specified. Inspect the existing project first.','','## Migration plan / preservation requirements',text(b.migrationPlan)||'Propose a migration and obtain approval before making changes.','');
 out.push('## Selected technology stack','');
 for(const g of b.groups.filter(g=>g.entries.length)){
  out.push('### '+flat(g.name),'');
  for(const e of g.entries){
   const t=e.snapshot;out.push('#### '+flat(t.name),'','- **Version preference:** '+(flat(e.version||t.version)||'Unspecified; verify compatibility before selecting a version.'));
   for(const [label,value] of [['Purpose',t.purpose],['Project rationale',e.rationale],['Integration instructions',e.instructions],['When to use',t.useWhen],['When to avoid',t.avoidWhen],['Notes from registry',t.experience],['License / cost notes',t.licenseCost]])if(text(value))out.push('- **'+label+':** '+text(value).replace(/\r?\n/g,'\n  '));
   if(t.links.length){out.push('- **References:**');for(const l of t.links)out.push('  - '+flat(l.label)+' — '+l.url)}
   out.push('');
  }
 }
 if(!b.groups.some(g=>g.entries.length))out.push('No technologies selected. Do not substitute or invent a stack.','');
 const optional=b.groups.filter(g=>!g.entries.length).map(g=>flat(g.name));if(optional.length)out.push('## Unspecified classifications','',...optional.map(n=>'- '+n),'','Do not infer choices for these classifications without confirmation.','');
 out.push('## Instructions for the AI','', '- Follow the selected stack and project-specific constraints. Treat unselected technologies as unspecified, not recommendations.','- Verify actual supported versions and official documentation; flag incompatibilities and licensing/cost concerns before proceeding.','- Preserve existing requirements and request approval for material deviations.','');
 return out.join('\n');
}
