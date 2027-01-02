import {rimOf,rimPaint,tintOf} from './tuning.ts'
// The hosted lobby owns the model worker and its network assets. Offline
// builds and embedded controls need the compact canvas fallback only.
export const tuningPreview:{load?:()=>Promise<typeof import('./carStage.ts')>}={}

// Phones without an offscreen stage keep a lightweight side view. No second
// WebGL context on iOS, even when the player tries a locked finish.
export function sample(canvas:HTMLCanvasElement,hex:number,code:number){
  const c=canvas.getContext('2d')
  if(!c)return
  c.clearRect(0,0,360,128)
  c.fillStyle='#'+hex.toString(16).padStart(6,'0')
  c.fill(new Path2D('M21 93L26 66L88 57L133 24Q182 16 236 24L285 56L330 62L337 95L318 101H33Z'))
  c.fillStyle=['#bed2da','#819ca8','#435963','#121a21'][tintOf(code)]
  c.fill(new Path2D('M103 56L136 30L181 28V56ZM189 28L233 30L272 56H189Z'))
  for(const x of [86,274]){
    c.fillStyle='#101116';c.beginPath();c.arc(x,94,27,0,7);c.fill()
    c.strokeStyle=rimOf(code)?'#'+rimPaint[rimOf(code)].toString(16):'#a9afb2'
    c.lineWidth=4;c.beginPath();c.arc(x,94,17,0,7);c.stroke()
    for(let i=0;i<8;i++){
      c.beginPath();c.moveTo(x,94);c.lineTo(x+17*Math.cos(i*Math.PI/4),94+17*Math.sin(i*Math.PI/4));c.stroke()
    }
  }
}
