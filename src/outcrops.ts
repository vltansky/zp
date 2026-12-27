import {chornaFaces} from './khortytsia/chornaFaces.ts'
import {coveBank,coveStones} from './khortytsia/sovutynaShallows.ts'
import {shoreFinish,shoreUV} from './bedrock.ts'
import {bowlStone} from './khortytsia/threeStacks.ts'
import {bowlWater} from './khortytsia/bowlWater.ts'
import {lipStones} from './khortytsia/rockLip.ts'
import {bankFaces,cliffFaces,quarryFaces} from './cliffFaces.ts'
import {graniteRidge} from './graniteRidge.ts'
import {coinPile,ledge} from './coins.ts'
import {carvedStone} from './stoneFigure.ts'
import * as T from 'three'
import {Batch} from './streetBatch.ts'
import {key,random,type Cell,type World} from './geography.ts'
import {leaves} from './foliage.ts'
import {localColor,localNormal} from './surfaceLayers.ts'

export const granite=new T.MeshStandardMaterial({roughness:.93,color:0xffffff})
granite.onBeforeCompile=s=>{
  s.uniforms.cliffMap=localColor
  s.uniforms.fractures=localNormal
  s.vertexShader='varying vec3 stonePosition;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    stonePosition=(instanceMatrix*vec4(position,1.)).xyz;`)
  s.fragmentShader='uniform highp sampler2DArray cliffMap, fractures; varying vec3 stonePosition;\n'+s.fragmentShader
    .replace('#include <map_fragment>',`
    vec3 p=stonePosition*.54;
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    vec3 plane=pow(abs(n),vec3(5.));
    plane/=dot(plane,vec3(1.));
    vec3 stone=texture(cliffMap,vec3(p.zy,5.)).rgb*plane.x+
      texture(cliffMap,vec3(p.xz,5.)).rgb*plane.y+texture(cliffMap,vec3(p.xy,5.)).rgb*plane.z;
    vec3 bankColor=mix(stone,vec3(dot(stone,vec3(.25,.63,.12))),.57)*.91;
    #ifdef SHORE_ROCK
      vec3 bankPoint=stonePosition;
      vec3 bankNormal=n;
      float bankGrain=stone.g;
      vec3 rockFleck=texture(cliffMap,vec3(${shoreUV},5.)).rgb;
      ${shoreFinish}
    #else
      bankColor*=.61+.39*smoothstep(14.52,15.09,stonePosition.y);
    #endif
    diffuseColor.rgb*=bankColor;`)
    .replace('#include <normal_fragment_maps>',`
    vec2 a=texture(fractures,vec3(p.zy,3.)).rg-.5;
    vec2 b=texture(fractures,vec3(p.xz,3.)).rg-.5;
    vec2 c=texture(fractures,vec3(p.xy,3.)).rg-.5;
    normal=normalize(normal+mat3(viewMatrix)*(vec3(0.,a.yx)*plane.x+
      vec3(b.x,0.,b.y)*plane.y+vec3(c,0.)*plane.z)*1.52);`)
}

granite.customProgramCacheKey=()=>'granite'
// Only natural rock gets river staining. The memorials share the base scan.
const riverStone=granite.clone()
riverStone.onBeforeCompile=(shader,renderer)=>{
  granite.onBeforeCompile(shader,renderer)
  shader.fragmentShader='#define SHORE_ROCK\n'+shader.fragmentShader
}
riverStone.customProgramCacheKey=()=>'river-stone'
const ridgeMaterial=riverStone.clone()
ridgeMaterial.vertexColors=true
ridgeMaterial.onBeforeCompile=riverStone.onBeforeCompile
ridgeMaterial.customProgramCacheKey=riverStone.customProgramCacheKey

