import * as T from 'three'
import arms from '../data/forearms.json' with {type:'json'}

// Use the same hand weights and pose texture for both arm lengths. Only
// the forearms and the reduced shirt indices are new, even at portrait range.
export function forearms(far:boolean){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(arms.position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(arms.uv,2))
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(arms.skinIndex,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(arms.skinWeight,4))
  g.setIndex(far?arms.far:arms.index)
  g.computeVertexNormals()
  return g
}

export function summerTop(top:T.BufferGeometry,far:boolean){
  if(far)return arms.shirt
  const remove=new Set(arms.cut),src=top.index!.array,out=[]
  for(let i=0;i<src.length;i+=3){
    const a=src[i],b=src[i+1],c=src[i+2]
    if(!remove.has(a)&&!remove.has(b)&&!remove.has(c))out.push(a,b,c)
  }
  return out
}

// Below the hem the trouser leg shrinks onto the calf inside it. The axis and
// girth follow the ankle and knee rings of the same GLB, in bind space.
export const bareCalf=`
  float bareLeg=step(position.y,hem);
  if(bareLeg>.5){
    float up=clamp((position.y-.15)/.35,0.,1.),thigh=clamp((position.y-.5)/.18,0.,1.);
    vec2 axis=vec2(sign(position.x)*(mix(.199,.157,up)-.032*thigh),.004+.028*clamp((position.y-.42)/.2,0.,1.));
    float girth=mix(mix(.74,.8,smoothstep(.12,.36,position.y)),.9,thigh);
    transformed.xz=axis+(transformed.xz-axis)*girth;
  }
`
const skinTan='vec3(.55,.32,.175)'

