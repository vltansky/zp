import {roundSection} from './roundSection.ts'
import {leaf,leafyArch} from './climbers.ts'
import {strip} from './fittings.ts'
import {type Face,hash,type Vertex} from './masonry.ts'

// The outer five wickets share uprights with the lower rail. The inner loops
// start on the same rods and meet a small ring below each pointed crown.
function grille(f:Face,x:number,y:number){
  const pitch=.592,rail=0xf8fcff,d=.27,foot=.649,shoulder=1.959
  for(let i=0;i<=15;i++){
    const u=x+(i-7.5)*pitch/3,main=i%3===0
    f.box(u,y+foot,main?.032:.019,1.353,d,.025,rail,true)
    if(i%3===1)for(let j=0;j<5;j++){
      f.box(u+pitch/6,y+.747+j*.246,pitch/3,.012,d-.002,.017,0xeff8ff)
    }
  }
  for(const h of [foot,.702,shoulder-.056,shoulder])f.box(x,y+h,3.025,.032,d+.011,.047,rail,true)
  for(let i=-2;i<=2;i++){
    const mid=x+i*pitch
    const ring=Array.from({length:17},(_,j):Vertex=>[mid+.041*Math.cos(j*Math.PI/8),y+2.358+.041*Math.sin(j*Math.PI/8),.292])
    roundSection(f,ring,.008,rail,5)
    for(const s of [-1,1]){
      const arc=Array.from({length:11},(_,j):Vertex=>{
        const t=j/10
        return [mid+s*pitch*.5*(1-t*t),y+shoulder+.627*t-.14*t*t,d-.005]
      })
      roundSection(f,arc,.009,rail,5)
      const inner=Array.from({length:10},(_,j):Vertex=>[mid+s*pitch/6*Math.cos(j*Math.PI/18),
        y+2.144+.178*Math.sin(j*Math.PI/18),d+.013])
      roundSection(f,[[mid+s*pitch/6,y+shoulder,d-.005],...inner],.008,rail,5)
      const scroll=Array.from({length:13},(_,k):Vertex=>{
        const angle=k*.439,r=.064-.0047*k
        return [mid+s*(.168-r*Math.cos(angle)),y+2.093+r*Math.sin(angle),d+.008]
      })
      roundSection(f,scroll,.007,rail,4,.005)
    }
    roundSection(f,[[mid,y+2.391,.292],[mid,y+2.444,d-.005]],.009,rail,5)
  }
}

function parapet(f:Face,x:number,y:number){
  const bottom=y-.134,top=y+.61
  f.panel(x,bottom,3,top-bottom,.16,0xf9fdff)
  f.box(x,bottom-.078,3.164,.092,.326,.334,0xf2f4ef)
  f.box(x,top,3.079,.052,.29,.287,0xf8fafa)
  // The facets converge on a raised point. Keep the feet in front of the
  // moulding so the diamonds read obliquely as well as from the lane.
  for(let i=-5;i<=5;i++){
    const u=x+i*.268,l=u-.134,r=u+.134,m=(bottom+top)*.5
    const peak:Vertex=[u,m,.344],a:Vertex=[l,m,.191],b:Vertex=[u,bottom+.091,.251]
    const c:Vertex=[r,m,.191],e:Vertex=[u,top-.097,.251]
    const facets=[a,b,c,e]
    for(let j=0;j<4;j++)f.poly(facets[j],facets[(j+1)%4],peak,peak,0xf7feff,[1.59,1.08,1.34,1.71][j])
    f.poly([l,bottom,.171],[u,bottom,.258],b,a,0xe0eaf3,1.12)
    f.poly([u,bottom,.258],[r,bottom,.171],c,b,0xeef6ff,1.22)
    f.poly(a,e,[u,top,.258],[l,top,.171],0xf7fcff)
    f.poly(e,c,[r,top,.171],[u,top,.258],0xdde7f1)
    for(const h of [bottom,top-.079])f.box(u,h,.127,.08,.266,.103,0xeaf2fb)
  }
}

function sash(f:Face,x:number,y:number){
  // Map the sky portion of each atlas light to the recess. The tree line
  // would sit halfway up these short panes if the entire tile were used.
  const buf=f.batches.glass
  const span=.575
  for(let i=0;i<5;i++){
    const cell=i===0?11:2,tint=i===0?0xe1f7ff:i===3?0x9fbddf:0xb7d2ff
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
      const tx=(cell%4+.127+u*.296)/4,ty=1-((cell>>2)+.327-v*.234)/4
      f.vertex(buf,[x+(i-2.5+u)*span,y+.629+v*1.936,.055],tint,tx,ty,v?1.21:1.14)
    }
    buf.quad()
    f.box(x+span*(i-2.5),y+.673,.051,1.892,.117,.067,0xeaf1f3)
  }
  f.box(x+span*2.5,y+.673,.051,1.892,.117,.067,0xeaf1f3)
  f.box(x,y+2.555,2.92,.061,.115,.083,0xc5c9bb)
}


