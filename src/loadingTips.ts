import {tr} from './i18n.ts'
import {winter} from './season.ts'
import mc from '../assets/tip-mc.webp'
import swing from '../assets/tip-swing.webp'
import cat from '../assets/tip-cat.webp'
import rug from '../assets/tip-rug.webp'
import cossack from '../assets/tip-cossack.webp'
import cheers from '../assets/tip-cheers.webp'
import carousel from '../assets/tip-carousel.webp'
import coin from '../assets/tip-coin.webp'
import stork from '../assets/tip-stork.webp'
import tram from '../assets/tip-tram.webp'
import snow from '../assets/tip-snow.webp'
import transport from '../assets/tip-transport.webp'
import bus from '../assets/tip-bus.webp'
import cabin from '../assets/tip-cabin.webp'
import fence from '../assets/tip-fence.webp'
import photo from '../assets/tip-photo.webp'
import address from '../assets/tip-address.webp'
import ride from '../assets/tip-ride.webp'
import swim from '../assets/tip-swim.webp'
import fluff from '../assets/tip-fluff.webp'

// Keep keycaps in the sentence so translations can place them freely.
function keycaps(text:string){
  return text.split(/(\b(?:Shift|Space|[ELFPZV])\b|пробіл|\/)/u).map((part,i)=>{
    if(i%2===0)return part
    const key=document.createElement('kbd')
    key.textContent=part
    return key
  })
}

