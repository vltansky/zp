import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {stations} from '../../src/radioStations.ts'
import {compose} from '../../src/radioScore.ts'
import {sampleRate} from '../../src/radioVoices.ts'
import {mount} from '../../qa/mount.mjs'
import {withBrowser} from '../../qa/harness.mjs'

export function catalogue(){
  return stations.flatMap(s=>s.tracks.map((track,i)=>({
    radio:s.id+':'+(i+1),station:s.name,title:track.title,bpm:track.bpm
  })))
}

// The broadcast leaves time for reverb after the last bar. Repeating that
// padding in a reel would insert a pause at every loop boundary.
function loopSeconds(score){
  const last=score.sections.at(-1)
  return (last.start+last.bars*16)*score.beat
}

export function selectRadio(spec){
  if(spec===undefined)return
  assert(spec&&typeof spec==='object'&&Object.keys(spec).every(k=>['station','track','offset','volume'].includes(k)),'Invalid radio settings')
  const {station,track=1,offset=0,volume=1}=spec
  const s=stations.find(item=>item.id===station)
  assert(s&&Number.isInteger(track)&&track>=1&&track<=s.tracks.length,'Unknown station or track. Run pnpm reel --stations')
  assert(Number.isFinite(volume)&&volume>0&&volume<=1,'Radio volume must be in (0,1]')
  const score=compose(s.tracks[track-1],s.style,s.seed+track-1)
  assert(Number.isFinite(offset)&&offset>=0&&offset<loopSeconds(score),'Offset must be inside the selected track')
  return {station,track,offset,volume}
}

// The game schedules music against wall time. An offline graph instead advances
// only in audio samples, independent of Chrome warm-up and JPEG write stalls.
async function soundtrack(radio,duration){
  const s=stations.find(item=>item.id===radio.station),i=radio.track-1
  const score=compose(s.tracks[i],s.style,s.seed+i)
  const length=Math.min(Math.round(loopSeconds(score)*sampleRate),Math.round(radio.offset*sampleRate)+Math.round(duration*sampleRate))
  return withBrowser(async browser=>{
    const {page,errors}=await mount(browser,`
      import {radioDeck} from './src/radioMixer.ts'
      window.makeDeck=radioDeck
    `,{css:false})
    const data=await page.evaluate(async({notes,length,rate,level,dance})=>{
      const ctx=new OfflineAudioContext(2,length,rate)
      const deck=window.makeDeck(ctx,ctx.destination,level,true)
      deck.prepare(notes,Infinity)
      for(const note of notes)deck.play(note,note.at,dance)
      const audio=await ctx.startRendering()
      deck.close()
      const l=audio.getChannelData(0),r=audio.getChannelData(1)
      const pcm=new Int16Array(length*2)
      let peak=0
      for(let j=0;j<length;j++){
        peak=Math.max(peak,Math.abs(l[j]),Math.abs(r[j]))
        const edge=Math.min(1,j/(rate*.005),(length-1-j)/(rate*.005))
        pcm[2*j]=l[j]*32767*edge
        pcm[2*j+1]=r[j]*32767*edge
      }
      if(!(peak>0&&peak<=1))throw Error('Invalid radio peak '+peak)
      const bytes=new Uint8Array(pcm.buffer),parts=[]
      for(let j=0;j<bytes.length;j+=32768)parts.push(String.fromCharCode(...bytes.subarray(j,j+32768)))
      return btoa(parts.join(''))
    },{notes:score.notes.filter(n=>n.at<length/sampleRate),length,rate:sampleRate,level:s.level,dance:s.style==='dance'})
    assert.deepEqual(errors,[])
    return Buffer.from(data,'base64')
  })
}

export function inspect(file){
  return JSON.parse(execFileSync('ffprobe',['-v','error','-protocol_whitelist','file','-f','mov','-count_frames','-show_streams','-of','json',file])).streams
}

// Preserve the video bitstream even when adding a different track to a finished cut.
// Loop before trimming so a late cue can wrap without leaving silence at the end.
export async function overlay(file,movie,radio,seconds){
  const pcm=await soundtrack(radio,seconds)
  const start=Math.round(radio.offset*sampleRate),count=Math.round(seconds*sampleRate)
  const filter=[
    ...(start+count>pcm.length/4?['aloop=loop=-1:size='+pcm.length/4]:[]),
    'atrim=start_sample='+start+':end_sample='+(start+count),'asetpts=PTS-STARTPTS',
    'volume='+radio.volume,'afade=t=in:d='+Math.min(.12,seconds/4),
    'afade=t=out:st='+Math.max(seconds-1,seconds*.75)+':d='+Math.min(1,seconds/4)
  ]
  execFileSync('ffmpeg',['-v','error','-xerror','-protocol_whitelist','file','-f','mov','-i',file,
    '-f','s16le','-ar',String(sampleRate),'-ac','2','-i','pipe:0','-map','0:v:0','-map','1:a:0',
    '-c:v','copy','-af',filter.join(','),'-c:a','aac','-b:a','192k','-movflags','+faststart',movie],{input:pcm})
  const streams=inspect(movie)
  const audio=streams.find(s=>s.codec_type==='audio')
  assert(audio?.channels===2&&audio.codec_name==='aac'&&Math.abs(+audio.duration-seconds)<.04,'Missing or out-of-sync radio audio')
  return streams.find(s=>s.codec_type==='video')
}
