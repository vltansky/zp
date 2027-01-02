// Pictures of the start lobby's places: node qa/lobbyPlaces.mjs [dam,own-last] [summer|winter] [--draft dir]
// Run after a change to the light, the sky or one of these places, on a fresh `pnpm standalone`.
// --draft draws small frames into a folder to choose a view, and leaves public/lobby alone.
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import sharp from 'sharp'
import {hashStandalone,openGame,withBrowser} from './harness.mjs'
import {batch,start} from '../skills/zp-reel/capture.mjs'
import {compile} from '../skills/zp-reel/plan.mjs'
import city from '../data/city.json' with {type:'json'}
import views from './lobbyViews.json' with {type:'json'}

const {values:{draft},positionals:[names,only]}=parseArgs({allowPositionals:true,options:{draft:{type:'string'}}})
const ids=names?names.split(','):Object.keys(views)
const out=draft??'public/lobby'
const full=draft?{width:640,height:400}:{width:1440,height:900}
await mkdir(out,{recursive:true})
const build=await hashStandalone()
for(const season of only?[only]:['summer','winter'])await withBrowser(async browser=>{
  // The streets arrive in a tiny window: software drawing takes ten times longer in the full one.
  const small={width:320,height:200}
  const {page,errors}=await openGame(browser,{file:build.path,viewport:small,query:'qa&reel&season='+season,hash:'april',timeout:300000,maxLength:400})
  const {timeline}=compile({...full,fps:10,season,shots:ids.map(id=>{
    const {hour,...view}=views[id]
    return {id,seconds:.1,hour:hour[season],anchor:view.anchor??[view.eye[0],view.eye[2]],keys:[{eye:view.eye,aim:view.aim,fov:view.fov}]}
  })},city)
  for(const shot of timeline){
    await page.setViewportSize(small)
    await page.evaluate(start,{shot,fps:10,quality:2})
    await page.evaluate(()=>{
      const {sky,replay}=sim,pose=replay.applyPose
      // A clear day after rain: the haze of an ordinary day turns a far view white.
      sky.profile.hazeScale*=.35
      replay.applyPose=next=>{
        pose(next)
        // The signs of the city's stories belong to the game, not to a picture of the place.
        for(const sign of sky.scene.children.filter(o=>/^Story (sign|label)$/.test(o.name)))sign.removeFromParent()
      }
    })
    const frame={index:0,save:true,pose:shot.path[0]}
    frame.pose.roll=0
    await page.evaluate(batch,{frames:[frame],warm:true,minimum:55})
    await page.setViewportSize(full)
    await page.evaluate(batch,{frames:[frame],warm:true,minimum:8})
    const [{image}]=await page.evaluate(batch,{frames:[frame],preview:false})
    if(errors.length)throw Error(errors.join('\n'))
    await sharp(Buffer.from(image,'base64')).resize(full.width,full.height).webp({quality:82,effort:6}).toFile(join(out,shot.id+'-'+season+'.webp'))
    console.log(shot.id,season)
  }
},{args:['--enable-gpu']})
