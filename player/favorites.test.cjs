const { chromium } = require(process.env.PW_MODULE || 'playwright');
const fs = require('fs'), path = require('path'), http = require('http'), assert = require('assert/strict');
const root = __dirname;
const mock = fs.readFileSync(path.join(root, 'ui.test.py'), 'utf8').split('MOCK = """')[1].split('"""')[0];
const dest = process.argv[2];
const baseline = process.argv.includes('--baseline');
fs.mkdirSync(dest, { recursive: true });
const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.woff2':'font/woff2', '.webp':'image/webp' };
const server = http.createServer((req,res) => {
  let p = path.resolve(root, '.' + new URL(req.url,'http://localhost').pathname);
  if (p === root) p = path.join(root, 'index.html');
  if (!p.startsWith(root + path.sep) || !fs.existsSync(p) || !fs.statSync(p).isFile()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type',types[path.extname(p)] || 'application/octet-stream');
  fs.createReadStream(p).pipe(res);
});
const tracks = Array.from({length:5},(_,i)=>({id:'Fixture000'+i,title:'Tema de prueba '+(i+1)+' - Artista',duration:180+i}));
async function run(browser, url, name, theme, width) {
  const saved={lists:[{name:'Prueba',tracks}],likes:tracks,selected:0,examplesChecked:true,skin:theme,volume:50,styles:{},pinned:true};
  const storageState={cookies:[],origins:[{origin:new URL(url).origin,localStorage:[{name:'waveline.v1',value:JSON.stringify(saved)}]}]};
  const ctx = await browser.newContext({storageState,viewport:{width,height:width<500?750:900},hasTouch:width<500});
  try {
    await ctx.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.request().resourceType()==='image'?r.fulfill({path:path.join(root,'assets/images/sunset.webp')}):r.abort());
    const page=await ctx.newPage();
    await page.addInitScript(mock);
    await page.goto(url);
    await page.locator('#quickList').selectOption('likes');
    await page.locator('#openQueue').click();
    await page.locator('#rows .row').first().waitFor();
    await page.mouse.move(0,0);
    await page.waitForTimeout(300);
    const measurements=()=>page.locator('#rows .row > button:last-child').evaluateAll(items=>items.map(e=>{
      const s=getComputedStyle(e),svg=e.querySelector('svg'),v=getComputedStyle(svg);
      return {pressed:e.getAttribute('aria-pressed'),bg:s.backgroundColor,color:s.color,fill:v.fill,stroke:v.stroke,outline:s.outlineStyle,width:e.offsetWidth,height:e.offsetHeight,border:s.borderTopWidth,iconColor:v.color,accent:s.getPropertyValue('--ts-accent').trim(),activeToken:s.getPropertyValue('--ts-btn-bg-active').trim()};
    }));
    const all=await measurements();
    console.log(name, theme, width, JSON.stringify(all));
    if(name==='chrome'&&width===390) await page.screenshot({path:path.join(dest,theme+'-favorites.png')});
    if(baseline)return;
    assert.equal(await page.locator('#favorites svg.icon-heart').count(),1);
    assert.equal(await page.locator('#playlistTools input[type=search], #filter').first().evaluate(e=>e.getAttribute('aria-pressed')),null);
    const primary=await page.locator('#queuePlay').evaluate(e=>getComputedStyle(e).backgroundColor);
    assert.notEqual(primary,'rgba(0, 0, 0, 0)');
    assert(all.every(x => x.color === (theme==='carbon'?'rgb(255, 112, 46)':theme==='arctic'?'rgb(18, 106, 218)':'rgb(188, 147, 255)')));
    assert(all.length===5 && all.every(x=>x.pressed==='true'&&x.bg==='rgba(0, 0, 0, 0)'&&x.fill===x.color&&x.iconColor===x.color&&x.border==='0px'&&x.width>=40&&x.height>=40));
    const heart=page.locator('#rows .row > button:last-child').first();
    await heart[width<500?'tap':'click']();
    assert.equal(await page.locator('#rows .row').count(),4);
    await page.reload();
    await page.locator('#quickList').selectOption('likes');
    await page.locator('#openQueue').click();
    const savedIds = await page.evaluate(()=>JSON.parse(localStorage.getItem('waveline.v1')).likes.map(t=>t.id));
    assert.deepEqual(savedIds,tracks.slice(1).map(t=>t.id));
    assert.equal(await page.locator('#rows .row').count(),4);
    assert(await page.locator('#favorites').isHidden());await page.locator('#lists').selectOption({index:0});
    await page.mouse.move(0,0);
    await page.waitForTimeout(250);
    assert.equal(await page.locator('#rows .row').count(),5);
    const off=(await measurements()).filter(x=>x.pressed==='false');
    assert(off.length===1&&off.every(x=>x.bg==='rgba(0, 0, 0, 0)'));
    await page.locator('#rows .row > button:last-child').first().focus();
    await page.keyboard.press('Space');
    assert((await measurements()).every(x=>x.pressed==='true'));
    await page.reload();await page.locator('#quickList').selectOption('likes');await page.locator('#openQueue').click();
    await page.mouse.move(0,0);await page.waitForTimeout(280);
    const restored=await measurements();
    assert(restored.length===5 && restored.every(x=>x.pressed==='true'&&x.bg==='rgba(0, 0, 0, 0)'));
  } finally {await ctx.close();}
}
(async()=>{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url='http://127.0.0.1:'+server.address().port+'/';
  try {
    const browsers=[['chrome',process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe']];
    if(!baseline)browsers.push(['brave',process.env.BRAVE_PATH||'C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe']);
    for (const [name,executablePath] of browsers) {
      const b=await chromium.launch({executablePath});
      try {for(const theme of baseline?['carbon']:['carbon','arctic','pulse'])for(const width of baseline?[390]:[390,1440])await run(b,url,name,theme,width);}
      finally {await b.close();}
    }
  } finally {server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
