// Group views use the same renderer and movement checks as place verification.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,realpathSync,writeFileSync} from 'node:fs'
import {join,sep} from 'node:path'
import {parseArgs} from 'node:util'
import sharp from 'sharp'
import {prepareSurvey} from './placeSurvey.mjs'
import {planAngles} from './placeAngles.mjs'
import frames,{validateViews} from './placeCapture.mjs'
import {freezeBuild} from './placeBuild.mjs'
import {withBrowser,openGame} from './harness.mjs'
import {acquire} from './schedule.mjs'

const read=file=>JSON.parse(readFileSync(file,'utf8'))
const save=(file,value)=>writeFileSync(file,JSON.stringify(value)+'\n',{flag:'wx'})
export const approaches=views=>views.map(v=>({...v,id:'street-'+v.id}))
export function checkDistrict(views,rows){
  assert.deepEqual(rows.map(r=>r.id),views.map(v=>v.id),'Missing district frame')
  for(const row of rows)assert(row.free&&!row.lost&&row.clearance?.blocked===0,'Invalid approach '+row.id)
}

async function sheet(folder,rows){
  const inputs=[],width=440,height=254,flags=[]
  for(const [i,row] of rows.entries()){
    const left=i%2*width,top=Math.floor(i/2)*height
    const input=await sharp(join(folder,row.id+'.png')).resize(width,height-24,{fit:'contain'}).png().toBuffer()
    const {entropy,channels}=await sharp(input).stats()
    if(entropy<2||channels.slice(0,3).every(c=>c.mean<24))flags.push(row.id)
    const title='<svg width="440" height="24"><text x="6" y="18" font-size="16" fill="white">'+row.id+'</text></svg>'
    inputs.push({left,top,input:Buffer.from(title)},{left,top:top+24,input})
  }
  const file=join(folder,'review.jpg')
  await sharp({create:{width:width*2,height:Math.ceil(rows.length/2)*height,channels:3,background:'#152930'}})
    .composite(inputs).jpeg({quality:90}).toFile(file)
  return {file,flags}
}

export async function district(args){
  const {values:v,positionals}=parseArgs({args,allowPositionals:true,options:{
    out:{type:'string'},poses:{type:'string'},winter:{type:'boolean'},roofs:{type:'boolean'}
  }})
  assert(positionals.length===1&&v.out,'place district ids.json --out new-dir [--poses file] [--winter] [--roofs]')
  const ways=read(positionals[0])
  assert(Array.isArray(ways)&&ways.length>=2&&ways.length<=20&&new Set(ways).size===ways.length&&ways.every(Number.isSafeInteger))
  mkdirSync(v.out)
  const out=realpathSync(v.out)
  assert(!out.startsWith(realpathSync('.')+sep),'Use an external directory')
  let views
  if(v.poses){
    const manifest=read(v.poses)
    assert.deepEqual(manifest.ways,ways)
    views=manifest.views
  }else{
    const near=await planAngles([ways[0],ways.at(-1)],[],'wall')
    views=[...approaches(near),...await planAngles(ways,[],'district')]
    if(v.roofs){
      const survey=prepareSurvey(ways,{street:true})
      views.push(...await planAngles(ways,read(join(survey,'poses.json')),'roof'))
    }
  }
  validateViews(views)
  save(join(out,'manifest.json'),{ways,views})
  const file=join(out,'game.html'),build=await freezeBuild(file)
  for(const season of v.winter?['summer','winter']:['summer']){
    const folder=join(out,season)
    mkdirSync(folder)
    save(join(folder,'poses.json'),views)
    const start=Date.now(),release=await acquire('scenario','district '+season),waitMs=Date.now()-start
    let rows
    try{
      rows=await withBrowser(async browser=>{
        const game=await openGame(browser,{file,viewport:{width:320,height:194},query:'qa&reference&reel&season='+season,
          deviceScaleFactor:1,console:true,timeout:300_000})
        return frames(game,folder)
      })
    }finally{release()}
    checkDistrict(views,rows)
    const summary=await sheet(folder,rows)
    save(join(folder,'results.json'),{...summary,season,ways,rows,build,waitMs})
    console.log(JSON.stringify({...summary,season,frames:rows.length,waitMs}))
  }
}
