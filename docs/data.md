# Данные города и обновление карты

Для обычной сборки достаточно [готового снимка города](../data/city.json), [слоя уличных объектов](../data/details.json), [геометрии причалов](../data/shore.json) и [ресурсов](../assets/). Загружать область заново стоит только при изменении карты или рельефа. Если исправляете отдельный подъезд, сначала проверьте [источники по адресам](../data/SOURCES.md) и поправьте локальную модель. Обновление всей карты попутно изменит и другие районы.

[Сборка уличных деталей и очередь проверки кварталов](layers.md) · [Деревья](trees.md) · [Ограды](fences.md) · [Центральный пляж и причалы](beaches.md) · [Днепр и скалы Хортицы](river-grade.md) · [Поиск незаполненных участков](space-audit.md)

## Как внести наблюдение

1. Укажите общеизвестное название места, прежнее и новое название улицы, ссылку на объект OpenStreetMap с типом и номером. Для фотографии запишите автора, ссылку на оригинал, дату съёмки и дату обращения. Если известна лишь дата публикации, так и напишите.
2. Опишите, откуда виден объект и в какую сторону направлен взгляд. Разделяйте то, что видно на снимке, измерено по плану и восстановлено приблизительно. По возможности приложите вторую точку обзора. Снимки разных лет могут показывать разные вывески, входы и озеленение.
3. Для чужих панорам, объявлений, видеозаписей и карт по умолчанию оставляйте ссылку и свои наблюдения. Для размещения файла, обводки геометрии или переноса фотографии на фасад сначала проверьте права на соответствующее использование и распространение. В публичные материалы не включайте личные сведения жильцов, номера квартир, лица, автомобильные номера и EXIF с частными координатами.
4. Для разрешённого файла сохраните его лицензию, автора, исходный URL, контрольную сумму, параметры преобразования и путь результата. Для растров укажите проекцию, границы, разрешение и метод интерполяции. Для поправки формы укажите, на какой год ориентировались и какие размеры остаются оценочными.

## Какие слои есть в проекте

