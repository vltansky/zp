import {Face,hash} from './masonry.ts'
import {strip} from './fittings.ts'
import {foundation} from './foundation.ts'

// A projecting pair of glazed timber balconies stands next to the inside corner.
// The side lights need independent UVs as the approach is almost tangential.
export function timber(f:Face,x:number,y:number,upper:boolean){
  const tint=upper?0x723f34:0x805035,rail=upper?0x462f2a:0x523829
  const d=upper?1.218:1.16,w=2.744
  f.box(x,y-.17,w+.08,.192,d+.048,d+.084,0x695c52,true)
  f.panel(x,y-.174,w+.081,.196,d+.05,0xb6a18c,f.batches.basement,1.2)
  f.box(x,y,w,.978,d,d+.06,tint,true)
  f.panel(x,y+.022,w,.927,d+.014,upper?0x874337:0xbc8e66,f.batches.steel,1.65,.77)
  for(let i=0;i<29;i++){
    const dx=x+(i-14)*.093
    f.panel(dx,y+.04,.009,.909,d+.018,rail)
    f.panel(dx+.013,y+.07,.012,.833,d+.019,i%4?0x805135:0x523d30)
    const stain=.123+hash(i*25)*.319
    f.patina(dx+.051,y+.962-stain,.093,stain,d+.023,0)
  }
  f.patina(x,y+.014,w,.242,d+.022,1)
  const top=upper?2.899:3.36
  const side=(s: number)=>{
    const px=f.x+f.u*(x+s*w/2),pz=f.z+f.v*(x+s*w/2)
    const lx=px-f.v*d,lz=pz+f.u*d
    return s>0?new Face([lx,lz],[px,pz],f.batches):new Face([px,pz],[lx,lz],f.batches)
  }
  for(const plane of [f,side(-1),side(1)]){
    const front=plane===f,n=front?5:2,mid=front?x:d*.5,span=(front?w:d)/n,depth=front?d:.025
    for(let i=0;i<n;i++){
      const u=mid+(i-(n-1)/2)*span
      plane.pane(u,y+.977,span,top-.98,depth-.021,(i%2?5:8),upper?0xbfa697:0xc9b7a6)
      for(const s of [-1,1])plane.box(u+span*.5*s,y+.943,.055,top-.92,depth+.048,.09,rail,true)
    }
    for(const v of [.927,top-.52,top-.073])plane.box(mid,y+v,n*span,.068,depth+.047,.091,tint,true)
  }
  f.box(x,y+top-.05,w+.17,.072,d+.161,d+.24,0x473c35,true)
}

export function plaster(f:Face,y:number,short:boolean){
  const w=f.length
  foundation(f,y,short)
  // Pass above the high ground-floor lights on the shorter return.
  // The pipe steps down in the last pier before it meets the long wall.
  const lift=short?.512:0
  const elbow=short?w-.487:w
  for(let i=0;i<Math.ceil(w/2.66);i++){
    const u=1.1+2.66*i
    if(u+.31<elbow)f.box(u,y+lift+3.582,.037,.188,.223,.24,0x58443c)
  }
  f.box(elbow/2,y+3.64+lift,elbow,.068,.192,.071,0x87634b)
  if(short){
    f.box(elbow,y+3.64,.068,lift+.068,.192,.071,0x87634b,true)
    f.box((elbow+w)/2,y+3.64,w-elbow,.068,.192,.071,0x87634b)
    for(const h of [0,lift])f.box(elbow,y+3.63+h,.091,.094,.204,.095,0x705748,true)
  }
  for(let k=0;k<3;k++){
    const n=Math.floor(w/.385)
    const z=(j:number)=>y+3.535+lift*Math.min(1,(n-j)*.88)-.069*k-(short?.121:.14)*Math.abs(Math.sin(3.14159*3*j/n))+.012*Math.sin(j*.42+2*k)
    for(let j=0;j<n;j++)strip(f,w*j/n,z(j),w*(j+1)/n,z(j+1),.199+.012*k,.016+.004*k,0x352e29)
  }
  if(short){
    f.box(.106,y+.45,.069,3.234+lift,.166,.068,0x987142,true)
    f.box(.106,y+.29,.122,.282,.205,.173,0x4d4339,true)
  }
}

export function runoff(f:Face,x:number,y:number,w:number,red:boolean){
  const width=w+.212
  f.box(x,y-.118,width,.099,.211,.236,red?0xa44430:0xfff9ed)
  f.box(x,y-.04,width+.038,.03,.232,.247,red?0xbf6850:0xf0eee2)
  f.panel(x,y-.135,width,.023,.174,0x54473d)
  for(const k of [-1,1]){
    for(let j=0;j<11;j++){
      const u=x+k*(w*.362+Math.sin(j*.68)*.017)
      const d=.131+j*.047
      f.panel(u,y-d,.095-j*.007,.052,.023,j%3?0xe9a289:0xecab98,f.batches.paint,6.74,1)
    }
  }
}

// Preserve a strip of reflecting glass between the pale curtains and bars.
// Each fold has its own depth but shares the edge of the adjacent fold.
export function netCurtain(f:Face,x:number,y:number,width:number,h:number,seed:number){
  const cloth=f.batches.steel
  const n=16,gap=.018+hash(seed)*.155,shift=hash(seed+7)-.5
  const pleat=(i:number,t:number)=>{
    const sway=Math.sin(Math.PI*(.07+t*.72))
    const u=x+width*(i/n-.5)*(1-gap*sway*3)+shift*.15*sway
    const fall=.055*hash(seed+5)+.01*hash(i+seed)
    const height=y+fall+(h-fall)*t
    const d=.078+.006*Math.cos(i*1.49+.8*t)+.002*hash(seed+i)
    const shade=(.84+.16*Math.sin(i*1.49+t))*(t<.07?.8:t>.95?.76:1)
    f.vertex(cloth,[u,height,d],0xded4c3,u/.52,height/.52,shade)
  }
  const rows=[0,.041,.049,.058,.63,1]
  for(let i=0;i<n;i++)for(let j=1;j<rows.length;j++){
    pleat(i,rows[j-1]);pleat(i+1,rows[j-1])
    pleat(i+1,rows[j]);pleat(i,rows[j])
    cloth.quad()
  }
}


// Brown double frame immediately left of the dark entry. The other light
// left of the trellis has a pale surround in the same 2019 frame.
export function timberSash(f:Face,x:number,y:number,w:number){
  const c=0x88644b
  for(const s of [-1,1]){
    f.box(x+s*(w/2+.031),y-.041,.091,1.676,.126,.128,c)
    f.box(x+s*(w/2-.046),y,.068,1.567,.116,.048,0x9b7859)
    f.box(x,y+(s>0?1.56:0),w+.142,.078,.132,.136,c)
  }
  f.box(x,y+.014,.069,1.57,.108,.045,c)
  f.box(x,y+1.109,w,.063,.119,.049,c)
  f.box(x,y-.127,w+.257,.129,.243,.251,0x895c49)
  f.box(x,y-.064,w+.263,.026,.251,.207,0xb58469)
}
