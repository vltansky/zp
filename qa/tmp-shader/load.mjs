import {chromium} from 'playwright-core'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.wasm':'application/wasm','.webp':'image/webp','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'}
const serve=dir=>new Promise(d=>{const s=http.createServer((q,r)=>{let p=decodeURIComponent(new URL(q.url,'http://x').pathname);if(!p.startsWith('/zp'))return r.writeHead(404).end();p=p.slice(3)||'/';if(p.endsWith('/'))p+='index.html';const f=path.join(dir,p);fs.readFile(f,(e,b)=>{if(e)return r.writeHead(404).end();r.writeHead(200,{'content-type':types[path.extname(f)]||'application/octet-stream'}).end(b)})}).listen(0,'127.0.0.1',()=>d(s))})
const args=['--disable-gpu-program-cache','--disable-gpu-shader-disk-cache','--ignore-gpu-blocklist','--use-angle='+(process.platform==='darwin'?'metal':'d3d11'),'--disable-background-timer-throttling','--disable-renderer-backgrounding']
for(const name of process.argv.slice(2)){
  const s=await serve('dist-new'),b=await chromium.launch({channel:'chrome',headless:true,args})
  let page
  try{
    const c=await b.newContext({viewport:{width:1366,height:768},serviceWorkers:'block',userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36'});page=await c.newPage()
    page.setDefaultTimeout(150000)
    page.on('pageerror',e=>console.log('PAGEERROR',String(e).slice(0,200)))
    await page.route(u=>u.hostname!=='127.0.0.1',r=>r.abort())
    if(/soft/.test(name))await page.addInitScript(()=>{for(const K of [HTMLCanvasElement,OffscreenCanvas]){const g=K.prototype.getContext;K.prototype.getContext=function(k,o){return k==='2d'?g.call(this,k,{...o,willReadFrequently:true}):g.call(this,k,o)}}})
    await page.addInitScript(()=>{
      Object.defineProperty(Navigator.prototype,'webdriver',{get:()=>false});try{localStorage.setItem('zp-lang','uk')}catch{}
      window.E=[];window.n={};window.L=0;const P=WebGL2RenderingContext.prototype,now=()=>Math.round(performance.now()),pct=()=>document.querySelector('.loadTrack span')?.textContent
      for(const k of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])P[k]=function(){}
      const l=P.linkProgram;P.linkProgram=function(p){const q=pct();n[q]??=[now(),0,0];n[q][1]++;n[q][2]=now();return l.call(this,p)}
      const g=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(k,...a){const r=g.call(this,k,...a);if(/webgl/.test(k)&&this.id==='game'&&!window.G){window.G=1;const i=r.getExtension('WEBGL_debug_renderer_info');E.push([now(),'context '+r.getParameter(i.UNMASKED_RENDERER_WEBGL)])}return r}
      window.S=[];window.T={}
      for(const k of Object.getOwnPropertyNames(P)){const d=Object.getOwnPropertyDescriptor(P,k);if(typeof d.value!=='function')continue;const f=d.value;P[k]=function(...a){const t=performance.now(),r=f.apply(this,a),e=performance.now()-t;if(e>2){const q=pct();const z=T[q]??={};z[k]=Math.round((z[k]||0)+e)}if(e>150&&S.length<400)S.push([k,typeof a[1]==='number'?a[1]:typeof a[0]==='number'?a[0]:'',Math.round(t),Math.round(e),new Error().stack.split('\n').slice(2,7).map(l=>l.trim().split(' ')[1]).join('<').slice(0,110)]);return r}}
      window.C={};window.SP={};window.CS=[]
      for(const [n,Q] of [['c2d',CanvasRenderingContext2D.prototype],['off',OffscreenCanvasRenderingContext2D.prototype],['cv',HTMLCanvasElement.prototype]])for(const k of Object.getOwnPropertyNames(Q)){const d=Object.getOwnPropertyDescriptor(Q,k);if(typeof d.value!=='function')continue;const f=d.value;Q[k]=function(...a){const t=performance.now(),r=f.apply(this,a),e=performance.now()-t;if(e>1){const z=C[pct()]??={};z[n+'.'+k]=Math.round((z[n+'.'+k]||0)+e);if(e>200&&CS.length<30)CS.push([n+'.'+k,Math.round(t),Math.round(e)])}return r}}
      setInterval(()=>{const t=performance.now();let x=0;for(let i=0;i<3e6;i++)x=(x*31+i)|0;window.zz=x;(SP[pct()]??=[]).push(Math.round(performance.now()-t))},400)
      window.LT=[];new PerformanceObserver(l=>{for(const e of l.getEntries())if(e.duration>1000)LT.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({entryTypes:['longtask']})
      let last;setInterval(()=>{const q=pct();if(q&&q!==last){last=q;E.push([now(),q])}},20)
    })
    await page.goto(`http://127.0.0.1:${s.address().port}/zp/?shaders=${name.replace(/(soft)?\d$/,'')}`,{waitUntil:'domcontentloaded'})
    await page.locator('#lobby .open .go').waitFor();await page.mouse.move(300,200);await page.mouse.move(320,210);await page.waitForTimeout(500)
    for(const q of ['#lobby .open .go','.skyFoot .go']){await page.locator(q).waitFor();await page.evaluate(q=>document.querySelector(q).click(),q);console.log('clicked',q,await page.evaluate(()=>Math.round(performance.now())))}
    await page.waitForFunction(()=>'ready' in document.getElementById('loading').dataset,null,{timeout:420000})
    console.log('SYNC',name,JSON.stringify(await page.evaluate(()=>[T,LT,C,CS,Object.fromEntries(Object.entries(SP).map(([k,v])=>[k,v.sort((a,b)=>a-b)[v.length>>1]+'/'+v.at(-1)+' n'+v.length]))])))
    console.log('RESULT',name,JSON.stringify(await page.evaluate(()=>[Math.round(performance.now()),E,n])))
  }catch(e){console.log('ERR',name,String(e).slice(0,300),JSON.stringify(await page?.evaluate(()=>[Math.round(performance.now()),E,n,T,LT,S.slice(0,60)]).catch(String)))}
  await b.close();s.close()
}
process.exit(0)
