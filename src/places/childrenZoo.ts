import {Face} from '../masonry.ts'
import {turned} from '../turnedForms.ts'
import type {BuildingHooks,Place} from './place.ts'
import {deer,emus} from './scenery/childrenZooPlan.ts'

const green=0x376454,wire=0x454c45,wood=0x956840

// Quiet poses, shared by the near and middle meshes. Numbers and positions
// are estimates, not an inventory of individual animals.
function animal(f:Face,x:number,y:number,d:number,side:number,bird:boolean,detail:boolean){
  const fur=bird?0x68594b:0xb36836,neck=bird?0x373a39:fur
  const oval=(a:number,h:number,r:number,t:number,col:number)=>{
    turned(f,[x+side*a,d],[[0,y+h-t],[r*.83,y+h-t*.6],[r,y+h],[r*.83,y+h+t*.6],[0,y+h+t]],detail?10:6,col)
  }
  for(const a of bird?[0]:[-.34,.34])for(const s of [-1,1]){
    const u=x+a+s*.04,z=d+s*.13
    f.box(u,y,.065,.84,z+.035,.07,bird?0x746859:fur,true)
    f.box(u+side*.04,y,.15,.075,z+.045,.09,0x372f28,true)
  }
  if(bird)oval(0,.94,.44,.46,fur)
  else{
    for(const a of [-.32,0,.32])oval(a,.89,.31,.33,fur)
    if(detail)for(let i=-3;i<=3;i++)
      f.panel(x+i*.12,y+.95+.048*(i%2),.048,.046,d+.31,0xffe6b5)
  }
  const a=bird?.31:.49,h=bird?1.76:1.46
  oval(a,h-.33,bird?.093:.145,.43,neck)
  oval(a+.065,h,bird?.115:.16,.13,neck)
  oval(a+.22,h-.035,bird?.068:.1,bird?.04:.08,0x433836)
  if(!detail)return
  for(const s of [-1,1]){
    f.box(x+side*(a+.1),y+h,.036,.036,d+s*(bird?.108:.152)+.02,.04,0x20190e,true)
    if(!bird)f.box(x+side*(a-.01),y+h+.08,.065,.16,d+s*.1+.025,.05,fur,true)
  }
}

const enclosure:BuildingHooks={
  shell({building,b,ring,y,lod,bottom}){
    if(building.type!=='stable'||building.roof!=='skillion'||ring.length!==4)return false
    const bird=building.id===emus,front=bird?0:3
    const f=new Face(ring[front],ring[(front+1)%4],b),w=f.length,depth=bird?10:6.7
    const g=y+.17
    // Roofed rear shelter, open run with a low plinth facing the visitor path.
    f.box(w/2,bottom,w,g-bottom,0,depth,0xb19671,true)
    f.box(w/2,g,w,2.68,3-depth,3,wood,true)
    const rear=-(depth+.16),lip=3.33-depth
    f.poly([-.09,g+2.98,lip],[w+.09,g+2.98,lip],[w+.09,g+2.74,rear],[-.09,g+2.74,rear],green)
    f.box(w/2,g+2.64,w+.18,.09,lip,lip-rear,green,true)
    f.box(w/2,g+2.73,w+.18,.25,lip,.1,green,true)
    f.poly([-.09,g+2.74,rear],[-.09,g+2.73,lip],[-.09,g+2.98,lip],[-.09,g+2.74,rear],green)
    f.poly([w+.09,g+2.73,lip],[w+.09,g+2.74,rear],[w+.09,g+2.74,rear],[w+.09,g+2.98,lip],green)
    for(const k of [.25,.75])f.panel(w*k,g,1.7,1.97,3.02-depth,0x342d20)
    for(const [i,p] of ring.entries()){
      if(i===(front+2)%4)continue
      const wall=new Face(p,ring[(i+1)%4],b),l=wall.length,n=Math.ceil(l/2.3)
      wall.box(l/2,g,l,.24,.01,.16,0x93816e,true)
      const h=bird?2.48:1.8
      for(let j=0;j<=n;j++)if(i===front||j>0&&j<n)wall.box(l*j/n,g,.09,h,.05,.1,green,true)
      for(const a of [.28,h-.07])wall.box(l/2,g+a,l,.075,.05,.1,green,true)
      if(lod===2)continue
      const count=lod?n*3:n*9
      for(let j=1;j<count;j++)if(j%(count/n))wall.box(l*j/count,g+.3,.019,h-.35,.01,.02,wire,true)
      if(!lod)for(let a=.58;a<h-.09;a+=.32)wall.box(l/2,g+a,l,.015,.026,.019,wire,true)
    }
    if(lod!==2){
      animal(f,w*.34,g,-1.45,1,bird,!lod)
      animal(f,w*.69,g,-2.43,-1,bird,!lod)
    }
    return true
  }
}
export const place:Place={name:'children-zoo',buildings:[[emus,enclosure],[deer,enclosure]]}