function broken(detail:number,split=false){
  const g=new T.IcosahedronGeometry(1,detail)
  const p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    // Fracture across two intersecting planes. Duplicated vertices use
    // direction alone so neighbouring facets meet after displacement.
    const r=1+.08*Math.sin(x*8-z*4)*Math.cos(y*9+z*3)+.055*Math.sin(13*z+x*7)
    const cut=(a:number)=>Math.sign(a)*Math.pow(Math.abs(a),.72)*r
    if(split){
      const side=Math.min(.72-.28*y+.12*z,cut(x))
      const top=Math.min(.84+side*.26,.77+z*.39,cut(y))
      p.setXYZ(i,side,top,Math.max(-.62+.27*x,cut(z)*.86))
    }else p.setXYZ(i,cut(x)+y*.17,Math.min(.81+x*.22-z*.18,cut(y)),cut(z)*.73+y*.13)
  }
  g.computeVertexNormals()
  return g
}
export const slabs=broken(3)
const grit=broken(0),chips=broken(1),fractured=broken(1,true),spray=new T.PlaneGeometry()
export function outcrops(w:World,cell:Cell,batch:Batch,lod:number){
  if(lod<2)drift(w,cell,batch,lod)
  if(cell.rockShelves)rockLip(cell,batch,lod)
  const shore=random(key(cell.i,cell.j)^1844)
  if(lod<2&&cell.stone){
    for(const s of coveStones(w,cell,lod)){
      const {x,z,angle,roll,length,width,height,shade}=s
      const y=w.height(x,z)
      const q=new T.Quaternion().setFromEuler(new T.Euler(-roll*.7,angle,roll,'YXZ'))
      batch.stamp(s.major&&roll<-.08?slabs:angle>.15?fractured:chips,riverStone,
        x,y-.07*height,z,length,height,width,q,new T.Color(shade,shade*.96,shade*.91))
      if(lod===0&&!w.wet(x,z))batch.shadow(x,y,z,length*2.65,width*2.4,angle)
    }
    for(let k=0;k<1024;k++){
      const i=k%32,j=k>>5
      if(cell.stone[j*33+i]<89)continue
      const a=cell.i*128+i*4,b=cell.j*128+j*4
      const state=w.wet(a,b)
      if(state===w.wet(a+4,b)&&state===w.wet(a,b+4)&&state===w.wet(a+4,b+4))continue
      // The lip below the Sich breaks into short fans of interlocking
      // stones. A separate seed preserves the placement of fine scree.
      if(a> -2460&&a< -2250&&b> -965&&b<270&&!coveBank(a,b)){
        const scatter=random(Math.imul(a,92821)^Math.imul(b,68917))
        const band=Math.sin(a*.27+b*.14)+.57*Math.cos(a*.43-b*.35)
        if(band>-.28){
          const u=a+scatter()*4,v=b+scatter()*4
          const count=Math.floor(6+band*6)
          for(let n=0;n<count;n++){
            const phi=n*2.4,reach=Math.sqrt(n)*.67
            const x=u+Math.cos(phi)*reach,z=v+Math.sin(phi)*reach
            const r=.21+.44*scatter(),h=Math.min(.43,r*(.5+.58*scatter()))
            const tint=.29+scatter()*.43
            if(lod>0&&r<.36||w.pierAt(x,z))continue
            const y=w.height(x,z)
            if(y>14.87||Math.abs(w.height(x+1,z)-y)>.4)continue
            const {d,edge}=w.street(x,z)
            if(edge&&d<edge.r.w/2+r+.6)continue
            const q=new T.Quaternion().setFromEuler(new T.Euler(.24*Math.sin(phi),.48+.66*Math.sin(n*7+v),.24*Math.cos(n),'YXZ'))
            batch.stamp(n%3?fractured:chips,riverStone,x,y-h*.1,z,r,h,r*.94,q,new T.Color(tint*.9,tint*.94,tint))
            if(lod===0&&!w.wet(x,z))batch.shadow(x,y,z,r*2.9,r*2.25,phi)
          }
        }
      }
      // Place a broken strand on both sides of the surveyed edge. A
      // shallow rock only protrudes a few centimetres above the water.
      for(let s=0;s<12;s++){
        const x=a+shore()*4,z=b+shore()*4,r=.046+.34*shore()**3
        const angle=shore()*Math.PI*2,shade=.46+shore()*.76
        if((lod>0&&r<.23)||w.pierAt(x,z))continue
        const y=w.height(x,z)
        if(y>14.9||Math.abs(w.height(x+1,z)-y)>.5)continue
        const q=new T.Quaternion().setFromEuler(new T.Euler(.3,angle,.14,'YXZ'))
        batch.stamp(r>.18?chips:grit,riverStone,x,y-r*.12,z,r*1.24,r*.82,r,q,new T.Color(shade,shade,shade))
        if(lod===0&&!w.wet(x,z)&&r>.16)batch.shadow(x,y,z,r*3.6,r*2.5,angle)
      }
    }
  }
  const rng=random(key(cell.i,cell.j)^573211)
  if(lod===0)for(const {x,z,r,shade} of cell.rocks??[]){
    if(w.wet(x,z))continue
    // Fine scree is decorative. Keep it rooted below the walking surface
    // and clear of surveyed paths, even when the coarse rock lies uphill.
    const n=3+Math.floor(rng()*7)
    for(let i=0;i<n;i++){
      const phi=rng()*6.28,d=(r+.32)*(1.04+rng()*1.31)
      const a=x+d*Math.cos(phi),b=z+d*Math.sin(phi)
      const radius=.04+rng()**2*.21
      const y=w.height(a,b)
      if(w.wet(a,b)||w.pierAt(a,b))continue
      const {edge, d:gap}=w.street(a,b)
      if(edge&&gap<edge.r.w*.5+.47)continue
      const q=new T.Quaternion().setFromEuler(new T.Euler(.3,phi,.16,'YXZ'))
      const tint=shade*(.77+rng()*.51)
      batch.stamp(grit,riverStone,a,y,b,radius,radius*.72,radius,q,new T.Color(tint,tint,tint))
      if(radius>.13)batch.shadow(a,y,b,radius*3.34,radius*2.57,phi)
      if(i||rng()>.42||y<14.56)continue
      const size=.53+rng()**2*1.32
      for(let k=0;k<4;k++){
        const t=k*2.399+phi,h=size*(.78+rng()*.56)
        const rot=new T.Quaternion().setFromEuler(new T.Euler(.17,t,.16,'YXZ'))
        batch.stamp(spray,leaves[0],a+.18*h*Math.sin(t),y+h*.28,b+.18*h*Math.cos(t),
          h*1.46,h,1,rot,k%2===0?0x98a15e:0xa19965)
      }
      batch.shadow(a,y,b,size*1.71)
    }
  }
  for(const {x,z,y,r,height,angle,shade,face,toe,gateBase,quarryBase,chorna,bankDip} of cell.rocks??[]){
    if(bankDip!==undefined){
      // Keep the direction of fall across dry blocks and submerged tips.
      // The upper pieces have a cross joint visible from the beach.
      const high=height>1.25
      const q=new T.Quaternion().setFromEuler(new T.Euler(-.14,angle,bankDip,'YXZ'))
      const shape=high?bankFaces[Math.floor(Math.abs(x*7+z*13))%bankFaces.length]:r>1?slabs:fractured
      batch.stamp(shape,high?ridgeMaterial:riverStone,x,y-height*.06,z,r,height,r*.89,q,
        new T.Color(shade*1.05,shade*.96,shade*.91))
      if(lod===0&&!w.wet(x,z))batch.shadow(x,y,z,r*2.85,r*2.25,angle)
      continue
    }
    if(chorna!==undefined){
      const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle)
      batch.stamp(chornaFaces[chorna],ridgeMaterial,x,14.32,z,r*1.26,y+height-14.32,r*.89,
        q,new T.Color(shade,shade*.97,shade*.92))
      continue
    }
    if(quarryBase!==undefined){
      const phase=Math.floor(Math.abs(x*17+z*11))%quarryFaces.length
      const h=(y+height-quarryBase)/1.86
      // Short, tilted shoulders flank the broad central cut. Vary the
      // depth independently of width so the joints break up in profile.
      const rake=.06+.15*Math.cos(z*1.7)
      const q=new T.Quaternion().setFromEuler(new T.Euler(rake,angle,.16*Math.sin(z),'YXZ'))
      batch.stamp(quarryFaces[phase],ridgeMaterial,x,quarryBase+h,z,r*(1.39+.22*Math.cos(x)),h,r*(.8+.21*Math.sin(z*2)),
        q,new T.Color(shade,shade*.97,shade*.93))
      continue
    }
    if(gateBase!==undefined){
      // The recessed front of each tier faces the bed. The backs step
      // into the terrain and overlap so the joints stay closed from below.
      const phase=Math.floor(Math.abs(x*17+z*11))%cliffFaces.length
      const span=y+height-gateBase
      const count=span>10?3:2
      const split=.11*Math.sin(x+z*2.3)
      for(let i=0;i<count;i++){
        const low=i===0?0:i/count+split,high=i===count-1?1:(i+1)/count+split
        const h=span*(high-low),tilt=Math.sin(z*3+i*2.4)
        // A transverse joint becomes a vertical split at the protruding
        // noses. Exchange the scales to keep the wall out of the passage.
        const vertical=tilt>.44
        const roll=.21*tilt+(vertical?Math.PI/2:0)
        const q=new T.Quaternion().setFromEuler(new T.Euler(.1+.09*tilt,angle+.22*tilt,roll,'YXZ'))
        const step=(i/(count-1)-.5)*1.19
        const tint=shade*(.8+.16*i+.08*tilt),width=r*(1.24+.18*tilt)
        batch.stamp(cliffFaces[(i+phase)%cliffFaces.length],ridgeMaterial,
          x+step*Math.sin(angle),gateBase+low*span+.49*h,z+step*Math.cos(angle),
          vertical?h*.74:width,vertical?width:h*.74,r*(1.11+.14*tilt),q,new T.Color(tint,tint*.98,tint*.94))
      }
      continue
    }
    if(toe){
      // Sink the lower section through the bench. The upper lip tips
      // toward the river, with cross joints alternating along the ledge.
      const phase=Math.floor(Math.abs(x*17+z*11))%cliffFaces.length
      const roll=.36*Math.sin(x*1.7+z*.6)
      const q=new T.Quaternion().setFromEuler(new T.Euler(-.22+roll*.46,angle,roll,'YXZ'))
      batch.stamp(cliffFaces[phase],ridgeMaterial,x,y+height*.24,z,r,height*.89,r*.94,
        q,new T.Color(shade,shade*.91,shade*.85))
      if(lod===0)batch.shadow(x,y,z,r*3.1,r*2.62,angle)
      continue
    }
    if(face){
      const ribs=x< -3500&&z< -850
      const highBank=ribs&&x> -3830&&x< -3550&&z< -1040
      const stairs=x> -3517&&x< -3200&&z< -1100
      const quarry=x> -2420&&x< -2300&&z> -500&&z< -310
      // Face the recessed side downhill. The high ribs at Chorna and the
      // low, tilted quarry shelves use the same collision centres at all LODs.
      const phase=Math.floor(Math.abs(x*17+z*11))%cliffFaces.length
      const dip=Math.sin(.42*x+.21*z)
      for(let i=0;i<3;i++){
        const offset=(i-1)*r*(ribs?.54:.63)
        const joint=Math.sin(x*1.72+z*.87+i*2.4)
        const pitch=ribs?.13:quarry?-.21:-.16
        const roll=(ribs?.09:.29)*dip+.14*Math.cos(z+i*3)
        // Turn some joints across the bedding. Swap the scales as well so
        // the cross-cut does not turn a tall rib into a wide overhang.
        const across=joint>(ribs?-.16:stairs?.73:.43)
        const turn=across?Math.PI/2:0
        const q=new T.Quaternion().setFromEuler(new T.Euler(pitch+.09*joint,angle+.17*joint,roll+turn,'YXZ'))
        const width=r*(highBank?.62:ribs?.47:.69+.08*joint)
        const tint=shade*(ribs?.96:1.14)*(.94+.16*Math.cos(z*4+i))
        const h=height*(highBank?.72:ribs?1.04:quarry?.66:stairs?.53:.73)
        const level=y-h*(.18+.13*joint)+(stairs?(1-i)*.21*h:offset*roll)
        batch.stamp(cliffFaces[(i+phase)%cliffFaces.length],ridgeMaterial,
          x+Math.cos(angle)*offset,level,z-Math.sin(angle)*offset,
          across?h:width,across?width:h,r*(stairs?1.22:1.04),q,new T.Color(tint,tint*.96,tint*.99))
      }
      // A lower tilted plate ties the projecting ledges back to the slope.
      // Stay inside the original spread of the three ribs at path height.
      const q=new T.Quaternion().setFromEuler(new T.Euler(-.38,angle+.24*dip,-.18*dip,'YXZ'))
      const foot=r*(.22+.09*dip)
      batch.stamp(cliffFaces[(phase+1)%cliffFaces.length],ridgeMaterial,
        x-Math.sin(angle)*foot,y-height*(ribs?.43:.31),z-Math.cos(angle)*foot,
        r*1.08,height*.39,r*.88,q,new T.Color(shade*.93,shade*.9,shade*.88))
      continue
    }
    if(lod>0&&r<.3)continue
    if(y===14.5&&w.wet(x,z)){
      // One split boulder shares its footprint between two weathered
      // pieces. Bury the seam and leave a different amount of each crown dry.
      const strike=Math.sin(x*13.3-z*1.7),split=r>.63&&strike<.62
      const along=Math.cos(angle),across=Math.sin(angle)
      for(let side=0;side<=(split?1:0);side++){
        const offset=split?(side?.48:-.32)*r:0
        const width=r*(split?(side?.41:.61):.92)
        const h=height*(side?.63:1)
        const tint=shade*(side?.84:1)
        const q=new T.Quaternion().setFromEuler(new T.Euler(.16*strike,angle+.21*side,.17*strike-.1*side,'YXZ'))
        batch.stamp(side||strike>0?fractured:lod===0&&r>.51?slabs:chips,riverStone,x+along*offset,y-.06*h,z-across*offset,
          width,h,r*(side?.72:1.04+.24*strike),q,new T.Color(tint*.89,tint*.94,tint))
      }
      continue
    }
    const q=new T.Quaternion().setFromEuler(new T.Euler(-.22,angle,.09,'YXZ'))
    batch.stamp(lod===0&&r>.31?slabs:chips,riverStone,x,y-.23*height,z,r*1.22,height,r,q,new T.Color(shade,shade,shade))
    if(lod===0&&r>.28)batch.shadow(x,y,z,r*3.45,r*2.73,angle)
  }
}

