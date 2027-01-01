# Где в игре стоят сетевые витрины

16 декабря 2026 · [принцип привязки](fieldwork.md) · [фото по номерам и другие кандидаты](chains.md) · [16 камер](../qa/chainViews.json).

На 67 привязок приходится 66 вывесок. В ТЦ «Україна» сохранена отдельная модель. «Фото» означает, что для этой точки есть вид в таблице сетей, включая миниатюры. «Перенос» означает, что оформление взято у другого филиала. Для EVA на №156 есть также [общий вид дома](sobornyi.md). Колонка камеры указывает на игровой кадр, а не на источник. Прочерк означает отсутствие отдельного кадра в этом наборе.

Дорога вычислена через `World.street` у середины витрины. Номер взят с контура дома. На углах и во дворах их сочетание может не совпадать с почтовым адресом. Для продолжения работы ищите по ID. Координаты обозначают центр привязки на стене до выноса вывески. Данные © [участники OpenStreetMap](../data/SOURCES.md), ODbL.

При смене среза повторите выборку ниже из корня игры. Сопоставляйте строки по узлу и зданию. Цифры в `branch393` и подобных именах исторически получены из порядка обхода. При смене сортировки оставьте старые имена у тех же мест. Для новых камер проверьте направление и свободное место.

```sh
node --input-type=module <<'JS'
import {World} from './src/geography.ts'
import {shopfronts,walls} from './src/storefronts.ts'
import {chainFor} from './src/chains.ts'
import city from './data/city.json' with {type:'json'}
const world = new World(city)
for (const b of world.city.buildings) {
  for (const {a,end,length} of walls(b)) {
    for (const shop of shopfronts.get(b)?.get(a) ?? []) {
      const chain = chainFor(shop.source)
      if (!chain) continue
      const t = shop.center / length
      const x = a[0] + (end[0]-a[0])*t
      const z = a[1] + (end[1]-a[1])*t
      console.log(chain.id, b.id, shop.source.node ?? 'building',
        x.toFixed(1), z.toFixed(1), world.street(x,z,true,true).edge?.r.name, b.number)
    }
  }
}
JS
```

## АТБ · 17

