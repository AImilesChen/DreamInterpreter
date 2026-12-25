const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const port=process.env.PREVIEW_PORT?Number(process.env.PREVIEW_PORT):process.argv.includes('--worker')?3462:process.argv.includes('--production')?3451:3441;
const origin='http://127.0.0.1:'+port;
const id='00000000-0000-4000-8000-000000000001';
const reading={id,status:'ready',locked:true,title:'窗外的海水',originalDream:'我走进旧房子，屋里慢慢进水，窗外有蛇。',result:{summary:'梦里的门槛让你看到水正在靠近。',symbols:'水越过门槛时，你先去找一个能站稳的地方。'}};
const state={mode:'production',account:{id,email:'reader@example.invalid'},characterLimit:2000,services:{ai:true,map:true,art:true,google:true,stripe:true},allowance:{limit:1,remaining:0},previewAvailable:true,plans:{monthly:{amount:499,interval:'month'},annual:{amount:3999,interval:'year',trialDays:7}},imageAllowance:{remaining:1,limit:1,tier:'free'}};
(async()=>{
  const {directory}=await import('../../backend/dictionary.mjs');
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH});
  const out=require('node:path').resolve(__dirname,'../../.wrangler/locales/zh');
  require('node:fs').mkdirSync(out,{recursive:true});
  try{
    for(const width of [1440,390]){
      const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
      page.setDefaultTimeout(30000);
      const errors=[],requests=[];
      let trial=false,returning=false;
      const saved={...reading,originalDream:'A long walk by the lake.',title:'The Lake',
        createdAt:Date.now(),result:{summary:'The path seems familiar.',symbols:'The lake reflects the sky.'}};
      const apiReads=[];
      await page.addInitScript(()=>{
        window.guestFrame=false;
        function observe(){
          const form=document.querySelector('#dream');
          const signIn=document.querySelector('header .button[data-target=signin]');
          const visible=el=>el?.getClientRects().length&&getComputedStyle(el).visibility==='visible';
          if(visible(form)||(visible(signIn)&&['Sign in','登录'].includes(signIn.innerText.trim())))window.guestFrame=true;
          if(!document.querySelector('.app-screen[data-ready=true]'))requestAnimationFrame(observe);
        }
        requestAnimationFrame(observe);
      });
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',async route=>{
        const r=route.request(),u=new URL(r.url());
        if(u.origin!==origin)return route.abort();
        const path=u.pathname;
        if(r.method()!=='GET'){
          if(path.startsWith('/__nextjs'))return route.abort();
          if(path==='/api/interpretations'){requests.push(r.postDataJSON());return route.fulfill({json:reading})}
          errors.push('Unexpected write '+path);return route.abort();
        }
        if(returning && path.startsWith('/api/')){
          apiReads.push(path);
          if(path==='/api/session'){
            await new Promise(done=>setTimeout(done,350));
            return route.fulfill({json:{...state,previewAvailable:false,previewId:id}});
          }
          if(path==='/api/interpretations/recent')return route.fulfill({json:{items:[saved]}});
          if(path==='/api/interpretations/'+id)return route.fulfill({json:saved});
        }
        if(path==='/api/account/readings')return route.fulfill({json:{owner:id,items:[]}});
        if(path==='/api/session')return route.fulfill({json:trial?{...state,previewAvailable:false,
          allowance:{unlimited:true},imageAllowance:{tier:'member',limit:30,remaining:25},
          membership:{status:'active',plan:'annual',trialing:true,renews:true,periodEnd:Date.now()+86400000}}:state});
        if(path==='/api/interpretations/recent')return route.fulfill({json:{items:[]}});
        if(path==='/api/interpretations/'+id)return route.fulfill({json:reading});
        if(path==='/api/journal')return route.fulfill({json:{entries:[],preferences:{moods:[],autoSave:false}}});
        if(path==='/api/dictionary')return route.fulfill({json:{items:directory}});
        if(path==='/api/map/summary')return route.fulfill({json:{total:0,countries:[],recentCount:0}});
        if(path.startsWith('/api/')) return route.fulfill({json:{items:[]}});
        return route.continue();
      });
      const show=async(path)=>{await page.goto(origin+path,{waitUntil:'domcontentloaded'});assert.equal(await page.locator('html').getAttribute('lang'),'zh-Hans')};
      returning=true;
      await page.goto(origin+'/');
      await page.locator('.return-reading .source-words').waitFor();
      assert.equal(await page.evaluate(()=>window.guestFrame),false);
      const count=apiReads.length;
      await page.locator('header .brand').click();
      await page.locator('.return-links').waitFor();
      assert.equal(apiReads.length,count,'logo restarted the account session');
      for(const [lang,heading] of [['zh-Hans','你的梦境解读'],['en','Your dream readings']]){
        await page.locator('.language-picker summary').click();
        await page.locator('.language-picker a[lang="'+lang+'"]').click();
        await page.locator('.return-reading .reading-offer').waitFor();
        assert.equal(await page.evaluate(()=>window.guestFrame),false);
        assert.equal(await page.locator('.home-hero h1').innerText(),heading);
        assert.equal(await page.locator('.source-words').innerText(),saved.originalDream);
        assert.ok((await page.locator('.preview-text').innerText()).includes(saved.result.summary));
        if(lang==='zh-Hans')assert.equal(await page.locator('.notice a').innerText(),'查看会员方案');
      }
      assert.equal(requests.length,0,'returning readers must not generate another interpretation');
      returning=false;
      console.log('PASS',width,'delayed account, logo, EN-ZH-EN, original text, saved preview, no writes');
      await show('/zh');
      await page.getByRole('button',{name:'开始解梦',exact:true}).waitFor();
      await page.locator('#dream').fill(reading.originalDream);
      assert.equal(await page.locator('#share-on-map').count(),0);
      await page.getByRole('button',{name:'开始解梦',exact:true}).click();
      await page.getByText(reading.result.summary,{exact:true}).waitFor();
      assert.match(page.url(),/\/zh\/dream-interpretation/);
      assert.equal(requests.length,1);
      assert.ok(requests[0].preview);
      assert.equal(await page.locator('dialog[open]').count(),0);
      await page.getByRole('button',{name:'开始 7 天免费试用'}).waitFor();
      assert.equal(await page.locator('.reading-sharing').count(),0);
      await page.screenshot({path:out+'/chinese-reading-'+width+'.png'});
      await show('/zh/dream-dictionary');
      assert.equal(await page.locator('.dictionary-card').count(),6);
      assert.equal(await page.locator('.topic-directory img').count(),10);
      await page.locator('.dictionary-card img').first().evaluate(img=>img.decode());
      for(const [query,href,label] of [['梦见鸽子','/zh/dream-dictionary/pigeon','梦见鸽子'],['梦见白鸽','/zh/dream-dictionary/dove','梦见白鸽'],['梦见自己会飞','/zh/dream-scenarios/flying','梦见自己会飞'],['梦见水','/zh/dream-dictionary/water','梦见水']]){
        await page.locator('#symbol').fill(query);
        const first=page.locator('#matches .listing a').first();
        await first.waitFor();
        assert.equal(await first.getAttribute('href'),href);
        assert.equal((await first.textContent()).trim(),label);
      }
      await page.locator('#symbol').fill('梦见自己掉牙');
      await page.locator('#matches a[href="/zh/dream-dictionary/teeth"]').click();
      await page.getByRole('heading',{name:'梦见掉牙是什么意思？'}).waitFor();
      assert.equal(await page.locator('#scenes article').count(),6);
      await page.waitForFunction(()=>document.fonts.status==='loaded' && document.documentElement.scrollWidth<=innerWidth);
      await show('/zh/account?view=journal');
      await page.getByRole('heading',{name:'梦境日记'}).waitFor().catch(async e=>{
        console.log(await page.locator('main').innerText(),errors);throw e;
      });
      await page.getByText('写下第一个梦境',{exact:true}).waitFor();
      await show('/zh/contact');
      assert.equal(await page.locator('main select option').nth(1).innerText(),'隐私请求');
      assert.equal(await page.locator('main select option').nth(1).getAttribute('value'),'Privacy request');
      await show('/zh/dream-art');
      await page.getByRole('heading',{name:'AI 梦境画作'}).waitFor();
      const gallery=page.locator('.print-open');
      assert.equal(await gallery.count(),43);
      assert.equal(await page.locator('.print-open[href^="/zh/dream-art/"]').count(),43);
      await page.locator('.print-open[href="/zh/dream-art/aurora"]').click();
      await page.waitForURL('**/zh/dream-art/aurora');
      await page.locator('.dream-picture img').evaluate(img=>img.decode());
      assert.equal(await page.locator('.dream-reading p').count(),5);
      assert.equal(await page.locator('.dream-subject').getAttribute('href'),'/zh/dream-dictionary/aurora');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.screenshot({path:out+'/zh-aurora-'+width+'.png'});
      await page.locator('.dream-subject').click();
      await page.waitForURL('**/zh/dream-dictionary/aurora');
      await show('/zh/dream-dictionary/spaceship');
      assert.equal(await page.locator('#dreams a[href^="/zh/dream-art/"]').count(),3);
      await show('/zh/dream-dictionary/garage');
      await page.locator('.zh-editorial-hero img').evaluate(img=>img.decode());
      assert.match(await page.locator('.zh-editorial-hero img').evaluate(img=>img.currentSrc),/garage(-480)?\.webp$/);
      await page.screenshot({path:out+'/zh-garage-'+width+'.png'});
      await show('/zh/dream-art');
      await page.getByRole('heading',{name:'AI 梦境画作'}).waitFor();
      await page.locator('.app-screen[data-ready="true"]').waitFor();
      const filters=page.locator('.studio-themes button');
      if(await filters.count()>1){
        await filters.nth(1).click();
        assert.equal(await filters.nth(1).getAttribute('aria-pressed'),'true');
        assert.ok(await page.locator('.print:visible').count());
      }
      await show('/zh/dream-map');
      await page.waitForFunction(()=>Boolean(document.querySelector('#dm-find')?.oninput));
      await page.locator('#dm-find').fill('日本');
      await page.locator('#dm-results').getByRole('button',{name:/日本/}).click();
      await page.waitForURL('**/zh/dream-map?country=JP');
      for(const path of ['/zh/account','/zh/account?view=billing','/zh/subscription','/zh/privacy-policy','/zh/terms','/zh/dream-themes/animal-dreams','/zh/dream-scenarios/being-chased','/zh/dream-dictionary/airplane']){
        await show(path);
        if(path==='/zh/account')await page.locator('.account-home').waitFor();
        if(path==='/zh/subscription')await page.getByText('选择月付',{exact:true}).waitFor();
        if(path.includes('billing'))await page.getByText('查看会员方案',{exact:true}).waitFor();
        await page.locator('main h1').first().waitFor();
        await page.evaluate(()=>document.fonts.ready);
        if(path.includes('account')||path.includes('subscription')){
          const copy=(await page.locator('main').innerText()).replaceAll('reader@example.invalid','');
          assert.doesNotMatch(copy,/[a-z]{3,}/i,path+' untranslated text '+copy);
        }
        const name=await page.locator('main h1').first().innerText();
        console.log(width,path,name,await page.evaluate(()=>document.documentElement.scrollWidth));
        assert.match(name,/\p{Script=Han}/u);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path);
      }
      await page.screenshot({path:out+'/zh-plane-'+width+'.png'});
      trial=true;
      await show('/zh/account?view=billing');
      await page.getByRole('button',{name:'取消试用'}).waitFor();
      const bill=await page.locator('main').innerText();
      assert.match(bill,/25 \/ 30/);
      assert.match(bill,/不限次数/);
      assert.match(bill,/首次扣款/);
      assert.equal(requests.length,1);
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'editor, paid preview, dictionary query, journal, art filter and map');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
