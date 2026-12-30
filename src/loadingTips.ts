import {tr} from './i18n.ts'
import cabin from '../assets/tip-cabin.webp'
import walk from '../assets/tip-walk.webp'
import drive from '../assets/tip-drive.webp'

export function showLoadingTips(){
  const loading=document.querySelector('body>#loading')
  if(!loading)return
  const keyboard=matchMedia('(hover:hover)').matches
  const tips=[
    [cabin,tr('За кермом'),keyboard?tr('Натисніть Z, щоб побачити дорогу з місця водія.'):tr('Торкніться камери в авто, щоб побачити дорогу з місця водія.')],
    [walk,tr('Пішки містом'),keyboard?tr('Зупиніться й натисніть F, щоб вийти з авто та прогулятися.'):tr('Зупиніться й торкніться «Вийти», щоб прогулятися містом.')],
    [drive,tr('Інше авто'),keyboard?tr('Натисніть V, щоб вибрати іншу машину.'):tr('Відкрийте «Транспорт», щоб вибрати іншу машину.')]
  ]
  const card=document.createElement('div'),image=new Image(),title=document.createElement('b'),copy=document.createElement('div')
  card.id='loadingTip'
  card.setAttribute('aria-live','off')
  image.alt=''
  image.fetchPriority='low'
  image.onerror=()=>image.hidden=true
  const description=document.createTextNode('')
  copy.append(title,description)
  card.append(image,copy)
  loading.append(card)
  let index=Math.floor(Math.random()*tips.length)
  function next(){
    if(!card.isConnected||card.closest('#loading:has(button,.landing)'))return
    const [src,heading,text]=tips[index]
    image.hidden=false
    image.src=src
    title.textContent=heading
    description.data=text
    index=(index+1)%tips.length
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)window.setTimeout(next,7000)
  }
  next()
}
