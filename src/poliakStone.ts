import type {Face,Vertex} from './masonry.ts'
import {strip} from './fittings.ts'

export type Lod=0|1|2
export const plaster=0xe9dcc8,light=0xf4e7d1,stone=0xb7a38e,shade=0x76665c,rail=0x453e3b

// Keep the relief in the existing masonry batches. These rings, brackets and
// mullions share the wall's light rather than a separate ornament texture.
export function ring(f:Face,x:number,y:number,r:number,d:number,w:number,tint:number,arc=Math.PI*2,count=12){
  for(let i=0;i<count;i++){
    const a=arc*i/count,b=arc*(i+1)/count
    strip(f,x+r*Math.cos(a),y+r*Math.sin(a),x+r*Math.cos(b),y+r*Math.sin(b),d,w,tint)
  }
}

export function medal(f:Face,x:number,y:number,r:number,d:number,lod:Lod){
  ring(f,x,y-.018,r,d,r*.28,stone)
  ring(f,x,y,r*.86,d+.011,r*.22,light)
  if(lod)return
  for(let i=0;i<8;i++){
    const t=Math.PI*.25*i
    strip(f,x,y,x+.56*r*Math.cos(t),y+.56*r*Math.sin(t),d+.021,r*.18,plaster)
  }
  ring(f,x,y,r*.14,d+.033,r*.3,stone,Math.PI*2,6)
}

export function cornice(f:Face,y:number,lod:Lod,teeth:boolean){
  const m=f.length*.5
  f.box(m,y-.17,f.length+.56,.22,.324,.374,stone)
  f.box(m,y+.04,f.length+1.05,.147,.53,.61,light)
  f.box(m,y+.182,f.length+1.26,.089,.64,.71,stone)
  if(lod===2)return
  f.box(m,y-.255,f.length+.36,.092,.213,.25,light)
  f.box(m,y+.258,f.length+1.36,.048,.69,.72,0x817266)
  if(!teeth)return
  f.panel(m,y-.138,f.length,.176,.334,shade)
  const count=Math.round(f.length/.31),step=f.length/count
  for(let i=0;i<count;i++){
    const x=(i+.5)*step
    if(lod===0)f.box(x,y-.134,step*.53,.18,.486,.173,plaster)
    else f.panel(x,y-.134,step*.53,.18,.45,plaster)
  }
}

// Double-height piers at the upper floors have a small lower pedestal
// and a flared capital. The return keeps their sides visible at street level.
export function order(f:Face,x:number,y:number,h:number,w:number,lod:Lod,carved:boolean,d=.25){
  f.box(x,y,w,h,d,d+.038,plaster)
  if(lod===2)return
  const t=y+h
  f.box(x,y,w+.116,1.36,d+.05,d+.08,0xd5c7b1)
  f.box(x,y+1.31,w+.18,.105,d+.109,d+.144,light)
  f.box(x,t-.46,w+.09,.145,d+.076,d+.127,stone)
  f.box(x,t-.19,w+.22,.18,d+.137,d+.17,light)
  f.box(x,t-.055,w+.35,.102,d+.171,d+.206,plaster)
  if(!carved||lod)return
  for(const s of [-1,1]){
    f.panel(x+s*(w*.5-.03),y+1.42,.029,h-1.85,d+.007,stone)
    const center=x+s*w*.46
    f.panel(center,t-.39,.262,.24,d+.101,stone)
    ring(f,center,t-.285,.112,d+.119,.049,light,Math.PI*2,9)
    strip(f,x+s*.041,t-.445,center,t-.245,d+.126,.066,light)
  }
  strip(f,x,t-.47,x,t-.164,d+.121,.088,light)
}

export function opening(f:Face,x:number,y:number,w:number,h:number,seed:number,lod:Lod,head=false,depth=.083){
  const timber=seed%4===0?0x655043:seed%7===1?0x907863:0xd8d4c8
  f.panel(x,y-.072,w+.18,h+.173,depth-.019,seed%3?0x73675e:0x68584b)
  f.roomWindow(x,y,w,h,depth,seed%12,seed%4?0xeae6d9:0xc7bcb1)
  if(lod===2)return
  f.box(x,y-.106,w+.254,.098,depth+.163,.188,plaster)
  if(head)f.box(x,y+h+.068,w+.269,.096,depth+.143,.198,plaster)
  if(lod)return
  const cap=h>.96?h*.76:h
  if(seed%4!==2)f.panel(x,y+cap,w,.044,depth+.022,timber)
  for(const s of [-1,1]){
    f.panel(x+s*(w*.5-.022),y,.043,h,depth+.015,timber)
    if(w>1.63)f.panel(x+s*w*.17,y,.042,cap,depth+.021,timber)
    if(head)f.box(x+s*(w*.5+.091),y-.012,.101,h+.172,depth+.087,.148,plaster)
  }
  if(w<=1.63)f.panel(x,y,.05,cap,depth+.017,timber)
  if(seed%3!==0)f.patina(x,y-.55,w+.05,.414,.036,seed%4)
}