// The July silhouette breaks above the ironwork. Younger tips hang singly
// below the dense growth, leaving the reflected window visible between them.
function trailingShoots(f:Face,x:number,y:number){
  const tones=[0x8aab64,0x748f4a,0x587e41,0x637f52,0x9eaa58,0x708b5a]
  for(let i=0;i<21;i++){
    const u=x-1.29+i*.128,drop=.29+hash(i+858)*.547
    const at=(j:number):Vertex=>{
      const t=j/9
      return [u+t*.133*Math.cos(i)+.061*Math.sin(5*t+i),y+3.095-drop*t,
        .477+.084*Math.sin(t*3+i)+.074*t]
    }
    roundSection(f,Array.from({length:10},(_,k)=>at(k)),.008,0x4c502a,4,.003)
    for(let j=1;j<=9;j++){
      const [a,b,d]=at(j),sign=(j+i)%2?1:-1
      const size=.067+hash(i*391+j)*.083
      leaf(f,[a+sign*size*.244,b,d],size,size*1.16,sign*(.46+hash(j*56+i)*.88),
        hash(i*11+j)*1.76-.93,tones[(j+i)%tones.length],hash(i+j)*.74-.21)
    }
  }
}

function stem(f:Face,x:number,y:number){
  const curve=(h:number)=>x+1.18+.25*Math.cos((h+1.2)*1.35)-.048*h
  const cane=Array.from({length:41},(_,k):Vertex=>{
    const h=k*.115-1.22
    return [curve(h),y+h,.434+.012*Math.sin(k*.41)]
  })
  roundSection(f,cane,.026,0x473924,7,.013)
  // Lateral shoots spring from the woody stem at the edge of the grille.
  for(let k=0;k<21;k++){
    const h=(k+hash(k+521))*.16-.76,u=curve(h),v=y+h
    const dx=(hash(k+6)-.67)*.69,dy=.14+hash(k+182)*.27
    strip(f,u,v,u+dx,v+dy,.436,.014,0x58613c)
    for(let n=1;n<=5;n++){
      const s=n%2?1:-1,l=.071+hash(k*17+n)*.058
      leaf(f,[u+dx*n/5+.031*s,v+dy*n/5,.463],l,l*1.42,s*(.52+hash(k+n)*.88),hash(k+n*51)-.5,0x56714b,.31)
    }
  }
}

export function laneArch(f:Face,x:number,y:number){
  const r=1.53, top=y+4.62
  f.panel(x,y,2*r,4.63,.045,0x30362e)
  sash(f,x,y)
  f.pane(x,y+3.03,2.56,1.48,.055,3)
  for(let j=0;j<28;j++) {
    const a=Math.PI*j/28,b=Math.PI*(j+1)/28
    const point=(angle:number,radius:number,d:number):Vertex=>[x+radius*Math.cos(angle),top+radius*Math.sin(angle),d]
    const batch=f.batches.plain
    // This spans both sides of the wall-atlas depth cutoff. Use a
    // continuous gradient instead of interpolating into other charts.
    for(const [angle,rad,d,shade] of [[a,r-.154,.046,.58],[a,r,.24,1],[b,r,.24,1],[b,r-.154,.046,.58]]){
      f.vertex(batch,point(angle,rad,d),0x9dafa4,angle*.83,d*1.2,shade)
    }
    batch.quad()
    // The recess behind the vine receives less daylight at the springing.
    const root:Vertex=[x,top,.044]
    for(const [p,light] of [[root,.19],[point(a,r-.154,.046),.47+.26*Math.sin(a)],
      [point(b,r-.154,.046),.47+.26*Math.sin(b)],[root,.19]] as const){
      f.vertex(batch,p,0x50685b,0,0,light)
    }
    batch.quad()
    f.poly(point(a,r,.24),point(a,r+.038,.24),point(b,r+.038,.24),point(b,r,.24),0xb08b70)
    f.poly(point(a,r+.038,.24),point(a,r+.055,.002),point(b,r+.055,.002),point(b,r+.038,.24),0xad896e)
  }
  for(const sign of [-1,1]){
    const u=x+sign*(r+.03)
    f.box(u,y,.084,4.66,.23,.26,0xcb9679)
    f.box(u,top-.119,.33,.118,.297,.32,0xd6a785)
    f.box(u,top-.179,.285,.059,.268,.275,0xb18061)
    f.box(u,top-.012,.35,.044,.328,.34,0xe2b697)
  }
  parapet(f,x,y)
  grille(f,x,y)
  f.box(x,y+2.93,3.06,.16,.27,.27,0x555744)
  for(let j=0;j<2;j++)strip(f,x+1.05,y+2.44+j*.048,x+2.07,y+2.43+j*.052,.39,.023,0x4a3525)
  // The shoot climbs over the support and spreads behind the leaf mass.
  // Stagger the branches in depth so the side view does not reveal a slab.
  for(let j=0;j<7;j++){
    let u=x+1.06,v=y+2.62
    for(let i=1;i<=8;i++){
      const t=i/8
      const a=x+1.06-t*(.48+j*.34),b=y+2.62+Math.sqrt(t)*(.22+hash(j+414)*1.37)+.035*Math.sin(i+j)
      strip(f,u,v,a,b,.39+j*.007,.028-.015*t,0x534534)
      u=a;v=b
    }
  }
  for(let i=0;i<19;i++){
    const u=x-.52+hash(660+i)*.884,v=y+3.82+hash(840+i)*.34
    const b=f.batches.ivy
    const size=.096+hash(i+87)*.185
    for(const [dx,dy] of [[0,0],[1,0],[1,1],[0,1]])f.vertex(b,[u+size*(2*dx-1),v+size*(2*dy-1),.389+dx*.092],0xadedb4,dx,dy)
    b.quad()
  }
  leafyArch(f,x,y)
  trailingShoots(f,x,y)
  stem(f,x,y)
}
