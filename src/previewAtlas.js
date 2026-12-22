// The SDK runs in its own sandbox and never sees the game document.
// Only the live camera is sent. No aerial tiles enter the game assets.
function atlasScene(){
  const notify=state=>parent.postMessage({atlas:state},'*')
  const fail=()=>notify('failed')
  window.addEventListener('unhandledrejection',fail)
  if(!window.require)return fail()
  window.require(['esri/Map','esri/Basemap','esri/layers/WebTileLayer','esri/views/SceneView','esri/Camera','esri/geometry/Point','esri/core/reactiveUtils','esri/config'],
    (Map,Basemap,WebTileLayer,SceneView,Camera,Point,reactive,config)=>{
      // A settled SceneView may also mean every tile failed. Count only
      // successful SDK requests, without reading or caching their contents.
      let painted=false
      config.request.interceptors.push({
        urls:/^https:\/\/wayback\.maptiles\.arcgis\.com\//i,
        after(){painted=true}
      })
      // Wayback release 2019-12-12, local WV02 acquisition 2017-08-08.
      const layer=new WebTileLayer({
        urlTemplate:'https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/4756/{level}/{row}/{col}',
        copyright:'Esri, Vantor, Earthstar Geographics, CNES/Airbus DS, USDA FSA, USGS, Aerogrid, IGN, IGP, GIS User Community'
      })
      let view
      window.onmessage=async e=>{
        if(e.source!==parent||!Array.isArray(e.data))return
        const [x,z,h,angle,tilt,fov]=e.data
        const camera=new Camera({
          position:new Point({longitude:35.11+x/74800,latitude:47.85-z/111180,z:h}),
          heading:angle*180/Math.PI,tilt:tilt*180/Math.PI,fov
        })
        if(view){
          view.camera=camera
          requestAnimationFrame(()=>notify('painted'))
          return
        }
        const map=new Map({basemap:new Basemap({baseLayers:[layer]})})
        view=new SceneView({map,camera,qualityProfile:'low',container:'scene',ui:{components:['attribution']},
          environment:{lighting:{type:'virtual'},atmosphereEnabled:false,starsEnabled:false}})
        await view.when()
        await view.whenLayerView(layer)
        await reactive.whenOnce(()=>!view.updating)
        if(!painted)return fail()
        reactive.when(()=>view.fatalError,fail)
        notify('ready')
      }
      notify('camera')
    },fail)
}

function previewAtlas(container,send){
  const frame=document.createElement('iframe')
  frame.title='Хортиця — Соборний, WorldView-2, 08.08.2017'
  frame.sandbox='allow-scripts'
  frame.tabIndex=-1
  frame.referrerPolicy='no-referrer'
  frame.style.cssText='position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none;opacity:0.01'
  const sdk='https://js.arcgis.com/4.33/'
  frame.srcdoc='<!doctype html><meta charset="utf-8"><style>html,body,#scene{height:100%;margin:0}</style>'+
    '<link rel="preconnect" href="https://wayback.maptiles.arcgis.com">'+
    '<link rel="stylesheet" href="'+sdk+'esri/themes/dark/main.css"><div id="scene"></div>'+
    '<script src="'+sdk+'"><\/script><script>('+atlasScene.toString()+')()<\/script>'
  let pose,connected=false
  function camera(next){
    pose=next
    if(connected)frame.contentWindow?.postMessage(pose,'*')
  }
  function receive(event){
    if(event.source!==frame.contentWindow)return
    const state=event.data?.atlas
    if(state==='camera'){
      connected=true
      if(pose)camera(pose)
    }else if(state==='painted')send({painted:true})
    else if(state==='ready'||state==='failed'){
      if(state==='ready')frame.style.opacity='1'
      send({atlas:state})
    }
  }
  window.addEventListener('message',receive)
  container.prepend(frame)
  return {camera,dispose(){
    window.removeEventListener('message',receive)
    frame.remove()
  }}
}
