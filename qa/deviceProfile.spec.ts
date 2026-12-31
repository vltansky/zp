import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {districtShadow,sunShadow} from '../src/sunCascade.ts'
import {deviceBudget,appleTouch,mobileDevice,pixelRatio,takeGraphicsRetry,rememberGraphicsLoss} from '../src/deviceProfile.ts'
import {fitSize} from '../src/models.ts'
import {uploadOnce} from '../src/uploadOnce.ts'
import * as T from 'three'

const iphone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1'
const ipad='Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15'
const android='Mozilla/5.0 (Linux; Android 14; SM-T870) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
const windows='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

test('phones and tablets use the handheld budget, desktops and touch laptops do not',()=>{
  assert.equal(mobileDevice('',iphone,5,true,false),true)
  assert.equal(mobileDevice('',ipad,5,true,false),true,'iPadOS reports a Mac user agent')
  assert.equal(mobileDevice('',android,5,true,false),true,'Android tablets omit "Mobile"')
  assert.equal(mobileDevice('',ipad,0,false,true),false,'a Mac without touch points')
  assert.equal(mobileDevice('',windows,10,false,true),false,'a touch laptop with a mouse')
  assert.equal(mobileDevice('',windows,0,true,false),true,'coarse primary pointer without hover')
  assert.equal(mobileDevice('?mobile=0',iphone,5,true,false),false)
  assert.equal(mobileDevice('?qa&mobile=1',windows,0,false,true),true)
})

test('the desktop budget keeps the original renderer limits',()=>{
  const desktop=deviceBudget(false)
  assert.deepEqual(desktop,{mobile:false,antialias:true,pixels:4300000,ratios:[.78,1.13,1.65],sharpRatio:2,textureSize:Infinity,modelTexture:1024,groundTexture:1024,shadowMapSize:Infinity,nearPages:Infinity,anisotropy:8,pedestrians:60,cars:76})
  // The previous inline formula in main.ts.
  for(const [dpr,q,w,h,s] of [[1,1,1440,900,1],[2,2,2560,1440,.87],[2,0,1280,800,1],[1.25,2,3840,2160,.75]]){
    assert.equal(pixelRatio(desktop,dpr,q,w,h,s),Math.min(dpr,[.78,1.13,1.65][q],Math.sqrt(4300000/(w*h)))*s)
  }
})

test('a handheld drawing buffer stays near 1.2 megapixels at every preset',()=>{
  const phone=deviceBudget(true)
  for(const [w,h] of [[390,844],[844,390],[430,932],[1024,1366],[1366,1024]])for(const q of [0,1,2]){
    const r=pixelRatio(phone,3,q,w,h)
    assert.ok(w*h*r*r<=phone.pixels*1.0001,`${w}x${h} q${q}`)
    assert.ok(r<=phone.ratios[q])
  }
  // Medium starts lighter to cut fill-rate (~50% fewer pixels than 1.9x) and
  // earns up to sharpRatio on fast phones; high starts at 1.7x.
  assert.equal(pixelRatio(phone,3,0,390,844),1)
  assert.equal(pixelRatio(phone,3,1,390,844),1.35)
  assert.equal(pixelRatio(phone,3,2,390,844),1.7)
  // Guard's mobile viewport (400x800 at dpr=1) stays pinned at 1.
  for(const q of [0,1,2])assert.equal(pixelRatio(phone,1,q,400,800),1)
  // The retry after WebGL loss draws fewer pixels at every preset.
  for(const q of [0,1,2])assert.ok(pixelRatio(deviceBudget(true,true),3,q,390,844)<pixelRatio(phone,3,q,390,844))
  assert.ok(pixelRatio(phone,2,1,1024,1366)<1)
})

