import * as T from 'three'
import {blink,portraitPart,portraitShader} from './portrait.ts'
import {complexions} from './complexions.ts'

type Skin=T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>
const digits=['thumb','index','middle','ring','pinky']

// Only the player's hands fill the screen: around a mug, on a table. The
// street keeps the plain skin. Everything here is worked out once from the
// rig's bind pose, so no texture or model has to be downloaded for it.

// For every hand vertex: across and along the nail of its finger, whether
// it faces the back of the hand, and how close it is to a joint.
function handDetail(skin:Skin,position:T.BufferAttribute|T.InterleavedBufferAttribute,normal:T.BufferAttribute|T.InterleavedBufferAttribute){
  const {bones,boneInverses}=skin.skeleton
  const bind=(name:string)=>{
    const i=bones.findIndex(b=>b.name===name)
    return i<0?undefined:new T.Vector3().setFromMatrixPosition(boneInverses[i].clone().invert())
  }
  const fingers=['_l','_r'].flatMap(side=>digits.map(name=>[1,2,3].map(i=>bind(name+'_0'+i+side))))
    .filter((f):f is T.Vector3[]=>f.every(Boolean))
  const p=new T.Vector3(),n=new T.Vector3(),d=new T.Vector3()
  const plans=fingers.map(([a,b,c],i)=>{
    const along=c.clone().sub(b).normalize()
    // Fingers rest slightly curled, so the last joint bends to the palm.
    const back=b.clone().sub(a).normalize().sub(along)
    back.addScaledVector(along,-back.dot(along)).normalize()
    const across=new T.Vector3().crossVectors(along,back)
    // Sam's fingertip ends about 27 mm past its last joint.
    let tip=0
    for(let v=0;v<position.count;v++){
      d.fromBufferAttribute(position,v).sub(c)
      const t=d.dot(along)
      if(t>tip&&d.addScaledVector(along,-t).length()<.013)tip=t
    }
    return {a,b,c,along,back,across,tip,width:i%5===0?.0077:i%5===4?.0052:.0063}
  })
  const nail=new Float32Array(position.count*4)
  for(let v=0;v<position.count;v++){
    p.fromBufferAttribute(position,v)
    nail[v*4+1]=9
    if(Math.abs(p.x)<.4)continue
    n.fromBufferAttribute(normal,v)
    let near=.03
    for(const f of plans){
      for(const joint of [f.a,f.b,f.c]){
        const r=joint.distanceTo(p),k=1-T.MathUtils.smoothstep(r,.006,.017)
        nail[v*4+3]=Math.max(nail[v*4+3],k*T.MathUtils.smoothstep(n.dot(f.back),-.1,.6))
      }
      d.copy(p).sub(f.c)
      const t=d.dot(f.along),off=d.addScaledVector(f.along,-t).length()
      if(t<-.002||off>.014||off>near)continue
      near=off
      nail[v*4]=d.dot(f.across)/f.width
      nail[v*4+1]=(f.tip-t)/.0135
      nail[v*4+2]=T.MathUtils.smoothstep(n.dot(f.back),.05,.35)
    }
  }
  return new T.BufferAttribute(nail,4)
}

const noise=`
  float speck(vec3 p){
    p=fract(p*.1031);p+=dot(p,p.zyx+31.32);
    return fract((p.x+p.y)*p.z);
  }
  float mottle(vec3 p){
    vec3 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(mix(speck(i),speck(i+vec3(1,0,0)),f.x),mix(speck(i+vec3(0,1,0)),speck(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(speck(i+vec3(0,0,1)),speck(i+vec3(1,0,1)),f.x),mix(speck(i+vec3(0,1,1)),speck(i+1.),f.x),f.y),f.z);
  }
  // Skin is tiled into tiny lozenges by its creases.
  float crease(vec3 p){
    // Eight cells around the point are enough at this size, not twenty-seven.
    vec3 i=floor(p-.5),f=p-i;
    float a=9.,b=9.;
    for(int z=0;z<=1;z++)for(int y=0;y<=1;y++)for(int x=0;x<=1;x++){
      vec3 g=vec3(x,y,z);
      float s=speck(i+g),d=length(g+vec3(s,fract(s*57.),fract(s*131.))*.6+.2-f);
      if(d<a){b=a;a=d;}else b=min(b,d);
    }
    return smoothstep(0.,.32,b-a);
  }
`

// The street's portrait work, for one fixed face: a man of about thirty with
// light stubble. Lids and brows move with the same shared expression.
type Expression={value:T.Vector4}
function portrait(s:T.WebGLProgramParametersWithUniforms,part:string,expression:Expression,atlas?:ReturnType<typeof complexions>){
  portraitShader(s,part,atlas)
  s.uniforms.expression=expression
  s.vertexShader=s.vertexShader.replace('attribute vec4 features; attribute vec4 expression;',
    'const vec4 features=vec4(.12,.2,.34,5.); uniform vec4 expression;')
}

