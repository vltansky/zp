import * as T from 'three'

// Four birds of the city, modelled in metres and facing +X with their feet at
// zero. Each vertex is stored in three postures: gliding, standing with the
// wings closed, and head down at a crumb. The shader in birds.ts mixes them,
// so one draw call holds walking, taking off and flying birds together.
// Sizes follow the usual field-guide lengths and wingspans.
export type Species='pigeon'|'crow'|'gull'|'swift'
type Ring=[x:number,y:number,tall:number,wide:number,tilt:number]
type Span=[s:number,lead:number,trail:number]
type Coat={beak:number;head:number;neck:number;breast:number;belly:number;rump:number;tail:number;wing:number;tip:number;leg:number;eye:number}
type Shape={scale:number;beak:number;span:number;wing:readonly Span[];elbow:number;tail:[length:number,closed:number,open:number]
  // How dark the two bars across a rock dove's wing are.
  bars:number;coat:Coat}

export const shapes:Record<Species,Shape>={
  pigeon:{scale:1,beak:1,span:.3,elbow:.12,tail:[.115,.024,.075],bars:1,
    wing:[[0,.05,-.062],[.2,.072,-.074],[.4,.084,-.072],[.6,.06,-.076],[.8,.012,-.068],[.93,-.034,-.07],[1,-.066,-.078]],
    coat:{beak:0x2c2a2b,head:0x4d5563,neck:0x35594f,breast:0x67596d,belly:0x8d9299,rump:0xa9acb0,tail:0x4b515b,wing:0x999da3,tip:0x4b4e54,leg:0xa8473f,eye:0xb4581c}},
  crow:{scale:1.42,beak:1.55,span:.33,elbow:.13,tail:[.12,.022,.07],bars:0,
    wing:[[0,.05,-.07],[.2,.074,-.084],[.42,.086,-.08],[.62,.07,-.088],[.8,.034,-.086],[.92,-.01,-.088],[1,-.05,-.09]],
    coat:{beak:0x121214,head:0x15161a,neck:0x17181c,breast:0x807e7a,belly:0x85837f,rump:0x85837f,tail:0x141519,wing:0x16171b,tip:0x101114,leg:0x18181a,eye:0x050505}},
  gull:{scale:1.12,beak:1.25,span:.43,elbow:.18,tail:[.1,.026,.07],bars:0,
    wing:[[0,.046,-.05],[.2,.066,-.052],[.42,.084,-.034],[.6,.056,-.038],[.78,.012,-.044],[.92,-.036,-.06],[1,-.074,-.08]],
    coat:{beak:0x6d211c,head:0x3b2a22,neck:0xe9e8e4,breast:0xefeeea,belly:0xefeeea,rump:0xefeeea,tail:0xeceae6,wing:0xb4bbc2,tip:0x26272b,leg:0x8a2b25,eye:0x0a0a0a}},
  swift:{scale:.5,beak:.35,span:.4,elbow:.09,tail:[.12,.018,.03],bars:0,
    wing:[[0,.05,-.04],[.25,.07,-.012],[.5,.045,-.03],[.75,-.03,-.075],[.9,-.095,-.12],[1,-.15,-.156]],
    coat:{beak:0x15120f,head:0x2c251f,neck:0x2c251f,breast:0x2a231e,belly:0x2a231e,rump:0x261f1a,tail:0x221c18,wing:0x231d19,tip:0x17130f,leg:0x17130f,eye:0x050505}}
}

// Rump to beak. `tilt` is the way the ring faces, in radians above level.
type Part='rump'|'belly'|'breast'|'neck'|'head'|'beak'
const parts:Part[]=['rump','rump','belly','belly','breast','breast','neck','neck','head','head','head','beak','beak']
const thick:[number,number][]=[[.014,.024],[.028,.038],[.044,.05],[.052,.056],[.05,.053],[.041,.043],[.028,.029],[.0225,.022],[.0215,.0205],[.021,.0195],[.014,.0125],[.0062,.0062],[.0012,.0012]]
const gliding:Ring[]=([[-.105,.108],[-.07,.105],[-.03,.1],[.015,.097],[.055,.1],[.085,.107],[.108,.116],[.124,.122],[.137,.1255],[.15,.126],[.163,.123],[.17,.1205],[.19,.118]] as const)
  .map(([x,y],i)=>[x,y,...thick[i],0])
const standing:Ring[]=([[-.102,.082,.12],[-.07,.091,.22],[-.032,.104,.34],[.01,.12,.52],[.037,.142,.8],[.052,.165,1.1],[.06,.187,1.25],[.066,.204,.9],[.075,.214,.35],[.088,.216,.05],[.1,.2135,-.08],[.107,.211,-.1],[.127,.2065,-.14]] as const)
  .map(([x,y,tilt],i)=>[x,y,...thick[i],tilt])
