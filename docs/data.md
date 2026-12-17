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
| `data/green-2016.bin` | [Пять сцен Sentinel-2A, лето 2016](lawns.md). Оценка состояния растительности на сетке 10 м. Contains modified Copernicus Sentinel data 2016. |
| Кроны | Оценки высоты деревьев в отдельном квартале опираются на [WRI / Meta CHM](https://registry.opendata.aws/dataforgood-fb-forests/) и [CHM v2](https://registry.opendata.aws/dataforgood-fb-forestsv2/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Сохраняйте указание авторов, ссылку на лицензию и описание внесённых изменений. [Метаданные v1](https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/metadata/120330021.geojson) и [v2](https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/metadata/1203300211.geojson) относятся к съёмке 6 октября 2018 года. Лицензия моделей высот не даёт разрешения на распространение исходной коммерческой съёмки. |
| Скамейки | [164 узла карты и сверка двора института](benches.md). Спинки, подлокотники, число мест и урны. |
| Материалы и небо | Девять наборов [Poly Haven](https://polyhaven.com/license) в [реестре](../data/materials.json) и отдельно [Kloofendal 48d Partly Cloudy Pure Sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky). Ассеты CC0. Это аналоги поверхностей и освещения. Изображения предпросмотра сайта не входят в эту лицензию. |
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
cp data/prepare.py "$tmp/prepare.py"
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

Теги и площадки взяты из выгрузки 17.12.2026 без отката `rewind.py`; теги `amenity` и `tourism` совпали со снимком 13.12.2026, новыми стали один `startDate`, два `roofLevels` и все `campuses`. Полная пересборка из свежей выгрузки без отката меняет переходы, скамейки и тротуары, поэтому назначение обновляйте этим режимом. Сумма выгрузки записана в [журнале источников](../data/SOURCES.md#database-and-elevation-credits). Площадки и теги читает архетип общественных зданий (`src/institutionPlan.ts`, `src/institution.ts`), см. [аудит пробелов](gap-audit.md#проход-2-назначение-и-архетип-учреждений).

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
