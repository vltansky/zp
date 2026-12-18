import type {Face} from './masonry.ts'
import {at,pavilion,gardenDoor,avenueDoor,hallDoor,wallLength,pintaBuilding,pintaTables} from './pintaPlan.ts'
import type {Elevation,Point} from './types.ts'

// Пинта's summer pavilion on the end wall of 171: timber floor and posts,
// plank balustrade, white drapes and valance, dark-brown hipped lean-to roof,
// lit name boards on the avenue side, the garden front and the wall above.
// Everything goes into the building's shared plain and sign batches.
type Lod=0|1|2
const timber=0x5b3c29,deckTone=0x7b5b40,board=0x6e4a31,cloth=0xf1ece0,roofTone=0x4f3126
const signBoard=0x2f2119,ink=0xffd98c,warm=0xffcf8a

export function pintaPavilion(id:number,face:(a:Point,end:Point)=>Face,elevation:Elevation,lod:Lod){
  if(id!==pintaBuilding)return
  const {depth,from,to,eave,ridge,deck}=pavilion
  // The floor follows the 0.7 m fall towards the avenue a few cm above grade,
  // so walkers on the terrain stand on it; the roof eave stays level.
  const floor=(u:number,v:number)=>elevation(...at(u,v))+deck
  const highest=Math.max(...[0,depth].flatMap(u=>[from,to].map(v=>floor(u,v))))
  const top=highest+eave,crest=highest+ridge,over=.35
  // Wall face: along s = wallLength - v, depth d = u out of the wall.
  const wall=face(at(0,wallLength),at(0,0)),s=(v:number)=>wallLength-v
  const mid=s((from+to)/2),span=to-from
  // Side faces: avenue end (outward -v) and yard end (outward +v); along runs with u.
  const side=face(at(depth,from),at(0,from)),t=(u:number)=>depth-u
  const back=face(at(0,to),at(depth,to))

  const strips=lod===2?2:6
  for(let i=0;i<strips;i++){
    const v0=from+span*i/strips,v1=from+span*(i+1)/strips,l=s(v1),r=s(v0)
    wall.poly([l,floor(depth,v1),depth],[r,floor(depth,v0),depth],[r,floor(0,v0),0],[l,floor(0,v1),0],deckTone)
    wall.poly([l,floor(depth,v1)-.45,depth],[r,floor(depth,v0)-.45,depth],[r,floor(depth,v0),depth],[l,floor(depth,v1),depth],0x5e4430,.8)
  }
  side.poly([0,floor(depth,from)-.45,0],[depth,floor(0,from)-.45,0],[depth,floor(0,from),0],[0,floor(depth,from),0],0x5e4430,.8)
  // Ceiling under the roof and the roof itself.
  wall.box(mid,top-.06,span+2*over,.06,depth+over,depth+over,0xe6dccb)
  roof(wall,s(to+over),s(from-over),depth+over,top,crest)
  if(lod===2){
    nameBoard(side,depth/2,top,over+.02,1.1)
    nameBoard(wall,mid,top,depth+over+.02,1.1)
    return
  }
  // Posts on the garden front and at both ends against the wall.
  const posts=Math.round(span/3.2),postV=(i:number)=>from+.07+i*(span-.14)/posts
  for(let i=0;i<=posts;i++){
    const v=postV(i),y=floor(depth,v)
    wall.box(s(v),y,.15,top-y,depth,.15,timber)
  }
  for(const v of [from+.07,to-.07])wall.box(s(v),floor(0,v),.15,top-floor(0,v),.15,.15,timber)
  // Plank balustrade with a capping rail, broken at the two openings.
  const rail=(f:Face,a:number,b:number,d:number,y:number)=>{
    if(b-a<.2)return
    f.box((a+b)/2,y,b-a,.86,d,.05,board)
    f.box((a+b)/2,y+.86,b-a+.04,.06,d+.04,.14,timber)
    if(lod===0)for(let x=a+.6;x<b-.3;x+=1.2)f.box(x,y+.12,.04,.7,d+.01,.01,0x4e3322)
  }
  const front=(v0:number,v1:number)=>{
    for(let i=0;i<posts;i++){
      const a=Math.max(v0,postV(i)+.08),b=Math.min(v1,postV(i+1)-.08)
      if(b>a)rail(wall,s(b),s(a),depth,floor(depth,(a+b)/2))
    }
  }
  front(from,gardenDoor.from)
  front(gardenDoor.to,to)
  rail(side,t(avenueDoor.from),t(.08),.05,floor(avenueDoor.from/2,from))
  rail(side,t(depth-.08),t(avenueDoor.to),.05,floor(depth,from))
  rail(back,.08,depth-.08,.05,floor(depth/2,to))
  // White drapes tied back at every post and a valance on the open sides.
  for(let i=0;i<=posts;i++){
    const v=postV(i)
    for(const k of [-1,1])drape(wall,s(v)+k*.3,floor(depth,v),top,depth+.04,i+k)
  }
  for(const u of [depth-.3,.3])drape(side,t(u),floor(u,from),top,.06,3)
  wall.box(mid,top-.42,span+.1,.42,depth+.06,.03,cloth)
  side.box(depth/2,top-.42,depth,.42,.08,.03,cloth)
  back.box(depth/2,top-.42,depth,.42,.08,.03,cloth)
  wall.lightStrip(mid,top-.12,span-.6,.05,depth-.3,warm)
  // Name boards on the avenue side, the garden front and the wall above.
  nameBoard(side,depth/2,top,over+.02,1.1)
  nameBoard(wall,s((gardenDoor.from+gardenDoor.to)/2),top,depth+over+.02,1.1)
  nameBoard(wall,mid,crest+.55,.09,1.5)
  if(lod===1)return
  // Glazed door into the brewery hall, warm light behind the glass.
  const x=s(hallDoor.v),w=hallDoor.width,y=floor(0,hallDoor.v)
  wall.box(x,y,w+.24,2.42,.12,.12,0x3a2a20)
  wall.lightStrip(x,y+.05,w-.1,2.2,.125,warm)
  wall.box(x,y+1.05,.04,.4,.15,.03,0xc9b28a)
  // Beer tables with benches; collision comes from pintaBarriers.
  for(const [u,v] of pintaTables){
    const c=s(v),y=floor(u,v)
    wall.box(c,y+.72,2.2,.05,u+.36,.72,0x8b6a48)
    for(const k of [-.9,.9])wall.box(c+k,y,.08,.72,u+.3,.6,timber)
    for(const k of [-.65,.65]){
      wall.box(c,y+.42,2.1,.05,u+k+.15,.3,0x7a5a3d)
      for(const e of [-.85,.85])wall.box(c+e,y,.06,.42,u+k+.05,.1,timber)
    }
  }
}

