# Лассаля, 63 · Павло-Кичкас

Игровая улица Лассаля включает обе части, переименованные в 2024 году [решением № 122](https://zp.gov.ua/documents/150356-pro-pereimenuvannia-castini-vulici-lassalia-v-mezax-vulic-morflotskoyi-ta-pocatkovoyi-na-vuliciu-tigrana-ogannisiana-cast). [Список жилого фонда](https://zrs.zkh.zp.ua/?p=637) подтверждает историческое название дома, [участок 230842](https://www.drv.gov.ua/portal/cm?option=ext_dvk&pf5242=230842) относит № 61–63 к нынешней улице Микити Ханганова.

[Контур дома № 63](https://www.openstreetmap.org/way/311086361) задаёт габарит около 39,5 × 12,5 м, пять этажей и центр 47,890649° с. ш., 35,144403° в. д. Двор ограничивают Демократична 66, 68 и 70. С юга подъезд по Демократичной, с раздельными полосами на участке севернее развилки, затем по поперечной улице к Лассаля. На северном конце двора Лассаля встречается с Молодіжною.

[Esri World Imagery, вид сверху](https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=35.14305,47.89000,35.14525,47.89122&bboxSR=4326&imageSR=4326&size=880,488&format=jpg&f=image), просмотр 19.12.2026, дата съёмки неизвестна. На виде различим светлый въезд со стороны Молодіжної и парковочное пространство между домами. Изображение © Esri и поставщики World Imagery, в сборке отсутствует. Заезд шириной 3,6 м, тип покрытия и ширина подходов оценочные. Кроны основаны на CHMv2 2018 года. Балконы, ступени и козырьки использует типовая модель пятиэтажки. Два дворовых входа размещены приблизительно, без номеров. [Описание двора у Демократичной, 68](https://dom.ria.com/uk/prodazha-kvartir/zaporozhye-1k-rayon-zavodskoi/) упоминает современную площадку. Её положение и оснащение в 2015–2016 годах остаются неизвестными.

## Повторить срез

Возьмите `city.json` и `trees.json` до расширения с границей −3336, исходный PBF Zaporizhia Oblast (SHA-256 `cc4f060f4fb5da7a7ef62cf29031c0ed0705a6b43dd244a43339d05fd9516e1f`, © OpenStreetMap contributors, ODbL 1.0), тайл [Copernicus GLO-30](../data.md) и [тайлы CHMv2](../trees.md), CC BY 4.0. Сетка сохраняет прежние значения южнее −3420 м. Новые строки используют тот же тайл DEM и шаг 25 м, фильтры переходят через стык на 100 м. Северная граница проходит по Z = −4820 м, за ней остаётся пояс визуальных улиц и зелени.

```sh
python3 data/north_extension.py "$baseline" "$pbf" "$dem" "$tiles" "$candidate"
node --test qa/zavodskyi.spec.ts qa/edgeScenery.spec.ts qa/coverage.spec.ts
```