| Слой | Происхождение и ограничения |
| --- | --- |
| Дома, улицы, вода, точки | © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Сохраняйте атрибуцию и при публичной передаче производной базы предоставляйте её на условиях ODbL. В репозитории доступны сама база и [преобразователь](../data/prepare.py). Это относится и к [локальной выборке ограждений](../src/enclosure-data.ts). |
| Рельеф | Copernicus GLO-30, тайл N47 E035. Это сглаженная модель поверхности с шагом выходной сетки 25 м. По ней нельзя определить высоту бордюра или разделить уровни путепровода. Сохраняйте уведомления из [раздела об источниках](../data/SOURCES.md#database-and-elevation-credits) и передавайте условия [статьи 6](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf#page=23). Организации, отвечающие за программу Copernicus по закону или по поручению, не несут ответственности за использование Copernicus WorldDEM-30. |
| `assets/satellite.jpg` | [Sentinel-2B, 20 июля 2021 года](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_36UXU_20210720_1_L2A). Contains modified Copernicus Sentinel data 2021. Примерно 10 м на пиксель. Подходит для сравнения берегов, кварталов и крупных дорог. Размеры киоска или положение отдельного входа здесь не различить. |
| `assets/farCountry.webp`, `assets/farRelief.webp` | Окрестности до 40 км для [вида с вертолёта](horizon.md#горизонт-с-вертолёта). Sentinel-2B, 20 июля 2021 года, и Copernicus GLO-30. Contains modified Copernicus Sentinel data 2021. |
| `data/green-2016.bin` | [Пять сцен Sentinel-2A, лето 2016](lawns.md). Оценка состояния растительности на сетке 10 м. Contains modified Copernicus Sentinel data 2016. |
| Кроны | Оценки высоты деревьев в отдельном квартале опираются на [WRI / Meta CHM](https://registry.opendata.aws/dataforgood-fb-forests/) и [CHM v2](https://registry.opendata.aws/dataforgood-fb-forestsv2/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Сохраняйте указание авторов, ссылку на лицензию и описание внесённых изменений. [Метаданные v1](https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/metadata/120330021.geojson) и [v2](https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/metadata/1203300211.geojson) относятся к съёмке 6 октября 2018 года. Лицензия моделей высот не даёт разрешения на распространение исходной коммерческой съёмки. |
| Скамейки | [164 узла карты и сверка двора института](benches.md). Спинки, подлокотники, число мест и урны. |
| Материалы и небо | Девять наборов [Poly Haven](https://polyhaven.com/license) в [реестре](../data/materials.json) и отдельно [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky). Ассеты CC0. Это аналоги поверхностей и освещения. Изображения предпросмотра сайта не входят в эту лицензию. |

`assets/sky-light.hdr` получен из HDR-панорамы Kloofendal 48d Partly Cloudy (Pure Sky), оригинал Greg Zaal, обработка неба Jarod Guest, CC0. Взята версия 1024 × 512, усреднена до 512 × 256 в линейном свете. Радианс умножен на 0,53 и ограничен по максимуму RGB до 2,4 с сохранением цветности. Прямое солнце даёт игровой источник света, поэтому в панораме приглушён его пик. Файл RGBE входит в обе сборки. Это образец освещения, снятый вне Запорожья. [Оригинал и лицензия](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky).
| PNG поверхностей и растительности | [Ресурсы Streets GL](https://github.com/StrandedKitty/streets-gl/tree/2412c8ea85ea221356f0fe103e7a412743224120/src/resources). Сохраняйте [уведомление MIT](../assets/streets-gl-LICENSE.txt). Для новых файлов проверяйте также отдельные условия авторов исходных текстур. |

## Обновить снимок без перезаписи исходного файла

Команды выполняются из корня игры в одном терминале. Проверенная среда преобразования — Python 3.10.4. Для чтения сжатого TIFF с предиктором чисел с плавающей точкой нужен `imagecodecs`. Скрипт пишет `city.json` рядом с собой, поэтому запускайте копию во временной папке.

```sh
set -e
tmp=$(mktemp -d)
python3 -m venv "$tmp/venv"
py="$tmp/venv/bin/python"
"$py" -m pip install osmium==4.4.0 numpy==2.2.6 scipy==1.15.3 shapely==2.1.2 tifffile==2025.5.10 imagecodecs==2025.3.30
curl -fL https://download.openstreetmap.fr/extracts/europe/ukraine/zaporizhia_oblast-latest.osm.pbf -o "$tmp/region.osm.pbf"
curl -fL https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N47_00_E035_00_DEM/Copernicus_DSM_COG_10_N47_00_E035_00_DEM.tif -o "$tmp/dem.tif"
shasum -a 256 "$tmp/region.osm.pbf" "$tmp/dem.tif"
# Вернуть выгрузку к снимку 13.12.2026, из которого собран city.json (около 6 минут запросов к API OSM)
"$py" data/rewind.py "$tmp/region.osm.pbf" 2026-12-13T02:34:29Z "$tmp/pinned.osm.pbf"
mv "$tmp/pinned.osm.pbf" "$tmp/region.osm.pbf"
cp data/prepare.py data/wallTrades.json data/ruins.json data/outlineShifts.json "$tmp/"
"$py" "$tmp/prepare.py" "$tmp/region.osm.pbf" "$tmp/dem.tif"
"$py" data/parking.py "$tmp/region.osm.pbf" "$tmp/city.json" "$tmp/full.json"
mv "$tmp/full.json" "$tmp/city.json"
shasum -a 256 data/city.json "$tmp/city.json"
```

Сравните входные SHA-256 с [журналом источников](../data/SOURCES.md#database-and-elevation-credits). Ссылка `latest` меняется. Выгрузку 13 декабря уже не скачать, поэтому [`rewind.py`](../data/rewind.py) берёт пакеты правок OSM в пределах города, закрытые после этого момента, и возвращает затронутые объекты к прежним версиям. На выгрузке от 17 декабря 2026 года (SHA-256 `cc4f060f…6e1f`) это 39 пакетов и 1583 объекта. Исходный `prepare.py` на такой выгрузке даёт прежний `city.json`, кроме углов шести переходов на перекрёстках: при равном расстоянии до двух дорог `STRtree` выбирает дорогу иначе. Без отката свежая выгрузка меняет переходы, скамейки, провода и тротуары, и тесты с зафиксированными числами падают. Отношение водохранилища снова имеет номер 49303 (правка 16.12.2026 отменила вандальную замену 21217234), `prepare.py` принимает оба номера. Для побайтового повтора нужны сохранённые исходные файлы с теми же суммами. Снимок OSM от 13 декабря 2026 года, 02:34:29 UTC с указанным тайлом давал SHA-256 `ee4c050ffdb506af12fb9c7cfa5a9f43ebadfae3121dc4c358628207ba9afaec`. В нём 14 677 контуров зданий, 8 002 линии дорог, 1 233 площади и полигона с учётом [стоянок](parking.md), 2 338 точечных объектов и 15 мест перехода. Высота или этажность указана лишь для 2 087 зданий.

Сравните размеры массивов, пропавшие привязки и изменившиеся контуры. Этот пример проверяет здания, на которые ссылаются точки обзора.

```sh
node --input-type=module - "$tmp/city.json" <<'JS'
import { readFileSync } from 'node:fs'
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const old = read('data/city.json'), next = read(process.argv[2])
for (const key of ['buildings', 'roads', 'areas', 'items', 'places'])
  console.log(key, old[key].length, '→', next[key].length)
for (const {name, way} of old.places) {
  if (!way) continue
  const matches = city => city.buildings.filter(b => b.id === way)
  if (!matches(old).length) continue
  if (!matches(next).length) console.log(name, way, 'проверить привязку')
  else if (JSON.stringify(matches(old)) !== JSON.stringify(matches(next)))
    console.log(name, way, 'проверить геометрию и свойства')
}
JS
```

- Локальные оси в метрах направлены на восток и юг. Для долготы и широты в градусах `x = (lon − 35.11) × 74800`, `z = (47.85 − lat) × 111180`. Сотые доли метра в записи отражают округление. Точность источника ниже.
- Обработчик упрощает контуры. У зданий остаётся внешнее кольцо, у площадных объектов возможны отверстия. Числовой ID сам по себе не различает OSM way и relation. При изменении контура проверяйте и тип объекта, и соседние ориентиры.
- Руины и заброшенные контуры (`building=ruins`, `ruins=yes`, `historic=ruins`, `abandoned:building`, `disused:building`) попадают в карту только по решению из [`data/ruins.json`](../data/ruins.json). Новый кандидат останавливает импорт с его номером: проверьте, стоял ли он в 2014–2016, и запишите источник ([руины 2014–2016](places/ruins-2016.md)).
- Не отключайте проверки Python. Они проверяют валидность и ориентацию контуров зданий и воды, наличие верхней части реки и зазор 1,3 м от стартовых точек до этих полигонов. Столкновения с добавленными вручную объектами проверяйте отдельно.
- Проверьте локальные привязки в `src/courtPlan.ts`, `src/blockLayout.ts`, `src/enclosure-data.ts`, `src/entrances.ts`, `src/aprilPlan.ts`, `src/facades.ts` и `src/campus.ts`. Для Дамбы проверьте высоты в `src/geography.ts` и `src/damba.ts` и проезд на обоих уровнях. Эти детали автоматически не перемещаются.

## Принять изменения и проверить в браузере

Только после проверки кандидата выполните команды ниже с Node.js 24 и установленным Chrome. Обновите дату, контрольные суммы и замечания в `data/SOURCES.md`. Поправки к алгоритму вносите в `data/prepare.py` либо `data/parking.py`, иначе при следующей генерации они исчезнут.

```sh
cp "$tmp/city.json" data/city.json
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run lint
pnpm test
pnpm run build
node qa/traversal.mjs --scan
node qa/traversal.mjs
```

Откройте `dist/Zaporizhzhia.html`. Сравните минимум два одинаковых ракурса до и после, сохранив положение камеры, направление, угол обзора и освещение. Пройдите изменённый участок пешком и проедьте в обоих направлениях. Автоматический маршрут охватывает один путь к вокзалу. Он не гарантирует доступность соседних дворов или сходство с фотографиями.

## Назначение зданий и площадки учреждений

`prepare.py` переносит на здание `amenity`, `tourism`, `start_date` (`startDate`) и `roof:levels` (`roofLevels`). Площадки без тега `building` с `amenity=school|kindergarten|hospital|clinic|university|college|marketplace`, `leisure=stadium|sports_centre` и `railway=station` пишутся в отдельный ключ `campuses`: id вида `w154388619`, тип, имя, контур. Слой `areas` они не меняют.

Чтобы обновить только эти поля, не трогая контуры, дороги и площади, запустите сборку в режиме `--purpose`. Он читает `city.json`, переносит теги по id здания и заменяет `campuses`:

```sh
"$py" data/prepare.py --purpose "$tmp/region.osm.pbf" data/city.json
```

Теги и площадки взяты из выгрузки 17.12.2026 без отката `rewind.py`; теги `amenity` и `tourism` совпали со снимком 13.12.2026, новыми стали один `startDate`, два `roofLevels` и все `campuses`. Полная пересборка из свежей выгрузки без отката меняет переходы, скамейки и тротуары, поэтому назначение обновляйте этим режимом. Сумма выгрузки записана в [журнале источников](../data/SOURCES.md#database-and-elevation-credits). Площадки и теги читает архетип общественных зданий (`src/institutionPlan.ts`, `src/institution.ts`), см. [аудит пробелов](gap-audit.md).

## Адреса для поиска

Поиск адреса (клавиша `/` или кнопка с лупой) читает `data/addresses.json`: 997 записей улиц, 4681 адрес, 2438 перекрёстков и 1023 ориентира внутри границ движения, плюс 23 места из `places`. Индекс собирает `data/addresses.py` из [выгрузки 19.12.2026](places/borodynskyi.md). Для воспроизведения нужен снимок карты той же даты. Границы обоих индексов задаёт city.json. В текущей сборке все три новые полосы, включая [Вахтенну](places/vakhtenna.md) на востоке, входят в полный индекс.

```sh
"$py" -B data/addresses.py "$tmp/region.osm.pbf" data/city.json data/addresses.json
```

Для частичного обновления можно передать четвёртым аргументом путь к прежнему индексу. В этом режиме `addresses.py` сохраняет старые строки и добавляет недостающие улицы и записи из новых полос. До запуска проверьте, что `KEPT_EDGE` совпадает с границами прежней карты.

- Адрес берётся из `addr:street` и `addr:housenumber` контура или точки. Точка адреса здания совпадает с контуром в `city.json` по id, поэтому поиск ведёт к дому, который видит игрок. Написания одной улицы («проспект Соборний», «Соборний проспект») сливаются под именем с большинства линий.
- 23 дома без `addr:street` получают улицу, только если совпадают два признака: три ближайших дома с адресом и ближайшая улица в пределах 45 м. В интерфейсе такой адрес помечен «Вулицю визначено за сусідніми будинками».
- Перекрёсток — общий узел двух улиц с разными именами или конец улицы не дальше 35 м от другой. Точки одной пары ближе 90 м объединяются.
- Старые и русские названия 2015–2016 годов перечислены в `src/addressAliases.ts` по [перечню переименований](https://zabor.zp.ua/www/content/polnyi-perechen-pereimenovannykh-v-zaporozhe-ulits) и тегам `old_name`. `qa/addressSearch.spec.ts` проверяет, что каждое текущее имя есть в индексе и каждое старое находит свою улицу.

Улицы громады, которые не доходят до границ мапы, перечислены в `data/outsideStreets.json`: 448 имён с расстоянием до края и стороной света. Список собирает `data/outside_streets.py` по той же региональной выгрузке (relation 12152861, Запорізька міська громада). В список попадают имена, которых нет ни в `addresses.json`, ни среди дорог `city.json`. Если запрос совпал с такой улицей лучше, чем с любой достижимой, поиск пишет «за межею мапи» вместо ближайшего похожего имени.

```sh
"$py" -B data/outside_streets.py data/city.json data/addresses.json data/outsideStreets.json "$tmp/region.osm.pbf"
```

Место прибытия выбирает `src/arrivalSpot.ts`: тротуар между проезжей частью и домом лицом к дому, для водителя — полоса ближайшей дороги с домом справа. После загрузки ячеек точку проверяет `Player.free` с припаркованными машинами и мебелью. `qa/arrivalSpot.spec.ts` проходит все 9152 точки индекса пешком и на машине.

## Что требует отдельной обработки

`prepare.py` не создаёт спутниковый фон, небо, материалы, ручную расстановку деревьев и ограждений. Для спутникового фона ориентиры воспроизведения — прямоугольник от 35,055000° в. д., 47,880005° с. ш. до 35,208008° в. д., 47,784997° с. ш., EPSG:4326, 1144 × 1056. Для цвета TCI применялась билинейная интерполяция, для классов SCL — ближайший сосед. Полная цепочка обработки до конечного JPEG не автоматизирована.

Для материалов Poly Haven исходные MD5 и конечные SHA-256 записаны в реестре. Цветовые карты уменьшались в ImageMagick до 1024 пикселей с качеством 86, карты нормалей до 512 с качеством 85. Проверка ниже охватывает 11 файлов, без неба, PNG и спутникового фона.

```sh
node --input-type=module <<'JS'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
const sets = JSON.parse(readFileSync('data/materials.json', 'utf8'))
const maps = sets.flatMap(s => s.maps)
for (const m of maps) {
  const sha = createHash('sha256').update(readFileSync(m.target)).digest('hex')
  if (sha !== m.sha256) throw Error(m.target)
}
console.log('Наборов', sets.length, 'файлов', maps.length)
JS
```

### Части зданий без основного контура

После обновления запускайте `python data/detached_parts.py region.osm.pbf data/city.json`. Проверяются целые полигоны от 25 м² в пределах сцены без пересечения с загруженными домами более чем на 0,5 м². Наложения проверяйте отдельно через `data/outline_audit.py`. Большинство частей уже внутри здания. Перед переносом проверяйте соседние части, этажность, входы и проходы. При появлении родительского контура уберите лишний идентификатор из `DETACHED_PARTS`.

17.12.2026 проверка показала пять пропусков, после переноса — ноль в этом классе. Сохранён предыдущий набор, к нему добавлены только пять записей нового среза. Источник и контрольные суммы в [журнале](../data/SOURCES.md).

## Что видно за границей движения

На [улице Дудикина у Бельфорского](https://www.google.com/maps/@47.8742490,35.0551203,164m/data=!3m1!1e3) до расширения к Бородинскому от перекрёстка до края карты было девять метров. Сравнение 18.12.2026, ракурс сверху. Видны продолжение улицы, школа, озеленение и жилые кварталы. Дата снимка неизвестна, права у поставщиков Google Maps. Снимок хранится локально. Координаты берутся из открытых данных.

Для прежней границы использован отдельный срез © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), 15.12.2026 02:50:50 UTC, SHA-256 `de062c835788efbf30358fc709ec1dd628273777d267987c8f0d0928f193d487`. Для нынешней границы внешнюю полосу пересобрали по [выгрузке от 19.12.2026](places/borodynskyi.md). Реестр основного снимка и условия распространения в [SOURCES.md](../data/SOURCES.md#database-and-elevation-credits). Два растра Meta/WRI CHM v2, CC BY 4.0, и их контрольные суммы указаны в [инструкции для деревьев](trees.md) и tree_survey.py.

```sh
python3 data/edge_scenery.py "$PBF" "$tmp/edgeScenery.json" "$tiles"
cmp "$tmp/edgeScenery.json" data/edgeScenery.json
node --test qa/edgeScenery.spec.ts
```

Скрипт берёт из среза целые здания и пути на расстоянии до 190 м от прямоугольника. Стороны контуров, пересекающих границу, восстанавливаются только при совпадении внутреннего полигона. В `edgeScenery.json` записано 169 восстановленных контуров. Полоса крон от 5 до 160 м использует оценку высоты от 6 м. После фильтрации дорог и зданий остаётся 5 539 точек. Стволы и породы приблизительны. За пределами сетки высот рельеф повторяет её последнюю строку или столбец. Мосты, подземные отрезки и сложные отношения OSM в эту выборку не включались.

Внешний слой участвует в отрисовке земли и зданий. Транспорт, поиск пути, столкновения и выбор места остаются внутри границ движения. Снаружи есть разрывы в разметке, фонарях, бордюрах и оградах. Проверка `qa/edgeScenery.spec.ts` охватывает 177 концов дорог. Для визуальной сверки сохраняйте обе серии на одной сборке.

```sh
node qa/layers.mjs "$tmp/rim" dist/Zaporizhzhia.html qa/rimViews.json
node qa/layers.mjs "$tmp/turns" dist/Zaporizhzhia.html qa/rimTurnViews.json
```

## Расширение прямоугольника движения

Сохраните прежние city.json, trees.json и addresses.json вместе в каталоге `$base`. Расширяйте BOUNDS в prepare.py только наружу. Для западного края за 35° в.д. рядом с dem.tif нужен соседний тайл Copernicus DEM GLO-30 с именем west.tif (SHA-256 `0d40a2fd6efe9270f83adb91ab432d6eb7a4c394e178c1983f85bda9f0e00ecb`).

```sh
curl -fL https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N47_00_E034_00_DEM/Copernicus_DSM_COG_10_N47_00_E034_00_DEM.tif -o "$tmp/west.tif"
"$py" -B -m unittest qa.test_edge_extension
"$py" -B data/edge_extension.py "$base" "$tmp/region.osm.pbf" "$tmp/dem.tif" "$tiles" "$candidate"
"$py" -B data/outside_streets.py "$candidate/city.json" "$candidate/addresses.json" "$candidate/outsideStreets.json" "$tmp/region.osm.pbf"
cp "$candidate"/{city,trees,addresses,outsideStreets,edgeScenery}.json data/
"$py" -B data/horizon.py "$tiles" assets/horizon.webp
```

Для крон нужны [два тайла и rasterio](trees.md), для горизонта также Pillow. Сетка сохраняет прежние высоты внутри и сглаживает перепад на первых 100 м за стыком. Индекс сохраняет проверенные строки, добавляет адреса новых полос и пересчитывает ссылки на улицы. Проверяйте оси дорог через прежнюю границу и проезды до адресов по обе стороны стыка.
