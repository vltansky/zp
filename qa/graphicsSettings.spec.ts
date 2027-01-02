import test from 'node:test'
import assert from 'node:assert/strict'
import {deviceBudget} from '../src/deviceProfile.ts'
import {loadGraphicsPrefs,resolvePixelRatio,saveGraphicsPrefs,type GraphicsPrefs} from '../src/graphicsSettings.ts'

function memoryStorage(){
  const map=new Map<string,string>()
  return {
    getItem:(k:string)=>map.get(k)??null,
    setItem:(k:string,v:string)=>{map.set(k,v)},
    removeItem:(k:string)=>{map.delete(k)}
  }
}

test('graphics prefs default to auto, persist across loads, and stay ignored in ?qa or ?graphics',()=>{
  const store=memoryStorage()
  assert.deepEqual(loadGraphicsPrefs('',store),{preset:null,resolution:'auto',adaptive:true})

  const custom:GraphicsPrefs={preset:2,resolution:'max',adaptive:false}
  saveGraphicsPrefs(custom,'',store)
  assert.deepEqual(loadGraphicsPrefs('',store),custom)

  // ?qa and explicit ?graphics= override ignore persisted manual settings.
  assert.deepEqual(loadGraphicsPrefs('?qa',store),{preset:null,resolution:'auto',adaptive:true})
  assert.deepEqual(loadGraphicsPrefs('?graphics=low',store),{preset:null,resolution:'auto',adaptive:true})

  // Saving back to defaults clears storage cleanly.
  saveGraphicsPrefs({preset:null,resolution:'auto',adaptive:true},'',store)
  assert.deepEqual(loadGraphicsPrefs('',store),{preset:null,resolution:'auto',adaptive:true})
})

test('resolvePixelRatio honors manual resolution modes while enforcing device pixel ceilings',()=>{
  const desktop=deviceBudget(false)
  const phone=deviceBudget(true)
  const autoPrefs:GraphicsPrefs={preset:null,resolution:'auto',adaptive:true}
  const maxPrefs:GraphicsPrefs={preset:1,resolution:'max',adaptive:false}
  const lowResPrefs:GraphicsPrefs={preset:1,resolution:'0.75',adaptive:false}
  const normPrefs:GraphicsPrefs={preset:1,resolution:'1',adaptive:false}

  // On a 2x Retina MacBook (1440x900), manual Max reaches crisp 1.82x (4.3 MP cap) even when budgetScale < 1.
  const maxRetina=resolvePixelRatio(maxPrefs,desktop,2,1,1440,900,.60,false)
  assert.ok(maxRetina>1.8&&maxRetina<=2,'manual max unlocks sharp Retina ratio: '+maxRetina)

  // Manual 100% locks to preset ratio (1.13x) ignoring budgetScale cuts.
  assert.equal(+resolvePixelRatio(normPrefs,desktop,2,1,1440,900,.60,false).toFixed(2),1.13)

  // Manual 75% scales down below preset ratio cleanly.
  assert.equal(+resolvePixelRatio(lowResPrefs,desktop,2,1,1440,900,1,false).toFixed(2),0.85)

  // Auto mode still follows budgetScale.
  assert.ok(resolvePixelRatio(autoPrefs,desktop,2,1,1440,900,.60,false)<.70)

  // Mobile Max stays safely within the 1.2 MP handheld pixel ceiling.
  const phoneMax=resolvePixelRatio(maxPrefs,phone,3,1,390,844,.60,false)
  assert.ok(390*844*phoneMax*phoneMax<=phone.pixels+1,'handheld max stays within 1.2 MP cap')
})
