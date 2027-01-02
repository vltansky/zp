import summer from '../assets/persons-summer.webp'
import cold from '../assets/persons-winter.webp'
import {tr} from './i18n.ts'
import {anyone,bodies,hexOf,ownPerson,savePerson,shades,women,type Part,type Person} from './person.ts'
import {winter} from './season.ts'
import {telemetry} from './telemetry.ts'

// The chooser of the player's character, the same in the start lobby and in the
// pause menu. It needs no Three.js: a photograph of everyone and a mask of what the
// game may dye come from data/person_portraits.mjs.
const wide=180,tall=380,channels:readonly (readonly Part[])[]=[['top'],[winter?'hat':'hair'],['legs']]
const titles:Record<Part,string>={top:winter?tr('Куртка'):tr('Сорочка'),hat:tr('Шапка'),hair:tr('Волосся'),legs:tr('Штани')}
// In the order of person.ts.
const cloth=[tr('Чорний'),tr('Темно-синій'),tr('Сірий'),tr('Світлий'),tr('Пісочний'),tr('Коричневий'),tr('Бордовий'),tr('Червоний'),tr('Гірчичний'),tr('Зелений'),tr('Бірюзовий'),tr('Синій'),tr('Фіолетовий'),tr('Рожевий')]
const crowns=[tr('Чорне'),tr('Темно-каштанове'),tr('Каштанове'),tr('Русяве')]
const linear=Float32Array.from({length:256},(_,i)=>(i/255)**2.2)
const css=(hex:number)=>'#'+hex.toString(16).padStart(6,'0')

type Portrait={photo:ImageData;marks:Uint8ClampedArray;means:number[];parts:Part[]}
let pictures:Promise<Portrait[]>|undefined
async function load(){
  const image=new Image()
  image.src=winter?cold:summer
  await image.decode()
  const canvas=document.createElement('canvas')
  canvas.width=wide*bodies;canvas.height=tall*2
  const c=canvas.getContext('2d',{willReadFrequently:true})!
  c.drawImage(image,0,0)
  return Array.from({length:bodies},(_,n):Portrait=>{
    const photo=c.getImageData(n*wide,0,wide,tall),marks=c.getImageData(n*wide,tall,wide,tall).data
    // The brightness a dye is measured against, as in scanCloth.ts.
    const sum=[0,0,0],area=[0,0,0]
    for(let i=0;i<marks.length;i+=4)for(let k=0;k<3;k++)if(marks[i+k]>127){sum[k]+=light(photo.data,i);area[k]++}
    return {photo,marks,means:sum.map((s,k)=>s/Math.max(1,area[k])),parts:channels.flatMap((part,k)=>area[k]>90?part:[])}
  })
}
const light=(d:Uint8ClampedArray,i:number)=>.2126*linear[d[i]]+.7152*linear[d[i+1]]+.0722*linear[d[i+2]]
function paint(canvas:HTMLCanvasElement,{photo,marks,means}:Portrait,person:Person){
  const picture=new ImageData(new Uint8ClampedArray(photo.data),wide,tall),d=picture.data
  channels.forEach(([part],k)=>{
    const hex=hexOf(part,person[part])
    if(hex===undefined)return
    const dye=[hex>>16,hex>>8&255,hex&255].map(v=>linear[v])
    for(let i=0;i<d.length;i+=4){
      const a=marks[i+k]/255
      if(a<.02)continue
      const value=Math.min(light(photo.data,i)/means[k],2.2)
      for(let j=0;j<3;j++)d[i+j]+=a*(255*Math.min(1,dye[j]*value)**(1/2.2)-d[i+j])
    }
  })
  canvas.getContext('2d')!.putImageData(picture,0,0)
}

export function personPanel(){
  if(document.getElementById('person'))return
  const dialog=document.createElement('dialog')
  dialog.id='person'
  dialog.setAttribute('aria-labelledby','personTitle')
  const add=<K extends keyof HTMLElementTagNameMap>(parent:Element,tag:K,className='',text='')=>{
    const e=document.createElement(tag)
    e.className=className;e.textContent=text
    parent.append(e)
    return e
  }
  const press=(parent:Element,label:string,click:()=>void,className='')=>{
    const b=add(parent,'button',className)
    b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=click
    return b
  }
  const person={...ownPerson()},before=JSON.stringify(person)
  const change=(next:Partial<Person>)=>{
    Object.assign(person,next)
    savePerson(person)
    draw()
  }
  const view=add(dialog,'div','personView'),big=add(view,'canvas')
  big.width=wide;big.height=tall
  const side=add(dialog,'div','personSide')
  add(side,'h2','',tr('Ваш персонаж')).id='personTitle'
  const note=add(side,'p'),crowd=add(side,'div','personCrowd')
  crowd.setAttribute('role','group');crowd.setAttribute('aria-label',tr('Ваш персонаж'))
  const auto=press(crowd,tr('Навмання'),()=>change(anyone),'auto')
  auto.textContent='?'
  const faces=Array.from({length:bodies},(_,i)=>{
    const b=press(crowd,(i<women?tr('Жінка'):tr('Чоловік'))+' '+(i<women?i+1:i+1-women),()=>change({body:i+1})),c=add(b,'canvas')
    c.width=wide;c.height=tall
    return {b,c}
  })
  const colours=add(side,'div','personColours')
  const done=add(side,'button','personDone',tr('Готово'))
  done.type='button';done.onclick=()=>dialog.close()
  let portraits:Portrait[]|undefined
  function draw(){
    const portrait=portraits?.[person.body-1]
    view.toggleAttribute('data-auto',!person.body)
    if(portrait)paint(big,portrait,person)
    auto.setAttribute('aria-pressed',String(!person.body))
    faces.forEach(({b},i)=>b.setAttribute('aria-pressed',String(i+1===person.body)))
    note.textContent=person.body?tr('Таким вас бачать інші гравці.'):tr('Гра вибирає одного з чоловіків за вашим номером гостя.')
    const focus=colours.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset.shade:undefined
    colours.replaceChildren()
    // A person keeps the clothes of the photograph where the game cannot dye them.
    for(const part of portrait?.parts??[]){
      const row=add(colours,'div')
      add(row,'span','',titles[part])
      const list=add(row,'div')
      list.setAttribute('role','group');list.setAttribute('aria-label',titles[part])
      ;[undefined,...shades(part)].forEach((hex,n)=>{
        const b=press(list,n?(part==='hair'?crowns:cloth)[n-1]:tr('Навмання'),()=>change({[part]:n}),hex===undefined?'auto':'')
        if(hex===undefined)b.textContent='?'
        else b.style.setProperty('--shade',css(hex))
        b.dataset.shade=part+n
        b.setAttribute('aria-pressed',String(person[part]===n))
      })
    }
    if(focus)colours.querySelector<HTMLElement>(`[data-shade=${focus}]`)?.focus()
  }
  draw()
  void (pictures??=load()).then(list=>{
    portraits=list
    faces.forEach(({c},i)=>paint(c,list[i],anyone))
    draw()
  }).catch(error=>{pictures=undefined;console.warn('Person pictures',error)})
  // Arrows and letters belong to the dialog, not to the lobby or the game below.
  dialog.onkeydown=e=>e.stopPropagation()
  dialog.onclick=e=>{if(e.target===dialog)dialog.close()}
  dialog.onclose=()=>{
    dialog.remove()
    telemetry?.used('person',JSON.stringify(person)===before?'same':person.body?'body-'+person.body:'auto')
  }
  document.body.append(dialog)
  dialog.showModal()
  telemetry?.used('person','open')
  ;(faces[person.body-1]?.b??auto).focus()
}
