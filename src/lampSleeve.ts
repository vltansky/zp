import * as T from 'three'

type Ring=[radius:number,h:number,tint:number]

// Keep the estimated silhouette shared with the simple distant cylinders.
// The sleeve sits below grade and meets the metal post inside its radius.
export function sleeve(avenue:boolean){
  const base=avenue?.15:.145,shaft=avenue?.0985:.085
  const lower=avenue?0xe2ac26:0xdeddd2,upper=avenue?0x245a95:0x9c9d98
  const step=avenue?1.06:.95
  const rings:Ring[]=[
    [base,-.12,0x544d43],[base,.038,0x746856],
    [base-.003,.102,avenue?0xce972b:0xb9b1a0],[base-.003,.29,lower],
    [base-.005,step-.021,lower],[base-.012,step,lower],
    [avenue?.131:shaft+.019,step+.004,upper],
    [avenue?.13:shaft+.013,1.85,upper],
    [shaft+.012,1.875,0x7d7e76],[shaft+.008,2.024,0x99978d],
    [shaft+.016,2.029,0x514b42],[shaft+.016,2.065,0x54524b],
    [shaft+.008,2.07,0x91918c],[shaft+.005,2.55,0x898b85],
    [shaft+.013,2.556,0x595750],[shaft+.013,2.595,0x43413c],
    [shaft-.003,2.6,0x64635d],
  ]
  const g=new T.LatheGeometry(rings.map(([r,h])=>new T.Vector2(r,h)),10)
  const uv=g.getAttribute('uv'),color:number[]=[]
  for(let i=0;i<uv.count;i++){
    const [,h,tint]=rings[i%rings.length]
    uv.setXY(i,uv.getX(i),h)
    color.push(...new T.Color(tint).toArray())
  }
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.name=avenue?'avenue-sleeve':'street-sleeve'
  return g
}

export function paintSleeves(coating:T.MeshStandardMaterial){
  coating.bumpScale=.0021
  coating.customProgramCacheKey=()=>'lamp-sleeve'
  coating.onBeforeCompile=s=>{
    // One texture repeat per turn joins the seam. Offset paint and bump by
    // world position so moving between pages cannot change the weathering.
    s.vertexShader='varying float baseHeight;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      baseHeight=position.y;
      vMapUv=uv+fract(instanceMatrix[3].xz*vec2(.31,.17));
      vBumpMapUv=vMapUv;
    `)
    s.fragmentShader='varying float baseHeight;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 grain=texture2D(map,vMapUv).rgb;
      float enamel=grain.g;
      float streak=texture2D(map,vMapUv*vec2(2.,.28)).g;
      float soiled=1.-smoothstep(.016,.27,baseHeight+.33*(enamel-.63)+.42*(streak-.61));
      float flakes=1.-smoothstep(.38,.56,enamel);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.076,.047,.027),flakes*.45);
      diffuseColor.rgb*=clamp(.28+.67*enamel+.32*streak,.56,1.07)*mix(vec3(1.),vec3(.71,.64,.49),soiled);
    `)
  }
  return coating
}
