import clock from '../../assets/places/clock.webp'
import spire from '../../assets/places/spire.webp'
import steelworker from '../../assets/places/steelworker.webp'
import roundHouse from '../../assets/places/round-house.webp'
import dam from '../../assets/places/dam.webp'
import dam2 from '../../assets/places/dam-2.webp'
import circus from '../../assets/places/circus.webp'
import philharmonic from '../../assets/places/philharmonic.webp'
import station from '../../assets/places/station.webp'
import childrenRailway from '../../assets/places/children-railway.webp'
import sich from '../../assets/places/sich.webp'
import magarTheatre from '../../assets/places/magar-theatre.webp'
import ukraina from '../../assets/places/ukraina.webp'
import localMuseum from '../../assets/places/local-museum.webp'
import puppetTheatre from '../../assets/places/puppet-theatre.webp'
import cossackMuseum from '../../assets/places/cossack-museum.webp'
import lifeFountain from '../../assets/places/life-fountain.webp'
import slavutych from '../../assets/places/slavutych.webp'
import mamay from '../../assets/places/mamay.webp'
import pysanka from '../../assets/places/pysanka.webp'
import swallowNest from '../../assets/places/swallow-nest.webp'
import tower from '../../assets/places/tower.webp'

// Openly licensed photographs for the stories, all from Wikimedia Commons. Every
// one names its author, licence and page there. How to add one: docs/discoveries.md.
export interface Photo{src:string;size:readonly [number,number];year:number;author:string;licence:string;terms?:string;page:string;cut?:boolean}
export const photos:Readonly<Record<string,readonly Photo[]>>={
  clock:[{src:clock,size:[533,800],year:2021,author:'Половко Сергей Николаевич',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%22%D0%A7%D0%B0%D1%81%D1%8B_%D0%B2%D0%BB%D1%8E%D0%B1%D0%BB%D1%91%D0%BD%D0%BD%D1%8B%D1%85%22_%D0%BD%D0%B0_%D0%B1%D1%83%D0%BB%D1%8C%D0%B2%D0%B0%D1%80%D0%B5_%D0%A8%D0%B5%D0%B2%D1%87%D0%B5%D0%BD%D0%BA%D0%BE_%D0%B2_%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D0%BE%D0%B6%D1%8C%D0%B5.jpg'}],
  spire:[{src:spire,size:[800,600],year:2013,author:'Анатолий Мережко',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%A1%D1%82%D0%B5%D0%BB%D0%B0_%22%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F_%D0%BF%D1%80%D0%BE%D0%BC%D0%B8%D1%81%D0%BB%D0%BE%D0%B2%D0%B5%22_(%D1%84%D0%BE%D1%82%D0%BE_-_%D0%90%D0%BD%D0%B0%D1%82%D0%BE%D0%BB%D0%B8%D0%B9_%D0%9C%D0%B5%D1%80%D0%B5%D0%B6%D0%BA%D0%BE,_2013).jpg'}],
  steelworker:[{src:steelworker,size:[800,600],year:2010,author:'Анатолий Мережко',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%A1%D1%82%D0%B0%D0%BB%D0%B5%D0%B2%D0%B0%D1%80.jpg'}],
  'round-house':[{src:roundHouse,size:[800,348],year:2019,author:'Anatoliy Volkov',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%9A%D1%80%D1%83%D0%B3%D0%BB%D0%B8%D0%B9_%D0%B1%D1%83%D0%B4%D0%B8%D0%BD%D0%BE%D0%BA.jpg',cut:true}],
  dam:[{src:dam,size:[800,502],year:1935,author:'Ukrainian SRR government authorities',licence:'Public domain',page:'https://commons.wikimedia.org/wiki/File:Dneproges1936.jpg',cut:true},
    {src:dam2,size:[800,600],year:2005,author:'Vladimir Gook',licence:'CC BY 3.0',terms:'https://creativecommons.org/licenses/by/3.0/',page:'https://commons.wikimedia.org/wiki/File:Dnieper_Hydroelectric_Station_in_2005.JPG'}],
  circus:[{src:circus,size:[800,472],year:2009,author:'Macs24',licence:'CC BY-SA 3.0',terms:'https://creativecommons.org/licenses/by-sa/3.0/',page:'https://commons.wikimedia.org/wiki/File:Zaporizhzhya_circus.jpg'}],
  philharmonic:[{src:philharmonic,size:[800,600],year:2012,author:'Анатолий Мережко',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%9A%D0%BE%D0%BD%D1%86%D0%B5%D1%80%D1%82%D0%BD%D0%B8%D0%B9_%D0%B7%D0%B0%D0%BB_%D1%96%D0%BC%D0%B5%D0%BD%D1%96_%D0%93%D0%BB%D1%96%D0%BD%D0%BA%D0%B8.jpg'}],
  station:[{src:station,size:[800,641],year:2016,author:'Wladoff',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:Zaporizhia_I.jpg'}],
  'children-railway':[{src:childrenRailway,size:[800,639],year:2004,author:'Дмитрий Сутягин (Dmitry Sutyagin)',licence:'CC BY-SA 3.0',terms:'https://creativecommons.org/licenses/by-sa/3.0/',page:'https://commons.wikimedia.org/wiki/File:ZaporozhskayaDZhD-2004.JPG'}],
  sich:[{src:sich,size:[800,533],year:2013,author:'Alexey Tolmachov',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%A1%D1%96%D1%87_%D0%B7_%D0%B2%D0%B8%D1%81%D0%BE%D1%82%D0%B8_%D0%BF%D0%BE%D0%BB%D1%8C%D0%BE%D1%82%D1%83.jpg'}],
  'magar-theatre':[{src:magarTheatre,size:[800,600],year:2009,author:'Олекса-Київ',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%9F%D1%80-%D1%82_%D0%9B%D0%B5%D0%BD%D1%96%D0%BD%D0%B0,41_(%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F).JPG'}],
  ukraina:[{src:ukraina,size:[800,741],year:2017,author:'Wladoff',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F,_%D0%A2%D0%A6_%D0%A3%D0%BA%D1%80%D0%B0%D1%97%D0%BD%D0%B0.jpg'}],
  'local-museum':[{src:localMuseum,size:[800,599],year:2016,author:'Бондар Володимир',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%94%D0%B2%D0%BE%D1%80%D1%8F%D0%BD%D1%81%D1%8C%D0%BA%D0%B5_%D0%B7%D1%96%D0%B1%D1%80%D0%B0%D0%BD%D0%BD%D1%8F_2016-1.jpg'}],
  'puppet-theatre':[{src:puppetTheatre,size:[800,600],year:2019,author:'Качуровська',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%A2%D0%B5%D0%B0%D1%82%D1%80_%D0%BB%D1%8F%D0%BB%D1%8C%D0%BE%D0%BA_%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F_2019-07_103.jpg'}],
  'cossack-museum':[{src:cossackMuseum,size:[800,600],year:2016,author:'Качуровська',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%9C%D1%83%D0%B7%D0%B5%D0%B9_%D1%96%D1%81%D1%82%D0%BE%D1%80%D1%96%D1%97_%D0%B7%D0%B0%D0%BF%D0%BE%D1%80%D0%BE%D0%B7%D1%8C%D0%BA%D0%BE%D0%B3%D0%BE_%D0%BA%D0%BE%D0%B7%D0%B0%D1%86%D1%82%D0%B2%D0%B0,_2016.jpg'}],
  'life-fountain':[{src:lifeFountain,size:[800,533],year:2013,author:'Дяченко Олександр',licence:'CC BY-SA 3.0',terms:'https://creativecommons.org/licenses/by-sa/3.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%A4%D0%BE%D0%BD%D1%82%D0%B0%D0%BD_%D0%B6%D0%B8%D1%82%D1%82%D1%8F,_%D0%BC._%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F,_%D0%BF%D0%BB._%D0%9C%D0%B0%D1%8F%D0%BA%D0%BE%D0%B2%D1%81%D1%8C%D0%BA%D0%BE%D0%B3%D0%BE.JPG'}],
  slavutych:[{src:slavutych,size:[800,600],year:2009,author:'PavloFriend',licence:'Public domain',page:'https://commons.wikimedia.org/wiki/File:%D0%A1%D0%BB%D0%B0%D0%B2%D1%83%D1%82%D0%B8%D1%87-%D0%90%D1%80%D0%B5%D0%BD%D0%B0.jpg'}],
  mamay:[{src:mamay,size:[561,800],year:2012,author:'Dmytro Petishkin',licence:'CC BY 4.0',terms:'https://creativecommons.org/licenses/by/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F,_%D0%A5%D0%BE%D1%80%D1%82%D0%B8%D1%86%D1%8F,_%D0%BA%D0%BE%D0%B7%D0%B0%D0%BA_%D0%9C%D0%B0%D0%BC%D0%B0%D0%B9.jpg'}],
  pysanka:[{src:pysanka,size:[548,800],year:2012,author:'Dmytro Petishkin',licence:'CC BY 4.0',terms:'https://creativecommons.org/licenses/by/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%97%D0%B0%D0%BF%D0%BE%D1%80%D1%96%D0%B6%D0%B6%D1%8F,_%D0%A5%D0%BE%D1%80%D1%82%D0%B8%D1%86%D1%8F,_%D0%BF%D0%B0%D0%BC%27%D1%8F%D1%82%D0%BD%D0%B8%D0%BA_%D0%9F%D0%B8%D1%81%D0%B0%D0%BD%D1%86%D1%96.jpg'}],
  'swallow-nest':[{src:swallowNest,size:[800,600],year:2013,author:'Mey Katzui',licence:'CC BY-SA 3.0',terms:'https://creativecommons.org/licenses/by-sa/3.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%91%D0%B5%D1%81%D0%B5%D0%B4%D0%BA%D0%B0_%D0%BD%D0%B0_%D0%A5%D0%BE%D1%80%D1%82%D0%B8%D1%86%D0%B5_%22%D0%9B%D0%B0%D1%81%D1%82%D0%BE%D1%87%D0%BA%D0%B8%D0%BD%D0%BE_%D0%B3%D0%BD%D0%B5%D0%B7%D0%B4%D0%BE%22.jpg'}],
  tower:[{src:tower,size:[800,533],year:2014,author:'Чулой Маргарита',licence:'CC BY-SA 4.0',terms:'https://creativecommons.org/licenses/by-sa/4.0/',page:'https://commons.wikimedia.org/wiki/File:%D0%9F%D1%80._%D0%9C%D0%B5%D1%82%D0%B0%D0%BB%D1%83%D1%80%D0%B3%D1%96%D0%B2,_1.JPG'}]
}
