import {stairBands} from './bond.ts'
import {fixture} from './porchLights.ts'
import {hash,type Face} from './masonry.ts'
import {pick} from './fittings.ts'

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
  f.batches.plain.porches.push(fixture(f,x-1.165,y+2.098,.146,'hood'))
  f.patina(x,y+2.636,2.45,.47,.025,seed%3)
}

// Ukrainian St 8, MTM footage from 2016. Keep both openings in the
// middle distance, with the splayed reveals and individual lights up close.
export function pairedLights(f:Face,x:number,floor:number,rise:number,grade:number,seed:number,near:boolean){
  const w=2.22,l=x-w/2,r=x+w/2
  for(const [offset,height] of stairBands(rise)){
    const y=floor+offset,t=y+height
    if(y<grade+2.83)continue
    f.panel(x,y-.048,w+.096,height+.096,.033,0x485052)
    if(!near){
      f.panel(x,y,w,height-.06,.069,0x839199)
      continue
    }
    f.panel(x,y,w,height-.045,.047,0xe0e1db)
    // From the pavement the soffit is visible, while nearly all of
    // the shallow folded sill disappears behind its front lip.
    f.poly([l,t-.108,.05],[r,t-.108,.05],[r,t,.151],[l,t,.151],0x808b89,.82)
    f.poly([l,y,.151],[l,y,.052],[l,t-.108,.052],[l,t,.151],0x8c9490,.79)
    f.poly([r,y,.052],[r,y,.151],[r,t,.151],[r,t-.108,.052],0x8c9490,.79)
    const n=offset>.5*rise?2:3
    for(let i=0;i<n;i++){
      const a=l+i*w/n+.026,b=l+(i+1)*w/n-.026
      if(i===1&&n===3&&hash(seed+423)>.7){
        f.panel((a+b)/2,y+.034,b-a,height-.165,.06,0x303331)
        continue
      }
      const glass=f.batches.glass,idx=seed%2?5:11
      const u=(idx%4+(i%2?.56:.11))*.25,v=(3-(idx>>2)+.114)*.25
      const tint=i===1?0xd5e0e2:0xe0ebed
      f.vertex(glass,[a,y+.034,.06],tint,u,v)
      f.vertex(glass,[b,y+.034,.06],tint,u+.082,v)
      f.vertex(glass,[b,t-.137,.06],tint,u+.082,v+.091)
      f.vertex(glass,[a,t-.137,.06],tint,u,v+.091)
      glass.quad()
    }
    f.panel(x,y-.016,w+.079,.034,.084,0x9da7a7)
    f.poly([l,y-.016,.011],[r,y-.016,.011],[r,y-.016,.084],[l,y-.016,.084],0x727779)
  }
}

// Inferred finishes only. The five-storey landing has a painted lintel,
// while the tiled nine-storey block carries a continuous recessed strip.
export function landingFinish(f:Face,x:number,y:number,rise:number,levels:number,tiled:boolean,id:number){
  if(tiled){
    const surround=pick([0x9eaba9,0xa3abae,0xb5b1a4,0xb3bbb4],id)
    f.panel(x,y+rise-.13,2.49,rise*(levels-1)+.31,.018,surround)
    for(let j=1;j<=levels;j++)f.panel(x,y+j*rise-.13,2.49,.055,.025,0x737976)
  }else if(levels===5){
    const lintel=pick([0xc6bcaa,0xc3c1b4,0xcdbba5],id)
    for(let j=1;j<levels;j++)f.panel(x,y+j*rise+2.38,2.04,.19,.028,lintel)
  }
}
