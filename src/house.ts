import {sheet} from './cladding.ts'
import {gallery,linedBay,landingWindow} from './insideCorner.ts'
import {redBox,curvedIron} from './schoolWing.ts'
import {vineBeds} from './vines.ts'
import {timber,plaster,runoff} from './yardWall.ts'
import {leaf,leafyArch} from './climbers.ts'
import {centralBay,rose} from './frontage.ts'
import {enclosure,ladderDetail,repair,rim,slimRail} from './windowDetails.ts'
import {porches} from './entrances.ts'
import {porch} from './terrace.ts'
import {planting} from './beds.ts'
import type {Elevation} from './types.ts'
import {Face,hash} from './masonry.ts'
import {opening,strip,balcony,condenser} from './fittings.ts'

// The surviving 2015 street photograph shows a two-level opening with vines above an iron grille.
function loggia(f:Face,x:number,y:number,seed:number){
  const r=1.53, top=y+4.62
  f.panel(x,y,2*r,4.63,.045,0x30362e)
  f.pane(x,y+.71,2.78,1.77,.055,3)
  f.panel(x,y-.106,3,.771,.161,0xf4faff)
  for(let i=-9;i<=9;i++){
    const lx=x+i*.149
    f.box(lx,y+.76,.018,1.57,.184,.023,0xf9ffff)
    for(const h of [1.05,1.53,2.01])f.box(lx,y+h,.069,.019,.173,.028,0xd5dfd7)
  }
  for(let i=-2;i<=2;i++)f.box(x+i*.533,y+.75,.051,1.86,.11,.06,0xe3ebee)
  f.pane(x,y+3.03,2.56,1.48,.055,3)
  // The lane photo shows a broad shaded reveal behind a narrow lip.
  for(let j=0;j<24;j++) {
    const a=Math.PI*j/24,b=Math.PI*(j+1)/24
    const point=(angle:number,radius:number,d:number):[number,number,number]=>[x+radius*Math.cos(angle),top+radius*Math.sin(angle),d]
    f.poly([x,top,.044],point(a,r-.13,.046),point(b,r-.13,.046),[x,top,.044],0x39463e)
    f.poly(point(a,r-.13,.046),point(a,r,.24),point(b,r,.24),point(b,r-.13,.046),0x848267)
    f.poly(point(a,r,.24),point(a,r+.044,.24),point(b,r+.044,.24),point(b,r,.24),0xa77f69)
  }
  for(const sign of [-1,1]){
    f.box(x+sign*(r+.028),y,.084,4.66,.23,.26,0xcb9679)
    f.box(x+sign*(r+.014),top-.114,.33,.135,.297,.32,0xe2b697)
  }
  f.box(x,y-.174,3.16,.14,.259,.27,0xe6e1d2)
  f.box(x,y+.678,3.06,.079,.292,.13,0xfffcef)
  // Arched ironwork extends past the upper rail in the oblique facade photograph.
  for(let i=0;i<5;i++){
    const u=x-1.176+i*.588
    for(const s of [-1,1]){
      let a=u,b=y+2.22
      for(let j=0;j<19;j++){
        const turn=j/18*Math.PI*1.84,rad=.131-j*.0057
        const e=u+s*(.13-rad*Math.cos(turn)),g=y+2.22+rad*Math.sin(turn)*1.43
        strip(f,a,b,e,g,.32,.013,0xeeeade)
        a=e;b=g
      }
    }
  }
  // The photographed white apron has broad, diamond-shaped folds.
  // Short triangular caps catch the light beneath each grille post.
  for(let i=-5;i<=5;i++){
    const u=x+i*.263,l=u-.13,r=u+.13
    const bottom=y-.017,top=y+.614
    f.poly([l,bottom,.19],[u,bottom+.084,.295],[u,top-.086,.295],[l,top,.19],0xe8f1fb)
    f.poly([u,bottom+.084,.295],[r,bottom,.19],[r,top,.19],[u,top-.086,.295],0xd6e6f0)
    f.poly([l,bottom,.19],[r,bottom,.19],[u,bottom+.084,.295],[l,bottom,.19],0xf7faff)
    f.poly([l,top,.19],[u,top-.086,.295],[r,top,.19],[l,top,.19],0xc1d2de)
    f.box(u,top-.074,.104,.109,.259,.079,0xebf2fa)
  }
  for(let i=-7;i<=7;i++)f.box(x+.2*i,y+.68,.022,1.93,.242,.03,0xfaf9f1)
  for(const h of [.68,.84,1.96,2.08]) f.box(x,y+h,3.03,.051,.257,.05,0xeef2fa)
  f.box(x,y+2.93,3.06,.16,.27,.27,0x555744)
  for(let j=0;j<2;j++)strip(f,x+1.05,y+2.44+j*.048,x+2.07,y+2.43+j*.052,.39,.023,0x4a3525)
  for(let bar=0;bar<5;bar++){
    for(let i=0;i<14;i++){
      const p=(j:number,r:number):[number,number,number]=>[x-1.176+bar*.588+r*Math.cos(j*Math.PI/14),y+2.1+r*Math.sin(j*Math.PI/14)*1.37,.315]
      f.poly(p(i,.28),p(i,.307),p(i+1,.307),p(i+1,.28),0xf4ffff)
    }
  }
  // A few smaller shoots break the upper silhouette under the arch.
  for(let i=0;i<19;i++){
    const u=x-.52+hash(660+i)*.884,v=y+3.82+hash(840+i)*.34
    const b=f.batches.ivy
    const size=.096+hash(i+87)*.185
    for(const [dx,dy] of [[0,0],[1,0],[1,1],[0,1]])f.vertex(b,[u+size*(2*dx-1),v+size*(2*dy-1),.389+dx*.092],0xadedb4,dx,dy)
    b.quad()
  }
  leafyArch(f,x,y)
  let x0=x+.97
  for(let k=0;k<32;k++){
    const x1=x+1.27+Math.sin(k*.22-.93)*.22
    strip(f,x0,y-1.22+k*.139,x1,y-1.22+(k+1)*.139,.43,.044,0x504d2a)
    x0=x1
  }
  for(let j=0;j<279;j++){
    const sy=Math.pow(hash(seed+j*5),.52)
    const trail=j>=257
    const u=trail?1.27+Math.sin((j-257)*.303-.93)*.22:sy<.49?1.14+Math.sin(sy*11)*.22+hash(seed+j*3)*.11:(hash(seed+j*3)-.5)*(2.54-.31*sy)+.056-.38*sy
    const q=trail?y-1.23+(j-257)*.204:y+.61+sy*3.57-.189*u+.18*Math.cos(u*4.1)+.13*hash(j*71)
    const l=trail||sy<.49?.024+hash(j+seed)*.069:.13+hash(j+seed)*.19,d=.264+hash(seed+j+82)*.207
    if(trail||sy<.49){
      leaf(f,[x+u,q,.472],l*1.67,l*2.05,hash(j+16)*2-1,hash(j*4)-.5,0x61814d,.32)
    }else if(q>y+2.73){
      leaf(f,[x+u,q,d],l,l*1.14,hash(j+21)*2-1,hash(j+42)-.5,0x4c6940,.24)
    }
  }
}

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
function veranda(f:Face,x:number,y:number,width:number,seed:number,white:boolean){
  const wood=white?0xf3eee2:0x785a4a
  f.panel(x,y,width,2.65,.042,0x38332e)
  f.panel(x,y+.042,width-.06,.78,.077,white?wood:0x976f5a,f.batches.stucco)
  const n=white?5:4,span=(width-.13)/n
  for(let j=0;j<n;j++){
    const xx=x+(j-(n-1)*.5)*span
    f.pane(xx,y+.79,span,1.76,.085,(seed+j*3)%12,white?0xffffff:0xbeb2a9)
    f.box(xx-span*.5,y+.81,.041,1.78,.137,.108,wood)
  }
  for(const dy of [.05,.81,2.58])f.box(x,y+dy,width,.076,.171,.19,wood)
  for(const sign of [-1,1])f.box(x+sign*(width/2-.03),y,.082,2.65,.151,.17,wood)
}
function glazedArch(f:Face,x:number,y:number,seed:number,white:boolean){
  const spring=y+5.51,r=1.48,col=white?0xf6efe3:0x926552
  veranda(f,x,y+.89,r*2,seed,white)
  f.panel(x,y+3.54,r*2,1.99,.05,0x473d34)
  for(let j=0;j<24;j++){
    const a=Math.PI*j/24,b=Math.PI*(j+1)/24
    const point=(angle:number,radius:number,d:number):[number,number,number]=>[x+radius*Math.cos(angle),spring+radius*Math.sin(angle),d]
    f.poly([x,spring,.06],point(a,r,.06),point(b,r,.06),[x,spring,.06],white?0x82959c:0x484644)
    f.poly(point(a,r,.06),point(a,r+.027,.19),point(b,r+.027,.19),point(b,r,.06),0x805d4c)
    f.poly(point(a,r-.04,.19),point(a,r+.074,.19),point(b,r+.074,.19),point(b,r-.04,.19),col)
  }
  for(let i=-2;i<=2;i++){
    f.pane(x+i*.585,y+4.37,.58,1.14,.076,(seed+i+5)%12)
    const dx=i*.585+.292
    f.box(x+dx,spring,.035,Math.sqrt(r*r-dx*dx),.158,.061,col)
  }
  f.box(x,y+3.62,r*2,.75,.14,.142,col)
  f.box(x,spring-.023,r*2,.064,.17,.13,col)
  for(const a of [-1,1])f.box(x+a*r,y+.87,.087,4.65,.17,.171,col)
  for(let j=-9;j<=9;j++)f.box(x+j*.16,y+1.61,.019,1.91,.19,.026,white?0xdedbcf:0x2d2826)
  for(const h of [1.61,2,3.19,3.54])f.box(x,y+h,2*r,.029,.204,.028,col)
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
        else opening(f,x,sy-.88,1.33,1.64,4,true,'landing')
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
        const width=slim?1.041:short?1.487:1.595
        const bottom=sy+(short?.18:.253)
        barred(f,x,bottom,width,slim?2:short?6:5,slim,1.58,iron)
        if(!short&&!slim){
          // Pale curtains, a two-part casement and the narrow rail return
          // are visible behind the staggered grille in the 00:41 close-up.
          for(const side of [-1,1]){
            const xx=x+side*width*.246
            f.box(xx,bottom+.06,width*.47,1.451,.063,.024,0xece8df)
            f.pane(xx,bottom+.089,width*.427,1.392,.069,5,0xd3dfef)
            for(let j=-6;j<=6;j++){
              const u=xx+j*.048
              const k=(j+6)%4
              f.panel(u,bottom+.129,.048,1.338,.074,[0xfff8ec,0xe4d5c9,0xcabdb0,0xe6d8cb][k],f.batches.steel,.83,.73)
              f.patina(u,bottom+.128,.048,.409,.077,1)
            }
          }
        }
        runoff(f,x,bottom,width,red)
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
  for(const x of [1.03,w-1.03]){
    for(let i=0;i<30;i++){
      const u=x+(hash(i+Math.round(x*45))-.5)*1.89
      const h=hash(i+17+x*24)**2*.46
      f.panel(u,y+.93+h,hash(i+37)*.066+.007,.022+hash(i+38)*.029,.029,
        i%4===0?0xad9984:0x9b725e,f.batches.stucco,.53)
    }
  }
}
function laneFace(f:Face,y:number,rise:number){
  // A paler patch of roughcast under the open balcony ends before the
  // smoother, ivy-covered section photographed in July 2015.
  f.panel(6.2,y-1.22,12.38,1.997,.028,0xe5d8cb,f.batches.paint,2.96,.82)
  f.patina(6.2,y-.04,12.38,.805,.03,1)
  const bay=(f.length-4.4)/12
  for(let i=0;i<13;i++){
    const x=2.2+i*bay
    if(i%4===0){
      if(i===4){loggia(f,x,y+.89,100);condenser(f,x-1.55,y+3.17,true)}
      else glazedArch(f,x,y,i,i===0||i===12)
      veranda(f,x,y+7.84,2.99,i,i<8)
      continue
    }
    if(i===6){
      for(const dx of [-.74,.74])barred(f,x+dx,y+1.76,.83,6,false,1.52,0xb9b9b3)
      condenser(f,x-1.73,y+2.57,true)
    }else if(i===3||i===2)barred(f,x,y+1.38,i===3?1.2:1.44,i===3?6:0,true,1.81,0x88786c)
    else barred(f,x,y+(i===5?.22:0)+1.38,i===5?1.45:1.43,6+i*3,i===5,i===5?1.59:1.81)
    for(let j=1;j<3;j++){
      const sy=y+rise*j
      const door=i%4===2
      const upper=door&&j===2
      opening(f,x,sy+(upper?1.08:door?.55:1.38),1.43,upper?2.11:door?2.64:1.81,i===5?6:i*5+j,true)
      if(i===6&&j===1){
        enclosure(f,x+.31,sy+.57,true)
      }else if(door){
        if(j===2)slimRail(f,x-.055,sy+1.08)
        else if(i===2)curvedIron(f,x,sy+.58)
        else bow(f,x,sy+.58)
      }
      if(!door)rim(f,x,sy+1.38,1.43,1.81,i===5&&j===1?0xf3f7f7:0xc9bfae,i===5?6:i*5+j)
      if((i===2||i===5||i===10)&&j===1||i===7&&j===2)condenser(f,x-(i===5?.92:1.14),sy+(i===5?2.68:3.08),true)
    }
    if(i===5){
      // Approximate centres from the July 2015 view. Keep the underlying
      // plaster repairs visible and stay behind the grille and window glass.
      for(const [dx,h,width,tall] of [[.51,4.58,1.34,2.95],[-.31,4.09,2.45,1.54],[1.01,6.73,.88,3.66],
        [2.28,3.47,1.29,3.81],[.23,1.42,2.45,1.05],[3.42,1.39,3.85,1.54],[.37,9.04,2.36,1.91]]){
        f.patina(x+dx,y+h-tall/2,width,tall,.029,3)
      }
      const u=x-1.33
      for(let k=0;k<16;k++){
        const p=(j:number):[number,number,number]=>[u+.148*Math.cos(j*Math.PI/8),y+6.95+.148*Math.sin(j*Math.PI/8),.08]
        f.poly([u,y+6.95,.105],p(k),p(k+1),[u,y+6.95,.105],0x666259)
      }
      for(const [j,dx,h,width,tall] of [[1,.81,3.99,.69,1.64],[2,.74,5.04,.49,.81],[3,1.73,4.65,.31,.8],[4,-.14,3.49,1.03,.61],[5,.28,1.02,1.31,.26],[6,1.81,3.18,.31,.59],[7,-.08,7.07,.44,.39]]){
        repair(f,x+dx,y+h,width,tall,j,j%2?0xbabbb6:0xbbada9)
      }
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
      glazedArch(f,x,y,i+13,i===-4)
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
  for(const x of [.38,w-.38]){
    f.box(x,y-.18,.105,rise*3+.82,.153,.139,0x6c5c51)
    for(let i=0;i<5;i++)f.box(x,y+.43+i*2.33,.134,.053,.164,.14,0x473e35)
  }
}
