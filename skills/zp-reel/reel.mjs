import {once} from 'node:events'
import {storyboard} from './scenarios.mjs'
import {codec} from './encoder.mjs'
import {execFileSync,spawn} from 'node:child_process'
import {copyFile,mkdir,readFile,writeFile,link,rename} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {parseArgs} from 'node:util'
import sharp from 'sharp'
import {catalogue,inspect,overlay,selectRadio} from './radio.mjs'
import {compile} from './plan.mjs'
import {board} from './board.mjs'
import {capture,frameFile} from './capture.mjs'

const string={type:'string'},flag={type:'boolean'}
const {values:args,positionals}=parseArgs({allowPositionals:true,options:{
  stations:flag,radio:string,offset:string,volume:string,silent:flag,video:string,
  probe:flag,scenario:string,size:string,fps:string,stream:flag,live:flag,out:string,shot:string,director:string,preview:flag,plan:flag,list:flag,help:flag
}})
if(args.help||(!args.list&&!args.stations&&!args.video&&!args.scenario&&!positionals.length)){
  console.log('node skills/zp-reel/reel.mjs --list | --stations | STORY.json | --scenario collision,pileup,rollover [--live] [--fps N] [--size WIDTHxHEIGHT] [--stream] [--probe] | --video FILE.mp4 [--radio STATION[:TRACK] [--offset SEC] [--volume 0..1] | --silent] [--plan | --preview] [--shot ID] [--director trusted.js] [--out NEW_DIR]')
  process.exit(args.help?0:1)
}
if(args.scenario!==undefined&&(positionals.length||args.video||args.director||args.list||args.stations))
  throw Error('Choose scenarios or a storyboard with an optional director')
if(args.probe&&(!args.scenario||args.preview))throw Error('--probe requires a scenario without --preview')
if(args.live&&!args.scenario)throw Error('--live requires --scenario')
if(args.stations){
  console.table(catalogue())
  process.exit(0)
}
function audioOptions(saved){
  if(args.silent&&[args.radio,args.offset,args.volume].some(x=>x!==undefined))throw Error('Choose --silent or radio options')
  if(args.silent)return
  let spec=saved
  if(args.radio!==undefined){
    const [station,track='1',...extra]=args.radio.split(':')
    if(extra.length)throw Error('Use --radio STATION[:TRACK]')
    spec={station,track:Number(track)}
  }
  if(args.offset!==undefined&&!args.offset.trim())throw Error('Enter a radio offset in seconds')
  if(args.offset!==undefined)spec={...spec,offset:Number(args.offset)}
  if(args.volume!==undefined)spec={...spec,volume:Number(args.volume)}
  return selectRadio(spec)
}
async function reserve(){
  const out=resolve(args.out??'dist/reels/'+Date.now())
  await mkdir(resolve(out,'..'),{recursive:true})
  // A failed retake must never replace a previous cut.
  await mkdir(out)
  console.log(out)
  return out
}
async function publish(file,out,radio,video){
  const target=join(out,'reel.mp4')
  if(!radio)return rename(file,target)
  const temp=join(out,'radio.partial.mp4')
  const result=await overlay(file,temp,radio,+video.duration)
  if(result.nb_read_frames!==video.nb_read_frames||result.width!==video.width||result.height!==video.height)throw Error('Radio export changed video frames')
  await writeFile(join(out,'radio.json'),JSON.stringify(radio,null,2)+'\n')
  await rename(temp,target)
}
if(args.video!==undefined){
  if(positionals.length||args.shot||args.director||args.preview||!args.radio)throw Error('Use --video FILE.mp4 --radio STATION[:TRACK] without a storyboard')
  const radio=audioOptions()
  const source=resolve(args.video)
  const video=inspect(source).find(s=>s.codec_type==='video')
  if(!(video?.duration>0))throw Error('Expected a local MP4 with a timed video stream')
  console.log(radio,video.duration+' seconds')
  if(!args.plan){
    const out=await reserve()
    await publish(source,out,radio,video)
    console.log(join(out,'reel.mp4'))
  }
  process.exit(0)
}
const read=async file=>JSON.parse(await readFile(file,'utf8'))
const city=await read(resolve(import.meta.dirname,'../../data/city.json'))
if(args.list){
  console.table(city.places.map(({id,name,p,target})=>({id,name,x:p[0],z:p[1],target:target.join(',')})))
  process.exit(0)
}
if(!args.scenario&&positionals.length!==1)throw Error('Supply one storyboard')
const story=args.scenario?storyboard(args.scenario,args.preview):await read(positionals[0])
if(args.size!==undefined){
  if(!/^\d+x\d+$/.test(args.size))throw Error('Expected --size WIDTHxHEIGHT')
  const [width,height]=args.size.split('x').map(Number)
  Object.assign(story,{width,height})
}
if(args.fps!==undefined)story.fps=Number(args.fps)
story.radio=audioOptions(story.radio)
if(story.radio)console.log(story.radio)
if(args.shot){
  story.shots=story.shots.filter(s=>s.id===args.shot)
  if(story.shots.length!==1)throw Error('Expected one shot named '+args.shot)
  story.shots[0].fade=0
}
const plan=compile(story,city)
const {timeline,total,width,height,fps}=plan
const stream=!!(args.stream||args.scenario)&&!args.preview&&!args.probe
if(stream&&timeline.some(s=>s.overlap))throw Error('Use the file workflow for dissolves')
console.table(timeline.map(({id,start,count,overlap})=>({id,start,count,overlap})))
console.log(total+' frames, '+(total/fps).toFixed(3)+' seconds')
if(args.plan)process.exit(0)
if(!args.preview&&!args.probe)for(const tool of ['ffmpeg','ffprobe'])execFileSync(tool,['-version'])
const out=await reserve()
await writeFile(join(out,'story.json'),JSON.stringify(story,null,2)+'\n')
// Snapshot only an explicitly selected director. A storyboard alone can never
// load a script from disk, including when replaying someone else's export.
const director=args.director&&join(out,'director.js')
if(director)await copyFile(args.director,director)
const options={probe:!!args.probe,plan,out,preview:!!args.preview,director,scenario:!!args.scenario,stream}
if(args.live){
  const run=resolve(import.meta.dirname,'../../qa/live.mjs')
  const child=spawn(process.execPath,[run,'run',join(import.meta.dirname,'live.mjs'),JSON.stringify(options)],{stdio:'inherit'})
  let last
  const timer=setInterval(async()=>{
    const p=await read(join(out,'progress.json')).catch(()=>null)
    if(p&&last!==p.shot+'/'+p.done){
      last=p.shot+'/'+p.done
      console.log(p.shot,p.done+'/'+p.total,p.remainingSeconds+'s left')
    }
  },1000)
  try{
    const [code]=await once(child,'close')
    if(code!==0)throw Error('Live capture failed')
  }finally{clearInterval(timer)}
}else await capture(options)
if(args.probe){
  const report=await read(join(out,'capture.json'))
  console.log('Estimated capture time after warm-up:',report.estimatedSeconds,'s on',report.renderer)
  process.exit(0)
}
await board(out,plan,args.preview)
console.log(join(out,'board.jpg'))
if(args.preview)process.exit(0)

