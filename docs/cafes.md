# Кафе 2015–2016

Владелец: «кафешек не было большинства». Данные — [src/cafeCatalogue.ts](../src/cafeCatalogue.ts), правила — [src/cafes.ts](../src/cafes.ts), оформление витрины — [src/cafeFront.ts](../src/cafeFront.ts), террасы и доски — [src/avenueLayout.ts](../src/avenueLayout.ts), проверки — [qa/cafes.spec.ts](../qa/cafes.spec.ts).

## Почему кафе пропадали

- В ядре (Соборный от Металлургов до Фестивальной, бульвар Шевченко, Маяковского, Металлургов) было 92 точки общепита OSM, вывеску получали 60. Из 39 точек, внесённых до 2017 года, 11 стояли дальше 0,45 м от стены и не находили фасад (`match` в `storefronts.ts`): «Тамада», «Сім собак», Bellini, «ПЛЯЦКИ», «Свято» и другие.
- `data/prepare.py` берёт из `amenity` только cafe, restaurant, fast_food. Пабы и бары («Пинта», «Тырло», Melrose, O'Hara) в срез не попадали.
- Многие заведения 2015–2016 годов в OSM отсутствуют или переименованы позже: Rosso Nero стал Istanbul, Meet Street — «Смак Грузії».
- 32 из 60 видимых вывесок принадлежали более поздним арендаторам. Фильтр эпохи (`eraShops.ts`) охватывал 16 домов бульвара и площади.
- Кафе отличалось от магазина только цветом и узким навесом.
- Проход 3 ([gap-audit.md](gap-audit.md#проход-3-вывески-для-всех-арендаторов)) берёт бары, пабы, безымянные кафе и заведения на контурах зданий, ищет стену в 8 м от точки и датирует новых арендаторов по истории OSM на 31.12.2016.

## Правила каталога

- Заведение включается, если есть датированное свидетельство 2014–2017 годов с адресом: отзыв, создание места Foursquare (первые 8 hex-цифр id — время), архивная копия справочника, история узла OSM на конец 2016 года, панорама Яндекса 17.08.2016. Только недатированный справочник — отказ.
- Точку переносим на 0,3 м внутрь ближайшей уличной стены (`p`, `building`). Узлы OSM, уже стоявшие на стене, сохраняют своё положение.
- Если точка OSM каталожного заведения попала в срез (Тырло, Пинта, O'Hara, Loft), у записи есть и `node`, и `p`. У «Пинты» вход и вывеска встроены в отдельную модель террасы.
- `lateFood` — точки, достоверно появившиеся после 2016 года: фасад остаётся мощёным, без вывески. `unnamedFood` — кафе, существовавшие без записанного имени: терраса и стойка остаются, позднее имя снимается.
- Цвета навесов и вывесок из примечаний — по панорамам 2016 года, где они читаются (Teplo, ПЛЯЦКИ, KINTO, Пинта, Проспект). Остальные цвета типовые, не фирменные.

## Каталог

| Вывеска | Тип | Адрес | Участок | Свидетельство | Уверенность |
| --- | --- | --- | --- | --- | --- |
| Teplo | cafe | Соборний (Леніна), 166/168 | sobornyi | [2016-01-24](https://www.openstreetmap.org/api/0.6/node/3963623283/history) | high |
| Столовка «Быстрая кастрюля» | restaurant | Соборний (Леніна), 180 | sobornyi | [2016-08-16](https://www.openstreetmap.org/api/0.6/node/4352470189/history) | high |
| Bellini | restaurant | Соборний (Леніна), 186, ріг Маяковського | mayakovsky | [2016](https://foursquare.com/v/беллини--bellini/4e0f383652b1b27c1b8e5a12) | high |
| Токи | restaurant | Соборний (Леніна), 186-А | mayakovsky | [2016-07](https://ru.foursquare.com/v/%D1%82%D0%BE%D0%BA%D0%B8/4e32ea9c483bf02b1f8f024e) | high |
| Тырло | pub | Соборний (Леніна), 186-А | mayakovsky | [2016-07-11](https://www.openstreetmap.org/api/0.6/node/4296399400/history) | high |
| ПЛЯЦКИ | bakery | Соборний (Леніна), 186 | mayakovsky | [2016-04-22](https://foursquare.com/v/львівські-пляцки/571a4ffd498e95f803e8f759) | high |
| Villaggio | cafe | Соборний (Леніна), 151 | mayakovsky | [2014-11-11](https://foursquare.com/v/café-villaggio/5462665d498e953159a1fb87) | medium |
| Проспект | cafe | Соборний (Леніна), 155 | sobornyi | [2016-08-17](https://zp.vgorode.ua/reference/bary/14950) | medium |
| Звезда Востока | restaurant | Соборний (Леніна), 153, у остановки «ул. Сталеваров», [спуск в подвал](places/sobornyi-153.md) | sobornyi | [2016-08-19](https://web.archive.org/web/20160819154719/http://zabor.zp.ua/cafe/Podrobno/Zvezda_vostoka.htm) | low |
| Тамада | cafe | Соборний (Леніна), 200 | sobornyi | [2016-07-03](https://www.openstreetmap.org/api/0.6/node/4281115359/history) | medium |
| O'Hara | pub | вул. Південноукраїнська, 7 / Соборний, 161 | sobornyi | [2016-11-12](https://foursquare.com/v/ohara/582777c726d44f3396a80692) | low |
| Meet Street | restaurant | Соборний (Леніна), 167 | bulvar | [2015-09](https://ru.foursquare.com/v/meet-street/55feb449498eb741a6405644) | high |
| KINTO | restaurant | Соборний (Леніна), 208 | sobornyi | [2016-08-17](https://yandex.com/maps/org/x/1571147530/) | high |
| Хуторок | restaurant | Соборний (Леніна), 208 | sobornyi | [2014](https://zp.vgorode.ua/reference/bary/106296) | medium |
| Пинта | pub | Соборний (Леніна), 171, у площадки 169, [терраса](../src/pintaPavilion.ts) | sobornyi | [2016-07-21](https://www.openstreetmap.org/api/0.6/node/1013320906/history) | high |
| Coffee Life | coffee | Соборний (Леніна), 171 | sobornyi | [2013-08-25](https://www.openstreetmap.org/api/0.6/node/2430799322/history) | high |
| Львівська майстерня шоколаду | pastry | Соборний (Леніна), 171 | sobornyi | [2013-03-08](https://foursquare.com/v/львівська-майстерня-шоколаду--lviv-handmade-chocolate/5139cc5ce4b) | medium |
| Сім собак | cafe | Соборний (Леніна), 212 | sobornyi | [2016-05-11](https://www.openstreetmap.org/api/0.6/node/4178423391/history) | high |
| Дымный Кэл | pub | Соборний (Леніна), 212 | sobornyi | [2015-06-27](https://foursquare.com/v/дымный-кэл/558edf3e498e718470ff3cf8) | medium |
| GRAND PRIX F1 | pub | Соборний (Леніна), 216 | metallurgov | [2016-08](https://www.openstreetmap.org/api/0.6/node/1285060179/history) | medium |
| Чайна кава | coffee | Соборний (Леніна), 218 | metallurgov | [2016-08-03](https://ru.foursquare.com/v/%D1%87%D0%B0%D0%B9%D0%BD%D0%B0-%D0%BA%D0%B0%D0%B2%D0%B0/57a204) | high |
| Власне виробництво | bakery | Соборний (Леніна), 222 | metallurgov | [2015-04-16](https://foursquare.com/v/власне-виробництво/552fb7cc498ec8363eddabda) | medium |
| Rosso Nero | pizzeria | бульвар Шевченка, 12 | bulvar | [2016-10-24](https://www.openstreetmap.org/api/0.6/node/1515188464/history) | medium |
| Шелест | restaurant | бульвар Шевченка, 16/24 | bulvar | [2015-12-09](https://otzovik.com/review_2698594.html) | high |
| Фиеста | cafe | бульвар Шевченка, 4 | bulvar | [2015](https://www.openstreetmap.org/api/0.6/node/1865440847/history) | high |
| Розмарин | cafe | бульвар Шевченка, 8 | bulvar | [2015-08-23](https://www.tripadvisor.ru/ShowUserReviews-g298049-d3975173-r302571364-Rosmarine-Zaporizhzhia.html) | high |
| KoriZZa | coffee | бульвар Шевченка, 14 | bulvar | [2016-01-08](https://ru.foursquare.com/v/%D0%BA%D0%BErizza/4f084730e4b000dd753a3206) | medium |
| Loft | pub | бульвар Шевченка, 12 | bulvar | [2016-07-30](https://www.tripadvisor.ru/ShowUserReviews-g298049-d9744042-r422431999-Sport_Bar_LOFT_Gastropub-Zaporizhzhia.html) | medium |
| Пані Локшина | cafe | вул. Зелінського, 6 | sobornyi | [2016-05-14](https://www.openstreetmap.org/api/0.6/node/4185750603/history) | medium |
| Вірний | pub | пр. Металургів, 17-А | metallurgov | [2016-09-11](https://www.openstreetmap.org/api/0.6/node/4395673889/history) | high |
| СушиЯ | restaurant | Соборний (Леніна), 230 | metallurgov | [2016-09-18](https://www.openstreetmap.org/api/0.6/node/4407407391/history) | high |
| Jays Coffee | coffee | пр. Металургів, 15 | metallurgov | [2016-09-13](https://zp.vgorode.ua/news/obzory/305848-kakao-y-venskye-vafly-s-fruktamy-piat-luchshykh-k) | medium |
| Вулкан | pub | пр. Металургів, 15 | metallurgov | [2016-08-27](https://zabor.zp.ua/cafe/Podrobno/vulkan.htm) | low |
| Рино | cafe | вул. Трегубенка, 16 | metallurgov | [2016-08-20](https://zabor.zp.ua/cafe/Podrobno/Rino.htm) | low |
| Свято | cafe | вул. Трегубенка, 6 | metallurgov | [2016-03-27](https://zabor.zp.ua/cafe/Podrobno/sviato.htm) | low |
| Аристократ | restaurant | бульв. Марії Примаченко (просп. Маяковського), 2-А | mayakovsky | [2016-06-15](https://www.openstreetmap.org/api/0.6/way/425071345/history) | high |
| Zappa | coffee | вул. Маяковського, 3 | mayakovsky | [2013-09-14](https://ru.foursquare.com/v/zappa/52345d4011d299d4b6d09662) | low |
| LION BAR | pub | бульвар Шевченка, 14 | bulvar | [2016-05-23](https://ru.foursquare.com/v/lion-bar/5743293b498e61fb524776a4) | medium |
| Чай & Кофе | coffee | пр. Металургів | metallurgov | [2016-12-11](https://www.openstreetmap.org/api/0.6/node/4549720559/history) | medium |

Аристократ — ресторан с колоннадой у площади, работал с 2008 по 2024 год ([Телеграф, 19.01.2026](https://news.telegraf.com.ua/obshhestvo/2026-01-19/5930954-ulyublene-mistse-molodyat-shcho-pogubilo-restoran-aristokrat-v-zaporizhzhi)), летняя площадка. В OSM контур переименован в «Senator» только в 2026 году. Zappa открыта в 2013 году ([Architect Magazine](https://www.architectmagazine.com/?p=159664)) и работала в 2021-м, когда её внесли в OSM; датированного отзыва 2015–2016 нет, поэтому уверенность низкая.
## Отклонены

| Кандидат | Причина |
| --- | --- |
| Гороскоп, Соборный 175 | Подтверждён (OSM 2011, справочник 2015–2016), но дом 163559970 с шпилем — модель без генерируемых вывесок |
| Coffee Life, Соборный 145 | Внутри кинотеатра Довженко, фасад принадлежит модели |
| Melrose, Соборный 147 | Вход с Лермонтова в ТЦ «Україна», модель цельного остекления |
| Антикафе «Дирижабль», 145-В | Вход со двора, ближайшая стена в 29 м — место не установить |
| Crow Bar, Наутилус | Внутри комплекса «Інтурист» / банкетный зал во дворе, уличный фасад неизвестен |
| Корчма, Intourist Cafe, Добра Кава, Паб Кебаб, Pizza City | Последнее датированное свидетельство 2011–2012 годов или адрес в 2015–2016 не подтверждён |
| Lavazza, Соборный 206 | Кофейная точка в здании мэрии, своего фасада нет |
| Bon appetit, Металлургов 1 | Номер дома геокодирован, ближайшая стена смотрит на Рекордную — место не установлено |
| Bella Vita, Bar de Tapas, Сендвіч Маркет | Безымянные кафе 2009–2016 годов, названия появились позже — показаны без вывески |
| Cholla & Joshua, GINZA, Dolce Vita, Булка, Хінкальня, Coffeelab, Нарешті, Добра піца, Мангал, Шашлик-маркет, Десятка, Булочка, ROSHEN | После 2016 года (Foursquare 2017–2021, узлы 2021–2025) |
| Lviv Croissants, Соборный 171 | Сети нет в городе до 2017 года; точка OSM 2017 года, поэтому с прохода 3 фильтр эпохи снимает вывеску и оставляет мощёную витрину |
| Old Rabbit, Феникс, Чашкин дом, Порт Рояль, Манкуши, Pizza Celentano, Jobs Cafe, Coffee Life 137 и 218, Brauhaus, Кудесник, Вернисаж, O'Brien's | Только недатированные справочники или адрес 2015–2016 не доказан |
| Melrose как точка OSM | Точку теперь берёт срез, но вход по-прежнему в ТЦ «Україна»: вывеска снята в `eraShops.ts` |
| «Бульвар», бульвар Шевченка 8 | Foursquare 2012, справочник обновлён в 2018 году без датированного отзыва 2015–2016; вход в доме 8 не установлен |
| Smoky ZP, бульвар Шевченка 25 | Foursquare 2014, отзывы 2014–2016 не подтверждены, кальянная без уличной вывески |
| ЗЕВС, Портова | OSM 21.12.2016, но павильон без контура здания: стены для вывески нет |
| Безымянные кафе 622289928 (Примаченко) и 622290140 (Портова) | Существовали в 2016 году без имени; первое получает вывеску «Кафе», второе стоит в павильоне без контура |
| Плюшка, бульвар Шевченка 12 | Rosso Nero переименован в OSM 24.10.2016; большую часть 2015–2016 годов вывеска была Rosso Nero |
| Coffee Art (Рекордна 2), «Мангал», «Майстерня пончиків», Кружка, Drink хата, People Cafe, Вусатий Кролик, Nosh, Chill, Dark Bar, PAPA BEAR, IQ PIZZA | После 2016 года (контуры и точки 2018–2026, отзывы с 2017 года) |
| «Пірат», «Коста Пиво», «Круглая Клетка», Оберхаузен | Существовали в 2016 году, но не на трёх коридорах: получают обычную вывеску из OSM, без каталожной витрины |

Пузата Хата, Celentano, «Шоколадница», «Кофе Хаус», «Пивная Дума» на этих участках в 2015–2016 годах не найдены.

## Как выглядит кафе

Полосатый навес на всю ширину витрины с именем на подзоре, поперечная вывеска с подсветкой, меловое меню за стеклом и тёплая полоса над окнами. Всё пишется в общие пакеты фасада и атлас букв, новых материалов нет. На тротуаре — складная доска «МЕНЮ / КАВА» у витрины (только ближний уровень детализации) и для заведений с террасой столики с зонтами и кашпо по краям, если позволяет ширина тротуара: проверяются стены, проезжая часть, переходы, остановки, деревья, скамейки и подходы к дверям.