export function permanentGranite(w:World){
  // The horizon uses reserved depth. A submerged mesh would show through
  // the distant water after the last local terrain tile drops out.
  const crown=chips.clone()
  const vertices=crown.getAttribute('position')
  for(let i=0;i<vertices.count;i++)vertices.setY(i,Math.max(-.01,vertices.getY(i)))
  crown.computeVertexNormals()
  const groups=new Map<number,typeof w.formations>()
  const result=new T.Group()
  const batch=new Batch()
  for(const rock of w.formations){
    const {x,y,z,figure,formation}=rock
    if(figure){
      batch.stamp(carvedStone(),granite,x,y+.24,z,1,1,1,new T.Quaternion(),new T.Color(1.72,1.56,1.27))
      for(let i=0;i<9;i++){
        const a=i*2.4,d=.62+.12*Math.sin(i*7)
        batch.stamp(slabs,granite,x+d*Math.sin(a),y+.04,z+d*Math.cos(a),.51,.42+.12*Math.sin(i*4),.53,
          new T.Quaternion().setFromEuler(new T.Euler(.18,a,.25)),0xe8e2dc)
      }
      // Two rounded boulders on the river side, and the flat stone for coins.
      for(const [u,v,r] of [[-1.05,-.72,.5],[.72,-1.12,.42]])batch.stamp(crown,granite,x+u,y-.04,z+v,r,r*1.15,r*1.1,new T.Quaternion(),new T.Color(1.3,1.22,1.08))
      batch.block(x,y+ledge.top-.21,z+ledge.z,ledge.width,.42,ledge.depth,0x8d8474)
      result.add(coinPile(y))
      batch.block(x-.91,y+.18,z+.55,.035,.58,.035,0x51392b)
      batch.block(x-.91,y+.45,z+.55,.32,.21,.035,0x72503b,-.22)
      continue
    }
    if(formation){
      if(!groups.has(formation))groups.set(formation,[])
      groups.get(formation)!.push(rock)
    }
  }
  // The granite shader projects textures in world space via instanceMatrix.
  for(const rocks of groups.values()){
    const bowl=bowlStone(rocks)
    if(bowl)result.add(bowlWater(bowl))
    batch.stamp(graniteRidge(rocks),ridgeMaterial,0,0,0,1,1,1,new T.Quaternion(),0xffffff)
  }
  result.add(batch.finish(true))
  return result
}

