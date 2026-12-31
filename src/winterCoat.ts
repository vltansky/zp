import * as T from 'three'

// Nobody has a winter wardrobe in the model files: every body is dressed for
// August. In winter the shader pads the torso, sleeves and thighs out into a
// quilted jacket, pulls a knitted hat over the crown and darkens the legs.
// It goes by the joints of the shared skeleton (Sam's, see realPeople.ts).
const joints=`
  vec4 coatIs=skinWeight*(step(vec4(4.5),vec4(skinIndex))*step(vec4(skinIndex),vec4(11.5))+step(vec4(27.5),vec4(skinIndex))*step(vec4(skinIndex),vec4(31.5))+step(abs(vec4(skinIndex)-49.),vec4(.5)));
  vec4 legIs=skinWeight*step(vec4(51.5),vec4(skinIndex));
  vec4 headIs=skinWeight*step(abs(vec4(skinIndex)-51.),vec4(.5));
  float coatWeight=dot(coatIs,vec4(1.)),legWeight=dot(legIs,vec4(1.)),headWeight=dot(headIs,vec4(1.));
`
const colours=[0x1d2b45,0x18191c,0x5c1a24,0x24402f,0x55585c,0x8a6a22,0x8e1f1f,0x1c5560,0x8d7d66,0x47305a,0x2f4f86,0x23262b]
const hats=[0x7d1c26,0x2b2f38,0x3e6b8f,0xb9b2a4,0x2f5a3c,0x96702a]
const mix=(n:number)=>Math.imul(n^(n>>>15),0x2c1b3c6d)>>>0
const shades=[...colours,...hats].map(c=>new T.Color(c))
/** One jacket per person, the same at every distance. */
export const jacket=(person:number)=>shades[mix(person)%colours.length]

type Shader=Parameters<T.Material['onBeforeCompile']>[0]
/** `at` is the vertex in bind-pose metres, `colour` a vec3 in the fragment stage. */
function winterCoat(s:Shader,at:string,colour:string){
  s.vertexShader='varying vec4 coatOn;\nvarying vec3 coatAt;\n'+s.vertexShader.replace('#include <skinning_vertex>',`
    {
      ${joints}
      vec3 bind=${at};
      float hem=smoothstep(.6,.64,bind.y);
      float coat=max(coatWeight,legWeight*hem);
      float hat=headWeight*smoothstep(1.685,1.7,bind.y+.12*min(0.,bind.z));
      coatOn=vec4(coat,hat,legWeight*(1.-hem),headWeight);
      coatAt=bind;
      transformed+=objectNormal*(coat*mix(.02,.034,smoothstep(1.5,1.1,bind.y))+hat*.013);
    }
    #include <skinning_vertex>`)
  s.fragmentShader='varying vec4 coatOn;\nvarying vec3 coatAt;\n'+s.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    if(coatOn.x>.5){
      vec3 dye=${colour};
      float baffle=abs(fract(coatAt.y*10.5)-.5)*2.;
      float zip=(1.-smoothstep(.004,.009,abs(coatAt.x)))*step(0.,coatAt.z);
      diffuseColor.rgb=dye*mix(.55,1.12,smoothstep(.98,.55,baffle))*(1.-.6*zip);
      roughnessFactor=.72;
    }else if(coatOn.y>.5){
      float rib=.5+.5*sin(atan(coatAt.x,coatAt.z)*46.);
      float brim=smoothstep(1.735,1.728,coatAt.y+.12*min(0.,coatAt.z));
      vec3 dye=${colour};
      diffuseColor.rgb=mix(dye.gbr*.8+.05,vec3(.62,.6,.56),brim*.7)*mix(.72,1.05,rib);
      roughnessFactor=.98;
    }else if(coatOn.z>.5){
      float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
      diffuseColor.rgb=mix(vec3(.028,.031,.04),diffuseColor.rgb*.35,.35)*(.75+1.2*value);
      roughnessFactor=.9;
    }`)
}

/** The same red jacket on arms that are drawn on their own, in a car. */
export function redSleeve(s:Shader,elbow:T.Vector3,wrist:T.Vector3){
  winterCoat(s,'position',`vec3(${new T.Color(0x8c2022).toArray().map(v=>v.toFixed(4)).join()})`)
  // The hem is a straight cut across the wrist, not the border of a joint.
  const way=wrist.clone().sub(elbow),length=way.length(),list=(v:T.Vector3)=>v.toArray().map(x=>x.toFixed(5)).join()
  way.normalize()
  s.vertexShader=s.vertexShader.replace('coatOn=vec4(coat,hat,',`
    float cuff=(${(length-.012).toFixed(4)}-dot(vec3(abs(bind.x),bind.yz)-vec3(${list(elbow)}),vec3(${list(way)})))*60.;
    coat=clamp(cuff+.5,0.,1.);
    coatOn=vec4(cuff+.5,0.,`)
}

/** The player's own body: a red jacket is easy to follow through a snowfall. */
export function dressForWinter(body:T.Object3D){
  body.traverse(o=>{
    if(!(o instanceof T.SkinnedMesh))return
    for(const m of [o.material].flat() as T.MeshStandardMaterial[]){
      if(m.userData.winter)continue
      m.userData.winter=true
      const own=m.onBeforeCompile,key=m.customProgramCacheKey()
      const c=new T.Color(0x8c2022)
      m.customProgramCacheKey=()=>key+m.name+'|winter'
      m.onBeforeCompile=(s,r)=>{
        own.call(m,s,r)
        winterCoat(s,'position',`vec3(${c.toArray().map(v=>v.toFixed(4)).join()})`)
      }
    }
  })
}
