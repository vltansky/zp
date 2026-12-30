import * as T from 'three'
import {device} from '../deviceProfile.ts'
import {random} from '../geography.ts'
import {nightPower} from '../lampGlow.ts'
import {ownSnow,snowPowder} from '../snowCover.ts'
import {winter} from '../season.ts'

// A New Year tree is seen from arm's length and from across a square, so it is
// built of real boughs: tier over tier of bent fans round a dark core.

function needles(){
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const g=c.getContext('2d')!,r=random(2016)
  const line=(x:number,y:number,u:number,v:number,w:number,ink:string)=>{
    g.strokeStyle=ink;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
  }
  g.lineCap='round'
  line(0,128,500,128,9,'#3d3128')
  for(let i=0;i<38;i++){
    const k=i/38,x=k*476,s=i%2?1:-1,reach=(118-74*k)*(.8+.3*r()),lean=60+38*r()
    const u=Math.min(506,x+lean*(1-.3*k)),v=128+s*reach
    line(x,128,u,v,4.5,'#33402c')
    for(let j=0;j<20;j++){
      const t=j/19,px=x+(u-x)*t,py=128+(v-128)*t,a=Math.atan2(v-128,u-x)
      for(const q of [-1,1]){
        const b=a+q*(.55+.35*r()),l=(15+13*r())*(1-.35*t),tone=r()*.6+.4*t
        line(px,py,px+Math.cos(b)*l,py+Math.sin(b)*l,2.1,`rgb(${20+tone*42|0},${50+tone*62|0},${34+tone*40|0})`)
      }
    }
  }
  // Finish the leader with fine needles instead of a bare cut end.
  for(let j=0;j<52;j++){
    const x=356+j*2.7,side=j%2?1:-1
    line(x,128,x+12+r()*12,128+side*(7+r()*18),2.1,j%3?'#42784b':'#326043')
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=Math.min(8,device.anisotropy)
  return map
}
let shared:T.MeshLambertMaterial|undefined
/** Needles glow a little by themselves at night: hundreds of bulbs hang in them. */
export function foliage(){
  if(shared)return shared
  const m=shared=ownSnow(new T.MeshLambertMaterial({map:needles(),vertexColors:true,side:T.DoubleSide,alphaTest:.36,alphaToCoverage:true}))
  m.customProgramCacheKey=()=>'new-year-spruce'
  m.onBeforeCompile=s=>{
    s.uniforms.nightPower=nightPower
    s.vertexShader='attribute vec4 glow;\nvarying vec4 vGlow;\nvarying vec2 vBough;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvGlow=glow;vBough=uv+position.xz*.7+position.y*.31;')
    // Snow sits in ragged pads on the upper side of each bough.
    s.fragmentShader='uniform float nightPower;\nvarying vec4 vGlow;\nvarying vec2 vBough;\n'+s.fragmentShader.replace('#include <lights_lambert_fragment>',
      `float pad=.43+.25*sin(vBough.x*9.+3.*sin(vBough.y*7.))+.25*sin(vBough.y*13.+vBough.x*5.);
      float fluff=smoothstep(.05,.16,diffuseColor.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,${snowPowder},${winter?'vGlow.a*smoothstep(.34,.66,pad*.75+fluff*.3)':'0.'});
      #include <lights_lambert_fragment>`).replace('#include <aomap_fragment>',
      '#include <aomap_fragment>\nreflectedLight.indirectDiffuse+=diffuseColor.rgb*vGlow.rgb*nightPower*.67;')
  }
  return m
}

export type Tree={h:number;r:number;seed:number;
  /** A factory cone: even, dense, no snow of its own shape. */
  made?:boolean;glow:T.Color}
/** Radius of the crown at a share `t` of the height. */
export const girth=({r,made}:Pick<Tree,'r'|'made'>,t:number)=>r*(made?1-t:(1-t)**.86)*(t<.05?t/.05*.3+.7:1)

// The outer contour follows clusters of long branches. Hang ornaments on
// this same contour so they stay near the tips as the crown narrows.
export function radiusAt(t:Tree,h:number,a:number){
  const edge=t.made?1:1+.048*Math.sin(5*a+9*h)+.037*Math.cos(9*a-17*h)+.022*Math.sin(17*a+31*h)
  return girth(t,h)*edge
}