// Bind-space tailoring precedes skinning in both shadow and colour passes.
// Fade the fit at the neck, cuffs and shoes where the other meshes start.
export function tailor(s:T.WebGLProgramParametersWithUniforms,garment:string){
  // Apply identical shape weights to the sleeves and torso before the
  // pose atlas rotates the joints, including in the depth material.
  s.vertexShader='attribute vec4 modelDelta; attribute vec4 style;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    transformed.xz+=.0005*(modelDelta.xy*style.w+modelDelta.zw*(.25+.75*style.z));
  `)
  if(garment==='arms')return
  const shirt=garment==='top'
  const varying=shirt?'varying vec4 fabric;\n':'varying vec2 trouser;\n'
  s.vertexShader=varying+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float fit=style.y;
    ${shirt?`
      fabric=vec4(position,style.x);
      float trunk=(1.-smoothstep(.16,.225,abs(position.x)))*(1.-smoothstep(1.32,1.47,position.y));
      float waist=1.-smoothstep(.02,.24,abs(position.y-1.11));
      float shape=style.z;
      float hem=1.-smoothstep(.92,1.10,position.y);
      transformed.x*=1.+trunk*(fit*(.052+.09*waist)+shape*(.056*waist-.089*hem));
      transformed.z+=trunk*(.019*shape*waist+.009*abs(fit))*smoothstep(.014,.099,position.z);
      transformed.z+=trunk*fit*(.012+.018*waist)*smoothstep(.014,.099,position.z);
      transformed.y+=.032*(1.-smoothstep(.902,1.05,position.y))*step(2.5,style.x);
    `:`
      transformed.x-=position.x*style.z*.083*smoothstep(.58,.92,position.y);
      transformed.x+=fit*.075*(position.x-sign(position.x)*.077)*smoothstep(.12,.46,position.y);
      transformed.z*=1.+fit*.07*smoothstep(.18,.5,position.y);
      // The body batches carry the hem where the shirts carry their cut.
      float hem=style.x;
      ${bareCalf}
      trouser=vec2(position.y,hem);
    `}
  `)
  if(!shirt){
    s.fragmentShader=varying+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float hemEdge=clamp(fwidth(trouser.x)*.6,.0008,.02);
      float bare=step(.01,trouser.y)*(1.-smoothstep(trouser.y-hemEdge,trouser.y+hemEdge,trouser.x));
      // Skin sits in the shade of the cloth just below the hem.
      float under=1.-.45*(1.-smoothstep(.0,.045,trouser.y-trouser.x));
      diffuseColor.rgb=mix(diffuseColor.rgb,${skinTan}*under,bare);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.58,bare);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // The denim creases do not belong on a bare calf.
      normal=normalize(mix(normal,nonPerturbedNormal,bare*.9));
    `)
    return
  }
  s.fragmentShader=varying+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float x=abs(fabric.x),y=fabric.y,z=fabric.z,cut=fabric.w;
    float aa=clamp(length(fwidth(fabric.xyz))*.55,.0006,.022);
    float front=smoothstep(.025,.073,z)*(1.-smoothstep(.15,.215,x));
    float neck=length(vec2(x,1.525-y)*vec2(.76,1.));
    float collar=(1.-smoothstep(.065-aa,.065+aa,neck))*smoothstep(.01,.07,z);
    diffuseColor.rgb*=1.-.39*collar;
    if(cut<.5){
      float stripe=abs(y-.49*max(x-.22,0.)-1.312);
      float panel=1.-smoothstep(.046-aa,.046+aa,stripe);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.435,.37)*diffuseColor.r,panel*.76);
      diffuseColor.rgb*=1.-.55*(1.-smoothstep(.006,.006+aa,abs(stripe-.064)));
    }else if(cut<1.5||(cut>4.5&&cut<5.5)){
      float polo=step(4.5,cut);
      float placket=front*smoothstep(.91+polo*.422,.92+polo*.422,y);
      diffuseColor.rgb*=1.-placket*.33*(1.-smoothstep(.018-aa,.018+aa,x));
      if(polo>.5){
        float pin=length(vec2(x,mod(y-1.333,.046)-.023));
        diffuseColor.rgb+=vec3(.29,.27,.225)*placket*(1.-smoothstep(.0035,.004+aa,pin))*(1.-smoothstep(.005,.015,aa));
      }else{
        diffuseColor.rgb+=vec3(.12)*placket*(1.-smoothstep(.001,.002+aa,x))*(1.-smoothstep(.002,.011,aa));
      }
    }else if(cut>2.5&&cut<3.5){
      float line=abs(fract(y*15.)-.5);
      float thread=(1.-smoothstep(.08,.08+aa*15.,line))*(1.-smoothstep(.004,.022,aa));
      diffuseColor.rgb+=vec3(.052,.049,.044)*thread;
    }
    if(cut>5.5&&cut<6.5){
      float band=abs(y-1.318);
      diffuseColor.rgb*=.76+.24*smoothstep(1.28,1.46,y);
      diffuseColor.rgb+=vec3(.18,.165,.14)*(1.-smoothstep(.010-aa,.010+aa,band));
    }
    if((cut>1.5&&cut<2.5)||cut>6.5){
      float opening=.048+.034*smoothstep(1.19,1.47,y)+.012*(1.-smoothstep(.93,1.12,y));
      float edge=x-opening;
      float inset=front*(1.-smoothstep(-aa,aa,edge));
      vec3 tee=vec3(.64,.59,.49)*(.8+.2*smoothstep(.0,.025,-edge));
      diffuseColor.rgb=mix(diffuseColor.rgb,tee,inset);
      diffuseColor.rgb*=1.-front*.46*(1.-smoothstep(.003,.005+aa,abs(edge-.009)));
      float pocket=max(abs(x-.115)-.038,abs(y-1.321)-.041);
      diffuseColor.rgb*=1.-.3*front*(1.-smoothstep(.001,.002+aa,abs(pocket)));
    }
    float hem=abs(y-.921);
    diffuseColor.rgb*=.88+.12*smoothstep(.001,.002+aa,hem);
  `)
}

// The crowd and seated riders borrow the original full sleeves first.
// Swap only the player's index buffer after those consumers have baked.
export function dressPlayer(body:T.Group){
  const meshes:T.SkinnedMesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[]
  body.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes.push(o)})
  const top=meshes.find(o=>o.material.name.endsWith('top'))!
  const skin=meshes.find(o=>o.material.name.endsWith('.body'))!
  const g=new T.BufferGeometry()
  for(const [key,a] of Object.entries(top.geometry.attributes))g.setAttribute(key,a)
  g.setIndex(summerTop(top.geometry,false))
  top.geometry=g
  top.material.side=T.DoubleSide
  const sleeves=new T.SkinnedMesh(forearms(false),skin.material)
  sleeves.name='Player forearms'
  sleeves.bind(skin.skeleton,skin.bindMatrix)
  sleeves.castShadow=sleeves.receiveShadow=true
  skin.parent!.add(sleeves)
}
