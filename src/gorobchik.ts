import type {Face} from './masonry.ts'

const tile=0xc4a265,green=0x367356,blue=0x203b65
export function gorobchikEntrance(f:Face,x:number,y:number,top:number,lod:number){
  const width=5.35
  // Keep the tiled reveal on the original wall. The canopy is a slab
  // cantilever and leaves the approach clear of columns at every LOD.
  f.panel(x,y-.16,width,3.24,.023,tile)
  f.panel(x,y-.2,width,.34,.03,green)
  for(const side of [-1,1]){
    const u=x+side*2.32
    f.panel(u,y,.39,3.01,.032,green)
    for(let j=0;j<4;j++)f.panel(u+side*.097,y+.25+j*.73,.2,.42,.037,tile)
  }
  if(lod===0){
    for(let i=-13;i<=13;i++)f.panel(x+i*.195,y+.1,.011,2.96,.04,0x8e754e)
    for(let j=0;j<15;j++)f.panel(x,y+.14+j*.2,width,.011,.041,0x917951)
  }
  f.box(x,y+.025,1.8,2.245,.103,.095,0x4b4236)
  f.box(x,y+.055,1.65,2.14,.129,.072,blue)
  f.box(x+.225,y+.07,.022,2.09,.144,.022,0x122b49)
  f.box(x,y-.14,2.05,.19,.32,.37,0x999389)
  f.box(x,y+2.55,3.98,.19,1.68,1.72,0x89857a,true)
  f.box(x,y+2.55,4.01,.047,1.696,.054,0x69665e,true)
  for(const side of [-1,1]){
    f.box(x+side*1.48,y+2.23,.17,.17,.105,.13,0x404643)
    f.box(x+side*1.48,y+2.265,.12,.095,.132,.047,0xbab8a8)
    const u=x+side*1.56
    f.box(u,y+(side<0?1.86:1.65),side<0?1.28:1.04,side<0?.23:.56,.093,.039,blue)
    if(lod<2)f.text(side<0?'СОБОРНИЙ 139А':'«ГОРОБЧИК»',u,y+(side<0?1.91:1.86),.125,.097,0xf2ead4)
  }
  if(lod===0)f.box(x+.18,y+.97,.08,.056,.186,.089,0x989286)
  // The surveyed apron replaces only this bay of the generic facade.
  // Keep two classroom windows above it and the original roof line.
  for(const offset of [-1.29,1.29]){
    f.roomWindow(x+offset,top-3,1.8,1.63,.046,3,0xffffff)
    f.box(x+offset,top-3.075,1.94,.08,.122,.15,0xd1c7b1)
  }
  return {x,half:width/2+.25}
}