| Ближайшая дорога | № дома | Карта | X / Z, м | Основание | Камера |
| --- | --- | --- | --- | --- | --- |
| вулиця Перемоги | 115-Б | [5674894](https://www.openstreetmap.org/way/5674894) · [узел 11093489899](https://www.openstreetmap.org/node/11093489899) | 2422.1 / 2190.3 | Перенос | — |
| вулиця Незалежної України | — | [112577430](https://www.openstreetmap.org/way/112577430) · по зданию | 2556.7 / 1233.1 | Перенос | — |
| Автозаводська вулиця | 11 | [113409051](https://www.openstreetmap.org/way/113409051) · по зданию | 5377.8 / 6965.0 | Перенос | — |
| бульвар Центральний | 26 | [115330957](https://www.openstreetmap.org/way/115330957) · [узел 1029529718](https://www.openstreetmap.org/node/1029529718) | 1572.5 / 1898.8 | Перенос | `branch194` |
| вулиця Сталеварів | 27 | [194517341](https://www.openstreetmap.org/way/194517341) · [узел 4888534721](https://www.openstreetmap.org/node/4888534721) | 665.7 / 1122.0 | Фото 0 | `branch393`, `branch393side` |
| Соборний проспект | 18 | [300567267](https://www.openstreetmap.org/way/300567267) · по зданию | 5577.4 / 5126.6 | Перенос | — |
| Соборний проспект | 1-Б | [300802201](https://www.openstreetmap.org/way/300802201) · по зданию | 5657.4 / 6137.3 | Перенос | — |
| вулиця Гоголя | — | [353744539](https://www.openstreetmap.org/way/353744539) · по зданию | 5776.8 / 4241.8 | Перенос | — |
| вулиця Академіка Чабаненка | 49 | [354667595](https://www.openstreetmap.org/way/354667595) · по зданию | 4897.4 / 3652.6 | Перенос | — |
| вулиця Портова | 2-Г | [381310947](https://www.openstreetmap.org/way/381310947) · по зданию | -74.4 / -1416.4 | Перенос | — |
| вулиця Леоніда Жаботинського | 52-А | [523524844](https://www.openstreetmap.org/way/523524844) · по зданию | 1784.6 / 1388.0 | [Панорами 2016](places/zhabotynskoho-atb.md) | — |
| Соборний проспект | 96 | [528070136](https://www.openstreetmap.org/way/528070136) · [узел 5518748221](https://www.openstreetmap.org/node/5518748221) | 4497.0 / 3023.4 | Перенос | — |
| вулиця Тбіліська | — | [786252502](https://www.openstreetmap.org/way/786252502) · по зданию | -278.8 / 1548.4 | Перенос | — |
| Прибережна автомагістраль | 6 | [797048943](https://www.openstreetmap.org/way/797048943) · по зданию | 4695.9 / 3993.2 | Перенос | — |
| вулиця Олександра Говорухи | 20 | [1114818795](https://www.openstreetmap.org/way/1114818795) · по зданию | 7066.3 / 7207.5 | Перенос | — |
| проспект Моторобудівників | — | [1159882933](https://www.openstreetmap.org/way/1159882933) · [узел 4612122591](https://www.openstreetmap.org/node/4612122591) | 6684.7 / 2266.5 | Перенос | — |
| Соборний проспект | 146 | [1498754240](https://www.openstreetmap.org/way/1498754240) · [узел 3046809422](https://www.openstreetmap.org/node/3046809422) | 3991.2 / 2405.4 | Перенос | `branch610` |

## Апельмон · 16

| Ближайшая дорога | № дома | Карта | X / Z, м | Основание | Камера |
| --- | --- | --- | --- | --- | --- |
| вулиця Сталеварів | 25 | [47497162](https://www.openstreetmap.org/way/47497162) · [узел 14155389410](https://www.openstreetmap.org/node/14155389410) | 721.0 / 1014.0 | Перенос | — |
| Соборний проспект | 208 | [49046997](https://www.openstreetmap.org/way/49046997) · [узел 4314573490](https://www.openstreetmap.org/node/4314573490) | 431.8 / -235.6 | Фото 1 | `branch18` |
| вулиця Дунайська | 69 | [87137982](https://www.openstreetmap.org/way/87137982) · по зданию | -482.1 / 1199.2 | Перенос | — |
| вулиця Брюллова | 58 | [90820274](https://www.openstreetmap.org/way/90820274) · [узел 1054401907](https://www.openstreetmap.org/node/1054401907) | 6725.5 / 2436.4 | Перенос | — |
| Червона вулиця | — | [107705545](https://www.openstreetmap.org/way/107705545) · [узел 5861462885](https://www.openstreetmap.org/node/5861462885) | 6576.3 / 3521.1 | Перенос | — |
| вулиця Михайла Гончаренка | 10-А | [112577456](https://www.openstreetmap.org/way/112577456) · [узел 14155389409](https://www.openstreetmap.org/node/14155389409) | 1112.4 / 104.3 | Перенос | — |
| Соборний проспект | 226 | [163553759](https://www.openstreetmap.org/way/163553759) · [узел 12860306786](https://www.openstreetmap.org/node/12860306786) | -664.3 / -1129.3 | Перенос | `branch315` |
| вулиця Богдана Хмельницького | 12 | [163557405](https://www.openstreetmap.org/way/163557405) · [узел 4695237892](https://www.openstreetmap.org/node/4695237892) | -858.0 / -828.2 | Перенос | — |
| вулиця Дмитра Апухтіна | 25 | [164033435](https://www.openstreetmap.org/way/164033435) · [узел 6366367392](https://www.openstreetmap.org/node/6366367392) | 2838.8 / 1219.7 | Перенос | — |
| вулиця Сталеварів | 14-А | [164367186](https://www.openstreetmap.org/way/164367186) · [узел 14155389408](https://www.openstreetmap.org/node/14155389408) | 1073.9 / 513.3 | Перенос | — |
| вулиця Івана Огієнка | 6 | [164372298](https://www.openstreetmap.org/way/164372298) · [узел 2022776372](https://www.openstreetmap.org/node/2022776372) | -77.5 / 1254.5 | Перенос | — |
| вулиця Аваліані | 1 | [353906733](https://www.openstreetmap.org/way/353906733) · [узел 4634707286](https://www.openstreetmap.org/node/4634707286) | 5621.9 / 2434.4 | Перенос | — |
| вулиця Українська | 10-А | [354412797](https://www.openstreetmap.org/way/354412797) · по зданию | 3567.5 / 2799.2 | Перенос | — |
| вулиця Запорізька | — | [354412802](https://www.openstreetmap.org/way/354412802) · [узел 2433809697](https://www.openstreetmap.org/node/2433809697) | 3820.7 / 2967.5 | Перенос | — |
| проспект Металургів | 2 | [381308562](https://www.openstreetmap.org/way/381308562) · [узел 4687037291](https://www.openstreetmap.org/node/4687037291) | -182.8 / -1271.4 | Перенос | `branch506` |
| вулиця Донбаська | 25 | [1393982033](https://www.openstreetmap.org/way/1393982033) · по зданию | 176.7 / 892.7 | Перенос | — |

## ПриватБанк · 17

| Ближайшая дорога | № дома | Карта | X / Z, м | Основание | Камера |
| --- | --- | --- | --- | --- | --- |
| Соборний проспект | 158 | [6368086](https://www.openstreetmap.org/way/6368086) · [узел 5360745625](https://www.openstreetmap.org/node/5360745625) | 2456.8 / 1390.1 | Фото 3 | `branch513` |
| вулиця Незалежної України | 62 | [47497964](https://www.openstreetmap.org/way/47497964) · [узел 429475735](https://www.openstreetmap.org/node/429475735) | 1022.0 / -20.7 | Перенос | — |
| Соборний проспект | 152-В | [60905879](https://www.openstreetmap.org/way/60905879) · [узел 4352432891](https://www.openstreetmap.org/node/4352432891) | 3755.7 / 2128.4 | Перенос | — |
| Соборний проспект | 151 | [60908481](https://www.openstreetmap.org/way/60908481) · [узел 3423852341](https://www.openstreetmap.org/node/3423852341) | 1184.4 / 456.6 | Перенос | — |
| вулиця Якова Новицького | 3 | [60908549](https://www.openstreetmap.org/way/60908549) · [узел 4109925193](https://www.openstreetmap.org/node/4109925193) | 1949.9 / 825.5 | Перенос | — |
| проспект Моторобудівників | 28 | [107705559](https://www.openstreetmap.org/way/107705559) · [узел 5979916585](https://www.openstreetmap.org/node/5979916585) | 6424.5 / 3806.2 | Перенос | — |
| Соборний проспект | 36 | [127596133](https://www.openstreetmap.org/way/127596133) · [узел 1738585407](https://www.openstreetmap.org/node/1738585407) | 5638.0 / 4479.5 | Перенос | — |
| Соборний проспект | 81 | [143977984](https://www.openstreetmap.org/way/143977984) · [узел 4881160722](https://www.openstreetmap.org/node/4881160722) | 4420.7 / 3035.9 | Перенос | — |
| Соборний проспект | 155 | [164362728](https://www.openstreetmap.org/way/164362728) · [узел 14197265812](https://www.openstreetmap.org/node/14197265812) | 914.3 / 237.1 | Перенос | — |
| Соборний проспект | 86 | [164425766](https://www.openstreetmap.org/way/164425766) · [узел 5518738826](https://www.openstreetmap.org/node/5518738826) | 4770.5 / 3393.8 | Перенос | — |
| бульвар Вінтера | 26 | [173161799](https://www.openstreetmap.org/way/173161799) · [узел 3164949624](https://www.openstreetmap.org/node/3164949624) | -2829.1 / -2267.6 | Перенос | — |
| Соборний проспект | 169 | [176074424](https://www.openstreetmap.org/way/176074424) · [узел 438064117](https://www.openstreetmap.org/node/438064117) | 345.9 / -185.8 | Перенос | `branch384` |
| вулиця Рельєфна | 3 | [310983655](https://www.openstreetmap.org/way/310983655) · [узел 3164949626](https://www.openstreetmap.org/node/3164949626) | -3044.7 / -3052.2 | Перенос | — |
| вулиця Кияшка | 10 | [310983682](https://www.openstreetmap.org/way/310983682) · [узел 5027272022](https://www.openstreetmap.org/node/5027272022) | -3011.3 / -2267.2 | Перенос | — |
| вулиця Незалежної України | 5 | [312042833](https://www.openstreetmap.org/way/312042833) · [узел 429478616](https://www.openstreetmap.org/node/429478616) | -230.9 / -1081.4 | Перенос | — |
| Соборний проспект | 172 | [428986870](https://www.openstreetmap.org/way/428986870) · [узел 425678146](https://www.openstreetmap.org/node/425678146) | 1891.1 / 952.8 | Перенос | — |
| вулиця Вʼячеслава Зайцева | 7 | [722316047](https://www.openstreetmap.org/way/722316047) · [узел 4440587191](https://www.openstreetmap.org/node/4440587191) | 1429.4 / 925.6 | Перенос | — |

## EVA · 7

| Ближайшая дорога | № дома | Карта | X / Z, м | Основание | Камера |
| --- | --- | --- | --- | --- | --- |
| Соборний проспект | 167 | [52501585](https://www.openstreetmap.org/way/52501585) · [узел 13472915790](https://www.openstreetmap.org/node/13472915790) | 408.6 / -171.9 | Перенос | `branch23` |
| Соборний проспект | 147 | [60908531](https://www.openstreetmap.org/way/60908531) · [узел 9430357523](https://www.openstreetmap.org/node/9430357523) | 1580.4 / 843.2 | Фото 2, без вывески | — |
| вулиця Дунайська | 69 | [87137982](https://www.openstreetmap.org/way/87137982) · [узел 8875313726](https://www.openstreetmap.org/node/8875313726) | -500.1 / 1172.2 | Перенос | — |
| вулиця Деповська | 22 | [107705574](https://www.openstreetmap.org/way/107705574) · [узел 9430357510](https://www.openstreetmap.org/node/9430357510) | 6372.0 / 4046.6 | Перенос | — |
| Соборний проспект | 156 | [112577443](https://www.openstreetmap.org/way/112577443) · [узел 9430357505](https://www.openstreetmap.org/node/9430357505) | 2575.0 / 1515.1 | Перенос | `branch162` |
| проспект Моторобудівників | — | [355061477](https://www.openstreetmap.org/way/355061477) · [узел 9430357514](https://www.openstreetmap.org/node/9430357514) | 6404.8 / 3402.6 | Перенос | — |
| проспект Металургів | — | [1464310031](https://www.openstreetmap.org/way/1464310031) · [узел 11169822311](https://www.openstreetmap.org/node/11169822311) | -396.5 / -898.9 | Перенос | — |

## Presto · 1

| Ближайшая дорога | № дома | Карта | X / Z, м | Основание | Камера |
| --- | --- | --- | --- | --- | --- |
| Соборний проспект | 158 | [6368086](https://www.openstreetmap.org/way/6368086) · [узел 4045566297](https://www.openstreetmap.org/node/4045566297) | 2467.3 / 1398.5 | [Вход, декабрь 2016](cafes.md) | `branch512` |

## Lviv Croissants · 1

| Ближайшая дорога | № дома | Карта | X / Z, м | Основание | Камера |
| --- | --- | --- | --- | --- | --- |
| Соборний проспект | 171 | [92417267](https://www.openstreetmap.org/way/92417267) · [узел 4931890221](https://www.openstreetmap.org/node/4931890221) | 215.3 / -329.2 | Фото 4 | `branch124` |

## Подорожник · 8

| Ближайшая дорога | № дома | Карта | X / Z, м | Основание | Камера |
| --- | --- | --- | --- | --- | --- |
| вулиця Сталеварів | 25 | [47497162](https://www.openstreetmap.org/way/47497162) · [узел 13513854222](https://www.openstreetmap.org/node/13513854222) | 731.1 / 1001.7 | Перенос | `branch0`, `branch0side` |
| Соборний проспект | 156 | [112577443](https://www.openstreetmap.org/way/112577443) · [узел 13513854257](https://www.openstreetmap.org/node/13513854257) | 2518.9 / 1467.8 | Фото 7 | `branch160` |
| бульвар Шевченка | 24 | [143977979](https://www.openstreetmap.org/way/143977979) · [узел 13960075942](https://www.openstreetmap.org/node/13960075942) | -27.5 / 430.8 | Перенос | — |
| проспект Моторобудівників | 64 | [161851491](https://www.openstreetmap.org/way/161851491) · [узел 13960075974](https://www.openstreetmap.org/node/13960075974) | 6700.4 / 2189.1 | Перенос | — |
| проспект Металургів | 14 | [163553705](https://www.openstreetmap.org/way/163553705) · [узел 13437164899](https://www.openstreetmap.org/node/13437164899) | -341.1 / -1067.6 | Перенос | — |
| Соборний проспект | — | [279454653](https://www.openstreetmap.org/way/279454653) · [узел 12977463476](https://www.openstreetmap.org/node/12977463476) | 5609.8 / 4402.3 | Перенос | — |
| вулиця Перемоги | 121 | [335994357](https://www.openstreetmap.org/way/335994357) · [узел 13513854255](https://www.openstreetmap.org/node/13513854255) | 2522.6 / 2047.4 | Перенос | — |
| вулиця Космічна | — | [381314686](https://www.openstreetmap.org/way/381314686) · [узел 13960095450](https://www.openstreetmap.org/node/13960095450) | 6040.0 / 5297.2 | Перенос | — |
