// A still of the 3D view attached to a change request. The game's WebGL canvas keeps no drawing buffer, so the
// caller renders one frame and the copy happens in the same task, before the panel opens.
export const shotWidth=720,shotQuality=.7
const shotMime='image/jpeg'
// Sizes and qualities tried in turn until the image fits the room left in the request.
export const shotSteps:readonly [scale:number,quality:number][]=[[1,shotQuality],[1,.6],[.8,.55],[.62,.5],[.45,.45]]
export type Shot={dataUrl:string,mime:string,sizeBytes:number,width:number,height:number}
type Pixels={data:ArrayLike<number>}
type Context={drawImage(image:unknown,x:number,y:number,w:number,h:number):void,getImageData?(x:number,y:number,w:number,h:number):Pixels}
export type Surface={width:number,height:number,getContext(type:'2d'):Context|null,toDataURL(type:string,quality?:number):string}

// Downscaled to at most `max` pixels wide, keeping the aspect ratio.
export function shotSize(width:number,height:number,max=shotWidth){
  if(!(width>0&&height>0))return
  const k=Math.min(1,max/width)
  return {width:Math.max(1,Math.round(width*k)),height:Math.max(1,Math.round(height*k))}
}

// Decoded byte count of a base64 data URL without decoding it.
export function dataUrlBytes(url:string){
  const base64=url.slice(url.indexOf(',')+1)
  return Math.max(0,Math.floor(base64.length*3/4)-(base64.endsWith('==')?2:base64.endsWith('=')?1:0))
}

// A cleared drawing buffer reads back as transparent black. Sparse samples are enough to tell.
export function blank(pixels:ArrayLike<number>){
  for(let i=0;i<pixels.length;i+=4*97)if(pixels[i]||pixels[i+1]||pixels[i+2])return false
  return true
}

// `render` draws the scene and returns its canvas; the copy into `surface` follows in the same task.
// False when there is nothing usable, so the request goes without a picture.
export function grabFrame(render:()=>{width:number,height:number}|undefined,surface:Surface){
  try{
    const source=render()
    const size=source&&shotSize(source.width,source.height)
    if(!size)return false
    surface.width=size.width;surface.height=size.height
    const ctx=surface.getContext('2d')
    if(!ctx)return false
    ctx.drawImage(source,0,0,size.width,size.height)
    const pixels=ctx.getImageData?.(0,0,size.width,size.height)
    return !pixels||!blank(pixels.data)
  }catch{return false}// A lost context or tainted canvas: no picture, the request still goes.
}

// JPEG of the grabbed frame at a scale and quality. `make` supplies a scratch canvas for smaller sizes.
export function shotEncoder(surface:Surface,make:()=>Surface){
  let scratch:Surface|undefined
  const cache=new Map<string,Shot|undefined>()
  return (scale:number,quality:number):Shot|undefined=>{
    const key=scale+':'+quality
    if(cache.has(key))return cache.get(key)
    let shot:Shot|undefined
    try{
      let from=surface
      if(scale<1){
        scratch??=make()
        const width=Math.max(1,Math.round(surface.width*scale)),height=Math.max(1,Math.round(surface.height*scale))
        scratch.width=width;scratch.height=height
        scratch.getContext('2d')?.drawImage(surface,0,0,width,height)
        from=scratch
      }
      const dataUrl=from.toDataURL(shotMime,quality)
      // Browsers without JPEG encoding return PNG; anything but an image is no picture.
      const mime=/^data:(image\/[\w.+-]+)[;,]/.exec(dataUrl)?.[1]
      if(mime)shot={dataUrl,mime,sizeBytes:dataUrlBytes(dataUrl),width:from.width,height:from.height}
    }catch{/* An encoder failure leaves the request without a picture. */}
    cache.set(key,shot)
    return shot
  }
}

// The largest step whose data URL fits `room` characters, or none.
export function fitShot(encode:(scale:number,quality:number)=>Shot|undefined,room:number){
  if(!(room>0))return
  for(const [scale,quality] of shotSteps){
    const shot=encode(scale,quality)
    if(shot&&shot.dataUrl.length<=room)return shot
  }
}

type ClipboardFileItem={kind:string,type:string,getAsFile():File|null}
// Extract image files from a clipboard payload. Prefers `items` (where browsers expose pasted screenshots)
// and falls back to `files`, ignoring accompanying text entries such as copied filenames.
export function pastedImages(data:{items?:ArrayLike<ClipboardFileItem>,files?:ArrayLike<File>}|null|undefined):File[]{
  if(!data)return []
  const images:File[]=[]
  for(const item of Array.from(data.items??[])){
    if(item.kind!=='file')continue
    const file=item.getAsFile()
    if(!file)continue
    if(file.type.startsWith('image/'))images.push(file)
    else if(!file.type&&item.type.startsWith('image/'))images.push(new File([file],file.name||'paste',{type:item.type}))
  }
  if(images.length)return images
  return Array.from(data.files??[]).filter(file=>file.type.startsWith('image/'))
}

// Decode locally and redraw only the pixels, leaving filenames and camera metadata behind.
export async function readPhoto(file:File){
  if(!file.type.startsWith('image/'))throw Error('Expected an image')
  const image=await createImageBitmap(file)
  try{
    const canvas=document.createElement('canvas')
    const scale=Math.min(1,shotWidth/Math.max(image.width,image.height))
    canvas.width=Math.max(1,Math.round(image.width*scale))
    canvas.height=Math.max(1,Math.round(image.height*scale))
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    return canvas
  }finally{image.close()}
}

// Both destinations have a single image field. Keep the view above the player's photo.
export function withPhoto(photo:HTMLCanvasElement,frame?:HTMLCanvasElement){
  if(!frame)return photo
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(frame.width,photo.width)
  canvas.height=frame.height+photo.height
  const ctx=canvas.getContext('2d')!
  ctx.drawImage(frame,Math.floor((canvas.width-frame.width)/2),0)
  ctx.drawImage(photo,Math.floor((canvas.width-photo.width)/2),frame.height)
  return canvas
}