// Low, broken scrub follows the dry back of the sand. Keep the walking
// corridor open and use the same clumps on both sides of a detail switch.
function beachScrub(w:World,batch:Batch,x:number,z:number){
  const cover=Math.sin(.23*x+.07*z)+.61*Math.sin(.53*z-.18*x)
  if(cover<-.38||w.wet(x,z)||w.pierAt(x,z)||w.wall(x,z,1.4))return
  const {edge,d}=w.street(x,z)
  if(edge&&d<edge.r.w*.5+1.65)return
  const y=w.height(x,z)
  if(y<14.62||y>22)return
  const rng=random(Math.round(x*1739-z*2411))
  const size=1.24+.86*cover+rng()
  for(let i=0;i<5;i++){
    const a=i*2.4+rng()*.7,h=size*(.69+rng()*.51)
    const q=new T.Quaternion().setFromEuler(new T.Euler(.28,a,.24,'YXZ'))
    batch.stamp(spray,leaves[0],x+.28*h*Math.sin(a),y+h*.34,z+.28*h*Math.cos(a),
      1.36*h,h,1,q,i%2?0x88904a:0xa4aa5c)
  }
  batch.shadow(x,y,z,size*2.1,size*1.61)
}

// Each fragment owns its
// landing point, not its source segment, so nudged chips cross tile seams.
function drift(w:World,c:Cell,batch:Batch,lod:number){
  const left=c.i*128,top=c.j*128
  for(const {woodedShore,p} of c.areas){
    if(!woodedShore)continue
    for(let i=0;i<p.length;i++){
      const [a,b]=p[i],[u,v]=p[(i+1)%p.length]
      if(Math.max(a,u)<left-3||Math.min(a,u)>left+131||Math.max(b,v)<top-3||Math.min(b,v)>top+131)continue
      const n=Math.ceil(Math.hypot(u-a,v-b)/.65)
      for(let k=0;k<n;k++){
        const x=a+(u-a)*k/n,z=b+(v-b)*k/n
        if(!w.wet(x+.5,z)&&!w.wet(x-.5,z)&&!w.wet(x,z+.5)&&!w.wet(x,z-.5)){
          if(k%3===0&&x>=left&&x<left+128&&z>=top&&z<top+128)beachScrub(w,batch,x,z)
          continue
        }
        const rng=random(Math.round(x*1181+z*739))
        const shoal=Math.sin(x*.74+z*.24)+.7*Math.cos(z*.84-x*.32)
        if(shoal<-.3)continue
        const r=.035+rng()**5*(.12+.13*shoal)
        if(lod>0&&r<.25)continue
        const px=x+(rng()-.5)*2.4,pz=z+(rng()-.5)*2.4
        if(px<left||px>=left+128||pz<top||pz>=top+128||w.pierAt(px,pz))continue
        const y=w.height(px,pz)
        if(y>15)continue
        const q=new T.Quaternion().setFromEuler(new T.Euler(.13,rng()*6.28,.16,'YXZ'))
        const value=.48+rng()*.68
        batch.stamp(r>.21?chips:grit,riverStone,px,y,pz,r*1.26,r*.65,r,q,new T.Color(value,value*.93,value*.82))
      }
    }
  }
}

function rockLip(cell:Cell,batch:Batch,lod:number){
  for(const p of cell.rockShelves??[]){
    for(const {x,z,yaw,length,width,height,tint,major} of lipStones(p,lod)){
      // Assign ownership after displacement, within the shelf index margin.
      if(Math.floor(x/128)!==cell.i||Math.floor(z/128)!==cell.j)continue
      const q=new T.Quaternion().setFromEuler(new T.Euler(.045*Math.sin(z),yaw,-.055,'YXZ'))
      batch.stamp(major||length>.56?fractured:chips,riverStone,x,14.48,z,length,height,width,
        q,new T.Color(tint,tint*.98,tint*.94))
    }
  }
}
