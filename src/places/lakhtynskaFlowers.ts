import {Face} from '../masonry.ts'
import {drawMetalurhivFlowerPavilion} from '../metalurhivFlowerPavilion.ts'
import type {Place} from './place.ts'

// The long pale wall faces Yuvileinyi. The short end by the kiosks is east.
// Reuse the arched flower hall, starting at its entrance end.
export const place:Place={name:'lakhtynska-flowers',buildings:[[402132689,{
  replace({b,building,elevation,lod}){
    const {p}=building
    if(p.length!==4||building.shop!=='florist'||building.levels!==1)return false
    drawMetalurhivFlowerPavilion({...building,p:[p[2],p[3],p[0],p[1]]},b,elevation,lod)
    if(lod<2){
      const f=new Face(p[3],p[2],b),x=f.length*.69
      const y=p.reduce((sum,q)=>sum+elevation(...q),0)/4
      f.panel(x,y+.59,18,1.97,.09,0xc8c6c1)
      for(const [i,ch] of [...'КВІТИ'].entries())f.text(ch,x+(i-2)*3,y+1.05,1.03,.12,0x214a9b)
      f.text('24',x-8,y+1.05,.87,.12,0x214a9b)
    }
    return true
  }
}],[420164323,{
  replace({b,building,elevation,lod}){
    const {p}=building
    if(p.length!==4||building.shop!=='florist'||building.levels!==1)return false
    drawMetalurhivFlowerPavilion({...building,p:[p[1],p[2],p[3],p[0]]},b,elevation,lod)
    return true
  }
}]]}
