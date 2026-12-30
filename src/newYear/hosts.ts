import * as T from 'three'
import {loadModel} from '../models.ts'
import braids from '../../assets/festive-braids.glb'
import textiles from '../../assets/festive-cloth.webp'
import hairSheet from '../../assets/festive-hair.webp'
import {ownSnow} from '../snowCover.ts'
import {device} from '../deviceProfile.ts'
import {Kit} from './kit.ts'
import portraits from '../../assets/festive-faces.webp'
import {sharedTexture} from '../textureCache.ts'
import {portrait} from './hostFaces.ts'
import {hair} from './hostHair.ts'

type Ring=[height:number,width:number,depth:number]
function robe(k:Kit,rings:Ring[],colour:number,z=0,fold=.04){
  const n=device.mobile?48:72,xyz:number[]=[],idx:number[]=[]
  for(const [i,[h,w,d]] of rings.entries())for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n,drop=Math.max(0,1-h)
    // Pleats fan out from the sash. Keep the centre fastening flat.
    const angle=a+.036*Math.sin(a*4+h*3)+.028*drop*Math.sin(7*a-2)
    const flutes=Math.sin(11*angle+h)+.48*Math.cos(17*angle-h*2)+.28*Math.sin(23*a+h*4)
    const gather=Math.sin(53*h+3*Math.sin(4*a)+a*2)*Math.exp(-(((h-1.04)/.16)**2))
    const r=1+fold*(flutes*(.34+.68*drop)+.42*gather)*Math.min(1,Math.abs(Math.sin(a))*4)
    xyz.push(Math.sin(a)*w*r,h+.009*Math.sin(5*a)*drop,z+Math.cos(a)*d*r)
    const p=i*n+j,q=i*n+(j+1)%n
    if(i)idx.push(p-n,q-n,p,q-n,q,p)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  k.put(geo,colour,0,0,0)
}
const fur=0xfff8eb
// Single fabric atlas shared across both costumes. Use garment coordinates
// so the embroidery follows the folds and stays put when the actors move.
const cloth=ownSnow(new T.MeshStandardMaterial({vertexColors:true,roughness:.91}))
cloth.customProgramCacheKey=()=>'holiday-velvet'
cloth.onBeforeCompile=shader=>{
  shader.uniforms.fabric={value:sharedTexture(textiles,false,'#999',device.textureSize)}
  shader.vertexShader='varying vec3 seam;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nseam=position;')
  shader.fragmentShader='uniform sampler2D fabric; varying vec3 seam;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 cell=fract(floor(seam*520.)*vec3(.1031,.103,.0973));
    cell+=dot(cell,cell.yzx+33.33);
    float yarn=fract((cell.x+cell.y)*cell.z);
    float detail=1.-smoothstep(.002,.009,length(fwidth(seam)));
    float grain=(yarn-.5)*detail;
    float y=seam.y;
    float x=abs(seam.x);
    float underCollar=1.-smoothstep(.0,.16,abs(y-1.35));
    float beneath=1.-smoothstep(.125,.228,seam.z);
    bool pile=vColor.r>.98 && vColor.g>.9;
    if(pile){
      float u=(seam.x+.64*seam.z)*3.6;
      float v=.52+.45*abs(fract(3.6*y+seam.z*.67)*2.-1.);
      float strand=texture2D(fabric,vec2(u,v)).r;
      diffuseColor.rgb*=.24+1.04*strand*strand+.19*grain;
    }else{
      diffuseColor.rgb*=.93+.24*grain;
      bool red=vColor.r>vColor.b;
      vec3 thread=red?vec3(.93,.56,.19):vec3(.87,.95,1.);
      float band=(y-.214)/.18;
      if(band>0. && band<1. && length(seam.xz)>.205 && x<.4){
        float u=atan(seam.x,seam.z)*.795775;
        float stitch=texture2D(fabric,vec2(u,.008+.484*band)).r;
        diffuseColor.rgb=mix(diffuseColor.rgb,thread,smoothstep(.12,.91,stitch));
      }
      if(x>.029 && x<.072 && seam.z>.124 && y>.38 && y<1.36){
        float stitch=texture2D(fabric,vec2(y*7.,.014+10.95*(x-.029))).r;
        diffuseColor.rgb=mix(diffuseColor.rgb,thread,.84*smoothstep(.14,.9,stitch));
      }
    }
    diffuseColor.rgb*=(1.-.48*underCollar*beneath)*(.5+.5*smoothstep(.06,.23,y));
    // Contact beneath the placket, sleeves and sash even without shadow maps.
    float edge=1.-smoothstep(.028,.056,x);
    float lap=1.-smoothstep(.0,.065,abs(y-1.006));
    float arm=1.-smoothstep(.012,.087,abs(x-.207));
    float shadow=(.41*edge+.32*lap+.42*arm*smoothstep(.79,1.13,y));
    if(!pile && seam.z>.03 && seam.z<.31 && y<1.39)diffuseColor.rgb*=1.-min(.65,shadow);
    if(pile)diffuseColor.rgb*=.75+.25*smoothstep(.0,.18,seam.z);
  `).replace('#include <opaque_fragment>',`
    float fuzz=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    outgoingLight+=fuzz*(diffuseColor.rgb*.22+vec3(.018,.023,.032));
    #include <opaque_fragment>`)
}
function coat(old:boolean){
  const k=new Kit(),trim=old?0xe8af48:0xd5eaff,velvet=old?0x89122c:0x6bbaff
  const hem=old?.354:.296,waist=old?.208:.151
  const profile:Ring[]=[[.1,hem,.28],[.26,hem-.02,.265],[.43,hem-.055,.246],[.64,hem-.088,.225],
    [.81,waist+.037,.193],[.93,waist+.025,.18],[.994,waist,.158],
    [1.026,waist,.156],[1.055,waist+.018,.164],
    [1.07,waist+.015,.166],[1.13,waist+.02,.17],[1.26,old?.238:.196,.178],
    [1.35,old?.236:.195,.146],[1.41,old?.215:.18,.128],[1.47,.115,.102]]
  robe(k,profile,velvet,0,.109)
  robe(k,[[.065,hem,.29],[.088,hem+.019,.305],[.14,hem+.016,.3],[.18,hem+.009,.288],[.213,hem-.005,.279]],fur,0,.087)

  robe(k,[[.971,waist+.029,.185],[.992,waist+.025,.182],[1.019,waist+.022,.18],[1.044,waist+.025,.18]],old?0x591623:0x386994)
  const front=profile.filter(([h])=>h<=1.41).map(([h,,d])=>new T.Vector3(0,h,d+.003))
  const placket=new T.TubeGeometry(new T.CatmullRomCurve3(front),30,.034,10)
  k.put(placket.scale(1,1,.94),fur,0,0,.016)
  for(let i=0;i<4;i++)k.ball(.013,trim,0,1.09+i*.059,.214)

  for(const s of [-1,1]){
    k.rod(.076,.082,.19,0x311e1b,.135*s,.105,0)
    k.put(new T.SphereGeometry(.09,12,8).scale(1,.62,1.64),0x271d1c,.135*s,.061,.045)
    // Bent elbows, separate mittens and fur cuffs.
    const arm=new T.Vector3((old?.204:.166)*s,1.343+.012*s,0),elbow=new T.Vector3((old?.303:.264)*s,1.025+.023*s,.034)
    const hand=old&&s===1?new T.Vector3(.43,1.22,.32):new T.Vector3(s*(old?.162:.033),old?.979:1.068+.019*s,.299-.021*s)
    const segment=(a:T.Vector3,b:T.Vector3,r:number,r2:number,c:number)=>{
      const v=b.clone().sub(a),mid=a.clone().lerp(b,.5)
      k.put(new T.CylinderGeometry(r2,r,v.length(),18).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())),c,...mid.toArray())
    }
    const width=old?.099:.081
    k.ball(width,velvet,...arm.toArray())
    // Ease the sleeves into the shoulder and gather the cloth at the elbow.
    const sleeve=new T.CatmullRomCurve3([arm,arm.clone().lerp(elbow,.63),arm.clone().lerp(elbow,.83),elbow])
    const shell=new T.TubeGeometry(sleeve,24,width,18),p=shell.attributes.position
    const v=new T.Vector3()
    for(let i=0;i<=24;i++){
      const t=i/24,center=sleeve.getPointAt(t)
      for(let j=0;j<=18;j++){
        const a=j*Math.PI/9,idx=i*19+j
        const crease=.104*Math.sin(t*27+2.6*Math.cos(a))+.059*Math.cos(5*a+t*5)
        v.fromBufferAttribute(p,idx).lerp(center,.194*t+crease*t)
        p.setXYZ(idx,v.x,v.y,v.z)
      }
    }
    shell.computeVertexNormals()
    k.put(shell,velvet,0,0,0)
    k.ball(width*.82,velvet,...elbow.toArray())
    const along=(t:number)=>elbow.clone().lerp(hand,t)
    segment(elbow,along(.78),width*.79,width*.92,velvet)
    segment(along(.54),along(.59),width*.94,width*.96,trim)
    segment(along(.61),along(.66),width*.94,width*1.03,fur)
    segment(along(.66),along(.82),width*1.03,width*.96,fur)
    segment(along(.82),along(.84),width*.96,width*.72,fur)
    const mitten=old?0x72142a:0xd3e9f5
    const grip=old&&s===1
    const palm=new T.SphereGeometry(1,16,12).scale(.044,.053,grip?.072:.101)
    const direction=hand.clone().sub(elbow).normalize()
    palm.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),direction))
    k.put(palm,mitten,...along(.959).toArray())
    k.put(new T.SphereGeometry(.021,12,8).scale(1,1,2),mitten,
      hand.x-s*.031,hand.y+.033,hand.z-.01,-s*.55,grip?-.58:.48)
  }
  // Rounded shawl collar, high at the nape and open below the chin.
  const collar=Array.from({length:24},(_,i)=>{
    const a=i*Math.PI/12
    return new T.Vector3((old?.147:.132)*Math.sin(a),1.447-(old?.108:.057)*Math.cos(a)+.016*Math.sin(a),.014+.153*Math.cos(a))
  })
  const shawl=new T.CatmullRomCurve3(collar,true)
  const lapel=new T.TubeGeometry(shawl,64,.061,14,true),pos=lapel.attributes.position
  for(let i=0;i<=64;i++){
    const center=shawl.getPointAt(i/64)
    for(let j=0;j<=14;j++){
      const id=i*15+j,v=new T.Vector3().fromBufferAttribute(pos,id).sub(center)
      const r=1+.037*Math.sin((i%64)*7+(j%14)*3)+.04*Math.cos((i%64)*1.8-(j%14))
      pos.setXYZ(id,center.x+r*v.x,center.y+1.23*r*v.y,center.z+.84*r*v.z)
    }
  }
  lapel.computeVertexNormals()
  k.put(lapel,fur,0,0,0)
  k.rod(.072,.108,.092,velvet,0,1.471,.024)
  const scarf=old?0x4f1019:0x4988bc
  // Crossed folds of knitted fabric under the chin.
  for(const side of [-1,1]){
    const fold=new T.TorusGeometry(.102,.031,10,36).scale(1.03,1,1.32)
    k.put(fold,scarf,0,(old?1.458:1.471)+.023*side,old?.003:.031,0,1.48,.245*side)
  }
  const brim=old?1.716:1.702
  robe(k,[[brim,.115,.127],[brim+.054,.113,.12],[brim+.098,.096,.101],
    [brim+.125,.065,.066],[brim+.134,.001,.001]],velvet,.042,.11)
  robe(k,[[brim+.04,.118,.126],[brim+.049,.116,.125]],trim,.042)
  robe(k,[[brim-.012,.077,.085],[brim-.013,.106,.118],[brim-.005,.122,.138],[brim+.014,.128,.14],
    [brim+.035,.123,.135],[brim+.043,.11,.119]],fur,.042,.09)
  k.ball(.035,fur,-.019,brim+.133,.032)
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4
    k.rod(.002,.003,.024,trim,.012*Math.sin(a),brim+.078+.012*Math.cos(a),.156-.005*Math.cos(a),0,-.42,-a,6)
  }
  k.ball(.007,trim,0,brim+.078,.156)
  if(old){
    k.rod(.013,.016,2.04,0x80501e,.43,1.025,.32)
    for(const y of [.06,1.125,1.32,2.01])k.rod(.023,.022,.035,trim,.43,y,.32)
    k.put(new T.TorusGeometry(.093,.006,6,32),trim,.43,2.11,.32)
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3
      k.rod(.005,.008,.098,0xc3e9ff,.43+.049*Math.sin(a),2.11+.049*Math.cos(a),.32,0,0,-a,6)
      for(const side of [-1,1]){
        const b=a+side*.85
        k.rod(.003,.004,.034,trim,.43+.051*Math.sin(a)+.017*Math.sin(b),2.11+.051*Math.cos(a)+.017*Math.cos(b),.32,0,0,-b,6)
      }
    }
    k.put(new T.OctahedronGeometry(.032),0x9edfff,.43,2.11,.32)
  }
  const mesh=k.mesh(old?'Father Frost':'Snow Maiden')
  mesh.material=cloth
  return mesh
}

