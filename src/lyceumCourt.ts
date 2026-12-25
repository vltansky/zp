import type {World} from './geography.ts'
import type {Batch,Blocker} from './street.ts'
import type {Point} from './types.ts'

// Local axes from OSM way 118587605. The photographs show continuous hard
// ground around the flanks, but the outer edges and bends are approximate.
const length=Math.hypot(45.79,36.93),u=45.79/length,v=36.93/length
export function lyceumPoint(x:number,d:number):Point{
  return [-1.86+x*u-d*v,-49.49+x*v+d*u]
}
const aprons=[
  [-5.8,7.13,-.31,7.92],[51.68,length+5.8,-.31,7.92],[7.13,51.68,3.55,7.92],
  [-5.8,.23,-29.91,.07],[length-.23,length+5.8,-32.61,.07],
  [-.43,25.74,-29.91,-24.17],[25.74,length+.19,-32.61,-26.79]
] as const

export function onLyceumWalk(x:number,z:number){
  if(x< -13||x>71||z>0||z< -117)return false
  if(z< -78){
    const dx=x-10.35,dz=z+108.17
    const d=-.781*dx-.624*dz
    return d>=-.58&&d<=7.06&&Math.abs(.624*dx-.781*dz)<2.03-.06*d
  }
  const a=(x+1.86)*u+(z+49.49)*v,d=(z+49.49)*u-(x+1.86)*v
  return aprons.some(([l,r,b,t])=>a>=l-.22&&a<=r+.22&&d>=b-.22&&d<=t+.22)
}

export function paintLyceumWalk(g:CanvasRenderingContext2D){
  g.save()
  // Only the gate and the mapped lane are fixed. A worn transition narrows
  // toward the existing road. Gate collision and road connectivity stay intact.
  g.beginPath()
  for(const [u,d] of [[-2,-.58],[2,-.58],[1.59,7.06],[-1.59,7.06]]){
    g.lineTo(10.35+.624*u-.781*d,-108.17-.781*u-.624*d)
  }
  g.closePath()
  g.fillStyle='#13004a';g.fill()
  g.lineWidth=.378;g.strokeStyle='#23002c';g.stroke()
  g.translate(-1.86,-49.49)
  g.rotate(Math.atan2(v,u))
  g.fillStyle='#0904b1'
  for(const [l,r,b,t] of aprons)g.fillRect(l,b,r-l,t-b)
  g.fillStyle='#0616c6'
  for(const [x,y,w,h] of [[-1.74,-24.52,1.88,28.16],[length-.18,-27.17,1.93,30.81],
    [-1.74,-.27,8.87,4.06],[51.68,-.27,8.85,4.06]])g.fillRect(x,y,w,h)
  g.fillStyle='#150029'
  g.fillRect(7.12,.06,44.56,3.49)
  g.fillStyle='#b90000'
  g.fillRect(7.35,.494,44.1,2.84)
  g.restore()
}


// The trees stand inside a narrow painted rail in the west-door photograph.
// The doorway defines the limit, while the spacing between crowns is inferred.
export const lyceumTrees:[number,number,number,number,number][]=[
  [9.08,2.24,10.71,-.66,.28],[14.54,2.43,11.84,-.31,.69],
  [19.35,1.86,9.31,-.54,.34],[26.61,2.35,12.72,-.18,.62],
  [35.15,2.03,10.83,-.57,.78],[42.75,1.83,10.9,-.44,.28],
  [48.66,2.36,11.43,-.36,.49]
]

export function lyceumVerge(w:Pick<World,'height'>,b:Pick<Batch,'rod'>,blocks:Blocker[]){
  for(const [x,d,dx,dz,n] of [[7.23,.629,0,2.77,2],[7.23,3.399,44.325,0,23],[51.555,3.399,0,-2.77,2]]){
    const at=(t:number,h:number):[number,number,number]=>{
      const [px,pz]=lyceumPoint(x+t*dx/n,d+t*dz/n)
      return [px,w.height(px,pz)+h,pz]
    }
    for(let i=0;i<=n;i++){
      const [a,,c]=at(i,0)
      b.rod(...at(i,-.076),...at(i,.439),.038,0x437d8e)
      blocks.push([a,c,.054,undefined,undefined,.44])
      if(i===n)continue
      for(const y of [.111,.417])b.rod(...at(i,y),...at(i+1,y),.032,0xd5b559)
      for(let k=1;k<5;k++){
        const [u,,v]=at(i+k/5,0)
        blocks.push([u,v,.034,undefined,undefined,.44])
      }
    }
  }
}
