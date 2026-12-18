import {hash,type Face,type Vertex} from './masonry.ts'

// Single pale blue sheet and a rectangular field of weathered paste on
// TV5's cover image. The print cannot be read, so only colour bands remain.
export function blueNotice(f:Face,x:number,y:number,seed:number){
  // Broad dried paste remnants follow old sheet outlines. Paper curls
  // away from the wall only at a few ragged corners.
  for(let i=0;i<39;i++){
    const u=x+.44*(hash(seed+13*i)-.41),v=y+.98*(hash(seed+i+700)-.56)
    const w=.009+hash(i*37+941)**1.29*.084,h=w*(.63+hash(i+517))
    const d=.18+.00009*i
    const center:Vertex=[u,v,d+.0006]
    const edge=(n:number):Vertex=>{
      const a=n*Math.PI/5,r=.54+.67*hash(seed+i*72+n%10)
      return [u+w*Math.cos(a)*r,v+h*Math.sin(a)*r,d]
    }
    for(let k=0;k<10;k++)f.poly(center,edge(k),edge(k+1),center,i%4?0xdbb59e:0xc69e87,.79+hash(i+27)*.19)
  }
  f.box(x,y-.223,.387,.453,.186,.021,0x70695a)
  f.panel(x,y-.207,.354,.426,.189,0xc9e4ec)
  f.panel(x,y+.153,.354,.046,.191,0x6ca6c1)
  f.panel(x,y-.147,.354,.042,.191,0x6eabb7)
  for(let i=0;i<11;i++){
    const w=.18+hash(seed+257*i)*.126
    f.panel(x-.155+w/2,y+.123-i*.02,w,.006,.194,i%3===0?0xbb6761:0x587387)
  }
  for(const s of [-1,1])f.panel(x+s*.137,y+.187,.054,.028,.195,0xeedbb8)
  f.poly([x-.17,y-.22,.206],[x+.175,y-.244,.23],[x+.175,y-.169,.19],[x-.17,y-.169,.19],0xc2d8dd,.89)
}

// A welded knuckle belongs on the meeting stile of the second doorway.
// Its inner leaf swings away from the grip, the smaller outer leaf stays put.
export function hinge(f:Face,x:number,y:number){
  for(const sign of [-1,1]){
    f.box(x+sign*.038,y+.02,.049,.133,.145,.054,0x41312c)
    for(const t of [.03,.119])f.box(x+sign*.049,y+t,.012,.013,.151,.012,0x856e5c)
  }
  const point=(k:number,h:number,r:number):Vertex=>{
    const a=k*Math.PI/6
    return [x+r*Math.sin(a),y+h,.149+r*Math.cos(a)]
  }
  for(const [base,h,r,tint] of [[0,.079,.023,0x42312c],[.079,.011,.024,0x86674d],[.09,.082,.023,0x382a25]]){
    for(let k=0;k<12;k++){
      f.poly(point(k,base,r),point(k+1,base,r),point(k+1,base+h,r),point(k,base+h,r),tint)
      if(h===.082)f.poly(point(k,base+h,r),point(k+1,base+h,r),point(k+1,base+h,0),point(k,base+h,0),tint)
    }
  }
}

export function ironThreshold(f:Face,x:number,y:number){
  f.box(x,y-.065,1.536,.078,.244,.26,0x7d7369,true)
  f.box(x,y+.009,1.388,.019,.2,.114,0x524239)
  f.box(x,y+.019,1.327,.009,.206,.036,0x8f826d)
  f.box(x,y+.03,1.324,.096,.117,.032,0x282526)
  f.panel(x,y+.041,1.319,.071,.121,0x534845,f.batches.steel,.836)
  for(const s of [-1,1])f.box(x+s*.647,y+.034,.036,2.069,.127,.045,0x383436)
}
