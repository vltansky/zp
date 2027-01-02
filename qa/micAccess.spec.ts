import {test} from 'node:test'
import assert from 'node:assert/strict'
import {micAccess,micRefusal,micSteps,type MicPlace,type MicRefusal} from '../src/micAccess.ts'
import {deviceOs,inAppBrowser} from '../src/appShell.ts'
import {decode} from '../src/telemetryWire.ts'

const no=(message:string)=>new DOMException(message,'NotAllowedError')
test('a refusal names its cause where the browser tells it',()=>{
  assert.equal(micRefusal(no('Permission dismissed'),'prompt'),'dismissed')
  assert.equal(micRefusal(no('Permission denied'),'denied'),'blocked')
  assert.equal(micRefusal(no('Permission denied by system'),'granted'),'system')
  assert.equal(micRefusal(no('The request is not allowed by the user agent'),'prompt'),'denied')
  assert.equal(micRefusal(new DOMException('','NotFoundError')),'missing')
  assert.equal(micRefusal(new DOMException('','NotReadableError')),'busy')
  assert.equal(micRefusal(new TypeError('undefined')),'capture')
})

test('the steps fit the device the player holds',()=>{
  const steps=(why:MicRefusal,place:Partial<MicPlace>)=>micSteps(why,{os:'win',browser:'chrome',app:false,inApp:false,home:false,touch:false,...place})
  assert.match(steps('blocked',{}),/зліва від адреси/)
  assert.match(steps('blocked',{browser:'firefox'}),/блокування/)
  assert.match(steps('system',{}),/Параметри Windows/)
  // Another press gets no question from Safari until the page loads again.
  assert.match(steps('denied',{os:'ios',browser:'safari',touch:true}),/Оновіть сторінку/)
  assert.match(steps('denied',{os:'ios',browser:'safari',app:true,touch:true}),/Misto UA/)
  assert.doesNotMatch(steps('system',{os:'ios',touch:true}),/Misto UA/)
  assert.match(steps('blocked',{os:'android',inApp:true,touch:true}),/в Chrome/)
  // iOS 18 moved the page of each app, and an iPad is not an iPhone.
  for(const app of [true,false])assert.match(steps('denied',{os:'ios',app,touch:true}),/^Налаштування → Приватність і безпека → Мікрофон → /)
  assert.match(steps('blocked',{os:'android',browser:'firefox',touch:true}),/щита або замка/)
  // A phone has no ~ key.
  assert.doesNotMatch(steps('dismissed',{os:'android',touch:true}),/~/)
})

test('a page inside Telegram is told apart from the browser',()=>{
  const phone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) '
  assert.equal(deviceOs(phone),'ios')
  assert.equal(inAppBrowser(phone+'Mobile/15E148'),true)
  assert.equal(inAppBrowser(phone+'Version/18.0 Mobile/15E148 Safari/604.1'),false)
})

test('the game on the iPhone home screen is not sent to Safari',()=>{
  const shown=(standalone:boolean)=>{
    const made:{textContent?:string}[]=[]
    const element=()=>{
      const e={append(){},setAttribute(){},classList:{add(){},remove(){},contains:()=>false}}
      made.push(e)
      return e
    }
    const before=['document','navigator'].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)] as const)
    const put=(name:string,value:unknown)=>Object.defineProperty(globalThis,name,{configurable:true,value})
    put('document',{createElement:element,getElementById:()=>({append(){}})})
    put('navigator',{standalone,maxTouchPoints:5,userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'})
    try{micAccess(true,()=>{}).refused(no('The request is not allowed by the user agent'))}
    finally{for(const [name,was] of before)if(was)Object.defineProperty(globalThis,name,was);else Reflect.deleteProperty(globalThis,name)}
    return made.map(e=>e.textContent??'').join(' ')
  }
  assert.match(shown(true),/Закрийте гру й відкрийте знову/)
  assert.match(shown(false),/в Safari/)
})

test('the statistics keep every cause',()=>{
  const id='0'.repeat(8)+'-0000-4000-8000-'+'0'.repeat(12)
  for(const failure of ['dismissed','blocked','system','denied','missing','busy','capture'] satisfies MicRefusal[]){
    const points=decode({common:{run:id,distinct_id:id},events:[{event:'zp_voice',run_ms:1,data:{failure}}]})
    assert.ok(points?.[0].blobs.includes(failure),failure)
  }
})