export function showLoadingTips(){
  const loading=document.querySelector('body>#loading')
  if(!loading)return
  const keyboard=matchMedia('(hover:hover)').matches
  const tips=[
    [mc,tr('Бургер у МакДрайві'),
      tr('На Металургів зупиніться біля меню. Замовте бургер за 25 грн і заберіть його у віконці №2.')],
    [swing,tr('Сонечко в Балці'),
      tr('Знайдіть гойдалки біля трактора. Гойдайтеся в такт, щоб зробити повний оберт.')],
    [cat,tr('Хто там?'),
      tr('Удень подзвоніть у домофон біля «Лексики» на Соборному, 151. Скажіть «Свої!» й погладьте кота, якщо впустять.')],
    [rug,tr('Килим сам себе не виб’є'),
      tr('У дворі знайдіть порожню раму для килимів. Повісьте килим і вибийте з нього пил.')],
    [cossack,tr('У козаки на Хортиці'),
      tr('Підійдіть до отамана біля воріт кінного театру на Хортиці. Після посвяти відкрийте фоторежим, щоб побачити свій стрій.')],
    [cheers,tr('Ще по одній?'),
      tr('Сядьте з другом за один столик на терасі «Думки». Натисніть «Будьмо!» з різницею до трьох секунд, і обом доллють пива.')],
    [carousel,tr('Розкрутіть друга'),
      tr('У Балці біля тунелю є дві каруселі. Коли друг сяде, натисніть «Розкрутити». Кожен поштовх додає швидкості.')],
    [coin,tr('Монетка на згадку'),
      tr('Залиште монету перед кам’яною постаттю над Зміїною печерою. Поверніться завтра й перевірте, чи вона досі там.')],
    [stork,tr('На власний дах'),
      keyboard?tr('Натисніть L, щоб стати лелекою. Знайдіть свій будинок і спробуйте сісти на дах.')
      :tr('У «Транспорті» виберіть «Лелека». Знайдіть свій будинок і спробуйте сісти на дах.')],
    [tram,tr('Трамвай на виклик'),
      keyboard?tr('Натисніть V і виберіть «Міський транспорт», щоб викликати трамвай на найближчу зупинку. Там можна сісти за кермо.')
      :tr('У «Транспорті» виберіть «Міський транспорт», щоб викликати трамвай на найближчу зупинку. Там можна сісти за кермо.')],
    [transport,tr('З авто в небо'),
      keyboard?tr('Натисніть V, щоб змінити авто. А якщо виберете «Гелікоптер», він з’явиться поруч.')
      :tr('Відкрийте «Транспорт», щоб змінити авто. А якщо виберете «Гелікоптер», він з’явиться поруч.')],
    [bus,tr('Автобус ваш'),
      keyboard?tr('Підійдіть до автобуса й натисніть F. Так само можна сісти за кермо маршрутки чи тролейбуса.')
      :tr('Підійдіть до автобуса й натисніть «За кермо». Так само можна вести маршрутку чи тролейбус.')],
    [cabin,tr('За кермом'),
      keyboard?tr('Натисніть Z, щоб побачити дорогу з місця водія.')
      :tr('Торкніться камери в авто, щоб побачити дорогу з місця водія.')],
    [fence,tr('Через паркан'),
      keyboard?tr('Стрибніть у бік паркана, щоб перелізти. Натисніть пробіл ще раз у повітрі для другого стрибка.')
      :tr('Стрибніть у бік паркана, щоб перелізти. Торкніться стрілки вгору ще раз у повітрі для другого стрибка.')],
    [photo,tr('Листівка з міста'),
      keyboard?tr('Натисніть P, щоб відкрити фоторежим. Підніміть камеру над дахами й виберіть час доби для знімка.')
      :tr('У меню відкрийте «Фоторежим». Підніміть камеру над дахами й виберіть час доби для знімка.')],
    [address,tr('Двір дитинства'),
      keyboard?tr('Натисніть / і введіть вулицю та номер будинку. Виберіть адресу, щоб опинитися біля свого дому.')
      :tr('Відкрийте «Пошук адреси» в меню. Введіть вулицю й номер будинку та виберіть свій дім.')],
    [ride,tr('Підвезеш?'),
      keyboard?tr('В онлайні підійдіть до авто друга й натисніть F, щоб сісти пасажиром.')
      :tr('В онлайні підійдіть до авто друга й натисніть «Сісти до» з його ім’ям.')],
    [swim,tr('Наввипередки Дніпром'),
      keyboard?tr('Зайдіть у Дніпро з набережної. Коли попливете, затисніть Shift, щоб перейти на кроль.')
      :tr('Зайдіть у Дніпро з набережної. Коли попливете, відхиліть джойстик до краю, щоб перейти на кроль.')],
    winter?[snow,tr('Сніжкою у вікно'),
        keyboard?tr('Узимку спробуйте влучити сніжкою у вікно. Затисніть E, прицільтеся й відпустіть.')
        :tr('Затисніть «Кинути сніжку», прицільтеся у вікно й відпустіть.')]
      :[fluff,tr('Літній сніг'),
        tr('Улітку гляньте під ноги біля бордюру. У грі сухий тополиний пух можна підпалити.')]
  ]
  const card=document.createElement('div'),image=new Image(),title=document.createElement('b'),copy=document.createElement('div')
  card.id='loadingTip'
  card.setAttribute('aria-live','off')
  image.alt=''
  image.fetchPriority='low'
  image.onerror=()=>image.hidden=true
  card.append(image,copy)
  loading.append(card)

  // Remember recent slots across visits without saving the standalone data URLs.
  const historyKey='zp-recent-tips'
  let recent:string[]=[]
  try{recent=localStorage.getItem(historyKey)?.split(',').slice(-8)??[]}catch{}
  function next(){
    if(!card.isConnected||card.closest('#loading:has(button,.landing)'))return
    const choices=tips.map((_,i)=>i).filter(i=>!recent.includes(String(i)))
    const index=choices[Math.floor(Math.random()*choices.length)]
    const [src,heading,text]=tips[index]
    image.hidden=false
    image.src=src
    title.textContent=heading
    copy.replaceChildren(title,...(keyboard?keycaps(text):[text]))
    recent=[...recent,String(index)].slice(-8)
    try{localStorage.setItem(historyKey,recent.join(','))}catch{}
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)window.setTimeout(next,7000)
  }
  next()
}
