// Painted once per unique archived design, before the canvas is uploaded.
type Ink=CanvasRenderingContext2D
export function wash(g:Ink,y:number,end:number,...tones:string[]){
  const fill=g.createLinearGradient(0,y,0,end)
  tones.forEach((tone,i)=>fill?.addColorStop(i/(tones.length-1),tone))
  return fill
}

export function finishPrint(g:Ink,w:number,h:number,surface:'banner'|'panel'|'glass'|'sheet'){
  const cloth=surface==='banner'
  g.save()
  g.fillStyle=surface==='glass'
    ?wash(g,0,h,'#11150f85','#d8e9ff27','#ccdcf915','#513d260d','#2218134f')
    :wash(g,0,h,'#29252050','#fff7da0a','#ffffff09','#35302528')
  g.fillRect(0,0,w,h)
  if(surface==='glass'){
    const sky=g.createLinearGradient(0,0,w,h*.67)
    for(const [i,a] of [0,.01,.03,.13,.015,0,.02,.07,0].entries())sky?.addColorStop(i/8,'rgba(223,241,255,'+a+')')
    g.fillStyle=sky;g.fillRect(0,0,w,h)
  }
  // Diagonal creases fan out from the tensioned edges in 20, 92 and 114.
  if(cloth){
    for(const dir of [1,-1]){
      g.save()
      if(dir<0){g.translate(w,0);g.scale(-1,1)}
      for(let i=0;i<12;i++){
        const x=i*i*.86,dx=9+i%3*7
        const fold=g.createLinearGradient(x,0,x+dx,dx*.45)
        fold?.addColorStop(0,'#181d2a00')
        fold?.addColorStop(.37,'#16162535')
        fold?.addColorStop(.56,'#fffede53')
        fold?.addColorStop(1,'#fffede00')
        g.fillStyle=fold;g.fillRect(0,0,x+dx,h)
      }
      g.restore()
    }
    for(const y of [3,h-(h===72?12:4)]){
      g.fillStyle='#30251361';g.fillRect(0,y,w,1)
      g.fillStyle='#fffdd949';g.fillRect(0,y+1,w,1)
      for(let i=0;i<=16;i++){
        const x=5+i*(w-10)/16
        g.fillStyle='#443d35';g.fillRect(x-1,y-1,3,3)
        g.fillStyle='#fff4dc';g.fillRect(x-1,y-1,2,1)
      }
    }
  }else{
    const rim=surface==='glass'?5:2
    g.strokeStyle='#16182399';g.lineWidth=2*rim;g.strokeRect(0,0,w,h)
    g.strokeStyle='#fff3d964';g.lineWidth=1;g.strokeRect(rim,rim,w-rim*2,h-rim*2)
  }
  g.restore()
}
