import {veranda,glazedArch} from './glazedLoggia.ts'
import {downspout} from './downspout.ts'
import {chippedRender} from './flaking.ts'
import {leaders} from './plinthPlan.ts'
import {sheet} from './cladding.ts'
import {gallery,linedBay,landingWindow} from './insideCorner.ts'
import {redBox,curvedIron} from './schoolWing.ts'
import {vineBeds} from './vines.ts'
import {timber,plaster,runoff,netCurtain,timberSash} from './yardWall.ts'
import {lanePlaster,laneRepairs,laneWindows,pair} from './laneWindows.ts'
import {laneArch} from './laneArch.ts'
import {centralBay,rose} from './frontage.ts'
import {enclosure,ladderDetail,rim,slimRail} from './windowDetails.ts'
import {porches} from './entrances.ts'
import {porch} from './terrace.ts'
import {planting} from './beds.ts'
import type {Elevation} from './types.ts'
import {Face,hash} from './masonry.ts'
import {opening,strip,balcony,condenser} from './fittings.ts'

// The three narrow windows between successive loggias follow the block 88
// archive. The glazing and ironwork have since been altered flat by flat.
function barred(f:Face,x:number,y:number,w:number,seed:number,diamond=false,h=1.81,iron=0x4c4842){
  opening(f,x,y,w,h,seed,true)
  rim(f,x,y,w,h,iron===0xbb844d?0x89654c:0xe7ded1,seed)
  const n=Math.ceil(w/.17)
  if(diamond){
    for(let k=0;k<n;k++)for(let j=0;j<8;j++){
      const u=x+w*((k+.5)/n-.5),v=y+(j+.5)*h/8
      for(const a of [-1,1])for(const b of [-1,1])strip(f,u+a*w/(2*n),v,u,v+b*h/16,.165,.021,0x2d2727)
    }
  }else{
    for(let k=0;k<=n;k++)f.box(x+w*(k/n-.5),y,.019,h,.154,.029,iron)
    if(iron===0x442d2e){
      for(let k=0;k<n;k++)for(const j of [.24,.79,1.37])f.box(x+w*((k+.5)/n-.5),y+j+.126*(k%2),w/n,.018,.157,.022,iron)
    }else for(const j of [.23,.54,1.35,1.67])f.box(x,y+j*h/1.81,w,.022,.157,.024,iron)
  }
}
function bow(f:Face,x:number,y:number,small=false){
  const w=small?1.35:2.19,d=small?.51:.78
  const metal=0x51372b
  f.box(x,y-.113,w+.14,.143,d+.034,d+.05,0x79513e)
  for(const a of [-1,1]){
    f.box(x+a*(w/2-.095),y-.26,.083,.16,d-.05,d-.05,metal)
    f.box(x+a*w/2,y+.887,.042,.053,d,d,metal)
    for(let i=0;i<=4;i++)f.box(x+a*w/2,y,.026,.89,d*(i/4),.027,metal,true)
  }
  for(let j=0;j<=14;j++){
    const u=x+w*(j/14-.5)
    f.box(u,y,.026,.89,d,.026,metal,true)
    if(j<14)for(const side of [-1,1])strip(f,u+w/28,y+.56,u+w*(.5+side*.5)/14,y+.3,d+.02,.018,metal)
  }
  for(const h of [.12,.72,.9])f.box(x,y+h,w+.05,.045,d+.02,.06,metal,true)
}
function endWall(f:Face,y:number){
  const w=f.length,gate=f.u>.6,sh=gate?w*.28:w*.51
  const patch=(x:number,y:number,width:number,height:number)=>f.panel(x,y,width,height,.016,0xc5c8c1,f.batches.basement,3.2)
  if(gate)patch(sh,y+4.48,3.1,1.92)
  for(const s of [-1,1]){
    opening(f,sh+s*.535,y+5.04,.565,.84,s+7,true)
    if(!gate)for(const j of [1.48,8.59])opening(f,sh+s*.535,y+j,.58,.89,s+4,true)
  }
  if(!gate){
    for(let i=0;i<20;i++){
      const a=i/20,c=(i+1)/20,drop=(t:number)=>y+4.1-.45*4*t*(1-t)
      strip(f,w*(.32+a*.68),drop(a),w*(.32+c*.68),drop(c),.102,.02,0x353031)
    }
    f.panel(w*.34,y+.6,1.11,.46,.071,0x818984)
    f.panel(w*.34,y+1,1.06,.185,.072,0x547fb0)
    return
  }
  ladderDetail(f,w*.54,y)
  for(const q of [-1,1])patch(sh+q*.537,y+5.98,.87,.63)
  patch(sh+.44,y+1.26,1.13,1.23)
  f.box(sh+.6,y+2.34,.24,.16,.21,.21,0x434342)
  f.box(sh+.6,y+2.37,.17,.078,.228,.03,0xd9cdb4)
  const x=w*.54
  for(const s of [-1,1]){
    f.box(x+s*.292,y+1.96,.045,10.12,.462,.048,0x312f2b,true)
    for(let i=0;i<4;i++)f.box(x+s*.292,y+2.29+2.86*i,.066,.077,.49,.52,0x352f27)
  }
  for(let i=0;i<34;i++)f.box(x,y+2.01+i*.302,.648,.031,.458,.035,0x302c2b,true)
  opening(f,w-.83,y+8.59,.49,1.53,4,true)
  const dish=sh-.81
  for(let i=0;i<28;i++){
    const rim=(a:number):[number,number,number]=>[dish+.41*Math.cos(a),y+9.55+.44*Math.sin(a),.63+.15*Math.cos(a)]
    f.poly([dish,y+9.55,.55],rim(i*Math.PI/14),rim((i+1)*Math.PI/14),[dish,y+9.55,.55],0xe1dcd0)
  }
  strip(f,dish,y+9.4,dish+.31,y+9.48,.85,.034,0x524b45)
  strip(f,dish,y+9.55,sh,y+6.01,.128,.021,0x403932)
  strip(f,sh,y+6.01,w,y+5.76,.075,.018,0x39322b)
  f.tag(5.1,y+.24,5.7,1.49,.037,2)
}
// Use the same family of corrugated panels and shallow glazing as on
// the street side. The mix of open and closed bays here remains inferred.
function courtBalcony(f:Face,x:number,y:number,seed:number,closed:boolean){
  if(closed&&seed%8===0){enclosure(f,x,y);return}
  balcony(f,x,y,2.8,seed,true,closed)
  const color=closed?0xddd8c8:0xabb2ad
  if(closed||hash(seed)>.47){
    sheet(f,x,y+.035,2.71,.857,1.013,color,.065,.85)
    for(const s of [-1,1]){
      f.box(x+s*1.341,y+.016,.051,.94,1.044,.065,0x888276)
      f.box(x+s*1.334,y+.91,.055,.043,1.053,1.05,0x66615b,true)
    }
    if(closed){
      for(let j=-2;j<=2;j++)f.box(x+j*.681,y+.94,.038,1.481,1.049,.05,0xc7c1b6)
      f.box(x,y+2.076,2.77,.024,1.062,.046,0xc6bfb0)
      f.box(x,y+2.49,2.99,.031,1.15,1.17,0x675b50,true)
    }
    f.patina(x,y+.056,2.69,.32,1.028,1)
  }
  f.panel(x,y-.134,2.79,.175,1.048,0xae9e8c,f.batches.basement,1.46)
  f.patina(x,y-.57,2.82,.403,.03,0)
}
function gardenFace(f:Face,y:number,rise:number,height:Elevation){
  const short=f.length<30
  plaster(f,y,short)
  vineBeds(f,height,short)
  const doors=porches(short?1:0,f.length)
  const w=f.length,n=Math.round(w/3.36),step=(w-.95)/n
  for(let i=0;i<n;i++){
    const x=.475+step*(i+.5),seed=i*45+n
    const stair=doors.find(s=>Math.abs(s.center*w-x)<.01)
    for(let j=0;j<3;j++){
      const floor=y+rise*j,sy=floor+1.38,idx=seed+31*j
      if(stair&&j===0){
        porch(f,x,stair,height,idx)
        continue
      }
      if(stair){
        if(!short&&i===1)landingWindow(f,x,sy-.88,j===2)
        else opening(f,x,sy-(short?.565:.88),1.33,1.64,4,true,'landing')
        continue
      }
      if(!short&&i===0&&j===1){gallery(f,x+.25,floor+.429);continue}
      if(!short&&i===2&&j===1){linedBay(f,x-.18,floor+.452);continue}
      const oldFrame=hash(idx+74)>.71
      f.patina(x,sy-.32-hash(idx)*.4,2.04,.315+hash(idx)*.4,.032,2)
      if(j===0){
        // TV5 00:36–41, two narrow diamonds followed by two broad split lights.
        const slim=!short&&(i===2||i===3)
        const red=short&&(i===3||i===4)||slim
        const iron=short?(i<2?0x765033:i<5?0xf3efe8:0x473532):0x442d2e
        const wooden=short&&i===1
        const width=slim?1.041:wooden?1.312:short?1.487:1.595
        // Mean wall grade is 56 cm below the short-wing threshold.
        // The TV5 sill and head align with the next light past the entry.
        const bottom=short?y+2.087:sy+.253
        barred(f,x,bottom,width,slim?2:short?6:5,slim,1.58,iron)
        if(!short&&!slim){
          // Pale curtains, a two-part casement and the narrow rail return
          // are visible behind the staggered grille in the 00:41 close-up.
          for(const side of [-1,1]){
            const xx=x+side*width*.246
            f.box(xx,bottom+.06,width*.47,1.451,.063,.024,0xece8df)
            f.pane(xx,bottom+.089,width*.427,1.392,.069,5,0xd3dfef)
            netCurtain(f,xx,bottom+.134,width*.39,1.331,idx+side*19)
          }
        }
        runoff(f,x,bottom,width,red)
        if(wooden)timberSash(f,x,bottom,width)
      }
      else{
        opening(f,x,sy,1.58,1.81,idx,true)
        if(oldFrame){
          for(const s of [-1,1])f.box(x+.801*s,sy-.024,.048,1.86,.151,.093,0x857364)
          f.box(x,sy+1.812,1.682,.072,.143,.11,0x8b7865)
        }
        rim(f,x,sy,1.58,1.81,idx%4===0?0x947d65:0xe7dfd3,idx)
        if(short&&i===6)timber(f,x-.04,floor+.431,j===2)
        else if(!short&&i===9&&j===1)courtBalcony(f,x,floor+.46,idx,true)
        else if(!short&&i===8&&j===2)bow(f,x,floor+.94,true)
        else if(hash(idx)>.66)condenser(f,x-1.25,sy+.1,true)
      }
    }
  }
  for(const x of [1.03,w-1.03])chippedRender(f,x,y+.967)
}
function laneFace(f:Face,y:number,rise:number){
  lanePlaster(f,y,rise)
  const bay=(f.length-4.4)/12
  for(let i=0;i<13;i++){
    const x=2.2+i*bay
    if(i%4===0){
      if(i===4){laneArch(f,x,y+.89);condenser(f,x-1.463,y+3.11,true)}
      else glazedArch(f,x,y,i,i===0?'striped':i===12?'ivory':'timber')
      veranda(f,x,y+7.84,2.99,i,i<8)
      continue
    }
    if(i===5){
      laneWindows(f,x,y,rise)
      laneRepairs(f,x,y)
      condenser(f,x-.92,y+rise+2.625,true)
    }else if(i===6){
      for(const s of [-1,1])barred(f,x+s*pair.offset,y+1.76,pair.width,2,false,1.52,0x8d8882)
      condenser(f,x-1.73,y+2.57,true)
    }else if(i===3||i===2)barred(f,x,y+1.38,i===3?1.2:1.44,i===3?6:0,true,1.81,0x88786c)
    else barred(f,x,y+1.38,1.43,6+i*3)
    if(i!==5)for(let j=1;j<3;j++){
      const sy=y+rise*j
      if(i===6&&j===2){
        for(const s of [-1,1]){
          const u=x+s*pair.offset,id=s<0?32:35
          opening(f,u,sy+1.38,pair.width,1.81,id,true)
          rim(f,u,sy+1.38,pair.width,1.81,0xe9e7de,id)
        }
        continue
      }
      const door=i%4===2
      const upper=door&&j===2
      opening(f,x,sy+(upper?1.08:door?.55:1.38),1.43,upper?2.11:door?2.64:1.81,i*5+j,true)
      if(i===6&&j===1){
        enclosure(f,x+.31,sy+.57,true)
      }else if(door){
        if(j===2)slimRail(f,x-.055,sy+1.08)
        else if(i===2)curvedIron(f,x,sy+.58)
        else bow(f,x,sy+.58)
      }
      if(!door)rim(f,x,sy+1.38,1.43,1.81,0xc9bfae,i*5+j)
      if((i===2||i===10)&&j===1||i===7&&j===2)condenser(f,x-1.14,sy+3.08,true)
    }
    for(const j of [0,1,2])if(hash(988*i+j)<.61)f.patina(x,y+rise*j+.05,2.23,1.29,.026,2)
    if(i===3)redBox(f,x,y+1.524)
    if(i===11)f.box(x,y+1.26,1.68,.21,.419,.38,0x994f3d)
  }
}
function streetFace(f:Face,y:number,rise:number){
  const mid=f.length*.5
  rose(f,mid+7.19,y)
  for(let i=-4;i<=4;i++){
    const x=mid+i*3.72
    if(Math.abs(i)===4){
      glazedArch(f,x,y,i+13,i===4?'red':'ivory')
      veranda(f,x,y+7.85,2.94,13+i,i===4)
      continue
    }
    if(i===0){
      centralBay(f,x,y,rise)
      veranda(f,x,y+7.85,3.07,7,true)
      continue
    }
    barred(f,x,y+1.38,1.51,12+i,false,1.81,i>0?0xbb844d:0x5f534a)
    for(const j of [0,1,2])f.patina(x,y+rise*j+.05,2.21,1.29,.027,2)
    for(const j of [1,2]){
      const sy=y+j*rise,door=Math.abs(i)===2&&j===1
      opening(f,x,sy+(door?.56:1.38),1.54,door?2.63:1.81,15+i*2+j,true)
      if(door&&i<0)balcony(f,x,sy+.46,2.63,6,true,true)
      if(door&&i>0)bow(f,x,sy+.56)
      if(i===-3&&j===2||i===1&&j===1)condenser(f,x-1.17,sy+1.16,true)
    }
  }
}
// Keep the two courtyard wings and the outer lane off the generic plinth.
// Each of those elevations supplies a wall matched to its own base height.
export function hasHomePlaster(f:Face){
  return f.length>15&&(f.v>.6||f.u>.55&&f.v<-.7)
}
export function homeFace(f:Face,y:number,rise:number,height:Elevation){
  const w=f.length
  // Run-off and eave shade wrap around both wings. A few exterior bays
  // retain pale render repairs next to the darkened face of the cornice.
  f.patina(w/2,y+9.57,w,1.45,.024,0)
  f.patina(w/2,y+.76,w,.87,.024,1)
  if(w<15)endWall(f,y)
  else if(f.u>.55&&f.v<-.7){laneFace(f,y,rise);planting(f,height)}
  else if(f.u<-.75&&f.v<-.5)streetFace(f,y,rise)
  else gardenFace(f,y,rise,height)
  // The short courtyard wing ends at the same corner where the
  // long wing starts. Keep its original service line separate.
  const court=w>15&&f.v>.5
  for(const x of leaders(w,court&&w<30)){
    downspout(f,x,y+3*rise+.66,height,'brown',true,court?y+3.62:undefined)
  }
}
