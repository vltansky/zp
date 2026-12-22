import * as T from 'three'
import {fleetPlates} from './regPlates.ts'

// A single feathered footprint under the sill and four tighter contact
// patches at the Tavria's wheel centres. Travel is along local -Z.
function contact(){
  const pixels=new Uint8Array(80*128*4)
  for(let j=0;j<128;j++)for(let i=0;i<80;i++){
    const x=Math.abs((i-39.5)*.04),z=(63.5-j)*.04
    const d=Math.hypot(Math.max(0,x-.52),Math.max(0,Math.abs(z)-1.42))
    const tyre=Math.hypot((x-.69)*.85,Math.abs(z)-1.14)
    const alpha=.67*(1-T.MathUtils.smoothstep(d,.04,.76))+.31*(1-T.MathUtils.smoothstep(tyre,.09,.28))
    pixels.set([255,255,255,Math.round(255*alpha)],4*(80*j+i))
  }
  const map=new T.DataTexture(pixels,80,128)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

function registration(){
  const canvas=document.createElement('canvas')
  canvas.width=240;canvas.height=56
  const c=canvas.getContext('2d')!
  c.fillStyle='#202220';c.fillRect(0,0,240,56)
  c.fillStyle='#deddd2';c.fillRect(3,3,234,50)
  c.fillStyle='#13519c';c.fillRect(3,3,18,50)
  c.fillStyle='#ffd445';c.fillRect(6,16,12,5)
  c.fillStyle='#11151c';c.font='bold 42px sans-serif';c.textAlign='center'
  c.fillText(fleetPlates['ЗАЗ-1102 Таврія'],129,43,201)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const plate=new T.Mesh(new T.PlaneGeometry(.46,.105),new T.MeshBasicMaterial({map}))
  plate.position.set(0,-.002,1.687)
  return plate
}

export function dressVehicle(car:T.Object3D,vehicle:T.Group,sky:T.Texture):void{
  const shade=new T.Mesh(new T.PlaneGeometry(3.2,5.12),new T.MeshBasicMaterial({
    map:contact(),transparent:true,depthWrite:false,color:0x15141b
  }))
  shade.rotation.x=-Math.PI/2
  vehicle.add(shade)
  const body=car.getObjectByName('Object_4')
  if(!(body instanceof T.Mesh))return
  body.add(registration())
  car.traverse(o=>{
    if(o instanceof T.Mesh&&o.material.name==='Material.002'){
      o.material.color.setHex(0x242426)
      o.material.roughness=.83
    }
  })
  // The body, panes and lights share a single atlas. Separate them in
  // model space, sampling the existing panorama without its camera crop.
  const paint=body.material as T.MeshStandardMaterial
  paint.roughness=.34
  paint.onBeforeCompile=s=>{
    s.uniforms.openSky={value:sky}
    s.vertexShader='varying vec3 shell;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n shell=position;')
    s.fragmentShader='uniform sampler2D openSky; varying vec3 shell;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 ray=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      vec2 uvSky=vec2(.58+atan(ray.x,-ray.z)*.159155,.45+asin(clamp(ray.y,-1.,1.))*.31831);
      vec3 reflected=texture2D(openSky,uvSky).rgb;
      float edge=1.-abs(dot(eye,normal));
      edge*=edge;
      float glass=step(.12,shell.y)*(1.-smoothstep(.04,.14,diffuseColor.b));
      float upper=smoothstep(-.1,.3,ray.y);
      float trim=1.-smoothstep(-.10,-.06,shell.y);
      outgoingLight+=vec3(.019,.022,.026)*trim;
      outgoingLight+=reflected*upper*(.055+.26*edge)*(1.-trim);
      if(glass>0.){
        vec3 pane=vec3(.014,.024,.032)+reflected*(.16+.26*edge)*(.35+.65*upper);
        if(shell.z>1.&&shell.y>.2){
          float line=abs(fract((shell.y-.2)*21.)-.5);
          pane*=.87+.13*smoothstep(.0,.15,line);
        }
        outgoingLight=mix(outgoingLight,pane,glass);
      }
      if(shell.z>1.5&&abs(shell.x)>.29&&shell.y>-.065&&shell.y<.064){
        outgoingLight*=vec3(1.68,1.17,1.)*(1.+.1*sin(shell.y*246.));
      }
      #include <opaque_fragment>`)
  }
}
