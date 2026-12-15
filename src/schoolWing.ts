import {Face,hash,type Vertex} from './masonry.ts'
import {strip,opening} from './fittings.ts'

// The open balcony immediately before the ivy arch bows outward at the
// foot, with a faded claret sheet behind the upper bars (TV5 03:58).
export function curvedIron(f:Face,x:number,y:number){
  const w=2.21,d=.881
  f.box(x,y-.131,w+.137,.167,d+.05,d+.07,0x82503a,true)
  f.panel(x,y-.12,w+.14,.137,d+.055,0xad8567,f.batches.basement,1.84,.77)
  f.box(x,y+.985,w+.066,.037,d+.056,.063,0x45251d,true)
  const swell=(t:number)=>Math.sin(t*Math.PI*1.43)*.13+.11*t
  for(let i=0;i<=15;i++){
    const u=x+w*(i/15-.5)
    for(let j=0;j<12;j++){
      const rib=(k:number,a:number,b:number):Vertex=>[u+a,y+.016+k*.081,d+b+swell(k/12)]
      for(const s of [-1,1]){
        f.poly(rib(j,-.011,.011*s),rib(j,.011,.011*s),rib(j+1,.011,.011*s),rib(j+1,-.011,.011*s),0x894a3c)
        f.poly(rib(j,.011*s,.011),rib(j,.011*s,-.011),rib(j+1,.011*s,-.011),rib(j+1,.011*s,.011),0x64352d)
      }
      if(i<15&&j>=5){
        const g=f.batches.steel
        for(const v of [rib(j,0,-.027),rib(j,w/15,-.027),rib(j+1,w/15,-.027),rib(j+1,0,-.027)]){
          f.vertex(g,v,0xe98277,v[0]*.81,v[1]*.66,.84+.14*hash(i))
        }
        g.quad()
      }
    }
  }
  for(const s of [-1,1]){
    const u=x+s*w*.5
    f.box(u,y+.981,.035,.048,d+.043,d+.05,0x422a1f,true)
    for(let j=0;j<6;j++)f.box(u,y,.032,.99,.061+j*.145,.027,0x57342a,true)
    f.box(u-s*.092,y-.223,.116,.147,d-.18,d-.16,0x594134,true)
  }
}

export function redBox(f:Face,x:number,y:number){
  f.box(x,y,1.55,.473,.421,.43,0x732f26,true)
  f.panel(x,y+.015,1.541,.445,.423,0xc45245,f.batches.steel,1.27,.67)
  f.box(x,y+.454,1.61,.039,.441,.468,0xa54c43,true)
  for(let j=0;j<43;j++){
    const u=x-.473+j*.0196,t=(i:number)=>y+.214+.087*Math.sin(i*.73)+hash(i+172)*.092
    strip(f,u,t(j),u+.0196,t(j+1),.427,.035,0xcdbab1)
  }
  strip(f,x-.534,y+.392,x+.29,y+.094,.428,.033,0xb3b1a8)
  strip(f,x-.335,y+.137,x+.441,y+.332,.428,.021,0xd0bdb2)
}

// End of №4 facing the opening at the short wing, behind the trellis.
export function yellowGable(f:Face,y:number,rise:number){
  const w=f.length
  for(const dy of [3.76,3.94,7.246])f.box(w*.5,y+dy,w+.097,.089,.18,.21,0xcaa779)
  for(const [x,dy] of [[3.29,1.232],[5.57,rise+1.22],[10.12,rise+1.22]]){
    opening(f,x,y+dy,1.49,1.76,6,true)
    f.box(x,y+dy+1.784,1.84,.143,.164,.18,0xd1b290)
    f.patina(x,y+dy-.853,1.72,.78,.042,2)
  }
  for(const u of [7.52,8.19])opening(f,u,y+1.637,.54,.764,3,true)
  for(const x of [7.13,8.64]){
    f.box(x,y+1.452,.063,2.392,.21,.062,0xd79b46)
    f.box(x,y+.835,.069,.539,.248,.078,0x8a6443)
  }
  f.box(7.884,y+1.156,1.76,.812,.547,.552,0xecad36,true)
  f.panel(7.884,y+1.19,1.682,.73,.55,0xffc54d,f.batches.steel,1.84)
  f.panel(7.884,y+1.481,.35,.146,.559,0x345a75)
  f.box(7.884,y+1.965,1.81,.048,.588,.615,0xc9923a,true)
  f.box(.55,y+.098,.093,7.34,.232,.105,0x78634e)
  for(const u of [.65,3.31,8.64,11.56])f.patina(u,y+.48,1.51,1.19,.036,1)
}
