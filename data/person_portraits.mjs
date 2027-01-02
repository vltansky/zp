// Pictures of the nine people for the chooser of src/personPanel.ts, one file a
// season: photographs above, below them where the game may dye, red for the shirt
// or coat, green for the hair or hat, blue for the trousers. Run it after
// data/scan_people.mjs: node data/person_portraits.mjs
import {createRequire} from 'node:module'
import {withBrowser} from '../qa/harness.mjs'
import {mount} from '../qa/mount.mjs'
const sharp=createRequire(import.meta.url)('sharp')
for(const [season,file] of [['summer','people'],['winter','people-winter']])await withBrowser(async browser=>{
  const {page,errors}=await mount(browser,`
    import * as T from 'three'
    import {loadModel} from './src/models.ts'
    import {naturalStride} from './src/stride.ts'
    import {bodies,kindOfBody} from './src/person.ts'
    import source from './assets/sam-pedestrian.glb'
    import wear from './assets/${file}.glb'
    async function sheet(){
      const {scene:body,animations:raw}=await loadModel(source)
      const clips=naturalStride(body,raw),mixer=new T.AnimationMixer(body)
      mixer.clipAction(T.AnimationClip.findByName(clips,'Idle')).play();mixer.update(.1)
      let skeleton
      body.traverse(o=>{if(o.isSkinnedMesh){skeleton??=o.skeleton;o.visible=false}})
      const people=(await loadModel(wear)).scene.children,W=360,H=760,unit=1/8000
      const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
      r.setSize(W*bodies,H*2);r.setScissorTest(true);r.setClearColor(0,0)
      const scene=new T.Scene(),sun=new T.DirectionalLight(0xfff0d8,2.4)
      sun.position.set(2,4,5);scene.add(body,sun,new T.HemisphereLight(0xffffff,0x8a8478,2.4))
      const parts=[]
      for(let n=1;n<=bodies;n++){
        let mesh
        people[kindOfBody(n,${season==='winter'})].traverse(o=>{if(o.isMesh)mesh??=o})
        const {tags,hat}=mesh.material.userData,may=[tags.includes('shirt')||tags.includes('coat'),hat||tags.includes('hair'),tags.includes('trousers')]
        parts.push([may[0]&&'top',may[1]&&(hat?'hat':'hair'),may[2]&&'legs'].filter(Boolean))
        const photo=new T.MeshStandardMaterial({map:mesh.material.map,roughness:.85,side:T.DoubleSide})
        // The marks of scanCloth.ts.
        const marks=new T.MeshBasicMaterial({map:mesh.material.map,side:T.DoubleSide,toneMapped:false})
        marks.onBeforeCompile=s=>{
          s.vertexShader='varying vec2 onBody;\\n'+s.vertexShader.replace('#include <skinning_vertex>','#include <skinning_vertex>\\nonBody=vec2(dot(skinWeight,step(abs(skinIndex-51.),vec4(.5))),dot(skinWeight,step(vec4(51.5),skinIndex)));')
          s.fragmentShader='varying vec2 onBody;\\n'+s.fragmentShader.replace('#include <map_fragment>',\`#include <map_fragment>
            float a=diffuseColor.a,half_=onBody.y>.5?clamp(1.-abs(a-.588)/.17,0.,1.):0.,marked=smoothstep(.85,.4,a)*(1.-half_),head=step(${season==='winter'?'.5':'.14'},onBody.x);
            diffuseColor=vec4(marked*(1.-head)*\${may[0]?'1.':'0.'},marked*head*\${may[1]?'1.':'0.'},smoothstep(.15,.7,half_)*\${may[2]?'1.':'0.'},1.);\`).replace('#include <colorspace_fragment>','')
        }
        marks.customProgramCacheKey=()=>'marks'+n
        const s=new T.SkinnedMesh(mesh.geometry,photo)
        s.scale.setScalar(unit);s.bind(skeleton,new T.Matrix4().makeScale(unit,unit,unit));s.frustumCulled=false;body.add(s)
        const cam=new T.PerspectiveCamera(24,W/H,.05,50);cam.position.set(.9,1.1,4.7);cam.lookAt(0,.92,0)
        for(const [m,y] of [[photo,H],[marks,0]]){
          s.material=m;r.setViewport((n-1)*W,y,W,H);r.setScissor((n-1)*W,y,W,H);r.render(scene,cam)
        }
        s.removeFromParent()
      }
      window.sheet={parts,image:r.domElement.toDataURL('image/png')}
    }
    sheet().catch(e=>{window.sheet={error:String(e)}})
  `,{models:true})
  await page.waitForFunction(()=>window.sheet)
  const {parts,image,error}=await page.evaluate(()=>window.sheet)
  if(error||errors.length)throw new Error([error,...errors].join('\n'))
  const out=await sharp(Buffer.from(image.split(',')[1],'base64')).resize({width:180*9}).webp({quality:84,alphaQuality:80}).toFile(`assets/persons-${season}.webp`)
  console.log(season,out.size,JSON.stringify(parts))
})
