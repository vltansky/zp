import {chromium} from 'playwright-core'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'}
const serve=dir=>new Promise(d=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(!p.startsWith('/zp'))return r.writeHead(404).end();p=p.slice(3)||'/';if(p.endsWith('/'))p+='index.html';const f=path.join(dir,p);fs.readFile(f,(e,b)=>{if(e)return r.writeHead(404).end();r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(b)})}).listen(0,'127.0.0.1',()=>d(s))})
const args=['--disable-gpu-program-cache','--disable-gpu-shader-disk-cache','--ignore-gpu-blocklist','--use-angle='+(process.platform==='darwin'?'metal':'d3d11'),'--disable-background-timer-throttling','--disable-renderer-backgrounding']
for(const name of process.argv.slice(2)){
  const s=await serve('dist-'+name.replace(/\d$/,'')),b=await chromium.launch({channel:'chrome',headless:true,args})
  let page
  try{
    const c=await b.newContext({viewport:{width:1366,height:768},serviceWorkers:'block',userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'});page=await c.newPage()
    page.setDefaultTimeout(150000)
    page.on('pageerror',e=>console.log('PAGEERROR',String(e).slice(0,200)))
    await page.route(u=>u.hostname!=='127.0.0.1',r=>r.abort())
    await page.addInitScript(()=>{
      Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false});try{localStorage.setItem('zp-lang','uk')}catch{}
      window.E=[];window.n={};window.L=0;const P=WebGL2RenderingContext.prototype,now=()=>Math.round(performance.now()),pct=()=>document.querySelector('.loadTrack span')?.textContent
      for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=function(){}
      const l=P.linkProgram;P.linkProgram=function(p){const q=pct();n[q]??=[now(),0,0];n[q][1]++;n[q][2]=now();return l.call(this,p)}
      const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){const r=g.call(this,k,...a);if(/webgl/.test(k)&&this.id==='game'&&!window.G){window.G=1;const i=r.getExtension('WEBGL_debug_renderer_info');E.push([now(),'context '+r.getParameter(i.UNMASKED_RENDERER_WEBGL)])}return r}
      let last;setInterval(()=>{const q=pct();if(q&&q!==last){last=q;E.push([now(),q])}},20)
    })
    await page.goto(`http://127.0.0.1:${s.address().port}/zp/`,{waitUntil:'domcontentloaded'})
    await page.locator('#lobby .open .go').waitFor();await page.mouse.move(300,200);await page.mouse.move(320,210);await page.waitForTimeout(500)
    for(const q of ['#lobby .open .go','.skyFoot .go']){await page.locator(q).waitFor();await page.evaluate(q=>document.querySelector(q).click(),q);console.log('clicked',q,await page.evaluate(()=>Math.round(performance.now())))}
    await page.waitForFunction(()=>'ready' in document.getElementById('loading').dataset,null,{timeout:240000})
    console.log('RESULT',name,JSON.stringify(await page.evaluate(()=>[Math.round(performance.now()),E,n])))
  }catch(e){console.log('ERR',name,String(e).slice(0,300),JSON.stringify(await page?.evaluate(()=>[Math.round(performance.now()),E,n]).catch(String)))}
  await b.close();s.close()
}
process.exit(0)
