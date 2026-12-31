import test from 'node:test'
import assert from 'node:assert/strict'
import {blank,dataUrlBytes,fitShot,grabFrame,pastedImages,shotEncoder,shotSize,shotSteps,shotWidth,type Shot,type Surface} from '../src/screenshot.ts'
import {attachShot,maxRequestBytes,payload,requestBytes,spot,submit,type Payload} from '../src/changeRequests.ts'
import {wixItem} from '../src/wixRequests.ts'
import {maxAudioBytes} from '../src/voiceRecorder.ts'

// A 2D canvas stand-in: drawImage remembers the source, toDataURL returns JPEG bytes sized like the area and quality.
type Fake=Surface&{drawn:unknown[],encodes:number}
function surface(lit=true,bytesPerPixel=.16):Fake{
  const s:Fake={width:300,height:150,drawn:[],encodes:0,
    getContext:()=>({drawImage(image:unknown){s.drawn.push(image)},getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4).fill(lit?40:0)})}),
    toDataURL(type,quality=.92){
      s.encodes++
      const n=Math.round(s.width*s.height*bytesPerPixel*quality)
      return 'data:'+type+';base64,'+Buffer.alloc(n,7).toString('base64')
    }}
  return s
}

test('the frame is drawn and copied in one task, downscaled to 720 px wide',()=>{
  const order:string[]=[],target=surface(),game={width:1920,height:1080}
  const ctx=target.getContext('2d')!
  target.getContext=()=>({drawImage(image:unknown,_x:number,_y:number,w:number,h:number){order.push('copy '+w+'x'+h);assert.equal(image,game)},getImageData:ctx.getImageData})
  assert.equal(grabFrame(()=>{order.push('render');return game},target),true)
  assert.deepEqual(order,['render','copy 720x405'],'the copy follows the render before the buffer is discarded')
  assert.deepEqual([target.width,target.height],[720,405])
  assert.deepEqual(shotSize(640,360),{width:640,height:360},'small views are not enlarged')
  assert.equal(shotSize(0,0),undefined)
  assert.equal(shotWidth,720)
})

test('a cleared, missing or broken frame gives no picture instead of breaking the request',()=>{
  assert.equal(grabFrame(()=>({width:800,height:600}),surface(false)),false,'a black, discarded buffer')
  assert.equal(grabFrame(()=>undefined,surface()),false)
  assert.equal(grabFrame(()=>{throw new Error('context lost')},surface()),false)
  const tainted=surface();tainted.getContext=()=>({drawImage(){},getImageData(){throw new DOMException('tainted','SecurityError')}})
  assert.equal(grabFrame(()=>({width:800,height:600}),tainted),false)
  const none=surface();none.getContext=()=>null
  assert.equal(grabFrame(()=>({width:800,height:600}),none),false)
  assert.ok(blank(new Uint8ClampedArray(4000)))
  const dot=new Uint8ClampedArray(4000);dot[4*97*3+1]=9
  assert.ok(!blank(dot),'one lit sample is a picture')
})

test('JPEG steps shrink until the picture fits the room, each encoded once',()=>{
  const grabbed=surface();grabbed.width=720;grabbed.height=405
  const encode=shotEncoder(grabbed,()=>surface())
  const first=encode(1,.7)!
  assert.equal(first.mime,'image/jpeg')
  assert.equal(first.sizeBytes,dataUrlBytes(first.dataUrl))
  assert.ok(first.sizeBytes>=30_000&&first.sizeBytes<=40_000,'about 33 KB at 720 px: '+first.sizeBytes)
  assert.equal(encode(1,.7),first,'cached');assert.equal(grabbed.encodes,1)
  assert.equal(fitShot(encode,1e6),first,'the first step when there is room')
  const tight=fitShot(encode,20_000)!
  assert.ok(tight.dataUrl.length<=20_000&&tight.width<720,'smaller and softer: '+tight.width+' px')
  assert.equal(fitShot(encode,500),undefined,'no step fits')
  assert.equal(fitShot(encode,0),undefined)
  assert.deepEqual(shotSteps[0],[1,.7])
  const png=surface();png.toDataURL=()=>'data:image/png;base64,AAAA'
  assert.equal(shotEncoder(png,()=>surface())(1,.7)?.mime,'image/png','a browser without JPEG gives PNG')
  const broken=surface();broken.toDataURL=()=>'data:,'
  assert.equal(shotEncoder(broken,()=>surface())(1,.7),undefined)
  assert.equal(dataUrlBytes('data:image/jpeg;base64,'+Buffer.from([1,2,3,4]).toString('base64')),4)
})

const here=spot({x:120,z:-40,yaw:0,drive:false},undefined,'проспект Соборний','Центр')
const voice=(bytes:number)=>({dataUrl:'data:audio/webm;codecs=opus;base64,'+Buffer.alloc(bytes,3).toString('base64'),mime:'audio/webm',durationSec:60,sizeBytes:bytes})
const fitter=(grabbed=surface())=>{grabbed.width=720;grabbed.height=405;const encode=shotEncoder(grabbed,()=>surface());return (room:number)=>fitShot(encode,room)}

