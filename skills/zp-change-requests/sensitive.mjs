// Words that keep a player's note out of public issues. The game shows summer 2015-2016, so a note about
// infrastructure, the city as it is now or the war has no place there. Shared with zp-github-issues/review.mjs.
// Stems on purpose: a false alarm costs the owner one look, a miss is public at once.
export const wartimeStems=['ппо(?!\\p{L})','пво(?!\\p{L})','всу(?!\\p{L})','зсу(?!\\p{L})','тцк(?!\\p{L})','воинск','військов','военн','воєн','военкомат','військкомат','блокпост','укрыт','укритт','бомбоубежищ','сховищ',
  'прил[её]т','приліт','прильот','обстрел','обстріл','ракет(?!к)','дрон','шахед','взрыв','вибух','разбомб','розбомб','разрушен','зруйнован','воронк','війн','войн',
  'подстанц','підстанц','трансформатор','электростанц','електростанц','тэц(?!\\p{L})','тец(?!\\p{L})','заэс','заес','нефтебаз','нафтобаз','водозаб',
  'air defen[cs]e','military','missile','drone','shelling','air ?strike','shelter','checkpoint','substation','power (?:plant|station)']
// Years after the game's own go here only: every issue body carries the date it was sent.
const starting=words=>new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.join('|')})`,'iu')
const pattern=starting([...wartimeStems,'202[2-9](?!\\d)']),wartimePattern=starting(wartimeStems)
// Hidden characters and look-alike forms must not carry a word past the check.
const plain=text=>String(text??'').normalize('NFKC').replace(/[\p{Cf}\u034f]/gu,'')
export const sensitive=text=>pattern.test(plain(text))
/** For the work log of a player's ChatGPT: it names the years of its sources and the shelters of tram stops. */
export const wartime=text=>wartimePattern.test(plain(text).replace(/(?:tram|bus|stop)[ _-]?shelters?/gi,''))
