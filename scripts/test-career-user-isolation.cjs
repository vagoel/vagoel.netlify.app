// All requests intercepted. Only fictional profiles and jobs; no real browsers,
// accounts, credentials or production API calls are accessed.
const assert=require('node:assert/strict'),playwright=require(process.env.PLAYWRIGHT_PACKAGE||'playwright'),engine=process.env.CAREER_BROWSER||'chromium';
const origin='https://www.vagoel.com',base='/tools/career-desk';
(async()=>{
 const {gateway}=await import('../apps/career-desk/gateway.mjs'),{MemoryCareerRepository}=await import('../apps/career-desk/repository.mjs');
 const browser=await playwright[engine].launch({headless:true}),repository=new MemoryCareerRepository(),ownerEmail='owner@example.test',collaboratorEmail='alpha@example.test,beta@example.test,gamma@example.test';
 const actor=(id,email)=>({user:null,identityUser:{id,email,confirmedAt:new Date().toISOString()},ownerEmail,collaboratorEmail,multiWorker:true,repository});
 const a=actor('alpha','alpha@example.test'),b=actor('beta','beta@example.test'),c=actor('gamma','gamma@example.test'),o={...a,identityUser:null,user:{email:ownerEmail}};
 const post=(data,actor,path='/api')=>gateway(new Request(origin+base+path,{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(data)}),actor);
 const profile=name=>({name,summary:name+' professional experience',roles:['Delivery'],locations:['UAE'],onboarded:true,dailyDiscovery:false});
 const job=(title)=>({title,company:'Fictional Employer',location:'UAE',url:'https://example.test/same-posting',externalId:'shared-id',jd:'Fictional role',sourceStatus:'unverified'});
 for(const [who,name] of [[a,'Alpha'],[b,'Beta'],[o,'Owner']]){
  assert.equal((await post({action:'save-profile',revision:0,data:profile(name)},who)).status,200);
  assert.equal((await post({action:'save-job',revision:0,data:job(name+' job')},who)).status,200);
 }
 const ar=(await repository.scope('identity:alpha').list())[0];
 assert.equal((await post({action:'request-discovery',revision:0,data:{mode:'tailor',opportunityId:ar.id}},a)).status,200);
 const errors=[],overflows=[];
 async function view(who,width){
  const context=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),page=await context.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  await context.route('**/*',async route=>{const req=route.request(),u=new URL(req.url());if(u.origin!==origin||!u.pathname.startsWith(base))return route.abort();const h=await req.allHeaders();if(req.method()==='POST')h.origin=origin;const out=await gateway(new Request(u.href,{method:req.method(),headers:h,body:req.postData()||undefined}),who);return route.fulfill({status:out.status,headers:Object.fromEntries(out.headers),body:Buffer.from(await out.arrayBuffer())})});
  await page.goto(origin+base);return page
 }
 try{
  const alpha=await view(a,390),beta=await view(b,1440),owner=await view(o,1440),gamma=await view(c,390);
  await alpha.getByRole('button',{name:'Alpha job',exact:true}).waitFor();await beta.getByRole('button',{name:'Beta job',exact:true}).waitFor();await owner.getByRole('button',{name:'Owner job',exact:true}).waitFor();await gamma.getByRole('heading',{name:'Tell us about yourself'}).waitFor();
  for(const [page,other] of [[alpha,'Beta job'],[beta,'Alpha job'],[owner,'Alpha job']]){assert.equal(await page.getByRole('button',{name:other,exact:true}).count(),0);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))}
  assert.equal(await alpha.getByRole('button',{name:'Discovery operations'}).count(),0);
  await owner.getByRole('button',{name:'Discovery operations'}).click();const link=owner.getByRole('link',{name:'alpha@example.test · queued'});await link.waitFor();
  assert.equal(await owner.getByRole('link',{name:/beta@example/}).count(),0);
  await link.click();await owner.getByRole('dialog',{name:'Worker operations'}).waitFor();await owner.getByText('Authorized worker session · candidate workspace',{exact:true}).waitFor({state:'attached'});
  assert.equal(await owner.getByRole('textbox',{name:'Private discovery context'}).isVisible(),false);await owner.locator('#worker-advanced summary').click();const bundle=JSON.parse(await owner.getByRole('textbox',{name:'Private discovery context'}).inputValue());assert.equal(bundle.profile.name,'Alpha');assert.equal(bundle.existing[0].title,'Alpha job');assert.equal(await owner.getByRole('button',{name:'Owner job',exact:true}).isVisible(),false);
  await owner.getByRole('button',{name:'Start search'}).click();await owner.getByText('Search started',{exact:true}).waitFor();
  await owner.getByRole('textbox',{name:'Discovery result JSON'}).fill(JSON.stringify({draft:{resume:'Alpha source-grounded CV',cover:'Alpha cover letter',email:'Alpha email',subject:'Application',recipient:'',resumeVariantId:'',evidenceIds:[]}}));
  await owner.getByRole('button',{name:'Publish discovery results'}).click();await owner.getByText('Published privately · application draft ready',{exact:true}).waitFor();
  await alpha.reload();await alpha.getByRole('button',{name:'Alpha job',exact:true}).click();await alpha.getByRole('heading',{name:'Your application pack'}).waitFor();
  assert.equal((await beta.goto(origin+base+'/documents/'+ar.id+'/resume-draft.txt')).status(),404);
  assert.equal((await beta.goto(origin+base+'/api?worker=identity%3Aalpha')).status(),403);
  await owner.getByRole('button',{name:'Close discovery operations'}).click();await owner.getByRole('button',{name:'Owner job',exact:true}).waitFor();
  assert.deepEqual(errors,[]);console.log(engine+' PASS · two independent account views, blank new account, scoped owner worker, draft delivery, cross-tenant denial')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