export function hostsAt(g:T.Group,h:number){
  const group=new T.Group()
  const map=sharedTexture(portraits,true,'#d6a48a',device.textureSize)
  const skin=ownSnow(new T.MeshStandardMaterial({map,vertexColors:true,roughness:.86}))
  const fibres=ownSnow(new T.MeshStandardMaterial({
    map:sharedTexture(hairSheet,true,'#e6d5be',device.textureSize),roughness:.94,
    vertexColors:true,side:T.DoubleSide,alphaTest:.35,alphaToCoverage:true
  }))
  // Carry the same fibres onto the cheek. Feather only beyond the
  // moustache and below the lip, leaving the expression untouched.
  skin.customProgramCacheKey=()=>'holiday-sideburns'
  skin.onBeforeCompile=shader=>{
    shader.uniforms.hairMap={value:fibres.map}
    shader.vertexShader='varying vec3 face;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nface=position;')
    shader.fragmentShader='uniform sampler2D hairMap;varying vec3 face;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(vMapUv.x<.5 && face.z>.04){
        float x=abs(face.x);
        float h=1.658-face.y;
        vec2 p=vec2(.268+face.x*2.35,.78-1.93*(h+.06));
        vec3 hair=texture2D(hairMap,p).rgb;
        float line=h+.55*x+max(0.,x-.047)*.62;
        float mask=max(smoothstep(.089,.111,line),smoothstep(.066,.079,x));
        diffuseColor.rgb=mix(diffuseColor.rgb,hair,mask*.73);
      }`)
  }
  // Feather the beard into the stubble on the original cheek and chin.
  // Only the left panel of the hair atlas belongs to the beard.
  fibres.customProgramCacheKey=()=>'holiday-beard-roots'
  fibres.onBeforeCompile=shader=>{
    shader.uniforms.portraits={value:map}
    shader.vertexShader='varying vec3 rootPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrootPos=position;')
    shader.fragmentShader='uniform sampler2D portraits;varying vec3 rootPos;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      if(vMapUv.x<.534 && rootPos.z>.052 && rootPos.y>1.539){
        float h=1.658-rootPos.y;
        float x=abs(rootPos.x);
        float edge=smoothstep(.064,.119,h+x*.29);
        edge=max(edge,smoothstep(.061,.081,x));
        edge=max(edge,1.-smoothstep(.052,.105,rootPos.z));
        vec2 p=vec2((466.+4000.*rootPos.x)/1774.,1.-(336.+4000.*h)/887.);
        vec3 stubble=texture2D(portraits,clamp(p,vec2(.057,.015),vec2(.461,.985))).rgb;
        diffuseColor.rgb=mix(stubble,diffuseColor.rgb,edge);
      }`)
  }
  for(const old of [true,false]){
    const dressed=coat(old)
    const head=new T.Mesh(portrait(old),skin)
    const strands=new T.Mesh(hair(old,device.mobile),fibres)
    if(!old)void loadModel(braids).then(({scene})=>{
      const plaits=scene.children[0]
      if(!(plaits instanceof T.Mesh))return
      const fallback=strands.geometry
      strands.geometry=hair(false,device.mobile,plaits.geometry)
      fallback.dispose()
    }).catch(error=>console.warn('Holiday braids',error))
    strands.castShadow=strands.receiveShadow=true
    head.castShadow=head.receiveShadow=true
    dressed.add(head,strands)
    dressed.rotation.y=old?.19:-.16
    dressed.position.set(old?-4.26:-2.96,h,.88)
    dressed.scale.setScalar(old?1.045:.946)
    group.add(dressed)
  }
  g.add(group)
  group.updateMatrixWorld(true)
  return group
}