const hip=.085,shoulder:[number,number]=[.045,.112]

// Lean the body forward over the legs, then bend the neck to the pavement.
const lean=.74,nod=1.02,bend:[number,number]=[.045,.15]
function turn([x,y]:readonly [number,number],[cx,cy]:readonly [number,number],a:number):[number,number]{
  const c=Math.cos(a),s=Math.sin(a),dx=x-cx,dy=y-cy
  return [cx+dx*c+dy*s,cy-dx*s+dy*c]
}
const necks=[0,0,0,0,.12,.4,.72,.92,1,1,1,1,1]
function down(p:readonly [number,number],neck:number){return turn(turn(p,bend,nod*neck),[0,hip],lean)}

type Vertex={glide:number[];stand:number[];peck:number[];color:number[];rig:number[];arm:number[]}
export type BirdDetail='near'|'far'
export function birdShape(species:Species,detail:BirdDetail='near'){
  const {scale,beak,span,wing,elbow,tail,bars,coat}=shapes[species],near=detail==='near'
  const vertices:Vertex[]=[],index:number[]=[],paint=new T.Color()
  // rig: neck share, leg side, wing bars (-1 on legs and eyes, which keep
  // their colour on a white bird), place across the wing. arm: signed
  // length of the inner and the outer wing out to this vertex.
  const add=(glide:number[],stand:number[],peck:number[],tone:number,rig=[0,0,0,0],arm=[0,0])=>
    vertices.push({glide,stand,peck,color:paint.set(tone).toArray(),rig,arm})-1
  // `swap` for mirrored parts, so that every outer face winds the same way.
  const face=(a:number,b:number,c:number,swap=false)=>{swap?index.push(a,c,b):index.push(a,b,c)}

  const rings=near?thick.map((_,i)=>i):[0,2,3,5,7,9,12],sides=near?10:5
  const around=(rows:readonly Ring[],i:number,a:number,grow=1)=>{
    const [x,y,tall,wide,tilt]=rows[i],up=Math.sin(a)*tall*grow
    return [x-Math.sin(tilt)*up,y+Math.cos(tilt)*up,Math.cos(a)*wide*grow]
  }
  const stretch=(rows:readonly Ring[]):Ring[]=>rows.map((r,i)=>{
    if(parts[i]!=='beak')return r
    const from=rows[10],k=i===12?beak:1
    return [from[0]+(r[0]-from[0])*k,from[1]+(r[1]-from[1])*k,r[2]*(beak>1.4?1.3:1),r[3],r[4]]
  })
  const glideRings=stretch(gliding),standRings=stretch(standing)
  const body=(i:number,a:number,tone:number,grow=1)=>{
    const g=around(glideRings,i,a,grow),s=around(standRings,i,a,grow)
    const [px,py]=down([s[0],s[1]],necks[i])
    return add(g,s,[px,py,s[2]],tone,[necks[i],0,0,0])
  }
  const loops=rings.map(i=>Array.from({length:sides},(_,k)=>body(i,k/sides*2*Math.PI,coat[parts[i]])))
  for(let r=1;r<loops.length;r++)for(let k=0;k<sides;k++){
    const n=(k+1)%sides,[a,b,c,d]=[loops[r-1][k],loops[r-1][n],loops[r][n],loops[r][k]]
    face(a,c,b);face(a,d,c)
  }
  if(near)for(const side of [0,Math.PI]){
    // The eye: a small raised diamond on either cheek.
    const swap=side>0,at=(da:number,di:number)=>{
      const i=9,p=(rows:readonly Ring[])=>{const q=around(rows,i,side+da,1.05);q[0]+=di;return q}
      const g=p(glideRings),s=p(standRings),[px,py]=down([s[0],s[1]],1)
      return add(g,s,[px,py,s[2]],coat.eye,[1,0,-1,0])
    }
    const [l,t,r,b]=[at(.15,-.0036),at(swap?-.2:.36,0),at(.15,.0036),at(swap?.3:-.1,0)]
    face(l,b,r,swap);face(l,r,t,swap)
  }

  // Wings are single sheets. Closed, a wing lies along the flank: the wrist
  // stays by the shoulder and the hand points back past the rump.
  const spans=near?wing:wing.filter((_,i)=>i%2===0),chords=near?[0,.34,.68,1]:[0,1]
  const flank=(s:number,c:number):[number,number,number]=>{
    const along=s**.9*2.8,rows=standRings
    // From the breast ring back to the rump, then straight on over the tail.
    const u=Math.min(3.999,Math.max(0,4.35-along*1.75)),i=Math.floor(u),f=u-i
    const mix=(k:number)=>rows[i][k]*(1-f)+rows[Math.min(12,i+1)][k]*f
    const past=Math.max(0,along*1.75-4.35),angle=(-.42+c*1.45)*(1-.55*s)+.5*s,grow=1.1-.02*s
    const up=Math.sin(angle)*mix(2)*grow
    return [mix(0)-Math.sin(mix(4))*up-past*.135-(1-c)*.004,mix(1)+Math.cos(mix(4))*up-past*.03,Math.max(.006,Math.cos(angle)*mix(3)*grow+.003-past*.16)]
  }
  for(const side of [1,-1]){
    const grid=spans.map(([s,lead,trail])=>chords.map(c=>{
      const out=s*span,inner=Math.min(out,elbow),x=lead+(trail-lead)*c
      const y=shoulder[1]+.012*Math.sin(c*Math.PI)*(1-s*.6)
      const [fx,fy,fz]=flank(s,c),[px,py]=down([fx,fy],0)
      const tone=s>.7?coat.tip:coat.wing,rig=[0,0,bars*(1-Math.max(0,s-.55)*2.2),c]
      return add([x,y,side*(.03+out)],[fx,fy,side*fz],[px,py,side*fz],tone,rig,[side*inner,side*(out-inner)])
    }))
    for(let r=1;r<grid.length;r++)for(let k=1;k<chords.length;k++){
      const [a,b,c,d]=[grid[r-1][k-1],grid[r-1][k],grid[r][k],grid[r][k-1]]
      face(a,c,b,side<0);face(a,d,c,side<0)
    }
  }

  const [length,shut,fan]=tail,strips=near?4:2
  const blade=(u:number,end:boolean)=>{
    const gx=end?-.1-length*(1-.12*u*u):-.08,gz=u*(end?fan:.027),sx=end?-.095-length:-.075,sz=u*(end?shut:.025)
    const drop=(sx+.09)*.24,stand:[number,number]=[sx,.09+drop-u*u*.007]
    const [px,py]=down(stand,0)
    return add([gx,.112-Math.abs(u)*.003,gz],[...stand,sz],[px,py,sz],end?coat.tail:coat.rump)
  }
  const roots=Array.from({length:strips+1},(_,i)=>blade(i/strips*2-1,false)),ends=roots.map((_,i)=>blade(i/strips*2-1,true))
  for(let i=0;i<strips;i++){face(roots[i],roots[i+1],ends[i+1]);face(roots[i],ends[i+1],ends[i])}

  if(near&&species!=='swift')for(const side of [1,-1]){
    // Legs fold away under the belly in flight.
    const z=side*.022,tucked=[-.03,.07,z*.6]
    const leg=(x:number,y:number,dz:number)=>add(tucked,[x,y,z+dz],[x,y,z+dz],coat.leg,[0,side,-1,0])
    const top=[leg(-.004,hip-.002,-.0045),leg(.008,hip-.002,0),leg(-.004,hip-.002,.0045)]
    const foot=[leg(.002,.004,-.0026),leg(.008,.004,0),leg(.002,.004,.0026)]
    for(let i=0;i<3;i++){const n=(i+1)%3;face(top[i],foot[n],foot[i]);face(top[i],top[n],foot[n])}
    const heel=leg(.002,.003,0)
    for(const [x,dz] of [[.034,-.014],[.038,0],[.034,.014],[-.014,0]]){
      face(heel,leg(x,.002,dz+.003),leg(x,.002,dz-.003))
    }
  }

  const g=new T.BufferGeometry(),flat=(key:'glide'|'stand'|'peck')=>Float32Array.from(vertices.flatMap(v=>v[key].map(n=>n*scale)))
  const normals=(position:Float32Array)=>{
    const posed=new T.BufferGeometry()
    posed.setIndex(index);posed.setAttribute('position',new T.BufferAttribute(position,3));posed.computeVertexNormals()
    return posed.getAttribute('normal')
  }
  const glide=flat('glide'),stand=flat('stand')
  g.setIndex(index)
  g.setAttribute('position',new T.BufferAttribute(glide,3))
  g.setAttribute('normal',normals(glide))
  g.setAttribute('standing',new T.BufferAttribute(stand,3))
  g.setAttribute('standingNormal',normals(stand))
  g.setAttribute('pecking',new T.BufferAttribute(flat('peck'),3))
  g.setAttribute('color',new T.Float32BufferAttribute(vertices.flatMap(v=>v.color),3))
  g.setAttribute('rig',new T.Float32BufferAttribute(vertices.flatMap(v=>v.rig),4))
  g.setAttribute('arm',new T.Float32BufferAttribute(vertices.flatMap(v=>v.arm.map(n=>n*scale)),2))
  return g
}
