import {random,type World,type Cell} from '../geography.ts'

const north=-652,south=-516,west=-2400,east=-2360
export const coveBank=(x:number,z:number)=>x>=west&&x<east&&z>=north&&z<south

// The north side of the inlet has a single east-facing edge. Intersect
// the same water polygon the player uses, independently of the 4 m grid.
function edge(w:World,z:number){
  let a=west,b=east
  if(w.wet(a,z)||!w.wet(b,z))return
  for(let i=0;i<10;i++){
    const m=(a+b)*.5
    if(w.wet(m,z))b=m
    else a=m
  }
  return (a+b)*.5
}

interface Stone{
  x:number;z:number;row:number;major:boolean;length:number;width:number;height:number
  angle:number;roll:number;shade:number
}

// Estimated spacing and direction of the broken rows looking toward
// the masts. Leave open shallows between clusters at the turn of the bay.
const rows:readonly [number,number,number][]=[
  [-649,.41,2],[-642,-.19,3],[-638,-.48,2],
  [-629,.56,3],[-621,-.16,2],[-616,-.48,4],[-613,-.32,2],
  [-603,.14,2],[-598,.49,3],[-594,.37,4],[-591,.32,2],
  [-584,-.28,2],[-578,-.29,6],[-574,-.46,3],
  [-566,.41,4],[-563,.26,3],[-558,-.54,2],
  [-550,.29,2],[-541,.58,3],[-537,.46,2],[-527,-.18,3],[-521,-.46,2]
]

export function coveStones(w:World,cell:Cell,lod:number){
  const stones:Stone[]=[]
  const left=cell.i*128,top=cell.j*128
  if(lod>=2||left>=east||left+128<=west||top>=south||top+128<=north)return stones
  for(const [row,strike,count] of rows){
    if(row<top-5||row>top+133)continue
    const origin=edge(w,row)
    if(origin===undefined)continue
    // Generate the same row on both sides of a tile seam. Claim each
    // centre after displacement, without changing the next stone's seed.
    const rng=random(row*17389)
    const twist=rng()*Math.PI
    const spacing=.54+.22*rng()
    for(let i=0;i<4+count*2;i++){
      // Start with a broken pair across the wet edge. Spread the rest
      // around it, so the joints don't form a set of straight jetties.
      const theta=twist+i*2.4+.72*rng()
      const radius=Math.sqrt(i)*spacing
      const along=i<2?(i?1:-1)*(.36+.35*rng()):radius*Math.cos(theta)+.14*count
      const across=i<2?.36*(rng()-.5):radius*Math.sin(theta)*(.74+.44*rng())
      const x=origin+along*Math.cos(strike)+across*Math.sin(strike)
      const z=row-along*Math.sin(strike)+across*Math.cos(strike)
      const length=i<2?.55+.43*rng():.32+.54*rng()
      const width=length*(.58+.45*rng())
      const height=Math.min(.44,length*(.32+.51*rng()))*(along>1.6?.68:1)
      const angle=strike+1.84*(rng()-.5),roll=.52*(rng()-.5),shade=.51+.62*rng()
      const major=i<2||length>.53
      if(!major&&lod>0||x<left||x>=left+128||z<top||z>=top+128)continue
      if(w.height(x,z)>14.87||w.pierAt(x,z))continue
      stones.push({x,z,row,major,length,width,height,angle,roll,shade})
    }
    if(lod>0)continue
    // Fragments sit in the hollows between crowns, including the dry
    // side. Keep them out of the main sequence when detail changes.
    for(let i=0;i<count*2;i++){
      const angle=twist+i*2.4
      const x=origin+Math.cos(angle)*(.58+1.65*rng())-.41
      const z=row+Math.sin(angle)*(.71+1.37*rng())
      const length=.13+.24*rng(),width=length*(.55+.4*rng())
      const height=length*(.35+.38*rng()),shade=.4+.55*rng()
      if(x<left||x>=left+128||z<top||z>=top+128||w.height(x,z)>14.87||w.pierAt(x,z))continue
      stones.push({x,z,row,major:false,length,width,height,angle,roll:.18*Math.sin(angle),shade})
    }
  }
  return stones
}