function finishSkin(material:T.MeshStandardMaterial,elbow:T.Vector3,wrist:T.Vector3,expression:Expression){
  const axis=wrist.clone().sub(elbow),reach=axis.length()
  axis.normalize()
  material.roughness=.5
  material.customProgramCacheKey=()=>'player-skin'
  const atlas=complexions()
  material.onBeforeCompile=s=>{
    portrait(s,'skin',expression,atlas)
    s.uniforms.elbow={value:elbow}
    s.uniforms.forearm={value:new T.Vector4(axis.x,axis.y,axis.z,reach)}
    const varying='varying vec3 skinAt; varying vec4 nail;\n'
    s.vertexShader=varying+'attribute vec4 handDetail;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      skinAt=position;nail=handDetail;
    `)
    s.fragmentShader=varying+'uniform vec3 elbow; uniform vec4 forearm;\n'+s.fragmentShader
      .replace('void main() {',noise+`
      float plate,cuticle;
      void main() {`)
      .replace('#include <map_fragment>',`
      #include <map_fragment>
      float px=length(fwidth(skinAt));
      float limb=smoothstep(.17,.24,abs(skinAt.x));
      vec3 arm=vec3(abs(skinAt.x),skinAt.yz)-elbow;
      float along=dot(arm,forearm.xyz)/forearm.w,palmward=smoothstep(.9,1.1,along);
      {
        // The painted hands are nearly one flat tone. Bring back their own
        // creases, then add the blood that gathers at joints and fingertips.
        vec3 mean=vec3(.71,.475,.325);
        diffuseColor.rgb=mix(diffuseColor.rgb,max(mean*.2,mean+(diffuseColor.rgb-mean)*vec3(1.15,1.2,1.1)),palmward*limb);
        float blood=mottle(skinAt*95.)*.6+mottle(skinAt*260.)*.4;
        float tips=(1.-smoothstep(1.1,2.4,nail.y))*.7;
        float flush_=clamp(nail.w*.42+tips*.5+.36*(blood-.45),0.,1.);
        diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.99,.97,.93),vec3(1.,.78,.73),flush_),limb*.8);
        // Two or three veins run from the wrist to the knuckles.
        float vein=abs(mottle(vec3(skinAt.x*62.,skinAt.y*62.,skinAt.z*17.)+3.)-.5);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.86,.93,.95),(1.-smoothstep(.0,.055,vein))*limb*.42*smoothstep(.35,.9,along)*(1.-tips));
        // Sparse forearm hair, thinning towards the wrist and gone on the hand.
        vec3 side=normalize(cross(forearm.xyz,vec3(0.,1.,0.))),over=cross(side,forearm.xyz);
        vec2 round=vec2(dot(arm,side),dot(arm,over));
        float a=atan(round.y,round.x);
        vec2 hairAt=vec2(a*11.+along*9.,along*34.),cell=floor(hairAt);
        float strand=0.;
        if(px<.0022&&along<1.02)for(int i=0;i<2;i++){
          vec2 q=hairAt+float(i)*vec2(.47,.53);
          vec2 id=floor(q);
          float s1=speck(vec3(id,float(i)+1.));
          vec2 f=fract(q)-.5;
          f.x+=(s1-.5)*.5+f.y*(.7*(fract(s1*31.)-.5))+.25*f.y*f.y;
          strand=max(strand,(1.-smoothstep(.0,.028+px*13.,abs(f.x)))*(1.-smoothstep(.3,.48,abs(f.y)))*step(.3,fract(s1*17.))*min(1.,.0011/max(px*3.,.0002)));
        }
        diffuseColor.rgb*=1.-strand*vec3(.34,.44,.5)*limb*smoothstep(.12,.3,along)*(1.-smoothstep(.86,1.02,along))*(1.-smoothstep(.0006,.0022,px));
      }
      // Nails: a pink plate with a pale moon and a trimmed white edge.
      vec2 on=vec2(nail.x,(nail.y-.52)/.5);
      float shape=pow(abs(on.x),2.6)+pow(abs(on.y),on.y>0.?2.6:3.4);
      float na=max(fwidth(shape),.02);
      plate=(1.-smoothstep(1.-na,1.+na,shape))*smoothstep(.2,.5,nail.z);
      cuticle=(1.-smoothstep(.0,.34,abs(shape-1.08)))*smoothstep(.2,.5,nail.z)*(1.-plate);
      vec3 bed=vec3(.70,.40,.31);
      bed=mix(bed,vec3(.80,.62,.52),(1.-smoothstep(.2,.5,length(vec2(on.x*.7,on.y-1.02))))*.6);
      bed=mix(bed,vec3(.82,.74,.64),smoothstep(.10,.02,nail.y-.06*on.x*on.x));
      diffuseColor.rgb=mix(diffuseColor.rgb,bed,plate*.8);
      diffuseColor.rgb*=1.-cuticle*vec3(.2,.32,.34);
      `)
      .replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor+.1*(mottle(skinAt*700.)-.5),.24,plate);
      `)
      .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      {
        float near=(1.-smoothstep(.00022,.0009,px))*limb*(1.-plate);
        float h=0.;
        if(near>.01){
          h+=.00011*crease(skinAt*820.);
          if(nail.w>.05)h+=.00016*crease(skinAt*vec3(330.,330.,250.))*nail.w;
          h+=.0011*dot(diffuseColor.rgb,vec3(.33))*palmward;
        }
        h*=near;
        h+=.0004*smoothstep(1.3,.95,shape)*smoothstep(.2,.5,nail.z)*(1.-smoothstep(.0008,.002,px));
        vec3 u=dFdx(-vViewPosition),v=dFdy(-vViewPosition);
        vec3 r1=cross(v,normal),r2=cross(normal,u);
        float det=dot(u,r1);
        vec3 grad=(dFdx(h)*r1+dFdy(h)*r2)*sign(det)/max(abs(det),1e-9);
        normal=normalize(normal-grad/(1.+.8*length(grad)));
      }
      `)
      .replace('#include <opaque_fragment>',`
      {
        // Light travels a little way under the skin and comes back red, so
        // the turn into shadow is warm instead of grey.
        vec3 lit=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)/max(diffuseColor.rgb,vec3(.02));
        float level_=dot(lit,vec3(.3,.59,.11));
        float dusk=level_/(level_+.55);
        outgoingLight+=diffuseColor.rgb*lit*mix(vec3(.09,.01,-.01),vec3(0.),dusk)*(1.-plate);
      }
      #include <opaque_fragment>
    `)
  }
}

// Alpha-tested hair, brows and lashes end in hard black steps. Keep the
// solid core and draw its soft fringe over it, blended.
function soften(mesh:Skin,core:number,fringe:number){
  const soft=mesh.material.clone()
  mesh.material.alphaTest=core
  soft.name=mesh.material.name+' fringe'
  soft.alphaTest=fringe
  soft.transparent=true
  soft.depthWrite=false
  const over=new T.SkinnedMesh(mesh.geometry,soft)
  over.name=mesh.name+' fringe'
  over.bind(mesh.skeleton,mesh.bindMatrix)
  over.renderOrder=1
  over.receiveShadow=true
  mesh.parent!.add(over)
  return soft
}

export function playerLook(body:T.Group){
  const skins:Skin[]=[]
  body.traverse(o=>{if(o instanceof T.SkinnedMesh)skins.push(o as Skin)})
  const part=(end:string)=>skins.find(o=>o.material.name.endsWith(end))!
  const skin=part('.body'),{bones,boneInverses}=skin.skeleton
  const bind=(name:string)=>{
    const v=new T.Vector3().setFromMatrixPosition(boneInverses[bones.findIndex(b=>b.name===name)].clone().invert())
    v.x=Math.abs(v.x)
    return v
  }
  const expression={value:new T.Vector4(0,0,1,.22)}
  finishSkin(skin.material,bind('lowerarm_l'),bind('hand_l'),expression)
  for(const o of skins){
    if(o.material!==skin.material)continue
    // The street shares this geometry. Extend a copy that shares its buffers.
    const g=new T.BufferGeometry(),{position,normal}=o.geometry.attributes
    for(const [k,a] of Object.entries(o.geometry.attributes))g.setAttribute(k,a)
    g.setIndex(o.geometry.index)
    g.setAttribute('handDetail',handDetail(skin,position,normal))
    o.geometry=g
  }
  for(const end of ['low-poly','eyebrow001','eyelashes01','short01']){
    const mesh=part(end)
    if(!mesh)continue
    const kind=end==='eyelashes01'?'brows':portraitPart(mesh.material.name)
    const soft=end==='low-poly'?undefined:soften(mesh,end==='short01'?.5:.6,end==='short01'?.06:.03)
    if(!soft)mesh.material.roughness=.2
    for(const m of soft?[mesh.material,soft]:[mesh.material]){
      m.customProgramCacheKey=()=>'player-'+end
      m.onBeforeCompile=s=>{
        // The hair keeps its own cut. Only the face under it has changed.
        if(kind!=='hair')portrait(s,kind,expression)
        else s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
          #include <map_fragment>
          float strand=dot(diffuseColor.rgb,vec3(.33));
          diffuseColor.rgb=vec3(.115,.072,.045)*clamp(.35+strand*26.,.35,2.6);
        `)
      }
    }
  }
  let time=0
  return (dt:number)=>{
    time+=dt
    expression.value.x=blink(20,time)
  }
}
