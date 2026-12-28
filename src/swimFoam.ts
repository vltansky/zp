import * as T from 'three'
import {skyDay} from './skyLighting.ts'
import type {Stroke} from './swimming.ts'

// Rings, a trail of foam and drops around swimmers: one flat sheet each and
// one cloud of points. Drawn over the water only, see boatWake.ts for the
// reason the alpha of the target is left alone.
const sheets=8,drops=140
const blend={transparent:true,depthWrite:false,fog:true,
  blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor} as const

export function swimFoam(){
  const group=new T.Group()
  group.name='swim-foam'
  const plane=new T.PlaneGeometry(1,1,1,1).rotateX(-Math.PI/2),state=new T.InstancedBufferAttribute(new Float32Array(sheets*4),4)
  state.setUsage(T.DynamicDrawUsage);plane.setAttribute('state',state)
  // The shader spreads the unit square to 5 by 7 metres.
  plane.boundingSphere=new T.Sphere(new T.Vector3(0,0,1.6),4.4)
  const seconds={value:0}
  const water=new T.ShaderMaterial({...blend,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),seconds,skyDay},
    // state: lean, crawl, cycle and the age of the last splash.
    vertexShader:`
      attribute vec4 state;
      varying vec4 stroke;varying vec2 at,ground;
      #include <fog_pars_vertex>
      void main(){
        // Metres in the swimmer's frame: x to the right, y behind the head.
        at=vec2(position.x*5.,position.z*7.+1.6);
        stroke=state;
        vec4 world=modelMatrix*instanceMatrix*vec4(at.x,.03,at.y,1.);
        // Small numbers: the noise loses its grain far from the origin.
        ground=world.xz-64.*floor(instanceMatrix[3].xz/64.);
        vec4 mvPosition=viewMatrix*world;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform float seconds,skyDay;
      varying vec4 stroke;varying vec2 at,ground;
      #include <fog_pars_fragment>
      float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float churn=noise(ground*8.+seconds*.4)*.5+noise(ground*21.-seconds*.7)*.32+noise(ground*47.)*.18;
        float d=length(at),edge=1.-smoothstep(1.5,2.4,max(abs(at.x),d*.75-1.1));
        // Ripples walk outwards from a body at rest.
        float rest=1.-stroke.x;
        float rings=pow(.5+.5*sin(d*9.-seconds*5.),6.)*exp(-d*1.25)*smoothstep(.2,.45,d)*rest*.5;
        // Swimming leaves a narrow strip with crests on both sides.
        float back=max(0.,at.y),side=abs(at.x),width=.26+back*.13;
        float crest=smoothstep(width*.55,width,side)*(1.-smoothstep(width,width*1.25+.05,side))*smoothstep(-.55,.15,at.y)*exp(-back*.75)*.5;
        float feet=exp(-7.*(at.x*at.x+pow((at.y-1.6)*.6,2.)))*(.08+.8*stroke.y);
        float hands=exp(-22.*(pow(side-.33,2.)+pow(at.y+.45,2.)))*stroke.y*.7;
        float wake=stroke.x*(crest+feet+hands+.22*exp(-back*1.1)*(1.-smoothstep(.1,width,side))*smoothstep(-.1,.3,at.y));
        float age=stroke.w,front=age*1.9;
        float burst=age<2.2?(exp(-3.*abs(d-front))*.9+exp(-d*1.6)*(1.-age/2.2))*(1.-age/2.2):0.;
        float foam=(wake+burst)*smoothstep(.4,.7,churn+.12*(wake+burst))+rings*(.5+.5*churn);
        if(stroke.x<0.){
          float radius=age*1.25;
          float crest1=exp(-22.*abs(d-radius));
          float crest2=exp(-28.*abs(d-radius*.62));
          foam=(crest1+.6*crest2+exp(-6.*d-5.*age))*(1.5-age)*(.7+churn);
        }
        float alpha=clamp(foam*edge*.85,0.,.72);
        if(alpha<.004)discard;
        gl_FragColor=vec4(vec3(.74,.8,.81)*mix(.05,1.,skyDay),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`})
  const mesh=new T.InstancedMesh(plane,water,sheets)
  mesh.count=0;mesh.renderOrder=2
  // Drops fly in the vertex shader. A splash only writes where they start.
  const cloud=new T.BufferGeometry(),from=new T.BufferAttribute(new Float32Array(drops*4),4),speed=new T.BufferAttribute(new Float32Array(drops*3),3)
  for(let i=0;i<drops;i++)from.setXYZW(i,0,-1e4,0,-1e4)
  cloud.boundingSphere=new T.Sphere()
  cloud.setAttribute('position',from);cloud.setAttribute('from',from);cloud.setAttribute('speed',speed)
  const spray=new T.Points(cloud,new T.ShaderMaterial({...blend,uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),seconds,skyDay,high:{value:800}},
    vertexShader:`
      attribute vec4 from;attribute vec3 speed;
      uniform float seconds,high;varying float life;
      #include <fog_pars_vertex>
      void main(){
        float t=seconds-from.w;
        vec3 p=from.xyz+speed*t+vec3(0.,-4.905*t*t,0.);
        life=t<0.||t>1.6||p.y<from.y-.05?0.:1.-t*.45;
        vec4 mvPosition=viewMatrix*vec4(p,1.);
        gl_Position=life>0.?projectionMatrix*mvPosition:vec4(2.,2.,2.,1.);
        gl_PointSize=clamp(high*.03/-mvPosition.z,1.,14.);
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform float skyDay;varying float life;
      #include <fog_pars_fragment>
      void main(){
        float d=length(gl_PointCoord-.5);
        if(d>.5)discard;
        gl_FragColor=vec4(vec3(.8,.87,.9)*mix(.06,1.,skyDay),life*.75*(1.-smoothstep(.2,.5,d)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`}))
  spray.renderOrder=3;spray.visible=false
  group.add(mesh,spray)
  let next=0,busy=-1e4
  const pose=new T.Matrix4(),reach=new T.Sphere()
  return {
    group,
    // The clock restarts with each page, so it stays exact in a float.
    begin(now:number,height:number){
      seconds.value=now;mesh.count=0;spray.material.uniforms.high.value=height
      spray.visible=now-busy<1.7
    },
    add(s:Stroke,x:number,surface:number,z:number,yaw:number,splashed=99){
      if(mesh.count>=sheets||s.deep<=0&&splashed>2.2)return
      state.setXYZW(mesh.count,s.lean*s.deep,s.fast,s.phase%1,splashed)
      mesh.setMatrixAt(mesh.count++,pose.makeRotationY(-yaw).setPosition(x,surface,z))
    },
    ripple(x:number,y:number,z:number,age:number){
      if(mesh.count>=sheets)return
      state.setXYZW(mesh.count,-1,0,0,age)
      mesh.setMatrixAt(mesh.count++,pose.makeTranslation(x,y,z))
    },
    end(){if(mesh.count){mesh.computeBoundingSphere();mesh.instanceMatrix.needsUpdate=true;state.needsUpdate=true}},
    splash(x:number,surface:number,z:number,power:number,count:number){
      for(let i=0;i<count;i++){
        const a=Math.random()*Math.PI*2,r=.1+Math.random()*.3,out=power*(.2+.35*Math.random())
        from.setXYZW(next,x+Math.sin(a)*r,surface,z+Math.cos(a)*r,seconds.value)
        speed.setXYZ(next,Math.sin(a)*out,power*(.5+.6*Math.random()),Math.cos(a)*out)
        next=(next+1)%drops
      }
      // The fastest drop lands within seven metres.
      reach.center.set(x,surface,z);reach.radius=7
      if(seconds.value-busy<1.7)cloud.boundingSphere!.union(reach)
      else cloud.boundingSphere!.copy(reach)
      busy=seconds.value
      from.needsUpdate=speed.needsUpdate=true
    }
  }
}