test('extra sharpness on a phone stays within its screen and its 1.2 megapixels',async()=>{
  const {FrameBudget,presentationRatio}=await import('../src/frameBudget.ts')
  const phone=deviceBudget(true),grow=phone.sharpRatio/phone.ratios[1]
  assert.ok(Math.abs(pixelRatio(phone,3,1,390,844,grow)-1.9)<1e-9)
  assert.equal(pixelRatio(phone,1.6,1,390,844,grow),1.6,'never above the screen')
  for(const [w,h] of [[390,844],[844,390],[430,932],[1024,1366]]){
    const r=pixelRatio(phone,3,1,w,h,grow)
    assert.ok(w*h*r*r<=phone.pixels*1.0001,`${w}x${h}`)
    assert.ok(r>=pixelRatio(phone,3,1,w,h),`${w}x${h}`)
  }
  assert.equal(pixelRatio(phone,3,2,390,844,grow),1.9,'high is never blurrier than medium')
  // A steady 60 Hz phone earns 1.35 -> 1.625 -> 1.9 in two FrameBudget steps,
  // and presentationRatio passes earned sharpness through.
  const budget=new FrameBudget(grow,true),base=pixelRatio(phone,3,1,390,844)
  assert.equal(base,1.35)
  const seen=new Set<number>([+pixelRatio(phone,3,1,390,844,budget.scale).toFixed(3)])
  for(let i=0;i<60*20;i++){
    budget.sample(1/60)
    const city=pixelRatio(phone,3,1,390,844,budget.scale)
    seen.add(+city.toFixed(3))
    assert.equal(presentationRatio(city,base,true),Math.max(city,base))
  }
  assert.deepEqual([...seen],[1.35,1.625,1.9])
  // The retry after WebGL loss keeps its small picture.
  const retry=deviceBudget(true,true)
  assert.equal(retry.sharpRatio,retry.ratios[1])
})

test('a 2x monitor may show every pixel, within its screen and 4.3 megapixels',()=>{
  const desk=deviceBudget(false),grow=desk.sharpRatio/desk.ratios[1]
  assert.ok(Math.abs(pixelRatio(desk,2,1,1280,720,grow)-2)<1e-9)
  assert.equal(pixelRatio(desk,1,1,1920,1080,grow),1,'an ordinary monitor draws what it did')
  for(const [w,h] of [[1512,982],[1728,1117],[2560,1440]]){
    const r=pixelRatio(desk,2,1,w,h,grow)
    assert.ok(w*h*r*r<=desk.pixels*1.0001,`${w}x${h}`)
    assert.ok(r>=pixelRatio(desk,2,1,w,h),`${w}x${h}`)
  }
})

test('handheld medium and high shadows use a 1024 near map and a 1024 far cascade',()=>{
  const limit=Math.min(16384,deviceBudget(true).shadowMapSize)
  for(const quality of [1,2]){
    assert.equal(sunShadow(quality,false,limit),1024)
    assert.equal(districtShadow(quality,false,limit,true),1024)
    assert.equal(districtShadow(quality,false,limit),0,'recovery and small desktop GPUs')
  }
  assert.equal(districtShadow(0,false,limit,true),0,'the low preset has no far map')
  // Desktop medium and high keep the 2048 and 4096 suns and the far cascade.
  const desktop=Math.min(16384,deviceBudget(false).shadowMapSize)
  assert.deepEqual([0,1,2].map(q=>sunShadow(q,false,desktop)),[2048,2048,4096])
  assert.deepEqual([0,1,2].map(q=>districtShadow(q,false,desktop)),[0,1024,2048])
  assert.equal(sunShadow(2,true,desktop),1024,'the frame-budget fallback')
  assert.equal(sunShadow(2,false,2048),2048,'a 2048 GPU limit')
})

test('model textures scale down to the budget and keep their aspect',()=>{
  assert.deepEqual(fitSize(2048,2048,512),[512,512])
  assert.deepEqual(fitSize(512,256,256),[256,128])
  assert.deepEqual(fitSize(1024,4,512),[512,2])
  assert.equal(fitSize(512,512,512),undefined)
  assert.equal(fitSize(2048,2048,Infinity),undefined)
  assert.equal(fitSize(0,0,512),undefined)
})

test('a handheld empties drawn-once canvases after their first upload, a desktop keeps them',()=>{
  const canvas=()=>({width:512,height:128})
  const phone=uploadOnce(new T.Texture(canvas() as never),true)
  phone.onUpdate!(phone)
  assert.deepEqual({width:phone.image.width,height:phone.image.height},{width:0,height:0})
  assert.equal(phone.onUpdate,null,'later uploads keep the GPU copy')
  const desktop=uploadOnce(new T.Texture(canvas() as never),false)
  assert.equal(desktop.onUpdate,null)
  assert.deepEqual({width:desktop.image.width,height:desktop.image.height},{width:512,height:128})
})

test('phones limit image uploads and retry with a smaller budget after WebGL loss',()=>{
  const phone=deviceBudget(true),retry=deviceBudget(true,true)
  assert.equal(phone.textureSize,512)
  assert.equal(phone.modelTexture,256)
  assert.equal(phone.groundTexture,256)
  assert.equal(retry.textureSize,256)
  assert.equal(retry.modelTexture,128)
  assert.ok(retry.pixels<phone.pixels)
  assert.deepEqual(deviceBudget(false,true),deviceBudget(false))
})