export function spruce(tree:Tree){
  const {h,r,seed,made,glow}=tree,roll=random(seed),twig=random(seed+49),foot=made?.02:.07
  const xyz:number[]=[],uv:number[]=[],nor:number[]=[],rgb:number[]=[],lit:number[]=[],index:number[]=[]
  const point=(p:readonly number[],n:readonly number[],u:number,v:number,c:number,g:number,snow=0)=>{
    xyz.push(...p);nor.push(...n);uv.push(u,v);rgb.push(c,c,c);lit.push(glow.r*g,glow.g*g,glow.b*g,snow)
    return xyz.length/3-1
  }
  const step=(made?.3:.36)*Math.sqrt(h/9)
  for(let y=h*foot;y<h*.985;y+=step*(1-.45*y/h)){
    const t=y/h,reach=girth(tree,t),wide=made?.55*Math.sqrt(h/9):(.34+.36*Math.sqrt(h/9))*(1-.5*t)
    const count=Math.max(5,Math.ceil(2*Math.PI*reach/(wide*1.05))),turn=roll()*7
    for(let k=0;k<count;k++){
      const a=turn+(k+(roll()-.5)*(made?.2:.7))*2*Math.PI/count,len=radiusAt(tree,t,a)*(made?1:.83+.28*roll())+.12
      const c=Math.cos(a),s=Math.sin(a),drop=len*(made?.42:.3+.16*roll()),tone=.62+.5*roll()
      // Short sprays bend away from the parent limb. Keep the primary
      // silhouette identical on phones and share its atlas and draw call.
      if(!made&&len>1.1){
        for(const side of [-1,1]){
          const root=.6+twig()*.19,angle=a+side*(.43+twig()*.48)
          const span=Math.min(len*.39,1.3),dx=Math.cos(angle),dz=Math.sin(angle)
          const first=xyz.length/3
          const fall=span*(.09+.34*twig()),bank=twig()*1.9-.95
          const anchor=y-drop*(root-.12)/.88+.13*len*Math.max(0,(root-.648)/.352)
          for(const u of [0,.62,1])for(const v of [-1,1]){
            const off=v*span*(.27-.13*u)
            point([c*len*root+dx*span*u-dz*off,anchor-fall*u+.14*span*u**4+off*bank,
              s*len*root+dz*span*u+dx*off],[dx*.5,.81,dz*.5],u,(v+1)*.5,tone*(.65+.5*u),.45+.39*u,.18+.44*twig())
          }
          index.push(first,first+1,first+2,first+2,first+1,first+3,first+2,first+3,first+4,first+4,first+3,first+5)
        }
      }
      // One fan lies on the bough, the other hangs under it.
      for(const tilt of [roll()*.5-.25,1.25+.5*roll()]){
        const load=made?.12:tilt<1?.28+.48*twig():.065
        const w=wide*(.62+.2*roll()),ct=Math.cos(tilt),st=Math.sin(tilt),first=xyz.length/3
        for(const [i,e] of [0,.6,1].entries()){
          const out=len*(.12+.88*e),lift=-drop*e+(e===1&&!made?.13*len:0)
          for(const q of [-1,1]){
            const across=q*w*(i===2?.56:1)
            point([c*out-s*across*ct,y+lift+across*st,s*out+c*across*ct],
              [c*.62,.68,s*.62],e,(q+1)/2,tone*(.36+.76*e),.14+.87*e,load*(.25+.75*e))
          }
        }
        index.push(first,first+1,first+2,first+2,first+1,first+3,first+2,first+3,first+4,first+4,first+3,first+5)
      }
    }
  }
  // The core closes the view through the crown, the stem carries it.
  const core=(a:number,b:number,ra:number,rb:number,tone:number)=>{
    const n=10,first=xyz.length/3
    for(let i=0;i<=n;i++){
      const q=i/n*2*Math.PI,c=Math.cos(q),s=Math.sin(q)
      point([c*ra,a,s*ra],[c,.3,s],.02,.5,tone,.1);point([c*rb,b,s*rb],[c,.3,s],.02,.5,tone,.1)
      if(i<n)index.push(first+2*i,first+2*i+1,first+2*i+2,first+2*i+2,first+2*i+1,first+2*i+3)
    }
  }
  core(h*foot*.6,h*.94,r*(made?.8:.5),.02,.4)
  if(!made)core(-.3,h*.3,h*.018,h*.014,.9)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('glow',new T.Float32BufferAttribute(lit,4))
  g.setIndex(index)
  const mesh=new T.Mesh(g,foliage())
  mesh.castShadow=mesh.receiveShadow=true
  mesh.name='New Year tree'
  return mesh
}