// Keep the original JPEGs for inspection. Only the overlapping frames need a blend.
const movie=join(out,plan.radio?'silent.mp4':'partial.mp4')
if(!stream){
  const seq=join(out,'sequence')
  await mkdir(seq)
  const filename=n=>join(seq,n+'.jpg')
  for(const [j,s] of timeline.entries()){
    const stop=s.count-(timeline[j+1]?.overlap??0)
    for(let i=0;i<stop;i++){
      const src=frameFile(out,s,i),dest=filename(s.start+i)
      if(i>=s.overlap){await link(src,dest);continue}
      const prev=timeline[j-1],t=(i+1)/(s.overlap+1),w=t*t*(3-2*t)
      const a=await sharp(frameFile(out,prev,prev.count-s.overlap+i)).raw().toBuffer()
      const b=await sharp(src).raw().toBuffer()
      for(let k=0;k<a.length;k++)a[k]=Math.round(a[k]*(1-w)+b[k]*w)
      await sharp(a,{raw:{width,height,channels:3}}).jpeg({quality:97}).toFile(dest)
    }
  }
  execFileSync('ffmpeg',['-v','error','-xerror','-framerate',String(fps),'-i',join(seq,'%d.jpg'),...codec,movie])
}
// Decode all frames before exposing a finished file. Container metadata can survive truncation.
const [videoStream]=inspect(movie)
if(+videoStream.nb_read_frames!==total||videoStream.width!==width||videoStream.height!==height||Math.abs(+videoStream.duration-total/fps)>.001)
  throw Error('Unexpected video length or size: '+JSON.stringify(videoStream))
await publish(movie,out,plan.radio,videoStream)
console.log(join(out,'reel.mp4'))
