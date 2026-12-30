// Count requests at the server, including worker network misses that Resource Timing hides.
import {createServer,request} from 'node:http'
import {once} from 'node:events'
import {previewServer} from './servers.mjs'
import {withBrowser} from './harness.mjs'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

// Keep the sample independent of GPU speed. Use --playable on hardware with WebGL acceleration.
const playable=process.argv.includes('--playable')
const windowMs=8000
const preview=await previewServer()
let requests=[]
const proxy=createServer((req,res)=>{
  const upstream=request({
    hostname:'127.0.0.1',port:preview.port,path:req.url,method:req.method,
    headers:{...req.headers,host:new URL(preview.url).host}
  },response=>{
    const row={url:req.url,status:response.statusCode,bytes:0,time:performance.now()}
    requests.push(row)
    res.writeHead(row.status,response.headers)
    response.on('data',chunk=>row.bytes+=chunk.length)
    response.pipe(res)
  })
  upstream.on('error',()=>res.destroy())
  req.pipe(upstream)
})
proxy.listen(0,'127.0.0.1')
await once(proxy,'listening')
const game='http://127.0.0.1:'+proxy.address().port+'/zp/'
try{
  await withBrowser(async browser=>{
    console.log(browser.version(),createHash('sha256').update(readFileSync('dist/asset-cache.js')).digest('hex'))
    for(const mobile of [false,true]){
      const viewport=mobile?{width:390,height:844}:{width:1280,height:800}
      const context=await browser.newContext({viewport,isMobile:mobile,hasTouch:mobile,deviceScaleFactor:1})
      for(const visit of [1,2,3]){
        const page=await context.newPage()
        requests=[]
        page.on('pageerror',error=>console.error(error.message))
        const start=performance.now()
        await page.goto(game,{waitUntil:'domcontentloaded'})
        await page.locator('#invite').waitFor({state:'attached'})
        const invite=Math.round(performance.now()-start)
        const deadline=performance.now()+windowMs
        if(mobile)await page.touchscreen.tap(195,420)
        else await page.keyboard.press('Space')
        if(playable)await page.locator('#loading').waitFor({state:'hidden',timeout:240000})
        else await page.waitForTimeout(Math.max(0,deadline-performance.now()))
        const ready=playable?Math.round(performance.now()-start):undefined
        const assets=requests.filter(r=>(playable||r.time<deadline)&&r.url.startsWith('/zp/assets/'))
        console.log(JSON.stringify({
          viewport,visit,invite,ready,assets:assets.length,
          bytes:assets.reduce((sum,r)=>sum+r.bytes,0),
          revalidated:assets.filter(r=>r.status===304).length,
          top:assets.sort((a,b)=>b.bytes-a.bytes).slice(0,12).map(({url,status,bytes})=>[url,status,bytes])
        }))
        await page.close()
      }
      await context.close()
    }
  })
}finally{proxy.close();await preview.stop()}
