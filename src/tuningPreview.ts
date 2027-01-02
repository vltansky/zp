import {bodyOf,rimOf,rimPaint,tintOf} from './tuning.ts'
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
  const shell=new Path2D('M21 93L26 66L88 57L133 24Q182 16 236 24L285 56L330 62L337 95L318 101H33Z')
  c.fill(shell)
  if(bodyOf(code)===3){
    c.save()
    c.clip(shell)
    c.fillStyle='#242a32';c.fill(shell)
    c.strokeStyle='#414954';c.lineWidth=3
    for(let x=0;x<440;x+=7){c.beginPath();c.moveTo(x,16);c.lineTo(x-90,106);c.stroke()}
    c.restore()
  }
  c.fillStyle=['#bed2da','#819ca8','#435963','#121a21'][tintOf(code)]
  c.fill(new Path2D('M103 56L136 30L181 28V56ZM189 28L233 30L272 56H189Z'))
  if(bodyOf(code)===1){
    c.fillStyle='#141519'
    c.fill(new Path2D('M276 58L330 62L337 75L291 73Z'))
  }else if(bodyOf(code)===2){
    c.strokeStyle='#d84b2f';c.lineWidth=3
    c.beginPath();c.moveTo(91,59);c.lineTo(322,69);c.stroke()
    c.strokeStyle='#f1f1ec';c.beginPath();c.moveTo(91,65);c.lineTo(323,75);c.stroke()
  }
  for(const x of [86,274]){
    c.fillStyle='#101116';c.beginPath();c.arc(x,94,27,0,7);c.fill()
    c.strokeStyle=rimOf(code)?'#'+rimPaint[rimOf(code)].toString(16):'#a9afb2'
    c.lineWidth=4;c.beginPath();c.arc(x,94,17,0,7);c.stroke()
    for(let i=0;i<8;i++){
      c.beginPath();c.moveTo(x,94);c.lineTo(x+17*Math.cos(i*Math.PI/4),94+17*Math.sin(i*Math.PI/4));c.stroke()
    }
  }
}