function brackets(f:Face,x:number,y:number,w:number,lod:Lod){
  if(lod===2)return
  for(const s of [-1,1]){
    const u=x+s*w*.314
    f.box(u,y-.334,.294,.173,.89,.944,stone)
    f.box(u,y-.533,.211,.218,.446,.511,plaster)
    if(lod===0){
      for(const side of [-1,1]){
        const sideX=u+.105*side
        const p=(d:number,h:number):Vertex=>[sideX,y+h,d]
        const a=p(.13,-.761),b=p(.832,-.323),c=p(.13,-.323)
        if(side>0)f.poly(a,c,b,b,stone)
        else f.poly(a,b,c,c,plaster)
      }
      f.poly([u-.105,y-.761,.13],[u+.105,y-.761,.13],[u+.105,y-.323,.832],[u-.105,y-.323,.832],stone,.72)
    }
  }
}

export type Balcony='open'|'brown'|'white'|'green'|'splayed'|'panoramic'
export function railing(f:Face,x:number,y:number,w:number,d:number,h:number,lod:Lod){
  // At middle distance merge adjacent pickets, preserving their total
  // painted width instead of sampling a dense comb below pixel pitch.
  const fine=Math.round(w/.166),count=lod===0?fine:Math.ceil(fine/2)
  const gauge=.034*(fine+1)/(count+1)
  for(const a of [.08,.89,1])f.panel(x,y+h*a,w,.043,d,rail)
  for(let i=0;i<=count;i++)f.panel(x+w*(i/count-.5),y,gauge,h,d+.009,rail)
  if(lod===0)for(let i=0;i<count;i+=2){
    const at=x+w*((i+.5)/count-.5)
    strip(f,at-.067,y+h*.53,at+.068,y+h*.78,d+.019,.027,rail)
    strip(f,at-.067,y+h*.53,at+.068,y+h*.27,d+.019,.027,rail)
  }
}

export function balcony(f:Face,x:number,y:number,w:number,style:Balcony,lod:Lod){
  f.box(x,y-.176,w+.146,.176,1.095,1.152,0xb8ab9b)
  brackets(f,x,y,w,lod)
  if(style==='open'){
    railing(f,x,y,w,1.052,1,lod)
    if(lod===2)return
    for(const s of [-1,1]){
      const u=x+s*w/2
      f.box(u,y+.99,.055,.056,1.09,1.071,rail)
      for(let j=0;j<6;j++)f.box(u,y,.038,1.01,1.049-j*.17,.039,rail)
    }
    return
  }
  const wide=style==='splayed',metal=style==='panoramic'
  const tint=wide?0x928577:style==='brown'?0x754f39:style==='green'?0x55665f:0xe9e4d8
  const glass=wide||metal?0xa5aba9:style==='brown'?0x939994:0xc9cbc5
  const a=wide?w*.47:w*.5,b=wide?w*.58:w*.5,d=wide?1.247:1.046
  const sill=metal?.09:.918
  f.poly([x-a,y,1.034],[x+a,y,1.034],[x+b,y+sill,d],[x-b,y+sill,d],tint)
  f.box(x,y+sill-.038,b*2+.067,.114,d+.04,d+.07,0x63574e)
  f.pane(x,y+sill,2*b,2.721-sill,d,metal?2:7,glass)
  f.box(x,y+2.709,b*2+.197,.127,d+.122,d+.196,0x614d44)
  for(const s of [-1,1]){
    const l=x+s*a,r=x+s*b
    const wall=(a:Vertex,b:Vertex,c:Vertex,e:Vertex,col:number)=>s>0?f.poly(a,b,c,e,col,.82):f.poly(b,a,e,c,col,.82)
    wall([l,y,1.034],[l,y,0],[r,y+sill,0],[r,y+sill,d],tint)
    // The return is a sash like the front, not a painted sheet.
    const glazed:Vertex[]=[[r,y+sill,d],[r,y+sill,0],[r,y+2.74,0],[r,y+2.74,d]]
    const [p0,p1,p2,p3]=s>0?glazed:[glazed[1],glazed[0],glazed[3],glazed[2]]
    const pane=f.batches.glass,u=(metal?2:3)/4,v=1-(metal?1:2)/4
    f.vertex(pane,p0,glass,u+.0025,v+.0025,.82);f.vertex(pane,p1,glass,u+.2475,v+.0025,.82)
    f.vertex(pane,p2,glass,u+.2475,v+.2475,.82);f.vertex(pane,p3,glass,u+.0025,v+.2475,.82)
    pane.quad()
    pane.rooms?.balcony(pane.positions.length/3,0,0)
    f.panel(r,y+sill,.075,2.75-sill,d+.025,tint)
  }
  if(lod===2)return
  for(let i=-1;i<2;i++)f.panel(x+i*b*.5,y+sill,.066,2.716-sill,d+.012,tint)
  if(metal)f.panel(x,y+.845,w,.065,d+.018,tint)
  if(lod===0&&!metal)for(let i=-5;i<=5;i++){
    const u=i/6
    f.poly([x+u*a,y,1.045],[x+u*a+.016,y,1.045],[x+u*b+.016,y+sill,d+.011],[x+u*b,y+sill,d+.011],shade)
  }
}
