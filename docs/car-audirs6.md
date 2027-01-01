# Audi RS6 C6

01.01.2027. Седан для игроков с ролью VIP. `data/audirs6.py` строит `assets/audirs6.glb` из чисел, `src/audirs6.ts` собирает машину. Файл `.glb` руками не правьте, меняйте скрипт:

```sh
pip install numpy scipy shapely
python3 data/audirs6.py
```

Общие инструменты в `data/car_mesh.py`, как у [Lanos](car-lanos.md).

## Источники

| Что | Откуда | Права |
| --- | --- | --- |
| Длина 4928, ширина 1889, высота 1456, база 2846, колея 1614 и 1637 мм | [automobile-catalog](https://www.automobile-catalog.com/car/2008/1189340/audi_rs6.html), [cararac](https://cararac.com/history/audi/rs6/rs6-sedan.html), [encycarpedia](https://www.encycarpedia.com/audi/08-rs6-5-0-tfsi-quattro-saloon) | факты |
| Борт, перёд, корма седана | [три четверти](https://commons.wikimedia.org/wiki/File:Audi_RS6-Sedan_C6.JPG) и [сзади](https://commons.wikimedia.org/wiki/File:Audi_RS6-Sedan-C6_Rear-View.JPG), Luc106 | общественное достояние, только для сравнения глазом |
| Решётка, фары, салон | [спереди](https://commons.wikimedia.org/wiki/File:Audi_RS_6_C6_front.jpg) и [салон](https://commons.wikimedia.org/wiki/File:Audi_RS6_C6_interior.jpg), TTTNIS | общественное достояние, только для сравнения глазом. Руль на снимке справа, в игре слева |

Снимков и чертежей нет ни в репозитории, ни в сборке.

## Насколько точно

- По источнику: длина, высота, база, колея. По ширине кузов на 27 мм меньше каталожного.
- По снимкам на глаз: обводы, свесы, окна и двери, расширенные арки, высокая решётка, фары, бамперы, фонари, две овальные трубы, колёса с пятью двойными спицами. Ровного вида сбоку не нашлось, поэтому линия крыши и длина свесов приблизительны.
- Условно: размер шин, источник не подтвердил его. Колесо 690 мм в диаметре и 255 мм в ширину. Внутренняя полоса фонаря светит как задний ход. Колец и надписей нет.

## Как устроено

- Модель 15. Оси в `tracks` (`src/vehiclePose.ts`), свет в `lampFits` (`src/trafficLamps.ts`). После правки фар или фонарей сверьте свет: линзы посажены по замерам поверхности.
- Кузов в файле белый, цвет задаёт `src/carPaint.ts`. Номерной знак вымышленный.
- `src/vipBodies.ts` грузит кузов по требованию, в общий набор гаража он не входит. Кому доступна машина, описано в [«Машинах»](vehicles.md).
- Картинка в меню `assets/garage-11.webp` и 15 картинок лобби `public/lobby/cars/12-*.webp` сняты с этой же модели. После правки кузова выполните `node qa/lobbyCars.mjs 12` и уменьшите `12-0.webp` до 480 × 262 для меню.
- Салон описан в [«Салонах»](car-cabins.md).

Вид: `qa/showroom.html?mode=vip&car=audi`. Добавьте `&brake&back&hour=22`, чтобы увидеть свет.
