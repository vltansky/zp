import type {Face} from './masonry.ts'
import {shopDoor,type Frontage} from './storefronts.ts'
import {displayGlass} from './shopGlass.ts'

// Two angles from the 31 January report. White frames, red columns, the
// curtains and the two different legends are visible. The return is estimated.
export function laRose(f:Face,shop:Frontage,y:number,index:number,near:boolean){
  const {center:x,width:w}=shop,left=x-w/2,right=x+w/2,door=shopDoor(shop)
  const white=0xebe7da,red=0xa03729,roof=0x403939
  f.box(x,y-.65,w,.94,.42,.46,0x983f29)
  f.box(x,y+.26,w+.08,.075,.5,.52,white)
  displayGlass(f,x,y+.32,w-.08,1.94,index)
  f.poly([left,y+2.19,.75],[right,y+2.19,.75],[right,y+2.91,.12],[left,y+2.91,.12],roof)
  f.box(x,y+2.17,w,.084,.75,.77,roof)
  f.text(shop.name,door,y+2.35,.39,.8,0xf24524,true)
  const breaks=[left+.1,left+2.65,left+5.43,door-.78,door+.78,right-.1]
  for(const u of breaks){
    f.box(u,y+.32,.158,1.89,.485,.23,red)
    if(near)for(const h of [.32,2.06])f.box(u,y+h,.225,.115,.515,.27,red)
  }
  for(let i=1;i<breaks.length;i++){
    const a=breaks[i-1],b=breaks[i],entry=i===4,n=entry?2:Math.max(2,Math.round((b-a)/.66)),step=(b-a)/n
    for(let j=0;j<=n;j++)f.panel(a+j*step,y+.32,.05,1.86,.375,white)
    f.panel((a+b)/2,y+1.95,b-a,.215,.364,white)
    if(!near||entry)continue
    for(let j=0;j<n;j++){
      const u=a+step*(j+.5)
      f.text('ЗА СТЕКЛОМ',u,y+2.002,.099,.38,0x501c1e)
      const cloth=i%2?0xc9aa7b:0x8c1e26
      for(const side of [-1,1]){
        const edge=u+side*step*.38
        f.panel(edge,y+.35,step*.17,1.58,.307,cloth)
        f.panel(edge,y+.35,.019,1.58,.314,i%2?0x957c54:0x561719)
      }
      f.panel(u,y+1.86,step-.04,.086,.32,cloth)
    }
  }
  f.box(door,y-.42,1.62,.62,.79,.76,0x64544d)
  f.box(door,y-.4,1.84,.5,1.09,.43,0x71645f)
  if(!near)return
  for(const s of [-1,1])f.box(door+s*.075,y+.96,.03,.48,.413,.07,0xbbb4a8)
  for(let i=1;i<4;i++)f.panel(x,y+i*.067,w,.009,.429,0xd68e6d)
  for(let i=0;i<47;i++){
    const a=left+.12+i*.246
    f.poly([a,y+2.2,.76],[a+.014,y+2.2,.76],[a+.014,y+2.91,.13],[a,y+2.91,.13],0x635750)
  }
}

// The fire engine hides the door. Keep the existing mapped entrance and
// reproduce the photograph's yellow lettering, side return and white facing.
export function dentalFront(f:Face,shop:Frontage,y:number,index:number,near:boolean){
  const {center:x,width:w}=shop,door=shopDoor(shop),left=x-w/2
  const white=0xdbdad4,dark=0x26302d
  f.box(x,y-.58,w,2.87,.24,.26,white)
  displayGlass(f,x,y+.26,w-.22,1.95,index,undefined,true)
  f.box(x,y+2.21,w,.51,.76,.77,dark)
  f.text(shop.name,x,y+2.29,.34,.78,0xffdc17,true)
  f.box(x+.74,y+.18,w-1.53,.63,.345,.1,white)
  for(const u of [left+.08,door+.67,x+.55,x+w/2-.08])f.box(u,y+.19,.093,2.03,.35,.097,white)
  f.box(door,y-.41,1.64,.61,.86,.81,0x797775)
  if(!near)return
  f.panel(x+.74,y+1.19,w-1.58,.63,.287,0xc0c8be)
  f.box(door+.49,y+.92,.045,.54,.46,.13,0xb8bab4)
  for(let i=0;i<6;i++)f.panel(left+.12+i*.096,y+2.243,.046,.018,.79,0xabb4a6)
  f.box(left+.1,y+.1,.21,2.12,.69,.5,white)
}

// The April photo crops the elevation to one corner. Extend its panel
// module around the block. The other windows and entrance are inferred.
export function industrialBank(f:Face,bottom:number,top:number,grade:number,front:Frontage|undefined,near:boolean){
  const w=f.length,mid=w/2,grey=0xcfd0cf
  f.panel(mid,bottom,w,top-bottom,0,grey)
  f.box(mid,top-.21,w,.21,.17,.23,0x949797)
  f.panel(mid,bottom,w,Math.max(.1,grade+.34-bottom),.09,0x6b6760)
  const n=Math.round(w/1.34),pitch=w/n
  for(let i=1;i<n;i++)f.panel(i*pitch,grade+.34,.019,top-grade-.55,.019,0x838988)
  for(let h=grade+1.44;h<top-.2;h+=1.1)f.panel(mid,h,w,.026,.02,0x838988)
  for(let i=3;i<n-2;i+=2){
    const x=(i+.5)*pitch
    for(let h=top-2.8;h>grade+.6;h-=3.3){
      if(h<grade+3&&front&&Math.abs(x-front.center)<front.width/2+1.35)continue
      f.panel(x,h,1.42,1.71,.05,0x37454d)
      f.pane(x,h+.06,1.29,1.56,.068,5,0x859daa)
      f.panel(x,h+1.16,1.39,.06,.09,0x354146)
      if(near)f.box(x,h-.066,1.5,.076,.21,.22,0x909592)
    }
  }
  for(const x of [pitch,w-pitch]){
    const h=top-1.66
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10,b=(i+1)*Math.PI/10
      f.poly([x,h,.06],[x+.76*Math.cos(a),h+.76*Math.sin(a),.06],
        [x+.76*Math.cos(b),h+.76*Math.sin(b),.06],[x,h,.06],0x51646a)
    }
  }
  if(front){
    f.box(front.center,grade+3.06,front.width+.6,.19,1.34,1.37,0x738080)
    for(const s of [-1,1])f.box(front.center+s*(front.width/2+.14),grade,.19,3.07,1.13,.19,0x999fa1)
  }
}
