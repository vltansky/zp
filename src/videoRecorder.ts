import {recordsVideo} from './appShell.ts'
import {icon} from './controlIcons.ts'
import {beforeExit} from './exitApp.ts'
import {tr} from './i18n.ts'
import {telemetry} from './telemetry.ts'

// Chromium only, like the app. The DOM library does not list it.
declare const MediaStreamTrackGenerator:new(init:{kind:'video'})=>MediaStreamTrack&{writable:WritableStream<VideoFrame>}

// «Записати відео» of the Windows and Mac app, F9 at any moment. Graphics card overlays do not see
// the app as a game. The film is the city alone: labels and buttons are page elements over the
// canvas and stay out of it. The sound is what the app plays.
const key='F9'
const longest=10*60_000
const kinds=[['mp4','video/mp4;codecs=avc1.640033,mp4a.40.2'],['mp4','video/mp4;codecs=avc1.640033,opus'],['mp4','video/mp4;codecs=avc1.42E033,opus'],['webm','video/webm;codecs=vp9,opus'],['webm','video/webm;codecs=vp8,opus']] as const
const kind=()=>typeof MediaRecorder==='undefined'?undefined:kinds.find(([,type])=>MediaRecorder.isTypeSupported(type))

/** The film keeps one size, whatever the sharpness of the game does meanwhile. */
export function filmSize(width:number,height:number){
  const scale=Math.min(1,1080/height,1920/width),even=(n:number)=>Math.max(2,Math.round(n*scale/2)*2)
  return {width:even(width),height:even(height)}
}
export const filmName=(at:Date,end:string)=>{
  const two=(n:number)=>String(n).padStart(2,'0')
  return `Misto UA ${at.getFullYear()}-${two(at.getMonth()+1)}-${two(at.getDate())} ${two(at.getHours())}-${two(at.getMinutes())}-${two(at.getSeconds())}.${end}`
}

let running:{stop:()=>void;saved:Promise<void>}|undefined
let chip:HTMLElement|undefined,hide=0

function say(text:string,live=false){
  if(!chip){
    chip=document.createElement('div')
    chip.id='videoChip'
    chip.setAttribute('role','status')
    document.body.append(chip)
  }
  clearTimeout(hide)
  chip.classList.toggle('live',live)
  chip.textContent=text
  if(!live)hide=window.setTimeout(()=>{chip?.remove();chip=undefined},6000)
}

let shoot:((game:HTMLCanvasElement)=>void)|undefined
/** main.ts calls it right after a frame is drawn: later the picture of the canvas is gone. */
export const filmFrame=(game:HTMLCanvasElement)=>shoot?.(game)

// The game changes its sharpness on the go and a film must not, so each frame passes through a sheet
// of one size. A pause keeps the last picture. captureStream of the game would need neither, but it
// gave films without a picture where the computer draws without a graphics card.
function camera({width,height}:{width:number;height:number},track:InstanceType<typeof MediaStreamTrackGenerator>,broken:(error:Error)=>void){
  const sheet=new OffscreenCanvas(width,height),ink=sheet.getContext('2d',{alpha:false})!,out=track.writable.getWriter()
  let last=-Infinity
  return (game:HTMLCanvasElement)=>{
    const now=performance.now()
    // At most 60 pictures a second, and none while the recorder is behind.
    if(now-last<15||(out.desiredSize??0)<=0)return
    last=now
    const scale=Math.min(width/game.width,height/game.height),w=game.width*scale,h=game.height*scale
    if(w<width-2||h<height-2)ink.clearRect(0,0,width,height)
    ink.drawImage(game,(width-w)/2,(height-h)/2,w,h)
    out.write(new VideoFrame(sheet,{timestamp:Math.round(now*1000)})).catch(broken)
  }
}

async function start(){
  const game=document.getElementById('game') as HTMLCanvasElement,chosen=kind()
  if(!chosen)throw Error('no-format')
  const at=new Date()
  let sound:MediaStream|undefined
  // The app answers without a question. A film without sound is better than none.
  try{sound=await navigator.mediaDevices.getDisplayMedia({video:true,audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}catch(error){telemetry?.used('video','silent-'+(error as Error).name)}
  // Only the sound is wanted. Its picture would be the window with the buttons.
  for(const track of sound?.getVideoTracks()??[])track.stop()
  const picture=new MediaStreamTrackGenerator({kind:'video'})
  let broken=''
  // After the end the closed track refuses the last frame.
  const shot=camera(filmSize(game.clientWidth*devicePixelRatio,game.clientHeight*devicePixelRatio),picture,error=>{if(shoot===shot)broken=error.name})
  const stream=new MediaStream([picture,...sound?.getAudioTracks()??[]])
  const recorder=new MediaRecorder(stream,{mimeType:chosen[1],videoBitsPerSecond:16_000_000,audioBitsPerSecond:192_000})
  const parts:Blob[]=[]
  recorder.ondataavailable=({data})=>{if(data.size)parts.push(data)}
  const began=performance.now()
  const show=()=>{
    const s=Math.floor((performance.now()-began)/1000)
    say(`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')} · ${key} — ${tr('зупинити запис')}`,true)
  }
  const clock=window.setInterval(()=>{show();if(performance.now()-began>longest)stop()},1000)
  const stop=()=>{if(recorder.state!=='inactive')recorder.stop()}
  const saved=new Promise<void>((done,fail)=>{
    recorder.onerror=()=>{fail(Error('recorder'));stop()}
    recorder.onstop=()=>{
      clearInterval(clock)
      shoot=undefined
      for(const track of [...stream.getTracks(),...sound?.getTracks()??[]])track.stop()
      if(broken||!parts.length){fail(Error(broken||'empty'));return}
      say(tr('Зберігаємо відео…'),true)
      const link=document.createElement('a')
      link.href=URL.createObjectURL(new Blob(parts,{type:chosen[1].split(';')[0]}))
      link.download=filmName(at,chosen[0])
      const late=window.setTimeout(()=>fail(Error('not-saved')),120_000)
      addEventListener('zp-video',event=>{
        clearTimeout(late)
        URL.revokeObjectURL(link.href)
        if((event as CustomEvent<boolean>).detail)done();else fail(Error('not-saved'))
      },{once:true})
      link.click()
    }
  }).then(()=>{
    telemetry?.used('video','saved')
    say(tr('Відео збережено в папці «Відео» → Misto UA'))
  },(error:Error)=>{
    telemetry?.used('video','fail-'+error.message)
    say(tr('Не вдалося зберегти відео'))
  }).finally(()=>{running=undefined})
  shoot=shot
  recorder.start(1000)
  show()
  running={stop,saved}
  telemetry?.used('video','start')
}

let starting=false
async function toggle(){
  if(running){running.stop();return}
  if(starting)return
  starting=true
  try{await start()}
  catch(error){
    telemetry?.used('video','fail-'+((error as Error).message==='no-format'?'no-format':(error as Error).name))
    say(tr('Не вдалося почати запис'))
  }finally{starting=false}
}

export function videoButton(parent:Element|null){
  if(!parent||!recordsVideo()||!kind())return
  const button=document.createElement('button')
  button.type='button'
  button.innerHTML=icon('camera')+`<span>${tr('Записати відео')}</span><kbd>${key}</kbd>`
  button.onclick=()=>{void toggle();document.getElementById('resume')?.click()}
  parent.append(button)
  beforeExit.push(async()=>{running?.stop();await running?.saved})
  addEventListener('keydown',e=>{
    if(e.code!==key||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
    e.preventDefault();e.stopImmediatePropagation()
    void toggle()
  },true)
}
