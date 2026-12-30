import {decimal,placeName,tr} from './i18n.ts'
import {World} from './geography.ts'
import {streetPlan} from './streetProfile.ts'
import {decodeSurvey} from './streamSurvey.ts'
import {hotelId,podiumId} from './outlines.ts'
import {surveyHouses,compareHouse} from './surveyBuildings.ts'
import type {AddressData} from './addressSearch.ts'
import {progress} from './startup.ts'
import type {Place,Point} from './types.ts'

export async function openSurvey(bytes?:Uint8Array<ArrayBuffer>){
  window.zpArrival?.dispose()
  window.zpArrival=undefined
  const data=document.getElementById('data')!
  bytes??=Uint8Array.from(atob(data.textContent!),c=>c.charCodeAt(0))
  const world=await World.background(await decodeSurvey(bytes))
  const index=(await import('../data/addresses.json')).default as unknown as AddressData
  const houses=surveyHouses(world.city.buildings,index)
  progress(100)
  const [id,station]=location.hash.slice(1).split('/')
  const place=[...world.city.places,...houses].find(p=>p.id===id)
  show(world,houses,place??world.city.places.find(p=>p.id==='festival')!,place?station:undefined)
}

function show(world:World,houses:Place[],place:Place,station?:string,evidence=true){
  const plan=streetPlan(world,place)
  const focus=houses.includes(place)?plan.buildings.find(b=>b.id===place.way):undefined
  const festival=place.id==='festival'
  const length=Math.floor(plan.len+1e-7)
  const [sx,sy]=plan.project(plan.arrival.p)
  const [tx,ty]=plan.project(plan.arrival.target)
  const left=plan.middle-200
  const [northX,northY]=plan.project([plan.arrival.p[0],plan.arrival.p[1]-1])
  const north=Math.atan2(northY-sy,northX-sx)*180/Math.PI
  const initial=station&&/^\d{1,3}$/.test(station)?Number(station):festival?76:Math.round(sx)
  const heading=Math.atan2(ty-sy,tx-sx)*180/Math.PI
  const title=festival?tr('Соборний · площа Фестивальна'):plan.road.name?placeName(plan.road.name):tr('Під’їзна дорога')
  const {project,at,roads,buildings,areas,walks,fountain}=plan
  const points=(p:Point[])=>p.map(q=>project(q).map(n=>n.toFixed(2)).join(',')).join(' ')
  const names={walk:tr('Пішохідна смуга'),plaza:tr('Площа'),flowerbed:tr('Клумба'),unknown:tr('Без даних')}
  const colours={walk:'#a5cdf2',plaza:'#80d4d8',flowerbed:'#b9ca80',unknown:'#45565e'}
  const facts=houses.flatMap(h=>{
    const [x,y]=project(h.p)
    if(Math.abs(x-plan.middle)>190||y< -137||y>155)return []
    const b=buildings.find(b=>b.id===h.way)
    return b?[{h,b,x,y,...compareHouse(b)}]:[]
  }).sort((a,b)=>Number(b.b===focus)-Number(a.b===focus)||a.x-b.x)
  const root=document.createElement('main')
  root.id='survey'
  root.innerHTML=`<style>
  body{touch-action:auto}
  #survey{position:fixed;inset:0;overflow:auto;background:#10191e;color:#eef5f5;font:15px/1.45 system-ui;touch-action:pan-y;user-select:text}
  #survey article{max-width:1240px;margin:auto;padding:24px}
  #survey header,#survey label{padding:0;display:flex;align-items:center;justify-content:space-between;gap:12px}
  #survey h1{font-size:clamp(22px,3vw,34px);letter-spacing:-.04em;margin:3px 0 16px}
  #survey select{max-width:100%;padding:8px 12px;border:1px solid #456072;background:#19262d;color:#eef5f5;font:inherit;border-radius:8px;margin:12px 0 6px}
  #survey h2{font-size:19px;margin:0 0 12px}
  #survey small{color:#a9bec6;font-size:13px}
  #survey a{color:#94d5ff;text-underline-offset:4px}
  #survey section{align-items:start;display:grid;grid-template-columns:1.55fr 1fr;gap:24px}
  #survey aside{grid-column:2;grid-row:1/3;align-self:start;padding:20px;background:#19262d;border-radius:14px}
  #survey svg{display:block;width:100%;height:auto;stroke:none;fill:none;stroke-width:1;stroke-linecap:round}
  #survey .map{background:#1a292f;border-radius:12px;cursor:crosshair;--osm:#72bfff;--model:#efb462;--photo:#56ecae}
  #survey .plain{--osm:#83959f;--model:#607783;--photo:#83959f}
  #survey .row{border-left:3px solid var(--surface);display:flex;justify-content:space-between;border-bottom:1px solid #37474e;padding:4px 0 4px 9px;font-variant-numeric:tabular-nums}
  #survey input[type=range]{display:block;width:100%;max-width:none;height:32px;touch-action:pan-y;margin:6px 0;accent-color:#72e8da}
  #survey input[type=checkbox]{width:19px;height:19px;accent-color:#72e8da}
  #survey .plain .pin{display:none}
  #survey .pin{cursor:pointer}
  #survey .pin text{pointer-events:none}
  #survey .pin:hover circle:last-of-type{stroke:#fff}
  #survey .entry{border-top:1px solid #40505b;padding:10px 0}
  #survey .entry button{display:flex;align-items:center;gap:8px;background:none;text-align:left;border:none;padding:5px 0;color:#fff;font:600 16px system-ui;cursor:pointer}
  #survey .entry b{min-width:25px;text-align:center;border-radius:50%;line-height:25px;color:#10191e;background:#56ecae}
  #survey .entry:focus-within{background:#21373a}
  #survey .entry button:hover{text-decoration:underline}
  #survey table{border-collapse:collapse;width:100%;font-size:14px;table-layout:fixed}
  #survey td,#survey th{text-align:left;padding:4px 5px 4px 0;vertical-align:top;overflow-wrap:anywhere}
  #survey th{color:#a9bec6;font-weight:normal}
  #survey output{color:#72e8da;font:600 18px monospace}
  #survey p{margin:12px 0}
  #survey footer{margin-top:18px;color:#a9bec6;font-size:13px}
  @media(max-width:760px){#survey section{grid-template-columns:1fr;gap:12px}#survey aside{grid-column:auto;grid-row:auto}#survey article,#survey aside{padding:14px}#survey .pin .tap-area{r:14px}}
  </style>
  <article><header><small>${tr('ЗАПОРІЖЖЯ　 /　 ОБМІР ВУЛИЦІ')}</small><a>${tr('У 3D ↗')}</a></header>
  <select aria-label="${tr('Місце в місті')}"></select>
  <h1></h1>
  <section><div>
  <svg class="map" viewBox="${left} -147 400 312" aria-label="${tr('План вулиці, оберіть місце розрізу')}">
  <defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0H20" stroke="#344248" stroke-width=".45"/></pattern></defs>
  <rect x="${left}" y="-147" width="400" height="312" fill="url(#grid)"/>
  <g stroke="var(--osm)" stroke-width=".45" fill-rule="evenodd">
  ${areas.map(a=>`<path d="${[a.p,...(a.holes??[])].map(p=>'M'+points(p)+'Z').join(' ')}" fill="${a.type==='pedestrian'?'#30434a':a.type==='grass'?'#304c40':'#586440'}"/>`).join('')}
  </g>
  <g stroke="var(--model)" opacity=".37">${walks.map(b=>`<polyline points="${points([b.a,b.b])}" stroke-width="${b.width}"/>`).join('')}</g>
  <g stroke="var(--model)" opacity=".66">${roads.map(r=>`<polyline points="${points(r.p)}" stroke-width="${r.w}"/>`).join('')}</g>
  <g stroke="var(--osm)" stroke-width=".75">
  ${roads.map(r=>`<polyline points="${points(r.p)}" stroke-dasharray="3 2"/>`).join('')}
  ${buildings.map(b=>{
    const model=b.id===podiumId||b.id<=0
    const label=b.id===podiumId?tr('Стилобат «Інтуриста» · модель'):model?tr('Модель будівлі'):(b.id===hotelId?tr('Частина будівлі · '):'')+(festival?'OSM ':tr('Контур '))+b.id
    return `<polygon points="${points(b.p)}" stroke="var(--${model?'model':'osm'})" fill="${model?'#55422e':'#284457'}"><title>${label}</title></polygon>`
  }).join('')}
  ${fountain?.basin?`<polygon points="${points(fountain.basin.ring)}" fill="#23596d"/><circle cx="${project(fountain.p)[0]}" cy="${project(fountain.p)[1]}" r="6" stroke="var(--photo)" stroke-width="2"/>`:''}
  </g>
  <!-- Only the north wall (edge 1, places/postOffice.ts) is documented. -->
  <g stroke="var(--photo)" stroke-width="2.2">
  ${buildings.filter(b=>festival&&b.id===60908530).map(b=>`<polyline points="${points(b.p.slice(1,3))}"><title>${tr('Північний фасад · серпень 2016')}</title></polyline>`).join('')}
  </g>
  <g font-size="9" fill="white" text-anchor="middle" stroke="#17242c" stroke-width="2" paint-order="stroke">
  ${festival?`<text x="75" y="-113">${tr('Соборний, 164')}</text><text x="239" y="46">${tr('Поштамт')}</text><text x="75" y="89">${tr('пл. Фестивальна')}</text>
  <text x="-63" y="9">${tr('просп. Соборний')}</text>`:''}
  <text x="${left+38}" y="145">20 ${tr('м')}</text></g>
  <g transform="translate(${left+375} -122)" fill="white">
    <circle r="18" fill="#10191e" opacity=".85"/>
    <path transform="rotate(${north})" d="M14 0L-8 -5L-4 0L-8 5Z"/>
    <text y="28" font-size="9" text-anchor="middle" stroke="#10191e" stroke-width="2" paint-order="stroke">${tr('Пн')}</text>
  </g>
  <path d="M${left+28} 150v3h20v-3" stroke="white"/>
  <path d="M0 -40H${length} M0 52H${length}" stroke="#abfff2" opacity=".5" stroke-dasharray="2 3" stroke-width=".6"/>
  <g id="cut" stroke="#abfff2"><path d="M0 -40V52" stroke-width="2.8"/><g id="segments" stroke-linecap="butt"></g><circle cy="-40" r="3" fill="#abfff2"/><circle cy="52" r="3" fill="#abfff2"/></g>
  ${focus?`<polygon class="outline" points="${points(focus.p)}" stroke="#fff" stroke-width="1.5"/>`:''}
  ${facts.map(({x,y,estimated},i)=>`<g class="pin" data-index="${i}" transform="translate(${x} ${y})">
    <circle class="tap-area" r="8" fill="transparent"/>
    <circle r="8" stroke="#10191e" stroke-width="1.5" fill="${estimated?'#efcf91':'#56ecae'}"/>
    <text fill="#10191e" y="3" font-size="9" font-weight="700" text-anchor="middle">${i+1}</text>
  </g>`).join('')}
  <g id="arrival" style="display:${focus?'none':'inline'}" transform="translate(${sx} ${sy}) rotate(${heading})" stroke="#10191e" stroke-width="1.3">
    <title>${tr('Точка входу в 3D')}</title><path d="M10 0L-5 -6L-2 0L-5 6Z" fill="#fff"/>
  </g>
  </svg>
  <label for="station">${tr('Позиція вздовж вулиці')} <output></output></label>
  <input id="station" type="range" min="0" max="${length}" value="${initial}">
  <small>${tr('Натисніть на план або пересуньте повзунок.')} ${focus?tr('Білим виділено вибраний будинок.'):tr('Біла стрілка показує місце входу в 3D.')} ${tr('Відлік зліва направо вздовж OSM')} ${plan.road.id}.</small>
  </div><aside><h2>${tr('Поперечний розріз')}</h2>
  <small>${festival?tr('У бік фонтана'):tr('Згори вниз на плані')} · ${tr('довжина 92 м')}</small>
  <div id="readout"></div>
  <p><small>${tr('Поруч з OSM — ширина в моделі. Праворуч — довжина на розрізі з кроком 0,1 м. Сірі ділянки не класифіковано.')}</small></p>
  <label><strong>${tr('Джерела на плані')}</strong><input type="checkbox" checked></label>
  <div id="key">
  ${festival?`<p><b style="color:#72bfff">${tr('Карта OSM')}</b> · ${tr('осі доріг, контури будівель, площі, газонів, клумб і чаші фонтана.')}</p>
  <p><b style="color:#efb462">${tr('Модель')}</b> · ${tr('стилобат «Інтуриста», смуги доріг і пішохідних шляхів. Фактичну ширину не підтверджено.')}</p>
  <p><b style="color:#56ecae">${tr('Фото')}</b> · <a target="_blank" rel="noreferrer" href="https://zabor.zp.ua/www/content/v-zaporozhe-na-festivalnoi-zarabotal-fontan-foto">${tr('На знімку зі статті 2016 року')}</a> ${tr('видно борт і струмені фонтана. Дата зйомки невідома. На панорамі серпня 2016 року видно мозаїку й зелені панелі поштамту.')}</p>`:`
  <p><b style="color:#72bfff">${tr('Карта гри')}</b> · ${tr('осі доріг, контури будівель і ділянок. Дані OSM доповнено вручну.')}</p>
  <p><b style="color:#efb462">${tr('Модель')}</b> · ${tr('смуги доріг і пішохідних шляхів. Фактичну ширину не підтверджено.')}</p>
  <p>${tr('Показано наземні дороги без мостів.')} ${facts.length?tr('Цифри відповідають карткам під планом.'):tr('Фотосвідчення для цієї ділянки тут не позначено.')}</p>`}
  </div></aside>
  <div id="records">
  ${facts.length?`<h2>${tr('Будинки на панорамах')}</h2>
  <small>${tr('Номер на плані відкриває картку. Жовтим позначено непевні або приховані дані. Назви в адресному покажчику можуть бути сучасними.')}</small>`:''}
  ${facts.map(({b,rows,note,date,estimated},i)=>`<div class="entry">
  <button><b style="background:${estimated?'#efcf91':'#56ecae'}">${i+1}</b><span></span></button>
  <small>${tr('Панорама')} · ${date} · OSM ${b.id}</small>
  <table><thead><tr><th>${tr('Ознака')}</th><th>${tr('На знімку')}</th><th>${tr('У моделі')}</th></tr></thead>
  <tbody>${rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')}</tbody></table>
  ${note?'<small>'+note+'</small>':''}
  </div>`).join('')}
  </div></section><footer>© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · ${tr('Розміри в метрах за даними гри')}</footer></article>`
  root.querySelector('h1')!.textContent=title
  const header=root.querySelector<HTMLAnchorElement>('header a')!
  if(focus){
    header.textContent=tr('Контур в OSM ↗')
    header.href='https://www.openstreetmap.org/way/'+focus.id
    header.target='_blank'
    header.rel='noreferrer'
  }else header.setAttribute('href','?season=summer#'+place.id)
  const picker=root.querySelector('select')!
  const options=[...world.city.places,...houses]
  for(const [label,items] of [[tr('Вхід у 3D'),world.city.places],[tr('Будинки на панорамах'),houses]] as const){
    const group=document.createElement('optgroup')
    group.label=label
    for(const p of items)group.append(new Option(placeName(p.name),p.id,false,p===place))
    picker.append(group)
  }
  picker.value=place.id
  const records=root.querySelector<HTMLElement>('#records')!
  const entries=records.querySelectorAll<HTMLButtonElement>('button')
  entries.forEach((button,i)=>{
    button.querySelector('span')!.textContent=placeName(facts[i].h.name)
    button.onclick=()=>show(world,houses,facts[i].h)
  })
  picker.onchange=()=>{
    const next=options[picker.selectedIndex]
    show(world,houses,next,undefined,toggle.checked||houses.includes(next))
    document.querySelector<HTMLSelectElement>('#survey select')?.focus({preventScroll:true})
  }
  const map=root.querySelector<SVGSVGElement>('.map')!
  const slider=root.querySelector<HTMLInputElement>('#station')!
  const toggle=root.querySelector<HTMLInputElement>('[type=checkbox]')!
  toggle.checked=evidence
  const reveal=()=>{
    records.hidden=!toggle.checked
    map.classList.toggle('plain',!toggle.checked)
    root.querySelector<HTMLElement>('#key')!.hidden=!toggle.checked
  }
  toggle.onchange=reveal
  reveal()
  function remember(){
    history.replaceState(null,'','#'+place.id+'/'+slider.value)
  }
  function draw(){
    const s=slider.valueAsNumber,runs=plan.section(s)
    root.querySelector('output')!.value=s+tr(' м')
    map.querySelector('#cut')!.setAttribute('transform','translate('+s+' 0)')
    const spans=runs.map(r=>({...r,colour:typeof r.kind==='number'?'#efb462':colours[r.kind]}))
    map.querySelector('#segments')!.innerHTML=spans.map(r=>
      `<path d="M0 ${r.from}V${r.to}" stroke="${r.colour}" stroke-width="1.6"/>`).join('')
    const heights=Array.from({length:93},(_,i)=>world.height(...at(s,i-40)))
    const low=Math.min(...heights),rise=Math.max(...heights)-low
    const profile=heights.map((h,i)=>[i*4,44-36*(h-low)/Math.max(1,rise)].join(',')).join(' ')
    root.querySelector('#readout')!.innerHTML=`
      <svg viewBox="0 0 368 72" aria-label="${tr('Рельєф і покриття вздовж розрізу')}">
      <polyline points="${profile}" stroke="#72e8da" stroke-width="2"/>
      ${spans.map(r=>`<rect x="${(r.from+40)*4}" y="51" width="${(r.to-r.from)*4}" height="14" fill="${r.colour}"/>`).join('')}</svg>
      <small>${tr('Перепад рельєфу')} ${decimal(rise.toFixed(2))} ${tr('м')} · ${tr('вертикаль збільшено')}</small>
      ${spans.filter(r=>r.kind!=='unknown').map(r=>{
        const road=roads.find(a=>a.id===r.kind)
        return `<div class="row" style="--surface:${r.colour}"><span>${typeof r.kind==='number'?`${tr('Проїзд')} <small>${r.kind>0?'OSM '+r.kind:tr('модель')} · ${decimal(String(road!.w))} ${tr('м')}</small>`:names[r.kind]}</span><b>${decimal((r.to-r.from).toFixed(1))} ${tr('м')}</b></div>`
      }).join('')}`
  }
  map.onclick=e=>{
    const pin=(e.target as Element).closest<SVGGElement>('.pin')
    if(pin){
      const entry=entries[Number(pin.dataset.index)]
      entry.focus({preventScroll:true})
      entry.closest('.entry')!.scrollIntoView({block:'center'})
      return
    }
    const matrix=map.getScreenCTM()
    if(!matrix)return
    slider.value=String(Math.round(new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()).x))
    draw()
    remember()
  }
  slider.oninput=draw
  slider.onchange=remember
  draw()
  remember()
  document.title=(festival?title:placeName(place.name)+' · '+title)+tr(' · Обмір вулиці')
  document.body.replaceChildren(root)
}