test('anisotropy budget preserves desktop 8x, caps handheld at 2x and recovery at 1x',()=>{
  assert.equal(deviceBudget(false).anisotropy,8)
  assert.equal(deviceBudget(false,true).anisotropy,8)
  assert.equal(deviceBudget(true).anisotropy,2)
  assert.equal(deviceBudget(true,true).anisotropy,1)

  for(const file of ['surface.ts','facadeMaterials.ts','rendering.ts','surfaceLayers.ts','aerial.ts']){
    const source=readFileSync(new URL(`../src/${file}`,import.meta.url),'utf8')
    const assignments=source.match(/\.anisotropy\s*=\s*[^;\n]+/g)??[]
    assert.ok(assignments.length>0,`${file} should configure texture anisotropy`)
    for(const line of assignments){
      assert.match(line,/\.anisotropy=Math\.min\(\d+,device\.anisotropy\)/,`${file}: uncapped anisotropy "${line}"`)
    }
  }
})

test('a recent graphics loss protects just the next tab load, even without a query flag',()=>{
  const values=new Map<string,string>()
  const tab={getItem:(key:string)=>values.get(key)??null,removeItem:(key:string)=>{values.delete(key)},setItem:(key:string,v:string)=>{values.set(key,v)}}
  const now=1_800_000_000_000
  assert.equal(takeGraphicsRetry(tab,now),false)
  rememberGraphicsLoss(tab,now)
  assert.equal(takeGraphicsRetry(tab,now+5000),true)
  assert.equal(takeGraphicsRetry(tab,now+6000),false)
  rememberGraphicsLoss(tab,now)
  assert.equal(takeGraphicsRetry(tab,now+600000),false)
  rememberGraphicsLoss(tab,now)
  assert.equal(takeGraphicsRetry(tab,now-1),false)
})

test('native desktop promotion is bounded and never overrides a cut or handheld fallback',()=>{
  const desktop=deviceBudget(false)
  assert.equal(pixelRatio(desktop,2,2,1440,900),1.65)
  assert.equal(pixelRatio(desktop,2,2,1440,900,1,true),2)
  assert.equal(pixelRatio(desktop,1,2,1440,900,1,true),1)
  assert.equal(pixelRatio(desktop,2,2,1440,900,.82,true),1.65*.82)
  assert.equal(pixelRatio(desktop,2,1,1440,900,1,true),1.13)
  assert.equal(pixelRatio(desktop,3,2,2880,1800,1,true),1)
  assert.equal(pixelRatio(deviceBudget(true),3,2,390,844,1,true),1.7)
})

test('a replacement phone tab can see a recent loss without inheriting it permanently',async()=>{
  const profile=await import('../src/deviceProfile.ts')
  const now=1700000000000
  const storage={getItem:(key:string)=>key==='zp-graphics-failed'?String(now):null}
  assert.equal(profile.recentGraphicsLoss(storage,now+30000),true)
  assert.equal(profile.recentGraphicsLoss(storage,now+600000),false)
  assert.equal(profile.recentGraphicsLoss(storage,now-1),false)
  assert.equal(profile.recentGraphicsLoss({getItem:()=>null},now),false)
})

test('only phones reporting at most 2 GB start with recovery allocations before a loss',()=>{
  assert.equal(deviceBudget(true,false,2),deviceBudget(true,true))
  assert.equal(deviceBudget(true,false,4),deviceBudget(true))
  assert.equal(deviceBudget(true,false,undefined),deviceBudget(true))
  assert.equal(deviceBudget(false,false,2),deviceBudget(false))
})

test('medium and high keep the presentation surface while the city scales down and recovers',async()=>{
  const {presentationRatio}=await import('../src/frameBudget.ts')
  const desktop=deviceBudget(false)
  for(const quality of [1,2])for(const dpr of [1,2]){
    const full=pixelRatio(desktop,dpr,quality,960,540)
    for(const scale of [1,.92,.82,.70,.60,1]){
      const city=pixelRatio(desktop,dpr,quality,960,540,scale)
      assert.equal(presentationRatio(city,full,true),full)
      assert.equal(presentationRatio(city,full,false),city,'direct rendering must still shed pixels')
    }
  }
  assert.equal(presentationRatio(1.6,1.13,true),1.6,'preserve earned sharpness')
})

test('only iPhones and iPads keep the lobby picture instead of a second 3D view',()=>{
  assert.equal(appleTouch('Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)',5),true)
  assert.equal(appleTouch('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',5),true)
  assert.equal(appleTouch('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',0),false)
  assert.equal(appleTouch('Mozilla/5.0 (Linux; Android 15; Pixel 9) Mobile',5),false)
})
