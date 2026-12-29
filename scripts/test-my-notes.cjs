/* Local Playwright browser fixtures. No live website requests, account access,
   credentials, production database, or listening port. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pw=require(process.env.PLAYWRIGHT_PACKAGE||'playwright'),engine=process.env.NOTES_BROWSER||'chromium';
const origin='https://www.vagoel.com',base='/tools/notes',root=path.resolve(__dirname,'..');
(async()=>{
 const {gateway}=await import('../apps/notes/gateway.mjs'),{gateway:toolsGateway}=await import('../apps/tools/gateway.mjs');
 const {MemoryNotesRepository}=await import('../apps/notes/repository.mjs'),{newNote}=await import('../apps/notes/model.mjs');
 const note=(title,description,content,tags,pinned=false)=>newNote({title,description,content,tags,pinned,links:[]});
 const seeds=[note('CSS layout checklist','Responsive layouts without shifts','## Responsive layouts\n\n- Use Grid for page structure.\n- Reserve space for loading content.\n\n[Grid](https://developer.mozilla.org/)',['CSS','Layout'],true),note('View transitions','Smooth page changes','## Motion\n\nUse reduced motion.',['Animation','CSS']),note('Playwright smoke tests','Quick checks for critical UI','Use WebKit and Chromium.',['Testing']),note('Security checklist','Safe clients','Unique findable phrase: postgresql migration. <img src=x onerror=alert(1)> ![tracking](https://example.test/pixel.png) [bad](javascript:alert(1))',['Security'])];
 for(let i=0;i<520;i++)seeds.push(note('Engineering reference '+i,'Example technical note','Useful sample content for testing full text and responsive search.',['Fixture','Topic '+i,'Engineering']));
 const repo=new MemoryNotesRepository(seeds),owner='owner@example.test',browser=await pw[engine].launch({headless:true,...(process.env.NOTES_BROWSER_EXECUTABLE?{executablePath:process.env.NOTES_BROWSER_EXECUTABLE}:{})}),page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce',acceptDownloads:true});
 let workerRequests=0,searchMs=0;let identity='owner',apiCalls=0,fail=false,putDelay=0;const errors=[],external=[];
 page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{window.__violations=[];document.addEventListener('securitypolicyviolation',e=>window.__violations.push(e.violatedDirective+' '+e.blockedURI))});
 await page.route('**/*',async route=>{
  const r=route.request(),url=new URL(r.url());if(url.origin!==origin){external.push(r.url());return route.abort()}
  const auth={user:identity==='none'?null:{email:identity==='owner'?owner:'other@example.test'},ownerEmail:owner,signIn:()=>new Response('Sign in',{status:401}),repository:fail?null:repo};
  if(url.pathname===base+'/search.js')workerRequests++;
  if(url.pathname.startsWith(base+'/api')){apiCalls++;if(putDelay&&r.method()!=='GET')await new Promise(resolve=>setTimeout(resolve,putDelay))}
  const req=new Request(r.url(),{method:r.method(),headers:await r.allHeaders(),body:r.postData()||undefined});
  const res=await (url.pathname===base||url.pathname.startsWith(base+'/')?gateway(req,auth):toolsGateway(req,auth));return route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()});
 });
 try{
  await page.goto(origin+base);await page.locator('#count').filter({hasText:'524 notes'}).waitFor();await page.locator('#note-list[aria-busy=false]').waitFor();
  const calls=apiCalls;assert.ok(calls>1,'paginated index loaded');assert.ok(workerRequests>0,'local search worker requested');
  const search=page.locator('#search'),row=page.locator('[data-note-id]');
  assert.equal(await page.locator('.detail').isVisible(),false);assert.equal(await page.locator('.note-list').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),3);
  const second=page.locator('.note-row').nth(1),first=page.locator('.note-row').first(),before=await second.boundingBox();await first.hover();await page.waitForTimeout(200);assert.deepEqual(await second.boundingBox(),before,'hover must not shift neighboring card');
  await page.getByRole('button',{name:'Edit CSS layout checklist',exact:true}).click();assert.equal(await page.locator('#editor').isVisible(),true);await page.locator('#cancel').click();await page.locator('#mobile-back').click();
  // A thousand-note-scale catalog still has one search control and a bounded overlay.
  assert.equal(await page.locator('#tag-search,#tag-filters').count(),0);
  const geometry=await page.locator('.note-list').boundingBox();await search.focus();
  await page.locator('#search-popover').waitFor();assert.deepEqual(await page.locator('.note-list').boundingBox(),geometry,'opening suggestions must not move cards');
  assert.ok(await page.locator('#search-suggestions [role=option]').count()<=6);assert.equal(await search.getAttribute('aria-expanded'),'true');
  await search.click();assert.equal(await page.locator('.unified-search .search').evaluate(e=>getComputedStyle(e).outlineStyle),'none','pointer focus must not draw a redundant ring');
  await search.press('Escape');assert.equal(await page.locator('#search-popover').isVisible(),false);assert.deepEqual(await page.locator('.note-list').boundingBox(),geometry);
  const t=Date.now();await search.fill('CSS layot');await page.getByRole('button',{name:/Open note CSS layout checklist/}).waitFor();await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');searchMs=Date.now()-t;assert.ok(searchMs<1500,'fuzzy search under generous CPU limit');assert.equal(apiCalls,calls,'no network request during search');
  assert.ok(await page.locator('mark').count()>0,'match highlighted');
  await page.getByRole('option',{name:'Open note CSS layout checklist',exact:true}).waitFor();await page.getByRole('option',{name:'Open note CSS layout checklist',exact:true}).click();assert.match(await page.locator('#body').innerText(),/Use Grid/);
  const top=await page.locator('.detail-toolbar').boundingBox();await page.locator('#mobile-back').click();await page.locator('#clear').click();await search.fill('#animaton');const tagOpt=page.getByRole('option',{name:/Filter by tag Animation/});await tagOpt.waitFor();assert.ok(await tagOpt.locator('mark').count()>0);await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');if(process.env.NOTES_SEARCH_SCREENSHOTS==='1')await page.screenshot({path:path.join(root,'.scratch','notes-unified-search-desktop.png')});
  await search.press('ArrowDown');assert.ok(await search.getAttribute('aria-activedescendant'));assert.equal(await page.locator('.unified-search .search').evaluate(e=>getComputedStyle(e).outlineStyle),'solid','keyboard focus visible');await search.press('Enter');
  await page.getByRole('button',{name:'Remove tag Animation',exact:true}).waitFor();await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');assert.match(await row.first().innerText(),/View transitions/);
  // Search terms + multiple exact tag chips combine, not replace one another.
  await search.fill('motion #css');await page.getByRole('option',{name:/Filter by tag CSS/}).click();
  assert.equal(await search.inputValue(),'motion');await page.getByRole('button',{name:'Remove tag CSS',exact:true}).waitFor();
  await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');
  await search.fill('');await search.press('Backspace');assert.equal(await page.getByRole('button',{name:'Remove tag CSS',exact:true}).count(),0);
  await page.getByRole('button',{name:'Remove tag Animation',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#count').textContent==='524 notes');
  // Hundreds of tag values never produce a scrollable tag wall; multiple chips stay compact.
  await search.fill('#fixture');await page.getByRole('option',{name:/Filter by tag Fixture/}).click();
  await search.fill('#engineering');await page.getByRole('option',{name:/Filter by tag Engineering/}).click();
  await search.fill('#topic 1');await page.getByRole('option',{name:/Filter by tag Topic 1,/}).click();
  const moreTags=page.getByRole('button',{name:'Show all 3 selected tags'});await moreTags.waitFor();await moreTags.click();
  await page.getByRole('option',{name:'Remove tag Topic 1'}).click();assert.equal(await moreTags.count(),0);
  await page.locator('#clear').click();await page.waitForFunction(()=>document.querySelector('#count').textContent==='524 notes');assert.equal(await page.locator('#search-chips button').count(),0);
  await search.fill('postgresql migration');await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');await search.press('Escape');await page.getByRole('button',{name:/Open note Security checklist/}).click();assert.match(await page.locator('#body').innerText(),/postgresql/);assert.equal(await page.locator('#body img').count(),0);assert.equal(await page.locator('#body a[href^="javascript:"]').count(),0);assert.equal((await page.locator('.detail-toolbar').boundingBox()).y,top.y);
  await page.locator('#new').click();await page.locator('#note-title').fill('My private test note');await page.locator('#note-description').fill('Useful description');await page.locator('#note-tags-input').fill('TypeScript, Patterns');await page.locator('#note-body').fill('## Example\n\n- **Safe Markdown**\n\n\`\`\`js\nconst n = 42\n\`\`\`');await page.locator('#add-link').click();await page.getByLabel('Link label').fill('Docs');await page.getByLabel('Link URL').fill('https://example.com/docs');await page.locator('#note-pinned').check();
  await page.locator('#mode-preview').click();assert.match(await page.locator('#editor-preview').innerText(),/Safe Markdown/);await page.locator('#mode-write').click();putDelay=300;
  await page.locator('#save').click();await page.locator('#save').filter({hasText:'Saving…'}).waitFor();await page.locator('#title').filter({hasText:'My private test note'}).waitFor();assert.match(await page.locator('#message').innerText(),/Saved/);putDelay=0;
  assert.ok(await page.getByRole('link',{name:'Docs ↗'}).isVisible());
  let noteId=(await repo.list({limit:10000})).find(n=>n.title==='My private test note').id;
  await page.reload();await page.locator('#note-list[aria-busy=false]').waitFor();await search.fill('My private test note');await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');await search.press('Escape');await page.getByRole('button',{name:/Open note My private test note/}).click();
  await page.locator('#edit').click();await page.locator('#note-description').fill('Updated description');await page.locator('#save').click();await page.locator('#description').filter({hasText:'Updated description'}).waitFor();
  const promised=page.waitForEvent('download');await page.locator('#markdown').click();const download=await promised;assert.match(download.suggestedFilename(),/my-private-test-note.*\.md/);const p=await download.path();assert.match(fs.readFileSync(p,'utf8'),/Updated description/);
  // Sharing is opt-in; both URLs are directly readable as Markdown with the appropriate access.
  const share=page.locator('#share-dialog'),anonymous={user:null,ownerEmail:owner,repository:repo};
  await page.locator('#share').click();await share.waitFor();await page.locator('#public-link').waitFor();
  await page.waitForFunction(()=>!document.querySelector('#public-link').disabled);
  assert.equal(await repo.getShare(noteId),null,'opening the Share menu must not publish the note');
  await page.locator('#private-link').click();assert.equal(await page.locator('#share-url').inputValue(),origin+base+'/note/'+noteId+'.md');
  assert.equal((await gateway(new Request(origin+base+'/note/'+noteId+'.md'),anonymous)).status,401);
  await page.locator('#public-link').click();await page.locator('#revoke-share').waitFor();await page.waitForFunction(()=>document.querySelector('#share-url').value.includes('/share/'));
  const publicUrl=await page.locator('#share-url').inputValue();assert.match(publicUrl,/\/share\/[a-f0-9]{64}\.md$/);
  const response=await gateway(new Request(publicUrl),anonymous);assert.equal(response.status,200);assert.match(await response.text(),/Updated description/);
  await page.locator('#close-share').click();await page.locator('#share').click();await page.locator('#revoke-share').waitFor();
  await page.locator('#public-link').click();await page.waitForFunction(()=>document.querySelector('#share-url').value.includes('/share/'));assert.equal(await page.locator('#share-url').inputValue(),publicUrl);
  await page.locator('#revoke-share').click();await page.getByText('Public link revoked. This note is private.',{exact:true}).waitFor();
  assert.equal((await gateway(new Request(publicUrl),anonymous)).status,404);await page.locator('#close-share').click();
  await page.locator('#note-more summary').click();await page.locator('#trash').click();await page.locator('#confirm-trash').click();await page.locator('#note-more summary').waitFor();await page.waitForFunction(()=>document.querySelector('#message').textContent==='Moved to Trash');assert.ok((await repo.get(noteId)).deletedAt);await page.locator('#note-more summary').click();await page.locator('#restore').click();await page.locator('#edit').waitFor();assert.equal((await repo.get(noteId)).deletedAt,null);
  await page.locator('#mobile-back').click();await page.locator('#clear').click({force:true}).catch(()=>{});await search.fill('My private test note');await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');await search.press('Escape');await page.locator('#select').click();await page.getByRole('checkbox',{name:'Select My private test note'}).check();assert.equal(await page.locator('#export-selected').innerText(),'Markdown (1)');const pack=page.waitForEvent('download');await page.locator('#export-selected').click();assert.equal((await pack).suggestedFilename(),'selected-notes.md');await page.locator('#select').click();await page.locator('#export').click();const backup=page.waitForEvent('download');await page.locator('#export-json').click();const backupFile=await (await backup).path();const data=JSON.parse(fs.readFileSync(backupFile,'utf8'));assert.equal(data.notes.length,525);assert.equal(data.schema,1);
  await page.locator('#export').click();await page.locator('#import-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});await page.locator('#confirm-import').click();await page.locator('#gallery-message').filter({hasText:'Imported 0 · kept 525 existing notes.'}).waitFor();
  for(const width of [1440,1024,768,641,640,390,320]){
   await page.setViewportSize({width,height:900});await page.waitForTimeout(50);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,width);
   if(width===390){await search.focus();await search.fill('#animation');await page.getByRole('option',{name:/Filter by tag Animation/}).waitFor();await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');assert.ok(await page.locator('#search-suggestions [role=option]').count()<=4);if(process.env.NOTES_SEARCH_SCREENSHOTS==='1')await page.screenshot({path:path.join(root,'.scratch','notes-unified-search-mobile.png')});assert.equal(await page.locator('#search-popover').evaluate(e=>e.getBoundingClientRect().right<=innerWidth),true);await page.getByRole('option',{name:/Filter by tag Animation/}).click();assert.ok(await page.getByRole('button',{name:'Remove tag Animation',exact:true}).isVisible());await page.locator('#clear').click();await search.fill('My private test note');await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');await search.press('Escape');await page.getByRole('button',{name:/Open note My private test note/}).click();assert.equal(await page.locator('.sidebar').isVisible(),false);assert.equal(await page.locator('#note').isVisible(),true);await page.locator('#share').click();await page.locator('#public-link').waitFor();assert.equal(await page.locator('#share-dialog').evaluate(e=>e.getBoundingClientRect().width<=innerWidth),true);await page.locator('#close-share').click();if(process.env.NOTES_SCREENSHOTS==='1')await page.screenshot({path:path.join(root,'.scratch','notes-'+engine+'-mobile.png')});await page.locator('#mobile-back').click();if(process.env.NOTES_SCREENSHOTS==='1')await page.screenshot({path:path.join(root,'.scratch','notes-cards-'+engine+'-mobile.png')})}
   if(width===1440&&process.env.NOTES_SCREENSHOTS==='1'){await search.fill('');await page.waitForFunction(()=>document.querySelector('#count').textContent==='525 notes');await page.screenshot({path:path.join(root,'.scratch','notes-'+engine+'-desktop.png')});await search.fill('My private test note');await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note')}
  }
  await page.setViewportSize({width:1440,height:900});await page.locator('#theme').click();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');await page.reload();await page.locator('#note-list[aria-busy=false]').waitFor();assert.equal(await page.locator('html').getAttribute('data-theme'),'dark');
  await page.locator('#search').focus();await page.keyboard.press('Escape');await page.keyboard.press('Control+k');assert.equal(await page.evaluate(()=>document.activeElement.id),'search');
  // Match both Research Desk theme directions, including mobile origin, 600 ms,
  // independently choreographed sun rays, rapid interruption and no refetch.
  const themeRoot=page.locator('html'),toggle=page.locator('#theme'),initial=await themeRoot.getAttribute('data-theme'),opposite=t=>t==='dark'?'light':'dark',beforeCalls=apiCalls;
  const native=await page.evaluate(()=>typeof document.startViewTransition==='function');
  await page.emulateMedia({reducedMotion:'no-preference'});
  async function reveal(button,next){
   await button.click();
   if(native){
    await page.waitForFunction(()=>document.documentElement.dataset.themeReveal==='active'&&getComputedStyle(document.documentElement,'::view-transition-new(root)').animationName==='theme-reveal-circle');
    const geometry=await page.evaluate(()=>{const root=document.documentElement,b=document.querySelector('[data-theme-reveal-source]'),r=b.getBoundingClientRect(),s=getComputedStyle(root);return {x:parseFloat(s.getPropertyValue('--theme-origin-x')),y:parseFloat(s.getPropertyValue('--theme-origin-y')),radius:parseFloat(s.getPropertyValue('--theme-radius')),cx:r.x+r.width/2,cy:r.y+r.height/2,expectedRadius:Math.hypot(Math.max(r.x+r.width/2,innerWidth-r.x-r.width/2),Math.max(r.y+r.height/2,innerHeight-r.y-r.height/2)),duration:getComputedStyle(root,'::view-transition-new(root)').animationDuration,icon:getComputedStyle(root,'::view-transition-new(theme-switch-icon)').animationDuration,old:getComputedStyle(root,'::view-transition-old(root)').animationName,rays:getComputedStyle(root,'::view-transition-new(theme-switch-rays)').animationName}})
    assert.ok(Math.abs(geometry.x-geometry.cx)<1&&Math.abs(geometry.y-geometry.cy)<1);assert.ok(geometry.radius>=geometry.expectedRadius);assert.equal(geometry.duration,'0.6s');assert.equal(geometry.icon,'0.6s');assert.equal(geometry.old,'none');if(next==='dark')assert.match(geometry.rays,/theme-rays-arrive/);
   }
   await page.waitForFunction(next=>document.documentElement.dataset.theme===next&&!document.documentElement.dataset.themeReveal,next);
   assert.equal(await button.getAttribute('aria-pressed'),String(next==='dark'));
  }
  await reveal(toggle,opposite(initial));await reveal(toggle,initial);
  await toggle.evaluate(b=>{b.click();b.click();b.click()});await page.waitForFunction(next=>document.documentElement.dataset.theme===next&&!document.documentElement.dataset.themeReveal,opposite(initial));
  await reveal(toggle,initial);
  await search.fill('My private test note');await page.waitForFunction(()=>document.querySelector('#count').textContent==='1 note');await search.press('Escape');await page.getByRole('button',{name:/Open note My private test note/}).click();const usable=page.getByRole('button',{name:'Edit note',exact:true});assert.equal(await usable.innerText(),'');assert.equal(await page.getByRole('button',{name:'Copy for AI',exact:true}).first().innerText(),'');
  await page.setViewportSize({width:390,height:844});await reveal(page.locator('#detail-theme'),opposite(initial));await reveal(page.locator('#detail-theme'),initial);await page.locator('#mobile-back').click();await page.setViewportSize({width:1440,height:900});
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);await toggle.waitFor({state:'visible'});await toggle.focus();assert.ok(await toggle.evaluate(b=>document.activeElement===b));await toggle.press('Space');await page.waitForFunction(next=>document.documentElement.dataset.theme===next,opposite(initial));assert.equal(await themeRoot.getAttribute('data-theme-reveal'),null);await toggle.press('Space');await page.waitForFunction(next=>document.documentElement.dataset.theme===next,initial);
  await page.emulateMedia({reducedMotion:'no-preference'});await page.evaluate(()=>Object.defineProperty(document,'startViewTransition',{value:undefined,configurable:true}));await toggle.evaluate(b=>b.click());assert.equal(await themeRoot.getAttribute('data-theme'),opposite(initial));assert.equal(await themeRoot.getAttribute('data-theme-reveal'),null);await toggle.evaluate(b=>b.click());assert.equal(await themeRoot.getAttribute('data-theme'),initial);await page.evaluate(()=>delete document.startViewTransition);
  assert.equal(apiCalls,beforeCalls,'theme reveal must not refetch notes');console.log(engine,native?'native 600 ms circular reveal, both origins and sun rays':'fallback animation','rapid toggle and reduced motion PASS');
  assert.deepEqual(await page.evaluate(()=>window.__violations),[]);assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
  identity='none';assert.equal((await page.goto(origin+base)).status(),401);assert.equal((await page.goto(origin+base+'/api')).status(),401);await page.goto(origin+'/tools');assert.doesNotMatch(await page.locator('body').innerText(),/My Notes/);
  identity='other';assert.equal((await page.goto(origin+base)).status(),403);
  identity='owner';await page.goto(origin+'/tools');assert.equal(await page.getByRole('link',{name:/My Notes/}).getAttribute('href'),base);
  fail=true;await page.goto(origin+base);await page.getByText('Retry loading',{exact:true}).waitFor();assert.match(await page.locator('#message').innerText(),/not configured/);fail=false;await page.getByText('Retry loading',{exact:true}).click();await page.locator('#note-list[aria-busy=false]').waitFor();assert.equal(await page.locator('#new').isEnabled(),true);
  console.log(engine,'fuzzy result ready in '+searchMs+' ms including debounce; 525 notes; paginated index, unified tokenized fuzzy search, keyboard/mobile overlay, safe Markdown, CRUD, trash/restore, export, theme, 7 widths, no external network/CSP errors, private catalog and auth PASS');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
