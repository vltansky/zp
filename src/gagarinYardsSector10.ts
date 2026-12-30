import {markDoor} from './doorways.ts'
import {downspout} from './downspout.ts'
import {metalurhiv22Downspouts,metalurhiv22Windows} from './gagarinYardsSector10Plan.ts'
import type {Face} from './masonry.ts'
import {windowBars} from './porchRoof.ts'
import type {Elevation} from './types.ts'

export function metalurhiv22Entry(f:Face,x:number,y:number,lod:number){
  markDoor(f,'stair',x,y)
  f.panel(x,y+.03,1.51,3.19,.045,0xc5bfb3)
  f.panel(x,y+.055,1.23,2.68,.065,0x4b3b32)
  f.pane(x,y+2.39,1.12,.68,.073,12,0xa69e8c)
  f.box(x,y-.055,1.42,.12,.31,.32,0x8a8278)
  f.box(x,y+2.20,1.76,.062,.64,.68,0x363033,true)
  if(lod===2)return
  f.box(x-.12,y+.09,.023,2.04,.084,.022,0x30251f)
  f.box(x+.20,y+1.02,.04,.13,.112,.068,0x8f8573)
  f.box(x,y+3.47,.21,.13,.16,.16,0x4b4942)
  f.box(x,y+3.42,.14,.067,.164,.127,0xd6c9a7)
}


// This surveyed stretch is scoped to the rear face. Keep the same doorway
// and collision hull while replacing the generated openings before it.
export function metalurhiv22RearFittings(f:Face,top:number,elevation:Elevation,lod:number){
  const at=(along:number)=>f.u<0?along:f.length-along
  const ground=(x:number)=>elevation(f.x+x*f.u,f.z+x*f.v)
  const base=(a:number)=>({x:at(a),y:ground(at(a))})
  for(let a=0;a<f.length;a+=2.7){
    const b=Math.min(a+2.7,f.length)
    const l=base(a),r=base(b)
    f.poly([l.x,l.y-.13,.034],[r.x,r.y-.13,.034],[r.x,r.y+.45,.034],[l.x,l.y+.45,.034],0xaaa59a,.84)
  }
  for(const {along,sill,width,height} of metalurhiv22Windows){
    const x=at(along),y=ground(x)+sill
    f.box(x,y-.16,width+.38,height+.34,.114,.133,0xb9b3a7)
    f.panel(x,y,width,height,.12,0x544237)
    f.pane(x,y+.045,width-.1,height-.095,.124,8,0x968779)
    f.box(x,y-.134,width+.49,.10,.213,.218,0x81766a,true)
    if(lod===0){
      windowBars(f,x,y+.03,width-.073,height-.07,0x6d5344)
      f.patina(x,y-.34,width+.28,.35,.126,0)
    }
  }
  if(lod===2)return

  const returnAxis=at(.55),grade=ground(returnAxis)
  const pipeY=grade+3.15,pipe=0x87483a
  const start=at(.69),end=at(f.length-.31)
  f.box((start+end)/2,pipeY,Math.abs(end-start),.049,.218,.047,pipe,true)
  f.box(returnAxis,grade+.37,.048,pipeY-grade-.49,.218,.048,pipe,true)
  // Short facets fit the turned elbow against the wall and bridge the
  // two straight pieces without a gap at a grazing angle.
  const side=Math.sign(start-returnAxis)
  f.poly([returnAxis-.024*side,pipeY-.12,.218],[returnAxis+.024*side,pipeY-.12,.218],
    [start,pipeY,.218],[start,pipeY+.049,.218],pipe)
  f.poly([returnAxis+.024*side,pipeY-.12,.17],[returnAxis-.024*side,pipeY-.12,.17],
    [start,pipeY+.049,.17],[start,pipeY,.17],pipe)
  if(lod===0)for(const a of [1.3,3.8,7.3,10.17,16.3,20.1]){
    f.box(at(a),pipeY-.027,.062,.1,.231,.226,0x6c4d3d,true)
  }
  for(const d of metalurhiv22Downspouts)downspout(f,at(d),top,elevation,'zinc',lod===0,pipeY)
}