// Hipped lean-to: the ridge runs along the wall, the slopes fall to the
// garden front and to both ends. Both windings, as it is seen from below.
function roof(f:Face,l:number,r:number,d:number,top:number,crest:number){
  const hip=d*.7
  const quads:[number,number,number][][]=[
    [[l,top,d],[r,top,d],[r-hip,crest,0],[l+hip,crest,0]],
    [[l,top,0],[l,top,d],[l+hip,crest,0],[l+hip,crest,0]],
    [[r,top,d],[r,top,0],[r-hip,crest,0],[r-hip,crest,0]]
  ]
  for(const [p,q,m,n] of quads){
    f.poly(p,q,m,n,roofTone)
    f.poly(n,m,q,p,roofTone,.7)
  }
  f.box((l+r)/2,top-.14,r-l+.04,.16,d+.03,.05,0x3d251c)
}

function drape(f:Face,x:number,y:number,top:number,d:number,seed:number){
  // A tied-back panel: full under the valance, gathered at the tie, spread on the floor.
  const shade=.9+(seed%3)*.04
  f.poly([x-.2,y+.03,d],[x+.2,y+.03,d],[x+.07,y+1.25,d],[x-.07,y+1.25,d],cloth,shade)
  f.poly([x-.07,y+1.25,d],[x+.07,y+1.25,d],[x+.22,top-.4,d],[x-.22,top-.4,d],cloth,shade)
  f.box(x,y+1.2,.2,.07,d+.02,.03,0xc9b28a)
}

function nameBoard(f:Face,x:number,top:number,d:number,w:number){
  const h=.5,y=top+.08
  f.box(x,y,w+.9,h,d,.06,signBoard)
  f.box(x,y-.03,w+1,.03,d+.02,.08,0xc9a76a)
  f.box(x,y+h,w+1,.03,d+.02,.08,0xc9a76a)
  f.text('Пинта',x,y+.08,.34,d+.015,ink,true)
}
