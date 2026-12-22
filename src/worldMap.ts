import satellite from '../assets/satellite.jpg'
import type {Point} from './types.ts'

// The Sentinel raster uses game coordinates in metres, east and south.
const satelliteBounds=[-4114,-3336,11445,10563] as const
const cityCentre:Point=[-690,-260]
const sdk='https://js.arcgis.com/4.33/'
const tiles='https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/4756/{level}/{row}/{col}'

function globe(x:number,z:number,tileUrl:string){
  const notify=(state:string)=>parent.postMessage(state,'*')
  if(!window.require)return notify('failed')
  const lon=35.11+x/74800,lat=47.85-z/111180
  window.require(['esri/Map','esri/Basemap','esri/layers/WebTileLayer','esri/views/MapView','esri/config','esri/core/reactiveUtils'],
    (Map,Basemap,WebTileLayer,MapView,config,reactive)=>{
      let receivedTile=false
      config.request.interceptors.push({urls:/^https:\/\/wayback\.maptiles\.arcgis\.com\//i,after(){receivedTile=true}})
      const layer=new WebTileLayer({urlTemplate:tileUrl,
        copyright:'Esri, Vantor, Earthstar Geographics, CNES/Airbus DS, USDA FSA, USGS, Aerogrid, IGN, IGP, GIS User Community'})
      const view=new MapView({container:'scene',map:new Map({basemap:new Basemap({baseLayers:[layer]})}),
        center:[lon,lat],zoom:12,ui:{components:['zoom','attribution']}})
      const stop=reactive.watch(()=>view.updating,(updating:boolean)=>{
        if(updating||!receivedTile)return
        stop.remove()
        notify('ready')
      })
      reactive.when(()=>view.fatalError,()=>notify('failed'))
      view.when().catch(()=>notify('failed'))
      addEventListener('keydown',e=>{if(e.key==='Escape')notify('close')},true)
    },()=>notify('failed'))
}

declare global{
  interface Window{
    require?:(modules:string[],success:(...api:any[])=>void,failed:()=>void)=>void
  }
}

export const worldMapOpen=()=>!!document.querySelector('#worldMap[open]')

export function openWorldMap(point:Point=cityCentre){
  if(worldMapOpen())return
  const dialog=document.createElement('dialog')
  dialog.id='worldMap'
  dialog.setAttribute('aria-labelledby','worldMapTitle')
  dialog.innerHTML=`<div class="worldMapSurface" tabindex="0" aria-label="Мапа. Стрілки для руху, плюс і мінус для масштабу"><img alt="" draggable="false"><div class="worldMapZoom"><button aria-label="Наблизити">+</button><button aria-label="Віддалити">−</button></div><small>Містить змінені дані Copernicus Sentinel 2021</small></div>
    <header><h2 id="worldMapTitle">Супутникова мапа</h2><button class="worldMapClose" autofocus>Повернутися</button></header><p role="status"></p>`
  const surface=dialog.querySelector<HTMLElement>('.worldMapSurface')!,image=surface.querySelector('img')!
  const status=dialog.querySelector('p')!
  const [left,top,width,height]=satelliteBounds
  let [x,z]=point,zoom=1,drag:{id:number;x:number;y:number}|undefined
  function render(){
    const halfX=surface.clientWidth/2,halfZ=surface.clientHeight/2
    const marginX=Math.min(halfX/zoom,width/2),marginZ=Math.min(halfZ/zoom,height/2)
    x=Math.max(left+marginX,Math.min(left+width-marginX,x))
    z=Math.max(top+marginZ,Math.min(top+height-marginZ,z))
    image.style.width=width*zoom+'px';image.style.height=height*zoom+'px'
    image.style.transform=`translate(${halfX+(left-x)*zoom}px,${halfZ+(top-z)*zoom}px)`
  }
  function scale(by:number,dx=0,dz=0){
    const previous=zoom
    zoom=Math.max(.025,Math.min(1.2,zoom*by))
    x+=dx*(1/previous-1/zoom);z+=dz*(1/previous-1/zoom)
    render()
  }
  const [plus,minus]=surface.querySelectorAll('button')
  plus.onclick=()=>scale(1.5);minus.onclick=()=>scale(1/1.5)
  surface.onwheel=e=>{
    e.preventDefault()
    const bounds=surface.getBoundingClientRect()
    scale(e.deltaY<0?1.25:.8,e.clientX-bounds.left-bounds.width/2,e.clientY-bounds.top-bounds.height/2)
  }
  surface.onpointerdown=e=>{
    if(e.target instanceof HTMLButtonElement||!e.isPrimary||e.button!==0)return
    surface.focus();surface.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY}
  }
  surface.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return
    x-=(e.clientX-drag.x)/zoom;z-=(e.clientY-drag.y)/zoom
    drag.x=e.clientX;drag.y=e.clientY;render()
  }
  surface.onlostpointercapture=()=>{drag=undefined}
  surface.onkeydown=e=>{
    switch(e.key){
      case '+':case '=':scale(1.5);break
      case '-':scale(1/1.5);break
      case 'ArrowLeft':x-=70/zoom;break
      case 'ArrowRight':x+=70/zoom;break
      case 'ArrowUp':z-=70/zoom;break
      case 'ArrowDown':z+=70/zoom;break
      default:return
    }
    e.preventDefault();render()
  }
  const controller=new AbortController(),{signal}=controller
  const close=dialog.querySelector<HTMLButtonElement>('.worldMapClose')!
  close.onclick=()=>dialog.close()
  document.body.append(dialog)
  dialog.showModal()
  image.src=satellite
  zoom=1.15*Math.max(surface.clientWidth/width,surface.clientHeight/height)
  render()
  addEventListener('resize',render,{signal})

  let frame:HTMLIFrameElement|undefined,timer:number|undefined
  dialog.addEventListener('close',()=>{
    clearTimeout(timer)
    controller.abort()
    dialog.remove()
  },{once:true})
  if(location.protocol==='file:'||!navigator.onLine)return
  status.textContent='Завантажуємо супутникові знімки…'
  frame=document.createElement('iframe')
  frame.title='Огляд супутникових знімків світу'
  frame.sandbox.add('allow-scripts')
  frame.referrerPolicy='no-referrer'
  frame.tabIndex=-1
  frame.setAttribute('aria-hidden','true')
  frame.srcdoc=`<!doctype html><html lang="uk"><meta charset="utf-8"><style>html,body,#scene{height:100%;margin:0}</style>
    <link rel="stylesheet" href="${sdk}esri/themes/dark/main.css"><div id="scene"></div>
    <script src="${sdk}"></script><script>(${globe.toString()})(${point[0]},${point[1]},${JSON.stringify(tiles)})</script>`
  const fail=()=>{
    clearTimeout(timer)
    frame?.remove();frame=undefined
    surface.hidden=false
    render()
    status.textContent='Доступний знімок Запоріжжя. Світова мапа не завантажилася.'
  }
  timer=window.setTimeout(fail,25000)
  addEventListener('message',e=>{
    if(!frame||e.source!==frame.contentWindow)return
    if(e.data==='failed')fail()
    if(e.data==='close')dialog.close()
    if(e.data==='ready'){
      clearTimeout(timer)
      const focused=surface.contains(document.activeElement)
      surface.hidden=true
      frame.classList.add('ready');frame.tabIndex=0
      frame.removeAttribute('aria-hidden')
      if(focused)frame.focus()
      status.textContent=''
    }
  },{signal})
  dialog.prepend(frame)
}
