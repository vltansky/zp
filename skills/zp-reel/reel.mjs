import {execFileSync} from 'node:child_process'
import {copyFile,mkdir,readFile,writeFile,link,rename} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {parseArgs} from 'node:util'
import sharp from 'sharp'
import {compile} from './plan.mjs'
import {capture,frameFile,samples} from './capture.mjs'

const string={type:'string'},flag={type:'boolean'}
const {values:args,positionals}=parseArgs({allowPositionals:true,options:{
  out:string,shot:string,director:string,preview:flag,plan:flag,list:flag,help:flag
}})
if(args.help||(!args.list&&!positionals.length)){
  console.log('node skills/zp-reel/reel.mjs --list | STORY.json [--plan | --preview] [--shot ID] [--director trusted.js] [--out NEW_DIR]')
  process.exit(args.help?0:1)
}
const read=async file=>JSON.parse(await readFile(file,'utf8'))
const city=await read(resolve(import.meta.dirname,'../../data/city.json'))
if(args.list){
  console.table(city.places.map(({id,name,p,target})=>({id,name,x:p[0],z:p[1],target:target.join(',')})))
  process.exit(0)
}
if(positionals.length!==1)throw Error('Supply one storyboard')
const story=await read(positionals[0])
if(args.shot){
  story.shots=story.shots.filter(s=>s.id===args.shot)
  if(story.shots.length!==1)throw Error('Expected one shot named '+args.shot)
  story.shots[0].fade=0
}
const plan=compile(story,city)
const {timeline,total,width,height,fps}=plan
console.table(timeline.map(({id,start,count,overlap})=>({id,start,count,overlap})))
console.log(total+' frames, '+(total/fps).toFixed(3)+' seconds')
if(args.plan)process.exit(0)
if(!args.preview)for(const tool of ['ffmpeg','ffprobe'])execFileSync(tool,['-version'])
const out=resolve(args.out??'dist/reels/'+Date.now())
await mkdir(resolve(out,'..'),{recursive:true})
// Reserve a fresh directory before capture so a failed retake cannot replace a good cut.
await mkdir(out)
console.log(out)
await writeFile(join(out,'story.json'),JSON.stringify(story,null,2)+'\n')
// Snapshot only an explicitly selected director. A storyboard alone can never
// load a script from disk, including when replaying someone else's export.
const director=args.director&&join(out,'director.js')
if(director)await copyFile(args.director,director)
await capture(plan,out,args.preview,director)
const thumbWidth=360,thumbHeight=Math.round(thumbWidth*height/width)
const tiles=[]
for(const [row,shot] of timeline.entries()){
  for(const [col,i] of samples(shot).entries()){
    const image=sharp(frameFile(out,shot,i))
    const meta=await image.metadata()
    if(meta.width!==width||meta.height!==height)throw Error('Unexpected canvas size for '+shot.id+' '+meta.width+'x'+meta.height)
    tiles.push({input:await image.resize(thumbWidth).png().toBuffer(),left:col*thumbWidth,top:row*thumbHeight})
  }
}
await sharp({create:{width:thumbWidth*3,height:thumbHeight*timeline.length,channels:3,background:'black'}})
  .composite(tiles).jpeg({quality:92}).toFile(join(out,'board.jpg'))
console.log(join(out,'board.jpg'))
if(args.preview)process.exit(0)

// Keep the original JPEGs for inspection. Only the overlapping frames need a blend.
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
const movie=join(out,'partial.mp4')
execFileSync('ffmpeg',['-v','error','-xerror','-framerate',String(fps),'-i',join(seq,'%d.jpg'),
  '-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709',
  '-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-crf','16','-preset','fast','-movflags','+faststart',movie])
// Decode all frames before exposing a finished file. Container metadata can survive truncation.
const [stream]=JSON.parse(execFileSync('ffprobe',['-v','error','-count_frames','-show_streams','-of','json',movie])).streams
if(+stream.nb_read_frames!==total||stream.width!==width||stream.height!==height||Math.abs(+stream.duration-total/fps)>.001)
  throw Error('Unexpected video length or size: '+JSON.stringify(stream))
await rename(movie,join(out,'reel.mp4'))
console.log(join(out,'reel.mp4'))
