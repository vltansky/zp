import assert from 'node:assert/strict'
import {withBrowser} from './harness.mjs'
import {mount} from './mount.mjs'

// Safari before 17.4 has no Element.checkVisibility. The first visit guide asked
// it about every card in #news, threw twice a second and never appeared.
const html=`<div id="ui"><div id="news"><div id="voiceHint" class="newsCard" hidden></div></div><button id="voiceMic" hidden></button></div>
<dialog id="settings"><section id="pane-controls"><h3>Керування</h3></section></dialog>
<div id="cases"><p>shown</p><p style="display:none">none</p><p hidden>hidden</p><p style="visibility:hidden">invisible<b>in</b><i style="visibility:visible">back</i></p>
<p style="opacity:0">clear<b>in</b></p><p style="opacity:.5">half</p><p style="display:contents">contents<b>in</b></p><div style="display:none"><b>in</b></div><div style="width:0;height:0"></div></div>`

await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,[
    "import './src/oldSafari.ts'",
    "import {controlsGuide} from './src/controlsGuide.ts'",
    'controlsGuide({touch:true,paused:false})'
  ].join('\n'),{query:'qa&touch=1',viewport:{width:390,height:844},hasTouch:true,html,init:()=>{
    window.nativeVisibility=Element.prototype.checkVisibility
    delete Element.prototype.checkVisibility
  }})
  await page.locator('#controlsGuide').waitFor({state:'visible',timeout:10000}).catch(()=>{})
  assert.deepEqual(errors,[],'the guide runs without the native method')
  assert.equal(await page.locator('#controlsGuide').isVisible(),true,'the guide appears')
  const different=await page.evaluate(()=>[undefined,{visibilityProperty:true},{opacityProperty:true},{visibilityProperty:true,opacityProperty:true}].flatMap(options=>
    [...document.querySelectorAll('#cases *'),document.createElement('p')].filter(e=>e.checkVisibility?.(options)!==window.nativeVisibility.call(e,options))
      .map(e=>e.outerHTML+' '+JSON.stringify(options))))
  assert.deepEqual(different,[],'the fallback answers as Chrome does')
  console.log('PASS oldVisibility')
})
