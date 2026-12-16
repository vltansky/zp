import {radio} from './radio.ts'
import {connectMenu,menu} from './menu.ts'
import {damArrival} from './damba.ts'
import {second,square} from './blockLayout.ts'
import captures from '../qa/cameras.json'
import {Atlas} from './map.ts'
import {clamp,distance} from './geography.ts'
import type {Player} from './motion.ts'
import type {Atmosphere} from './light.ts'
import type {Place,Point} from './types.ts'
type View={id:string;x:number;z:number;yaw:number;pitch:number;fov:number;source:string;credit:string}
const photos=new Map((captures as View[]).map(v=>[v.id,v]))
const homeViews=new Map<string,Pick<View,'x'|'z'|'yaw'|'pitch'|'fov'>>([
  ['Digit1',photos.get('home')!],
  ['Digit2',{x:0,z:-105.04,yaw:-.768,pitch:.105,fov:68}],
  ['Digit3',{x:-24,z:-123.5,yaw:.85,pitch:.105,fov:62}],
  ['Digit4',{x:-6,z:-194,yaw:2.84,pitch:.025,fov:54}],
  ['Digit5',{x:-.13,z:-153.11,yaw:-.22,pitch:.053,fov:49}],
  ['Digit6',{x:-6.225,z:-136.76,yaw:2.237,pitch:-.025,fov:55}],
  ['Digit7',{x:-58.92,z:-154.76,yaw:2.25,pitch:.36,fov:51}],
  ['Digit0',damArrival],['Digit8',second],['Digit9',square]
])
const icons=new Map([
 ['camera','M3 6h4l2-3h6l2 3h4v14H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
 ['map','M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15'],
 ['sun','M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.6 1.6M17.4 17.4L19 19M5 19l1.6-1.6M17.4 6.6L19 5'],
 ['moon','M20 15A9 9 0 0 1 9 3 9 9 0 1 0 20 15Z'],
 ['cloud','M6 18a4 4 0 0 1-1-8 7 7 0 0 1 13-1 4.5 4.5 0 0 1 0 9Z'],
 ['settings','M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m-6 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0'],
 ['full','M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5'],
 ['close','M5 5l14 14M5 19 19 5'],
 ['minus','M5 12h14'],['plus','M5 12h14M12 5v14'],
 ['car','M3 17v-5l2-2 2-5h10l2 5 2 2v5H3ZM5 10h14M6 13.5h2m8 0h2M5 17v2M19 17v2'],
 ['walk','M15 4a1.6 1.6 0 1 1-3.2 0A1.6 1.6 0 0 1 15 4ZM6 13l1.5-4 5-1.5L16 12h3M13 8l-2 6 4 3 1.3 5M11 14l-2 5-4 2'],
 ['up','M12 20V4m-7 7 7-7 7 7'],['left','M20 12H4m7-7-7 7 7 7'],['right','M4 12h16m-7-7 7 7-7 7'],['down','M12 4v16m-7-7 7 7 7-7']
])
const icon=(id:string)=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons.get(id)+'"/></svg>'
const button=(id:string,pic:string,label:string)=>'<button id="'+id+'" title="'+label+'" aria-label="'+label+'">'+icon(pic)+'</button>'
const el=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
const clock=(hour:number)=>String(Math.floor(hour)).padStart(2,'0')+':'+String(Math.round(hour%1*60)).padStart(2,'0')
export class Controls{
  keys=new Set<string>()
  atlas:Atlas
  player:Player
  sky:Atmosphere
  paused=false
  traffic=new URLSearchParams(location.search).get('traffic')!=='off'
  dragging=false
  lookDelay=0
  last=0;clearToast=0
  audio?:AudioContext
  volume?:GainNode
  motor?:OscillatorNode
  constructor(player:Player,sky:Atmosphere,jump:(p:Place,view?:Pick<View,'yaw'|'pitch'|'fov'>)=>void,resize:()=>void,arrival:Place,models:string[]){
    this.player=player;this.sky=sky
    el('ui').innerHTML=`
    <div id="place"><div id="name"></div><div id="addr"></div></div>
    <nav id="tools"><button id="weatherClock" title="Time and weather"></button>${button('map','map','Map (M)')}${button('settingsBtn','settings','Settings and controls (C)')}${button('full','full','Full screen (F)')}</nav>
    <div id="action"><span id="speed" hidden></span><button id="mode"></button></div>
    <button id="radar" title="Map (M)" aria-label="Open city map"><canvas id="mini"></canvas><span id="north">N</span></button>
    <div id="hint"><kbd>W A S D</kbd> Move <kbd>Mouse</kbd> Look <kbd>V</kbd> Car <kbd>M</kbd> Map <kbd>H</kbd> Hide</div>
    <button id="goal" title="Clear marker" hidden></button><div id="toast" role="status" hidden></div>
    <div id="touch" class="touch">${['left','up','down','right'].map((i,n)=>button(['KeyA','KeyW','KeyS','KeyD'][n],i,i)).join('')}</div>
    <dialog id="places" aria-label="City map"><div id="mapSide"><canvas id="atlas"></canvas>
    <div id="zoom"><button id="layer">Satellite</button>${button('minus','minus','Zoom out')}${button('plus','plus','Zoom in')}${button('fit','full','Fit city')}</div></div>
    <aside><header><h2>Запоріжжя</h2><button aria-label="Close map" class="close">${icon('close')}</button></header>
    <div id="list"></div><div id="detail"><strong id="address"></strong><p id="note"></p><div id="creditRow"><a id="reference" target="_blank" rel="noopener noreferrer"></a></div><div class="row"><button id="mark">Mark</button><button id="pose" title="Stand where the photo was taken" aria-label="Reference viewpoint">${icon('camera')} Angle</button><button id="go">Go here</button></div></div></aside></dialog>
    <dialog id="settings" aria-label="Settings"><header><h2>Запоріжжя</h2><button class="close" aria-label="Close settings">${icon('close')}</button></header>
    <div class="settingsBody"><label>Time <input id="hour" type="time" aria-label="Exact time"><input id="time" type="range" min="0" max="23.983333333333334" step="any" value="${sky.hour}"></label>
    <label>Car<select id="model"></select></label>
    <button id="music">KHORTA · Запоріжжя — це Україна <kbd>B</kbd></button>
    <label>Weather<select id="weather"><option>Clear</option><option>Overcast</option><option>Rain</option><option>Mist</option></select></label>
    <label>Graphics<select id="quality"><option>Light</option><option selected>Balanced</option><option>High</option></select></label>
    <label>Street traffic<input type="checkbox" id="traffic"></label>
    <label>Engine sound<input type="checkbox" id="sound"></label>
    <dl><dt>Walk or steer</dt><dd>W A S D</dd><dt>Look around</dt><dd>Mouse or arrows</dd><dt>Run · Jump or handbrake</dt><dd>Shift · Space</dd><dt>Rear view · Change car</dt><dd>Q · V</dd><dt>Drive or walk</dt><dd>E</dd><dt>Map · Settings · Hide</dt><dd>M · C · H</dd><dt>Ivy arch · Gate</dt><dd>1 · 2</dd><dt>Courtyard · Kiosk</dt><dd>3 · 4</dd><dt>Vine · Burgundy door</dt><dd>5 · 6</dd><dt>Courtyard of 4А</dt><dd>7</dd><dt>Подъезд №2 · Башни</dt><dd>8 · 9</dd><dt>Дамба</dt><dd>0</dd><dt>Return home</dt><dd>R</dd><dt>Full screen</dt><dd>F</dd></dl>
    <small>Map © <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ODbL<br>Streets GL · Poly Haven<br>Sam character by <a href="https://www.innerscene.com/tools/library/3d-parts/locomotion-collection-sam-3d-person-animated-dc23800f" target="_blank" rel="noopener">Innerscene</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0</a><br>Cars adapted for driving · <a href="https://sketchfab.com/3d-models/618faa96c84b41ccab437ae32e78e327" target="_blank" rel="noopener">Samara by Broniev</a> · <a href="https://sketchfab.com/3d-models/84616620ca984f908daab7a3aab1bb29" target="_blank" rel="noopener">Tavria by SOSHA</a> · <a href="https://sketchfab.com/3d-models/90006f59fd594d2b95f1469f651491f1" target="_blank" rel="noopener">Nexia by vsevolod_smoki</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>VAZ-2107 adapted from <a href="https://sketchfab.com/3d-models/old-car-vaz-2107-91270dab9d1a47c7ba7ffaaf8c8b0beb" target="_blank" rel="noopener">Arkady Gribachev</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a><br>Tree layout adapted from Meta and WRI <a href="https://registry.opendata.aws/dataforgood-fb-forests/" target="_blank" rel="noopener">CHM</a> and <a href="https://registry.opendata.aws/dataforgood-fb-forestsv2/" target="_blank" rel="noopener">CHMv2</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Source imagery © 2016 Maxar / Vantor.<br>Contains modified Copernicus Sentinel data 2016, 2021.<br>produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved. The Copernicus programme authorities accept no liability for use of WorldDEM-30.</small></div></dialog>`
    const canvas=el('game'),places=el<HTMLDialogElement>('places'),settings=el<HTMLDialogElement>('settings')
    const atlas=this.atlas=new Atlas(player.world.city,player)
    const open=(dlg:HTMLDialogElement)=>{
      if(dlg.open){dlg.close();return}
      if(document.pointerLockElement)document.exitPointerLock()
      this.keys.clear();this.dragging=false;this.paused=true
      document.body.classList.remove('clean')
      dlg.showModal()
      if(dlg===places){atlas.fit();atlas.render()}
    }
    this.paused=menu.open
    const capture=()=>{
      if(matchMedia('(pointer:fine)').matches&&!document.pointerLockElement)
        canvas.requestPointerLock?.()?.catch(()=>this.toast('Mouse look limited to this window'))
    }
    connectMenu(()=>{this.paused=false;this.last=0;capture()},()=>open(places),()=>open(settings))
    for(const dlg of [places,settings]){
      dlg.querySelector('button.close')!.addEventListener('click',()=>dlg.close())
      dlg.onclose=()=>{this.paused=menu.open||places.open||settings.open;this.last=0}
      dlg.onclick=e=>{if(e.target===dlg)dlg.close()}
    }
    el('map').onclick=el('radar').onclick=()=>open(places)
    el('weatherClock').onclick=el('settingsBtn').onclick=()=>open(settings)
    el('full').onclick=async()=>{
      try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{this.toast('Full screen unavailable in this window')}
    }
    const select=(p:Place)=>{
      atlas.selection=p
      ;[...el('list').children].forEach((node,i)=>node.setAttribute('aria-current',String(atlas.city.places[i].id===p.id)))
      const view=photos.get(p.id)
      el('pose').hidden=el('creditRow').hidden=!view
      if(view){
        const a=el<HTMLAnchorElement>('reference')
        a.textContent='Photo · '+view.credit;a.href=view.source
      }
      el('address').textContent=p.current;el('note').textContent=p.note;atlas.render()
    }
    atlas.city.places.forEach((p,i)=>{
      const b=document.createElement('button')
      const n=document.createElement('b');n.textContent=String(i+1)
      b.append(n,p.name);b.onclick=()=>select(p);el('list').append(b)
    })
    select(arrival)
    el('go').onclick=()=>{jump(atlas.selection,atlas.selection.id==='april'?square:atlas.selection.id==='damba'?damArrival:undefined);this.mode();atlas.goal=undefined;places.close();menu.close()}
    el('pose').onclick=()=>{
      const v=photos.get(atlas.selection.id)
      if(!v)return
      jump({...atlas.selection,p:[v.x,v.z],target:[v.x+Math.sin(v.yaw),v.z-Math.cos(v.yaw)]},v)
      this.mode();atlas.goal=undefined;places.close();menu.close()
    }
    el('mark').onclick=()=>{atlas.goal=atlas.selection.p;places.close();menu.close()}
    el('goal').onclick=()=>{atlas.goal=undefined}
    el('layer').onclick=()=>{atlas.satellite=!atlas.satellite;el('layer').textContent=atlas.satellite?'Streets':'Satellite';atlas.render()}
    el('fit').onclick=()=>{atlas.fit();atlas.render()}
    el('minus').onclick=()=>atlas.zoomBy(.65);el('plus').onclick=()=>atlas.zoomBy(1.6)
    atlas.map.onwheel=e=>{e.preventDefault();atlas.zoomBy(e.deltaY>0?.8:1.25,atlas.point(e))}
    let pan:Point|undefined,travel=0
    atlas.map.onpointerdown=e=>{pan=[e.clientX,e.clientY];travel=0;atlas.map.setPointerCapture(e.pointerId)}
    atlas.map.onpointermove=e=>{
      if(!pan)return
      const dx=e.clientX-pan[0],dy=e.clientY-pan[1];pan=[e.clientX,e.clientY];travel+=Math.hypot(dx,dy)
      atlas.cx-=dx/atlas.zoom;atlas.cz-=dy/atlas.zoom;atlas.render()
    }
    atlas.map.onpointercancel=()=>{pan=undefined}
    atlas.map.onpointerup=e=>{
      pan=undefined
      if(travel>4)return
      const p=atlas.point(e),place=atlas.hit(p)
      if(place){select(place);return}
      const [l,t,r,b]=atlas.city.bounds
      if(p[0]<l||p[0]>r||p[1]<t||p[1]>b||player.world.wall(...p,.4)||player.world.wet(...p)){
        el('note').textContent='Choose an open spot on land. The previous destination remains selected.';return
      }
      const road=player.world.street(...p,true,true).edge?.r.name||'Map point'
      select({id:'pin',name:road,current:road,p,target:[p[0],p[1]-12],note:'Custom arrival, facing north.'})
    }
    const model=el<HTMLSelectElement>('model')
    for(const name of models)model.add(new Option(name))
    model.selectedIndex=player.model
    model.onchange=()=>{player.model=model.selectedIndex}
    const music=radio()
    el('music').onclick=()=>{settings.close();menu.close();music()}
    const time=el<HTMLInputElement>('time'),hour=el<HTMLInputElement>('hour')
    const lighting=()=>{
      sky.hour=Math.round(time.valueAsNumber*60)/60
      sky.weather=el<HTMLSelectElement>('weather').value;sky.quality=el<HTMLSelectElement>('quality').selectedIndex
      sky.set();resize()
      hour.value=clock(sky.hour)
      el('weatherClock').innerHTML=icon(sky.weather!=='Clear'?'cloud':sky.light<.1?'moon':'sun')+clock(sky.hour)
    }
    hour.oninput=()=>{
      if(!hour.value)return
      time.valueAsNumber=hour.valueAsNumber/3600000
      lighting()
    }
    hour.onblur=()=>{hour.value=clock(sky.hour)}
    for(const k of ['time','weather','quality'])el(k).oninput=lighting
    el<HTMLSelectElement>('weather').value=sky.weather
    lighting()
    const traffic=el<HTMLInputElement>('traffic')
    traffic.checked=this.traffic
    traffic.onchange=()=>{this.traffic=traffic.checked}
    el('sound').onchange=()=>{
      if(!this.audio){
        this.audio=new AudioContext();this.motor=this.audio.createOscillator();this.volume=this.audio.createGain()
        this.motor.type='triangle';this.volume.gain.value=0;this.motor.connect(this.volume).connect(this.audio.destination);this.motor.start()
      }
      if(el<HTMLInputElement>('sound').checked)this.audio.resume();else this.audio.suspend()
    }
    el('mode').onclick=()=>{if(!player.toggle())this.toast('Move to a wider spot to drive');this.mode()}
    this.mode()
    window.addEventListener('keydown',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey)return
      if(e.code==='KeyM'&&!settings.open&&!e.repeat){open(places);return}
      if(e.code==='KeyC'&&!places.open&&!e.repeat){open(settings);return}
      if(e.code==='Escape'&&!places.open&&!settings.open&&!document.body.classList.contains('clean')){
        e.preventDefault()
        if(!e.repeat){
          if(menu.open)el('playCity').click()
          else{
            el('playCity').textContent='Resume'
            open(menu)
          }
        }
        return
      }
      if(this.paused)return
      if(e.code==='Space'&&e.target!==document.body&&(e.target as HTMLElement)?.matches('button:focus-visible'))return
      if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
      if(!e.repeat){
        const view=homeViews.get(e.code)
        if(view){
          const {x,z,yaw}=view,home=view===damArrival?atlas.city.places.find(p=>p.id==='damba')!:view===square?atlas.city.places.find(p=>p.id==='april')!:atlas.city.places[0]
          select(home)
          jump({...home,p:[x,z],target:[x+Math.sin(yaw),z-Math.cos(yaw)]},view)
          this.keys.clear();this.mode();atlas.goal=undefined
          return
        }
        if(e.code==='KeyB')music()
        if(e.code==='KeyV'){
          model.selectedIndex=player.model=(player.model+1)%models.length
          this.toast(models[player.model])
        }
        if(e.code==='KeyE')el('mode').click()
        if(e.code==='KeyF')el('full').click()
        if(e.code==='KeyR'){select(atlas.city.places[0]);jump(atlas.city.places[0]);this.mode();atlas.goal=undefined}
        if(e.code==='KeyH'||e.code==='Escape'&&document.body.classList.contains('clean'))document.body.classList.toggle('clean')
      }
      this.keys.add(e.code)
    })
    window.addEventListener('keyup',e=>this.keys.delete(e.code))
    window.addEventListener('blur',()=>{this.keys.clear();this.dragging=false})
    let touch:Point|undefined
    canvas.onpointerdown=e=>{
      if(e.pointerType==='mouse'){capture();return}
      this.dragging=true;touch=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)
    }
    canvas.onmousemove=e=>{
      if(this.paused||e.altKey||('sourceCapabilities' in e&&(e.sourceCapabilities as {firesTouchEvents?:boolean}|null)?.firesTouchEvents))return
      this.turn(e.movementX*.0034,-e.movementY*.0034)
    }
    canvas.onpointermove=e=>{
      if(!touch||this.paused||e.pointerType==='mouse')return
      this.turn((e.clientX-touch[0])*.006,(touch[1]-e.clientY)*.006)
      touch=[e.clientX,e.clientY]
    }
    canvas.onlostpointercapture=()=>{this.dragging=false;touch=undefined}
    for(const b of el('touch').querySelectorAll('button')){
      b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);this.keys.add(b.id)}
      b.onlostpointercapture=()=>this.keys.delete(b.id)
    }
    window.addEventListener('resize',()=>{if(places.open)atlas.render();this.last=0})
  }
  mode(){
    el('mode').innerHTML=this.player.drive?icon('walk')+'Walk <kbd>E</kbd>':icon('car')+'Drive <kbd>E</kbd>'
    el('speed').hidden=!this.player.drive;this.last=0
  }
  turn(a:number,b:number){
    const p=this.player
    if(!a&&!b)return
    this.lookDelay=.85
    if(p.drive)p.view=Math.atan2(Math.sin(p.view+a),Math.cos(p.view+a))
    else p.yaw+=a
    p.pitch=clamp(p.pitch+b,-1.37,1.41)
  }
  toast(s:string){
    clearTimeout(this.clearToast);el('toast').textContent=s;el('toast').hidden=false
    this.clearToast=window.setTimeout(()=>{el('toast').hidden=true},2400)
  }
  frame(dt:number,now:number){
    const p=this.player,atlas=this.atlas
    const has=(key:string)=>Number(this.keys.has(key))
    if(this.volume&&this.audio&&this.motor){
      this.volume.gain.setTargetAtTime(p.drive&&!this.paused?.048:0,this.audio.currentTime,.15)
      const speed=Math.abs(p.speed)
      const ratio=[0,12,7.4,5.1,3.8][p.gear]
      this.motor.frequency.setTargetAtTime(32+speed*ratio*(p.shiftTime?.86:1)+has('KeyW')*9,this.audio.currentTime,.08)
    }
    if(!this.paused){
      const f=has('KeyW')-has('KeyS'),s=has('KeyD')-has('KeyA')
      this.turn((has('ArrowRight')-has('ArrowLeft'))*dt*1.88,(has('ArrowUp')-has('ArrowDown'))*dt*1.31)
      this.lookDelay=Math.max(0,this.lookDelay-dt)
      if(p.drive&&!this.dragging&&!this.lookDelay&&Math.abs(p.speed)>.4){
        const follow=1-Math.exp(-dt*4)
        p.view*=1-follow
        p.pitch+=(-.035-p.pitch)*follow
      }
      p.rear=p.drive&&!!has('KeyQ')
      if(f||s){el('hint').hidden=true}
      const n=Math.ceil(dt*100)
      for(let i=0;i<n;i++)p.tick(dt/n,f,s,!!(has('ShiftLeft')||has('ShiftRight')),!!has('Space'),this.sky.weather==='Rain')
    }
    if(now-this.last<110&&this.last)return
    this.last=now
    const pos:Point=[p.x,p.z],place=atlas.city.places.find(a=>distance(pos,a.p)<(a.id==='home'?38:33))
    const nearHome=Math.hypot(p.x-5,p.z+146)<45&&p.x<30
    const street=p.world.street(p.x,p.z,true,true).edge?.r.name
    el('name').textContent=place?.name||(nearHome?'Правды, 6':street||'Запоріжжя')
    el('addr').textContent=place?.current||(nearHome?atlas.city.places[0].current:street?'Запоріжжя':'')
    if(p.drive)el('speed').textContent=(p.speed<-.1?'R  ':'')+Math.round(Math.abs(p.speed)*3.6)+' km/h'
    if(atlas.goal&&distance(pos,atlas.goal)<5){atlas.goal=undefined;this.toast('Destination reached')}
    el('goal').hidden=!atlas.goal
    if(atlas.goal){
      const angle=Math.atan2(atlas.goal[0]-p.x,p.z-atlas.goal[1])-p.yaw-p.view
      el('goal').innerHTML=icon('up')+Math.round(distance(pos,atlas.goal))+' m'
      el('goal').querySelector('svg')!.style.transform='rotate('+angle+'rad)'
    }
    if(!document.body.classList.contains('clean'))atlas.render(true)
  }
}
