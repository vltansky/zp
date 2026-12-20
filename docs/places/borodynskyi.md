# Бородинский микрорайон и улица Щаслива

По снимку OpenStreetMap от 19.12.2026 [Щаслива](https://www.openstreetmap.org/way/56227130) начинается у Бориспільської, X = −4570,03 м. Прежний предел −4114 м обрезал и эту улицу, и соседнюю [Дудикіна](https://www.openstreetmap.org/way/117329710). Западная граница теперь проходит по X = −4714 м. За прежней северной границей Z = −4820 м находились [рынок](https://www.openstreetmap.org/way/154157904) и разворот на Товариській, [туда](https://www.openstreetmap.org/way/186865342) и [обратно](https://www.openstreetmap.org/way/725972186). Новая граница Z = −5620 м охватывает эти ориентиры и улицу Дніпровські пороги. Административная граница микрорайона отдельно не проверялась.

Поиск охватывает и ранее добавленную северную полосу Павло-Кичкаса. Повторная выгрузка улиц за пределами карты использует ту же [границу громады](https://www.openstreetmap.org/relation/12152861) из локального снимка. Из 332 остановок пять остались без подходящего места для навеса или знака, в том числе Молодіжна (узел 13153140565). Модель не переносит их в полосу движения.

## Воспроизведение

Проверено 20.12.2026. [Региональный файл](https://download.openstreetmap.fr/extracts/europe/ukraine/zaporizhia_oblast-latest.osm.pbf) меняется. SHA-256 использованного PBF `4ead1f05412456f643fca3d2caf458ff5c8b0e5b4d6659b41ef3a3e043bfec3b`, © OpenStreetMap contributors, ODbL 1.0. [Copernicus GLO-30](../data.md), SHA-256 `1710372adab031e4a9f448be4a3ad7a1de13413413bb8119da6891b5c3b95e88`. [Тайлы CHMv2](../trees.md) WRI / Meta, CC BY 4.0, проверяются по контрольным суммам в tree_survey.py.

В отдельной копии репозитория возьмите city.json и trees.json из ревизии c3f28a9896dfddb65bbd97be4d662cc4a07cbb3a в отдельный каталог base. Для повторения предыдущего расширения по [Лассаля](lassalia.md) используйте и скрипты из той же ревизии. Новая сборка требует пакетов из инструкции [по карте](../data.md) и пакетов rasterio и Pillow.

```sh
python3 data/district_extension.py "$base" "$pbf" "$dem" "$tiles" "$candidate"
python3 data/outside_streets.py "$candidate/city.json" "$candidate/addresses.json" "$candidate/outsideStreets.json" "$pbf"
cp "$candidate"/{city,trees,addresses,outsideStreets,edgeScenery}.json data/
python3 data/horizon.py "$tiles" assets/horizon.webp
node --test qa/horizon.spec.ts qa/edgeScenery.spec.ts qa/addressSearch.spec.ts qa/treeSurvey.spec.ts
```

Дальний план пересобран на сетке 10 м, 1285 × 1285 пикселей. SHA-256 файла horizon.webp — `5d6a1fab3049a6ab4aecb6a5fe524509e77d60395e5cc1032868f6003b67382a`. В новом северном секторе ближний берег использует базовый рельеф без отдельного выравнивания riverGrade. Сохранены прежние отсчёты высоты с шагом 25 м и геометрия внутри старых границ, кроме объектов на стыке. Разница фильтрации рельефа затухает за 100 м. Изменения застройки, вывесок, крон и покрытия с 2015–2016 годов не датированы. Положение деревьев оценочное. На Щасливій, Дудикіна и обеих проезжих частях Товариської проверены оси через каждый метр с радиусом 0,95 м. Сопоставление кадров Chrome с двух ракурсов и проверка смены детализации остаются открытыми.
