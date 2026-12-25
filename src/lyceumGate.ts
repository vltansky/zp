import type {Batch,Blocker} from './street.ts'
import type {World} from './geography.ts'

// OSM 1515188574 sits between the leaf edges. The sloping pavement is
// independent of the two horizontal steel frames.
export function lyceumGate(w:Pick<World,'height'>,b:Pick<Batch,'block'|'rod'>,blocks:Blocker[],near:boolean){
  const level=w.height(10.35,-108.17),red=0x823431
  const gate=(u:number,h:number,width:number,ht:number,d:number,t:number,col:number)=>{
    b.block(10.35+.624*u+.781*d,level+h,-108.17-.781*u+.624*d,width,ht,t,col,.897)
  }
  for(const sign of [-1,1]){
    const post=sign*2.35
    gate(post,1,.375,2.08,0,.375,near?0xa59981:0xd3c4a7)
    gate(post,2.035,.455,.092,0,.455,red)
    gate(post,2.082,.471,.017,0,.471,0x9d4d43)
    gate(post,.096,.408,.468,0,.41,0x853533)
    if(near)for(let j=0;j<20;j++){
      const h=.3715+j*.083,mid=j%2?.061:-.061
      for(const k of [-1,1]){
        const width=.191-mid*k,x=post+mid+width*.5*k
        gate(x,h,width-.008,.076,0,.381,j%3===1?0xd4c7ac:0xded2bc)
      }
    }
    gate(sign*1.08,.96,2.139,1.24,0,.064,0xd2c6a9)
    if(near)for(let j=0;j<21;j++){
      const u=.06+j*.103
      gate(sign*u,.96,.022,1.236,-.035,.022,0xb8ac93)
      gate(sign*(u-.042),.96,.024,1.236,.035,.022,0xc2b498)
    }
    for(const h of [.105,.34,1.58,1.815])gate(sign*1.08,h,2.16,.055,0,.109,red)
    for(const h of [.105,1.58])for(let j=0;j<8;j++)for(const k of [0,1]){
      const node=(l:number,t:number):[number,number,number]=>{
        const u=sign*.27*l,d=.023*(k-.5)
        return [10.35+.624*u+.781*d,level+h+t*.235,-108.17-.781*u+.624*d]
      }
      b.rod(...node(j,k),...node(j+1,1-k),.027,red)
    }
    for(const x of [.028,2.131])gate(sign*x,.96,.053,1.75,0,.104,red)
    if(near)for(const y of [.367,1.548]){
      gate(sign*2.079,y,.196,.062,.062,.031,0x73332c)
      gate(sign*2.137,y,.052,.183,.081,.048,0x673c30)
      gate(sign*2.024,y,.023,.022,.082,.014,0x9a8070)
    }
  }
  if(near){
    gate(0,.948,.322,.052,.064,.04,0x645348)
    for(const side of [-1,1])gate(side*.097,.948,.046,.089,.081,.026,red)
  }
  for(let k=-5;k<=5;k++)blocks.push([10.35+.28*k,-108.17-.35*k,.11,undefined,undefined,2.09])
}
