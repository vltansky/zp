import {spawn} from 'node:child_process'
import {join} from 'node:path'

export const codec=['-vf','scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p','-colorspace','bt709',
  '-color_primaries','bt709','-color_trc','bt709','-c:v','libx264','-crf','16','-preset','fast','-movflags','+faststart']

// Backpressure limits queued images. FFmpeg can encode while the next batch renders.
export function createEncoder({fps,radio},out){
  const child=spawn('ffmpeg',['-v','error','-xerror','-n','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg',
    '-i','pipe:0',...codec,join(out,radio?'silent.mp4':'partial.mp4')],{stdio:['pipe','ignore','inherit']})
  let failure
  const fail=e=>{failure??=e}
  child.stdin.on('error',fail)
  child.on('error',fail)
  const closed=new Promise(resolve=>child.once('close',code=>{
    if(code!==0)fail(Error('FFmpeg exited with code '+code))
    resolve()
  }))
  return {
    async write(bytes){
      if(failure)throw failure
      await new Promise((resolve,reject)=>child.stdin.write(bytes,e=>e?reject(e):resolve()))
    },
    async finish(){
      child.stdin.end()
      await closed
      if(failure)throw failure
    },
    abort(){if(child.exitCode===null)child.kill()}
  }
}
