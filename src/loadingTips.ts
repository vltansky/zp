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
import match from '../assets/tip-match.webp'
import fair from '../assets/tip-fair.webp'
import voice from '../assets/tip-voice.webp'
import colours from '../assets/tip-colours.webp'
import taxi from '../assets/tip-taxi.webp'
import fishing from '../assets/tip-fishing.webp'
import raiduha from '../assets/tip-raiduha.webp'
import news from '../assets/tip-news.webp'
import nitro from '../assets/tip-nitro.webp'
import salute from '../assets/tip-salute.webp'

// Keep keycaps in the sentence so translations can place them freely.
function keycaps(text:string){
  return text.split(/(\b(?:Shift|Space|[EFJLMPVYZ])\b|пробіл|[/~])/u).map((part,i)=>{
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
      keyboard?tr('Підійдіть до автобуса й натисніть F. На зупинці відчиніть двері клавішею E, і люди зайдуть до салону.')
      :tr('Підійдіть до автобуса й натисніть «За кермо». На зупинці відчиніть двері, і люди зайдуть до салону.')],
    [cabin,tr('За кермом'),
      keyboard?tr('Натисніть Z, щоб побачити дорогу з місця водія.')
      :tr('Зупиніться й торкніться камери поруч із «Вийти», щоб побачити дорогу з місця водія.')],
    [fence,tr('Через паркан'),
      keyboard?tr('Стрибніть у бік паркана, щоб перелізти. Натисніть пробіл ще раз у повітрі для другого стрибка.')
      :tr('Стрибніть у бік паркана, щоб перелізти. Торкніться стрілки вгору ще раз у повітрі для другого стрибка.')],
    [photo,tr('Листівка з міста'),
      keyboard?tr('Натисніть P, щоб відкрити фоторежим. Підніміть камеру над дахами й виберіть час доби для знімка.')
      :tr('Торкніться камери вгорі екрана. Підніміть камеру над дахами й виберіть час доби для знімка.')],
    [address,tr('Двір дитинства'),
      keyboard?tr('Натисніть / і введіть вулицю та номер будинку. Виберіть адресу, щоб опинитися біля свого дому.')
      :tr('Відкрийте «Пошук адреси» в меню. Введіть вулицю й номер будинку та виберіть свій дім.')],
    [ride,tr('Підвезеш?'),
      keyboard?tr('В онлайні підійдіть до авто друга й натисніть F, щоб сісти пасажиром.')
      :tr('В онлайні підійдіть до авто друга й натисніть «Сісти до» з його ім’ям.')],
    [swim,tr('Наввипередки Дніпром'),
      keyboard?tr('Зайдіть у Дніпро з набережної. Коли попливете, затисніть Shift, щоб перейти на кроль.')
      :tr('Зайдіть у Дніпро з набережної. Коли попливете, відхиліть джойстик до краю, щоб перейти на кроль.')],
    [match,tr('Вісім голів за чверть години'),
      keyboard?tr('Щогодини на «Славутич-Арені» грають «Шахтар» і «Таврія». Коли з’явиться запрошення, натисніть Y, щоб побачити дорогу.')
      :tr('Щогодини на «Славутич-Арені» грають «Шахтар» і «Таврія». Коли з’явиться запрошення, натисніть «Дорога».')],
    [fair,tr('День міста будь-коли'),
      tr('У меню «Місця» відкрийте «Ярмарок на День міста». Скуштуйте шашлик, візьміть кульку й з’їдьте з надувної гірки.')],
    [voice,tr('Гукніть сусіда'),
      keyboard?tr('В онлайні вас чути за 100 метрів. Натисніть ~ зліва від одиниці, щоб увімкнути мікрофон.')
      :tr('В онлайні вас чути за 100 метрів. Торкніться мікрофона вгорі екрана, щоб заговорити.')],
    [colours,tr('Жовта чи вишнева?'),
      keyboard?tr('Натисніть V і виберіть колір під своїм авто. Його побачать усі гравці.')
      :tr('Відкрийте «Транспорт» і виберіть колір під своїм авто. Його побачать усі гравці.')],
    [taxi,tr('Вам куди?'),
      keyboard?tr('Натисніть J і виберіть «Таксі». Відвезіть трьох пасажирів. За плавну їзду дають чайові.')
      :tr('У меню відкрийте «Перегони» й виберіть «Таксі». Відвезіть трьох пасажирів. За плавну їзду дають чайові.')],
    [fishing,tr('Риба чекає'),
      tr('На мапі міста виберіть «Чим зайнятися» й знайдіть риболовлю. Підсікайте, коли поплавець пірне.')],
    [raiduha,tr('Нічний дрифт'),
      keyboard?tr('Заїдьте на площу над каскадом «Райдуга» й натисніть Shift + J. Крутіть дрифт у колі фар, доки глядачам цікаво.')
      :tr('Заїдьте на площу над каскадом «Райдуга» й торкніться запрошення. Крутіть дрифт у колі фар, доки глядачам цікаво.')],
    [news,tr('Місто змінюється щодня'),
      keyboard?tr('Натисніть Shift + M і відкрийте «Що нового». Виберіть оновлене місце й перейдіть просто до нього.')
      :tr('Торкніться мінімапи й відкрийте «Що нового». Виберіть оновлене місце й перейдіть просто до нього.')],
    [nitro,tr('Нітро не закінчується'),
      keyboard?tr('У вільній їзді тримайте Shift скільки завгодно. Найкраще на довгому прямому Соборному.')
      :tr('У вільній їзді тримайте «Нітро» скільки завгодно. Найкраще на довгому прямому Соборному.')],
    ...winter?[[salute,tr('Салют за вами'),
      tr('Підійдіть до жовтої кнопки біля ялинки на Фестивальній. Ваш салют побачить усе місто.')]]:[],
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
  try{recent=localStorage.getItem(historyKey)?.split(',').slice(-16)??[]}catch{}
  function next(){
    if(!card.isConnected||card.closest('#loading:has(button,.landing)'))return
    const choices=tips.map((_,i)=>i).filter(i=>!recent.includes(String(i)))
    const index=choices[Math.floor(Math.random()*choices.length)]
    const [src,heading,text]=tips[index]
    image.hidden=false
    image.src=src
    title.textContent=heading
    copy.replaceChildren(title,...(keyboard?keycaps(text):[text]))
    recent=[...recent,String(index)].slice(-16)
    try{localStorage.setItem(historyKey,recent.join(','))}catch{}
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)window.setTimeout(next,7000)
  }
  next()
}
