// One picture of a spot, in one command: opens the game, goes there, saves the picture and closes.
// For cloud computers without a graphics card, where a session may not survive until the next command.
//   node qa/picture.mjs x,z,heading ../before.png [--pitch -0.1] [--size 960x540] [--winter] [--minutes 5]
// `heading` is in degrees from north. The buttons and hints of the game are hidden.
import {mkdir} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {chromium} from 'playwright'
import {jumpTo,launch,openGame} from './harness.mjs'

const {values,positionals:[spot='',out='']}=parseArgs({args:process.argv.slice(2).map(a=>/^-\d/.test(a)?'\0'+a:a),allowPositionals:true,
  options:{pitch:{type:'string',default:'0'},size:{type:'string',default:'960x540'},winter:{type:'boolean'},minutes:{type:'string',default:'5'}}})
const plain=text=>text.replace('\0','')
const [x,z,heading]=plain(spot).split(',').map(Number),[width,height]=values.size.split('x').map(Number),pitch=Number(plain(values.pitch))
if(![x,z,heading,width,height,pitch,Number(values.minutes)].every(Number.isFinite)||!out.endsWith('.png')){
  console.error('Use: node qa/picture.mjs x,z,heading ../before.png')
  process.exit(2)
}
// Without a graphics card some computers need 17 minutes for one picture. A player waits for it, so stop early.
const timeout=Number(values.minutes)*60_000,started=Date.now()
const stop=setTimeout(()=>{
  console.error(`No picture after ${values.minutes} minutes: this computer is too slow. Do not try again. Send the change without it, the maintainers take the pictures.`)
  process.exit(3)
},timeout)
console.error('Opening the game. Without a graphics card this takes minutes: wait, do not start it again.')
// Some cloud computers have a Chromium launcher that points nowhere. Playwright's own browser then does the work.
const browser=await launch().catch(()=>launch({channel:undefined,executablePath:chromium.executablePath()})).catch(error=>{
  console.error(String(error.message).split('\n')[0]+'\nNo working Chrome here. Do not install one: send the change without a picture, the maintainers take it.')
  process.exit(1)
})
try{
  const {page}=await openGame(browser,{query:'qa&reference&season='+(values.winter?'winter':'summer'),viewport:{width,height},timeout,drain:true})
  await jumpTo(page,{x,z,heading,pitch},undefined,{frames:2,drain:true,timeout})
  await page.addStyleTag({content:'body *{visibility:hidden!important}'})
  await page.evaluate(()=>sim.renderer.domElement.style.setProperty('visibility','visible','important'))
  await mkdir(dirname(resolve(out)),{recursive:true})
  await page.screenshot({path:out,timeout})
  const at=await page.evaluate(()=>({x:Math.round(sim.player.x),z:Math.round(sim.player.z)}))
  console.log(`${out}: standing at ${at.x},${at.z}, ${Math.round((Date.now()-started)/1000)} s`)
}finally{clearTimeout(stop);await browser.close()}
