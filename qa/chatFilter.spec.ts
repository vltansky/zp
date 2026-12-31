import test from 'node:test'
import assert from 'node:assert/strict'
import {blockedChat} from '../src/chatFilter.ts'
import {shownName} from '../src/cityHud.ts'

// Full check after a change of roots: expand dictionary-uk, dictionary-ru and dictionary-en
// from npm with their .aff rules, run every form through blockedChat and read what is caught.
// On 31.12.2026 five million forms left only swear words and rare names («Хуейська»).
const swearing=(
  'ТЦК ПИДОРАСЫ|ахуеть как|хуй|ХУЙ|х у й|х.у.й|хуйня|нахуй|на хуй|иди нахуй|похуй|похую|охуенно|охуел|ахуел'+
  '|хуйло|путін хуйло|хуево|нихуя|ніхуя|дохуя|хуярить|захуярил|хуесос|пизда|пізда|піздець|пиздец|п*здец|п1зда'+
  '|пuзда|распиздяй|пиздабол|блядь|бля|блять|блядь!|бл*ть|бляяяять|ссука|сука|СуКа|сукааа|cyka|cyka blyat|suka'+
  '|сучка|сукин сын|ебать|ебаный|єбать|йобаний|їбать|їбати|заїбав|заебал|заебись|наебал|наебали|поебать|уебок'+
  '|уебище|уёбок|ёбаный|е*ать|еблан|ебало|выебу|вiебу|въебал|съебался|отъебись|отьебись|разъебал|переебал'+
  '|долбоеб|долбоёб|далбаеб|мудак|мудило|мудила|гандон|гондон|залупа|манда|шлюха|курва|kurwa|гівно|говно|гавно'+
  '|нахер|похер|херня|херово|пидор|підор|пидар|підар|пидр|п и д о р|пи-дор|пидарок|педик|пидорок|xyй|xyu|хyй'+
  '|xуй|huy|hui|nahuy|idi nahui|pizdec|pidor|pidoras|blyat|mudak|ebat|yebat|zaebal|dolboeb|хуй123|Хуй_2009'+
  '|_хохол_|ТцкПидорас|тцкпидорасы|СлаваХуйло|жид|fuck|FUCKING|f u c k|fuuuck|f*ck|fck|shit|bullshit|sh1t'+
  '|bitch|b1tch|b!tch|nigger|n1gger|nigga|faggot|cunt|asshole|motherfucker|whore|slut|пнх|пздц|ублюдок|їбаний'+
  '|йоб твою мать|єб твою мать|ёб твою мать|найобали|наїбали|выблядок|пох*й|х#й').split('|')
const ordinary=(
  'хочу рахувати|порахуй до ста|психую|страхуй мене|підручник|підрозділ|підорожник|підірвали|сукня|сукупність'+
  '|сучасний|сукно|мандат|мандарин|команда|командир|Херсон|херувим|хутір|потребляти|употреблять|рубля|сабля'+
  '|корабля|себе|тебе|требa|потреба|учеба|небо|небу|колеба|хліба|ебоніт|ібупрофен|Нігер|гавань|главное'+
  '|скипидар|педикюр|жидкий|рожиданий|їб|поїзд|запізно|пізно|караїби|Scunthorpe|assassin|class|shiitake'+
  '|niggard|cocktail|Dickens|ebay|єбей|Мудрий|мудра|бляха|бляшанка|хулиган|хуліган|Хуан|худи|Хуліо|хуторець'+
  '|чертёж|не бухай|духу й тілу|а у е|я і ти й він|є у нас|я з ним у парку|по 5 грн|до 9 ранку|з 3 до 6'+
  '|стоп.издание|на 12 Квітня|го бро|ху е|тцк|Enya Lexx|Max|necroma|Huawei|Хуавей|Кубань|Абхазия|Себастьян'+
  '|кто-то|что-нибудь|из-за|подъем|объезд|обʼєднання|з\'їзд|Oleh_ZP|Sebastian|Ebba|Webb|Shitake|дайте 10 хв'+
  '|xx yy|уу|ууууу|хаха|ахахахах|XYZ|xex|хей|Hugh|Subaru|Tsukasa|Manda|Cyklon|Пидмогильний|Підмогильний'+
  '|Підара́ш|найобережніший|найобачніший|розпанахуй|Еббі|Уебб|аблятив|підрили|ебуліоскоп|жопа|блін').split('|')

test('swear words are caught in three languages, disguised ones too',()=>{
  assert.deepEqual(swearing.filter(text=>!blockedChat(text)),[])
  assert.deepEqual(swearing.filter(text=>!blockedChat('ну '+text+' же')),[])
})
test('ordinary words with the same letters pass',()=>{
  assert.deepEqual(ordinary.filter(blockedChat),[])
})
test('a player with a swear word for a name is shown as a guest',()=>{
  assert.equal(shownName('Гість 809','ТЦК ПИДОРАСЫ'),'Гість 809')
  assert.equal(shownName('Гість 809','Enya Lexx'),'Enya Lexx')
})
