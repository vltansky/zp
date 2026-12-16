import {hash,type Face} from './masonry.ts'
import {pick} from './fittings.ts'

const panels=[0xd4cabc,0x8c9b9c,0xbbada0,0xb5beb8,0x89918a,0xbaaca3,0x9f775c]
const frames=[0xe6e4db,0x856449,0xd8d6c8,0x94816d,0xf3efe5]

// Glass and finish use the same bay seed at both detail levels, so a
// change of camera distance cannot turn a glazed balcony into an open one.
export function apartmentBalcony(f:Face,x:number,y:number,width:number,rise:number,seed:number,near:boolean,low:boolean){
  const enclosed=hash(seed+79)>(low?.71:.34)
  const skirt=pick(panels,seed*7)
  const depth=low?.89:1.08
  const half=width/2
  // At a distance a shaded front and two returns preserve the profile
  // without submitting individual panes, trim or hidden bottoms.
  if(!near){
    f.box(x,y-.13,width,enclosed?2.68:1.05,depth,depth+.02,skirt)
    if(enclosed)f.pane(x,y+.95,width-.09,1.47,depth+.04,seed%12,0xd1d8d8)
    return
  }
  f.box(x,y-.14,width,.148,depth+.045,depth+.06,0x958e83)
  if(!enclosed&&low){
    f.box(x,y+.887,width,.053,depth,.062,0x393d39)
    f.panel(x,y+.102,width,.057,depth,0x444745)
    const n=16
    for(let i=0;i<=n;i++)f.panel(x-half+.02+(width-.04)*i/n,y,.026,.91,depth-.022,0x353d3d)
    for(const sign of [-1,1])f.box(x+sign*(half-.022),y+.887,.046,.053,depth,depth,0x393d39)
    return
  }
  f.box(x,y,width-.059,.93,depth,depth+.008,skirt)
  f.panel(x,y+.86,width-.043,.064,depth+.012,0x575555)
  f.panel(x,y+.007,width-.07,.046,depth+.017,0x645b52)
  if(hash(seed+37)>.62)for(let j=-3;j<=3;j++)
    f.panel(x+width*j/8,y+.055,.021,.79,depth+.005,0x757771)
  if(!enclosed){
    for(const sign of [-1,1])f.box(x+sign*(half-.064),y+.91,.066,.056,depth+.025,depth,0x635e52)
    return
  }
  const frame=pick(frames,seed+37)
  const h=Math.min(rise-.42,2.52)
  const cols=width>2.8?4:3
  const pane=(width-.136)/cols
  f.box(x,y+.927,width-.05,h-.927,depth-.045,depth,frame)
  for(let k=0;k<cols;k++){
    const u=x+(k-(cols-1)/2)*pane
    f.pane(u,y+.984,pane-.033,h-1.03,depth-.019,(seed+k*7)%12,hash(seed+k*29)>.75?0xc3c9c6:0xf8f6eb)
    if(k>0)f.panel(u-pane/2,y+.963,.044,h-.97,depth+.003,frame)
  }
  f.box(x,y+h,width+.062,.078,depth+.089,depth+.106,0x716d67)
  f.panel(x,y+.913,width,.05,depth+.046,0xc8c2b7)
  if(hash(seed+583)>.57)f.panel(x,y+h-.36,width-.132,.048,depth,frame)
  for(const sign of [-1,1]){
    const edge=x+sign*(half-.019)
    const [a,b]=sign===1?[depth-.101,.11]:[.11,depth-.101]
    f.poly([edge,y+.983,a],[edge,y+.983,b],[edge,y+h-.075,b],[edge,y+h-.075,a],0x52606a)
    f.poly([edge,y+.983,depth*.5+.026*sign],[edge,y+.983,depth*.5-.026*sign],
      [edge,y+h-.075,depth*.5-.026*sign],[edge,y+h-.075,depth*.5+.026*sign],frame)
  }
}

// The neighbouring 4A listing shows dark metal mullions, six panes per
// landing and a stained slab. Their proportions are a regional reference.
export function stairLight(f:Face,x:number,y:number,rise:number,seed:number,near:boolean){
  const w=1.74,h=rise-.64,frame=pick([0x594139,0x655448,0x554a41,0x62584b],seed)
  const bottom=y+2.84
  f.panel(x,bottom-.13,w+.18,h+.27,.042,0x978c7b)
  f.panel(x,bottom-.018,w+.055,h+.045,.056,frame)
  if(!near){
    f.panel(x,bottom,w,h,.083,0x596565)
    return
  }
  for(let i=0;i<3;i++)for(const side of [-1,1]){
    // Sample the two unobstructed halves of one atlas window. Preserve
    // continuous reflections across six lights without baking a second frame.
    const idx=seed%2?5:11,atlas=f.batches.glass
    const u=(idx%4+(side<0?.103:.557))*.25
    const v=(3-(idx>>2)+.103+i*.266)*.25
    const left=x+side*w*.25-w*.25+.026,right=left+w*.5-.052
    const a=bottom+.032+i*h/3,b=a+h/3-.062
    const tint=pick([0xe1eff4,0xf3f9ff,0xe9f5fe,0xe7f4f7],seed+i+side*31)
    f.vertex(atlas,[left,a,.067],tint,u,v)
    f.vertex(atlas,[right,a,.067],tint,u+.084,v)
    f.vertex(atlas,[right,b,.067],tint,u+.084,v+.065)
    f.vertex(atlas,[left,b,.067],tint,u,v+.065)
    atlas.quad()
  }
  f.box(x,bottom-.104,w+.23,.087,.19,.21,0xa39a91)
  f.panel(x,bottom+h+.023,w+.19,.117,.118,0xb7ad9f)
  f.panel(x,bottom,.058,h,.098,frame)
  for(let i=1;i<3;i++)f.panel(x,bottom+i*h/3-.026,w,.052,.1,frame)
}

export function porchTrim(f:Face,x:number,y:number,seed:number){
  const steel=pick([0x564337,0x513e37,0x614536,0x60524a],seed)
  f.box(x,y+2.463,2.43,.098,1.278,.084,steel)
  f.box(x,y+2.57,2.49,.039,1.302,1.35,0x8c8780)
  for(const side of [-1,1]){
    f.box(x+side*.936,y+.04,.105,2.4,.245,.24,0x989184)
    f.box(x+side*.936,y+2.337,.132,.132,.796,.75,steel)
  }
  f.panel(x,y+1.997,1.64,.369,.211,steel)
  for(let k=-1;k<=1;k++)f.panel(x+k*.525,y+2.034,.477,.292,.224,0x515956,f.batches.plain,1,.46)
  f.box(x-1.165,y+1.992,.184,.208,.158,.177,0x69675d)
  f.box(x-1.165,y+2.011,.164,.174,.214,.071,0xe8e1cc)
  f.patina(x,y+2.636,2.45,.47,.025,seed%3)
}
