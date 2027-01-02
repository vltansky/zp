import assert from 'node:assert/strict'
import sharp from 'sharp'
import {withBrowser} from './harness.mjs'
import {devServer} from './servers.mjs'

const server=await devServer()
try{
  await withBrowser(async browser=>{
    const page=await browser.newPage({viewport:{width:700,height:350}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(/Shader Error|VALIDATE_STATUS|GL_INVALID/.test(m.text()))errors.push(m.text())})
    const url=server.game+'tuning'
    await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<body style="margin:0"><canvas style="width:700px;height:350px"></canvas>'}))
    await page.goto(url)
    const count=await page.evaluate(async files=>{
      const [{carStage},{factory}]=await Promise.all(files.map(f=>import(f)))
      const stage=carStage(document.querySelector('canvas'),m=>{window.told=m})
      window.draw=(index,code)=>{window.told=undefined;stage.show(index,undefined,code)}
      window.stopStage=()=>stage.stop()
      return factory.length
    },['/zp/src/carStage.ts','/zp/src/palette.ts'])
    // Hold the turntable still so a moving camera cannot pass the finish checks.
    await page.mouse.move(320,150);await page.mouse.down();await page.mouse.move(320,100)
    for(let index=0;index<count;index++){
      let stock
      for(const code of [0,19,23,32,64,96,24]){
        await page.evaluate(([index,code])=>window.draw(index,code),[index,code])
        const shown=await page.waitForFunction(()=>window.told,null,{timeout:90000}).then(h=>h.jsonValue())
        assert.equal(shown.type,'shown',JSON.stringify(shown))
        assert.equal(shown.model,index)
        const shot=await page.screenshot(process.argv[2]?{path:process.argv[2]+'/'+index+'-'+code+'.png'}:{})
        const pixels=await sharp(shot).removeAlpha().raw().toBuffer()
        if(!code)stock=pixels
        else if(code>=24){
          let changed=0
          for(let i=0;i<pixels.length;i+=3){
            if(Math.abs(stock[i]-pixels[i])+Math.abs(stock[i+1]-pixels[i+1])+Math.abs(stock[i+2]-pixels[i+2])>45)changed++
          }
          console.log('changed',index,code,changed)
          assert.ok(changed>60,'invisible finish '+code+' on car '+index)
        }
      }
      console.log('preview',index)
    }
    await page.evaluate(()=>window.stopStage())
    await page.close()
    assert.deepEqual(errors,[])
  })
}finally{await server.stop()}
