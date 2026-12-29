import * as T from 'three'
import {device} from './deviceProfile.ts'
import {uploadOnce} from './uploadOnce.ts'

export interface AtlasLayout {
  cols:number
  rows:number
  width:number
  height:number
  slotW:number
  slotH:number
}

export interface SignSlot {
  material:T.MeshStandardMaterial
  tint:T.Color
  page:number
  col:number
  row:number
}

export interface CanvasLike {
  width:number
  height:number
  getContext(id:'2d'):CanvasContextLike|null
}

export interface CanvasContextLike {
  fillStyle:string
  font:string
  textAlign:string
  save():void
  restore():void
  translate(x:number,y:number):void
  scale(x:number,y:number):void
  fillRect(x:number,y:number,w:number,h:number):void
  fillText(text:string,x:number,y:number,maxWidth?:number):void
}

interface AtlasPage {
  canvas:CanvasLike
  ctx:CanvasContextLike
  texture:T.CanvasTexture
  material:T.MeshStandardMaterial
  used:number
}

export function atlasLayout(textureSize:number):AtlasLayout{
  const maxDim=Math.min(1024,textureSize)
  if(maxDim>=1024)return {cols:4,rows:16,width:1024,height:1024,slotW:256,slotH:64}
  if(maxDim>=512)return {cols:2,rows:8,width:512,height:512,slotW:256,slotH:64}
  return {cols:2,rows:8,width:256,height:256,slotW:128,slotH:32}
}

export function slotUv(col:number,row:number,layout:AtlasLayout){
  const padX=.5/layout.width,padY=.5/layout.height
  return {
    u0:col/layout.cols+padX,
    v0:(layout.rows-1-row)/layout.rows+padY,
    uScale:1/layout.cols-2*padX,
    vScale:1/layout.rows-2*padY,
  }
}

function defaultCanvas():CanvasLike{
  return document.createElement('canvas') as unknown as CanvasLike
}

// Packs street-name sign quads into shared atlas pages so every sign on a tile
// merges into one InstancedMesh draw per page. Instance colour carries the
// linear UV origin (u0, v0) of each slot; the shader remaps vMapUv and keeps
// vertex colour white so the sign is never tinted.
export class StreetSignAtlas {
  readonly layout:AtlasLayout
  readonly capacity:number
  private readonly pages:AtlasPage[]=[]
  private readonly entries=new Map<string,SignSlot>()
  private readonly makeCanvas:()=>CanvasLike
  private readonly mobile:boolean

  constructor(options:{textureSize?:number;mobile?:boolean;createCanvas?:()=>CanvasLike}={}){
    this.layout=atlasLayout(options.textureSize??device.textureSize)
    this.capacity=this.layout.cols*this.layout.rows
    this.mobile=options.mobile??device.mobile
    this.makeCanvas=options.createCanvas??defaultCanvas
  }

  get pageCount(){return this.pages.length}
  get size(){return this.entries.size}

  get(text:string):SignSlot{
    const existing=this.entries.get(text)
    if(existing)return existing
    let pageIndex=this.pages.length-1
    if(pageIndex<0||this.pages[pageIndex].used>=this.capacity){
      this.pages.push(this.createPage())
      pageIndex=this.pages.length-1
    }
    const page=this.pages[pageIndex]
    const slot=page.used++
    const col=slot%this.layout.cols
    const row=Math.floor(slot/this.layout.cols)
    this.paint(page.ctx,col,row,text)
    page.texture.needsUpdate=true
    if(page.used===this.capacity)uploadOnce(page.texture,this.mobile)
    const {u0,v0}=slotUv(col,row,this.layout)
    const entry:SignSlot={
      material:page.material,
      tint:new T.Color().setRGB(u0,v0,0),
      page:pageIndex,
      col,
      row,
    }
    this.entries.set(text,entry)
    return entry
  }

  private createPage():AtlasPage{
    const {width,height,cols,rows}=this.layout
    const canvas=this.makeCanvas()
    canvas.width=width
    canvas.height=height
    const ctx=canvas.getContext('2d')!
    const texture=new T.CanvasTexture(canvas as unknown as HTMLCanvasElement)
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=Math.min(4,device.anisotropy)
    const {uScale,vScale}=slotUv(0,0,this.layout)
    const material=new T.MeshStandardMaterial({map:texture,side:T.DoubleSide})
    material.customProgramCacheKey=()=>`street-sign-atlas-${cols}x${rows}-${width}x${height}`
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader
        .replace('#include <uv_vertex>',`
          #include <uv_vertex>
          #ifdef USE_INSTANCING_COLOR
            vMapUv=instanceColor.rg+vMapUv*vec2(${uScale.toFixed(8)},${vScale.toFixed(8)});
          #endif
        `)
        .replace('#include <color_vertex>',`
          #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
            vColor=vec4(1.0);
          #endif
        `)
    }
    return {canvas,ctx,texture,material,used:0}
  }

  private paint(g:CanvasContextLike,col:number,row:number,text:string){
    const {slotW,slotH}=this.layout
    g.save()
    g.translate(col*slotW,row*slotH)
    g.scale(slotW/512,slotH/128)
    g.fillStyle='#f4f1dd'
    g.fillRect(0,0,512,128)
    g.fillStyle='#16466c'
    g.fillRect(6,6,500,116)
    g.fillStyle='white'
    g.font='bold 54px Arial'
    g.textAlign='center'
    g.fillText(text.replace('вулиця ','вул. '),256,82,474)
    g.restore()
  }
}

let sharedAtlas:StreetSignAtlas|undefined
export function streetSign(text:string):SignSlot{
  return (sharedAtlas??=new StreetSignAtlas()).get(text)
}
