import * as T from 'three'
import {uploadFrom0} from './instanceTint.ts'
import {skyDay} from './skyLighting.ts'

// Foam behind a hull: a flat strip per boat, drawn just above the water.
// The terrain stores a water tag in the HDR alpha channel for the mirror
// pass in optics.ts, so the strip blends colour only.
const rows=26,columns=6
function strip(){
  const positions:number[]=[],index:number[]=[]
  for(let i=0;i<=rows;i++)for(let j=0;j<=columns;j++)positions.push((i/rows)**1.35,0,2*j/columns-1)
  for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
    const a=i*(columns+1)+j,b=a+1,c=a+columns+1,d=c+1
    index.push(a,b,c,b,d,c)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(index)
  return g
}
export function boatWakes(capacity:number){
  const geometry=strip(),flow=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  flow.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('flow',flow)
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,fog:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),seconds:{value:0},skyDay},
    // flow: speed in m/s, path curvature in 1/m, half beam and half length.
    vertexShader:`
      attribute vec4 flow;
      varying vec4 trail;
      varying vec2 ground;
      #include <fog_pars_vertex>
      void main(){
        float reach=flow.w*2.+4.+flow.x*3.1;
        float back=position.x*reach;
        float astern=max(0.,back-flow.w*1.15);
        float width=flow.z*mix(.35,1.12,smoothstep(0.,flow.w*.9,back))+astern*.19;
        vec3 p=vec3(flow.w*.86-back,.05,position.z*width+.5*flow.y*astern*astern);
        trail=vec4(astern,position.z,width,flow.x);
        vec4 world=modelMatrix*instanceMatrix*vec4(p,1.);
        ground=world.xz;
        vec4 mvPosition=viewMatrix*world;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform float seconds,skyDay;
      varying vec4 trail;
      varying vec2 ground;
      #include <fog_pars_fragment>
      float hash(vec2 p){return fract(sin(dot(p,vec2(41.7,289.3)))*43758.5);}
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
      void main(){
        float pace=trail.w,side=abs(trail.y),life=3.1*pace+4.;
        float fade=1.-smoothstep(.15,1.,trail.x/life);
        float churn=noise(ground*2.1+seconds*.25)*.6+noise(ground*5.3-seconds*.4)*.4;
        // Two diverging crests and the turbulent strip behind the screw.
        float crest=smoothstep(.72,.93,side)*(1.-smoothstep(.96,1.,side));
        crest*=.55+.45*sin(trail.x*1.9+side*6.);
        float metres=side*trail.z;
        float wash=(1.-smoothstep(.3,1.3,metres))*step(.01,trail.x)*exp(-trail.x/(1.+pace*1.7));
        float foam=(crest*.75+wash)*smoothstep(.22,.74,churn+.22*wash);
        float alpha=foam*fade*smoothstep(.4,4.5,pace)*.85;
        if(alpha<.004)discard;
        gl_FragColor=vec4(vec3(.74,.8,.81)*mix(.05,1.,skyDay),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  })
  const mesh=new T.InstancedMesh(geometry,material,capacity)
  mesh.name='boat-wakes'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=2
  return {
    mesh,
    begin(seconds:number){mesh.count=0;material.uniforms.seconds.value=seconds%4096},
    // Flat on the water: only the position and heading of the hull matter.
    add(pose:T.Matrix4,speed:number,curvature:number,beam:number,length:number){
      if(mesh.count>=capacity)return
      flow.setXYZW(mesh.count,Math.abs(speed),curvature,beam,length)
      mesh.setMatrixAt(mesh.count++,pose)
    },
    end(){
      mesh.visible=mesh.count>0
      if(!mesh.visible)return
      uploadFrom0(mesh.instanceMatrix,mesh.count*16)
      uploadFrom0(flow,mesh.count*4)
    },
    dispose(){geometry.dispose();material.dispose();mesh.dispose()}
  }
}
