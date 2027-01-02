import {borodynskyiCounts} from './borodynskyiPanels.ts'

// Storeys from panoramas and address records, in buildings that have
// neither a mapped count nor a height in the snapshot. A count is evidence, so
// it goes into `levels` and outranks the neighbour guess. The method, what is
// hidden and what stays open are in docs/floor-guess.md.
export const countedFloors=new Map<number,number>([
  [98977331,2], // Світла, 10, docs/places/svitla-church.md
  // One-storey rows and kiosks, docs/places/retail-pavilions.md
  [431096643,1],[431096742,1],[431096688,1],[431096663,1],[431096676,1],[431096740,1],
  [224255884,1],[1232745762,1],[200241934,1],[362148246,1],
  [1116599279,1], // docs/places/varus-samsona-row.md
  [167623488,7],[300571827,2],[429945644,2], // docs/places/civic-facades.md
  [996875666,2], // docs/places/kichkas-north.md
  [311086644,2], // Історична, 65 (docs/places/istorychna-clinic.md)
  ...borodynskyiCounts.map(id=>[id,9] as const),
  [300598215,5], // ТРЦ Аврора, public floors excluding the plant level (docs/places/aurora.md)
  [117092392,13], // Патріотична, 82 (docs/places/patriotychna-82.md)
  [1453778289,4], // Жаботинського, 20
  [311086279,5],[893126049,5], // Історична, 40, one roof (docs/places/istorychna-40.md)
  // Павло-Кічкас, docs/places/kichkas-heights.md
  [311086469,9],[1468993141,9],[1452058378,9],[311086792,2],
  [311086468,2],[311086348,2],[311086556,5], // docs/places/istorychna-arcade.md
  [311086484,9], // Історична, 38-А (docs/places/istorychna-38.md)
  [311086781,9],[311086518,10],[311086646,10],[311086705,1], // Платона Майбороди (docs/places/maiborody.md)
  [515730679,4],  // 19, in the yard behind Жаботинського, 17 and 21
  [87141813,4],   // Незалежної України, 60-Б
  [163207061,2], // Дитсадок на Краківській, docs/places/krakivska.md
  [163207055,2], // Школа фізичної культури №18 (docs/places/school18.md)
  [91234453,5],   // бульвар Шевченка, 42
  [475603812,4],  // Південне шосе, 72, on the 2011 panorama
  [60908530,5],   // the main post office
  [112577465,4],  // Перемоги, 129-А
  [112577408,3], // Гончаренка, 10
  [112577420,5],  // Яценка, 3: trees hide the lowest row
  // Яценка, 16-А: nine glazed rows over a ground floor. 14-А has the same
  // arched top and the same plan; trees hide its lower half.
  [143232562,10],[143232568,10],
  // Шкільна on the July 2015 panoramas, docs/places/shkilna.md. A podium or
  // trees hide the lowest rows of 1-А, 5 and the tower by Запорізька.
  [164165397,13], // 1-А
  [300601887,3],  // 3, the college
  [52500957,6],   // 5
  [60905941,10],  // the tower at the corner with Запорізька
  [354412802,1],  // the pharmacy at the foot of 9-Б
  [60905870,6],   // Шкільна, 13
  [164033455,8],  // Запорізька, 30
  [60905942,3],   // Соборний, 106
  [196972946,9],  // Гоголя, 120: trees hide the lowest rows
  [165613417,5],  // Залізнична, 6-А
  [60905824,4],[60905900,4], // Перша Ливарна, 48 and 46
  [60905914,3],   // Жуковського, 57
  [164425767,3],  // Олександрівська, 65
  [353766678,3],  // Дніпровська, 45
  [129559733,1],  // Поштова, 43/15, docs/places/poshtova-43.md
  [353774286,2],  // 73, the hall with the domed turret
  [279454653,5],  // Соборний, 42/24
  [445049845,1],  // Підкова, Павло-Кічкас (docs/places/kichkas-stop.md)
  [191695960,12], // Тбіліська, 25 (docs/places/tbiliska-25.md)
  [214149935,9], // Привокзальна, 7 (docs/places/pryvokzalna-7.md)
  [143232593,9],[529210791,9], // Козача, 47 і 49 (docs/places/kozacha.md)
  [311086621,9], // Павлокічкаська, 31 (docs/places/pavlokichkaska.md)
  [311086234,9],[311086429,5], // Радіаторна, 50 і 48 (docs/places/radiatorna.md)
  // Квартал біля Перспективної (docs/places/perspektyvna-houses.md).
  [311086312,2],[311086478,2],[311086590,2],[311086507,2],[311086344,2],
  [530772047,9],[311086423,9],[1384451691,9], // Аматорська, 52, 50 та Компресорна, 28-А (docs/places/amatorska.md)
  // One shop row and three residential wings behind it, docs/places/charivna-44.md.
  [476437850,1],[476437853,9],[476437854,9],[476437852,9],
  [840153305,1], // Чарівна, 145-В (docs/places/charivna-44.md)
  [293586308,1], // Чарівна, 129 (docs/places/charivna-44.md)
  [516995484,2], // Чарівна, 52-А (docs/places/charivna-44.md)
  [476437856,14], // Чарівна, 52 (docs/places/charivna-52.md)
  [355061496,3],  // Червона, 22 (docs/places/chervona-22.md)
  [163207059,4],  // Академіка Муравченка, 7 (docs/places/muravchenka.md)
  // Центральний бульвар, 22, 22-А, 23, 24 and 27 (docs/places/centralnyi-towers.md).
  [115330946,12],[115330947,12],[117092384,13],[115330955,12],[117092411,14],
  // Стешенка, 15 і 25, Володимира Українця, 29 та Нагнибіди, 11 (docs/places/pisky.md).
  [112565555,9],[112569880,9],[112579547,9],[112678860,9]
])