test('voice note, screenshot, text and context always stay under the Wix budget',()=>{
  assert.ok(maxRequestBytes<=450_000&&maxAudioBytes<=260_000)
  const worst=payload('я'.repeat(2000),'mixed',here,'uk-UA',{userAgent:'U'.repeat(400),clientVersion:'v'.repeat(80),audio:voice(maxAudioBytes)})
  const full=attachShot(worst,fitter())
  assert.ok(full.screenshot,'the largest voice note and text still carry a picture')
  assert.ok(requestBytes(full)<=maxRequestBytes,'request '+requestBytes(full))
  assert.ok(new TextEncoder().encode(JSON.stringify({dataCollectionId:'ZpChangeRequests',dataItem:{data:wixItem(full)}})).length<480_000,
    'the Wix document stays under the size it was seen to store')
  // A heavy encoder: the picture steps down to fit next to a full voice note.
  const heavy=attachShot(worst,fitter(surface(true,.6)))
  assert.ok(requestBytes(heavy)<=maxRequestBytes)
  assert.ok(!heavy.screenshot||heavy.screenshot.sizeBytes<full.screenshot!.sizeBytes*4)
  // A limit with no room leaves the picture out, never the voice.
  const none=attachShot(worst,fitter(),requestBytes(worst)+100)
  assert.equal(none.screenshot,undefined);assert.equal(none.audio,worst.audio)
  // A fitter that ignores the room is checked again.
  const greedy=attachShot(worst,()=>({dataUrl:'data:image/jpeg;base64,'+'A'.repeat(200_000),mime:'image/jpeg',sizeBytes:150_000,width:1,height:1}))
  assert.equal(greedy.screenshot,undefined)
  const light=attachShot(payload('Лавка','text',here,'uk-UA'),fitter())
  assert.equal(light.screenshot?.mime,'image/jpeg')
  assert.deepEqual(Object.keys(light.screenshot!),['dataUrl','mime','sizeBytes'],'width and height stay local')
})

test('Wix stores the screenshot fields only with a picture',()=>{
  const shot:Shot={dataUrl:'data:image/jpeg;base64,/9j/',mime:'image/jpeg',sizeBytes:3,width:1,height:1}
  const item=wixItem(attachShot(payload('Лавка','text',here,'uk-UA'),()=>shot))
  assert.deepEqual([item.screenshotDataUrl,item.screenshotMime,item.screenshotSizeBytes],[shot.dataUrl,'image/jpeg',3])
  assert.ok(!('screenshotDataUrl' in wixItem(payload('Лавка','text',here,'uk-UA'))))
})

type Store=Pick<Storage,'getItem'|'setItem'|'removeItem'>
function quota(limit:number):Store&{data:Map<string,string>}{
  const data=new Map<string,string>()
  return {data,getItem:k=>data.get(k)??null,removeItem:k=>{data.delete(k)},
    setItem(k,v){if(v.length>limit)throw new DOMException('full','QuotaExceededError');data.set(k,v)}}
}
const offline=(async()=>{throw new TypeError('offline')}) as typeof fetch
const relay={kind:'relay' as const,post:async()=>({status:0})}

test('offline requests queue with their picture, or without it when the device is nearly full',async()=>{
  const body=attachShot(payload('Лавка','text',here,'uk-UA'),fitter())
  const roomy=quota(1e6)
  assert.deepEqual(await submit(relay,body,roomy,offline),{state:'queued'})
  assert.ok((JSON.parse(roomy.data.get('zp-change-outbox')!) as Payload[])[0].screenshot)
  assert.equal((await submit(relay,body,quota(2000),offline,true)).state,'failed','keep an explicit photo in the form for retry')
  const tight=quota(2000)
  assert.deepEqual(await submit(relay,body,tight,offline),{state:'queued'})
  const [kept]=JSON.parse(tight.data.get('zp-change-outbox')!) as Payload[]
  assert.equal(kept.screenshot,undefined);assert.equal(kept.text,'Лавка')
  assert.equal((await submit(relay,body,quota(100),offline)).state,'failed')
})

test('pastedImages picks clipboard screenshots from items or files and ignores plain text',()=>{
  const png=new File([new Uint8Array([1,2,3])],'shot.png',{type:'image/png'})
  const jpg=new File([new Uint8Array([4,5])],'photo.jpg',{type:'image/jpeg'})
  const pdf=new File([new Uint8Array([6])],'doc.pdf',{type:'application/pdf'})
  const untyped=new File([new Uint8Array([7,8])],'clip',{type:''})
  const item=(kind:string,type:string,file:File|null)=>({kind,type,getAsFile:()=>file})

  assert.deepEqual(pastedImages(null),[])
  assert.deepEqual(pastedImages(undefined),[])
  assert.deepEqual(pastedImages({items:[item('string','text/plain',null)],files:[]}),[],'plain text yields no image')
  assert.deepEqual(pastedImages({items:[item('file','application/pdf',pdf)],files:[pdf]}),[],'non-image files are ignored')
  assert.deepEqual(pastedImages({items:[item('string','text/plain',null),item('file','image/png',png)],files:[png]}),[png],
    'image item wins without duplicating from files')
  assert.deepEqual(pastedImages({items:[item('file','image/png',png),item('file','image/jpeg',jpg)],files:[png,jpg]}),[png,jpg],
    'multiple pasted images are all returned so the panel can reject them')
  assert.deepEqual(pastedImages({items:[],files:[pdf,jpg]}),[jpg],'falls back to files when items has no image')
  const [restored]=pastedImages({items:[item('file','image/png',untyped)]})
  assert.equal(restored.type,'image/png','inherits image MIME type from DataTransferItem when File.type is empty')
})
