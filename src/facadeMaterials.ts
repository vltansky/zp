import * as T from 'three'

type MasonryKind = 'brick' | 'plaster' | 'stone'

const repeat=(texture:T.Texture)=>{
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.anisotropy=8
  return texture
}

function noise(x:number,y:number,seed:number){
  let n=Math.imul(x+seed,0x1f123bb5)^Math.imul(y-seed,0x5f356495)
  n=Math.imul(n^(n>>>15),0x2c1b3c6d)
  n=Math.imul(n^(n>>>12),0x297a2d39)
  return ((n^(n>>>15))>>>0)/4294967296
}

const size=512

function derivedMaps(image:CanvasImageSource,kind:MasonryKind,normalCanvas:HTMLCanvasElement,roughCanvas:HTMLCanvasElement){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!
  ctx.drawImage(image,0,0,size,size)
  const source=ctx.getImageData(0,0,size,size)
  const normal=ctx.createImageData(size,size)
  const roughness=ctx.createImageData(size,size)
  const luminance=new Float32Array(size*size)
  for(let i=0;i<luminance.length;i++){
    const p=i*4
    luminance[i]=(source.data[p]*.2126+source.data[p+1]*.7152+source.data[p+2]*.0722)/255
  }
  const at=(x:number,y:number)=>luminance[((y+size)%size)*size+(x+size)%size]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=y*size+x,p=i*4
    const grain=noise(x,y,73)-.5
    let dx=0,dy=0,rough=0
    if(kind==='brick'){
      // The source bond is a height cue: mortar sits below the brick face.
      const h=(xx:number,yy:number)=>Math.max(0,Math.min(1,(at(xx,yy)-.43)*3.4))
      dx=(h(x+1,y)-h(x-1,y))*.9+(noise(x,y,17)-.5)*.035
      dy=(h(x,y+1)-h(x,y-1))*.9+(noise(x,y,29)-.5)*.035
      rough=.82+grain*.08+(1-h(x,y))*.035
    }else{
      // Fine, low amplitude plaster grain; no directional trowel ridges at this scale.
      dx=(noise(x+1,y,101)-noise(x-1,y,101))*.58+(noise(x+3,y+2,137)-noise(x-3,y-2,137))*.22
      dy=(noise(x,y+1,101)-noise(x,y-1,101))*.58+(noise(x+2,y+3,137)-noise(x-2,y-3,137))*.22
      const patch=noise(x>>3,y>>3,211)
      rough=(kind==='stone'?.91:.88)+grain*.12+(patch<.045?.055:0)
    }
    // Canvas rows run down the wall, while V in the uploaded map runs up.
    const nx=-dx,ny=dy,nz=1
    const length=Math.hypot(nx,ny,nz)
    normal.data[p]=Math.round((nx/length*.5+.5)*255)
    normal.data[p+1]=Math.round((ny/length*.5+.5)*255)
    normal.data[p+2]=Math.round((nz/length*.5+.5)*255)
    normal.data[p+3]=255
    // Sparse damp and exposed-grit patches alter sheen without tinting the albedo.
    const damp=noise(x>>4,y>>4,307)<.025?-.09:0
    const value=Math.max(0,Math.min(1,rough+damp))
    roughness.data[p]=roughness.data[p+1]=roughness.data[p+2]=Math.round(value*255)
    roughness.data[p+3]=255
  }
  normalCanvas.getContext('2d')!.putImageData(normal,0,0)
  roughCanvas.getContext('2d')!.putImageData(roughness,0,0)
}

// A flat normal and full roughness until the photo arrives, so the program
// key never changes and every wall clone keeps one compiled variant.
function neutralMap(fill:string){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle=fill
  ctx.fillRect(0,0,size,size)
  const texture=repeat(new T.CanvasTexture(canvas))
  texture.colorSpace=T.NoColorSpace
  return {canvas,texture}
}

export function masonryMaterial(src:string,kind:MasonryKind){
  const normal=neutralMap('rgb(128,128,255)'),rough=neutralMap('#fff')
  const map=repeat(new T.TextureLoader().load(src,image=>{
    derivedMaps(image.image,kind,normal.canvas,rough.canvas)
    normal.texture.needsUpdate=rough.texture.needsUpdate=true
  }))
  map.colorSpace=T.SRGBColorSpace
  return new T.MeshStandardMaterial({map,vertexColors:true,roughness:kind==='brick'?.86:.92,
    normalMap:normal.texture,roughnessMap:rough.texture,normalScale:new T.Vector2(kind==='brick'?.55:.24,kind==='brick'?.55:.24)})
}
