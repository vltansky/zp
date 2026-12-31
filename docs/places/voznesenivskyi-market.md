# Вознесенівський ринок от Перемоги до стоянки

[№361](https://github.com/vltansky/zp/issues/361). В игре был верный
[контур](https://www.openstreetmap.org/way/162824582) и вход со стороны
Перемоги. При отборе ближайших к воротам 340 прилавков все оказались
на первых ста метрах (z до 1998). За оградой со стороны набережной
оставалась пустая площадка.

[Обзор рынка 30 августа 2016 года](https://zp.nashigroshi.org/2016/08/30/komu-nalezhat-bazary-zaporizhzhya/)
и [остальные рынки](../bazaars.md). На [южном конце](https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/388/17/45654/78325)
из выпуска 20 апреля 2016 видны ряды крыш у нижней стоянки. На
[виде восьмого августа 2017](https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/4756/17/45654/78325)
и [северном участке](https://wayback.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/WMTS/1.0.0/default028mm/MapServer/tile/4756/17/45653/78326)
видны параллельные ряды и разрывы. Дата первой съёмки неизвестна,
[дата второй по SRC_DATE](https://metadata.maptiles.arcgis.com/arcgis/rest/services/World_Imagery_Metadata_2018_r17/MapServer/6/453758).
Esri World Imagery Wayback, только для сверки. План © участники OpenStreetMap, ODbL.

Семь ориентиров по группам крыш распределяют те же 340 прилавков до
южного края. Ворота и ограды прежние. В полной игре осталось 14 проходов.
Количество торговых мест, шаг, ассортимент и точные линии отдельных
проходов условны. В заявке (1191, 2178), направление движения 113°.
Проверка со стоянки (1266, 2168), 89°, с юга (1311, 2230), 3° и от входа
(1452, 1872), 188°. В qa/bazaars.spec.ts проверяются ряды через каждые
50 м и длинный проход. В qa/bazaarClearance.spec.ts проверяется весь
город на трёх уровнях детализации.
