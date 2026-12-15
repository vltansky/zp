import {type Face,hash} from './masonry.ts'
import {strip} from './fittings.ts'
import {repair} from './windowDetails.ts'

export function centralBay(f:Face,x:number,y:number,rise:number){
  f.panel(x,y+.56,3.12,3.28,.045,0x3d3d37)
  f.pane(x,y+1.12,2.99,2.46,.061,3)
  const steel=0x969892
  for(let i=0;i<=14;i++){
    const u=x-1.48+i*.2115
    f.box(u,y+.782,.018,2.49,.241,.022,steel)
    if(i===14)continue
    for(const s of [-1,1]){
      let ox=u+.106+.106*s,oy=y+3.09
      for(let k=1;k<=5;k++){
        const a=k/5,ex=u+.106+s*.106*(1-a*a),ey=y+3.09+a*.51
        strip(f,ox,oy,ex,ey,.246,.016,steel)
        ox=ex;oy=ey
      }
    }
    f.box(u+.107,y+.54,.11,.67,.245,.16,0x9d988e)
    for(const h of [.62,1.12])f.box(u+.107,y+h,.154,.083,.258,.19,0xb3aa9b)
  }
  for(const h of [1.225,1.554,2.86,3.07])f.box(x,y+h,3.031,.038,.264,.054,steel)
  for(const s of [-1,1])f.box(x+s*1.52,y+.52,.102,3.32,.226,.245,0xdbb3a0)
  f.box(x,y+.418,3.24,.159,.337,.324,0xb7a28c)
  f.box(x,y+1.178,3.14,.087,.3,.295,0xccc1aa)
  const by=y+rise+.24
  f.panel(x,by,3.17,3.24,.055,0xfbf4dc,f.batches.stucco,4)
  f.panel(x,by+.48,2.77,2.51,.071,0x534a3d)
  for(let i=-1;i<=1;i++){
    const u=x+i*.894
    f.pane(u,by+.61,.876,1.97,.083,i+6)
    f.box(u-.423,by+.55,.065,2.06,.147,.078,0xf6f4ed)
  }
  for(const s of [-1,1])f.box(x+1.415*s,by+.41,.148,2.63,.204,.201,0xe3decc)
  f.box(x,by+.496,2.9,.117,.269,.21,0xf3ecde)
  f.box(x,by+.022,3.2,.103,.175,.182,0xede5d1)
  f.box(x,by+2.57,2.84,.405,.139,.158,0xece6d7)
  f.box(x,by+3.11,3.31,.064,.244,.256,0x908370)
}

export function rose(f:Face,x:number,y:number){
  f.panel(x,y-.84,11.18,4.63,.017,0xf1a5a1,f.batches.stucco,4.48)
  for(let i=0;i<35;i++)repair(f,x+hash(382+i)*11-5.5,y+.17+hash(76+i)*.51,.17+hash(i)*.32,.058+hash(64+i)*.3,i,0xcba799)
  for(const side of [-1,1]){
    const a=x+side*3.16
    f.box(a,y+.32,.63,.28,.083,.07,0x705452)
    for(let k=0;k<7;k++)f.panel(a,y+.341+k*.035,.51,.016,.092,0x241f1c)
  }
}
