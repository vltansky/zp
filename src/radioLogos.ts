// Badges of the radio stations, drawn for the game. They follow the mood of a
// station, not its registered logo, so no broadcaster's artwork is copied.
// The names are brands and stay as they are in every language.
const heavy="Impact,'Arial Black',system-ui,sans-serif"
const wide="'Arial Black',system-ui,sans-serif"
const soft="'Avenir Next','Trebuchet MS',system-ui,sans-serif"
const serif="Georgia,'Times New Roman',serif"
// A fixed width keeps the word inside the circle whatever font the phone has.
const word=(text:string,y:number,size:number,width:number,fill:string,font=heavy,more='')=>
  `<text x="32" y="${y}" font-size="${size}" font-family="${font}" font-weight="900" text-anchor="middle" textLength="${width}" lengthAdjust="spacingAndGlyphs" fill="${fill}" ${more}>${text}</text>`
const ground=(fill:string)=>`<path fill="${fill}" d="M0 0h64v64H0z"/>`
const flag='<path fill="#2f6fd6" d="M0 46h64v9H0z"/><path fill="#ffd32e" d="M0 55h64v9H0z"/>'
const bolt=(fill:string,at:string)=>`<path fill="${fill}" transform="${at}" d="M9 0 0 14h6L3 26 15 10H8L13 0z"/>`

const badges:Record<string,string>={
  'live-10':ground('#e3202d')+'<path fill="#b3121e" d="M0 44 64 30v34H0z"/>'+word('ХІТ',37,27,44,'#fff',heavy,'transform="rotate(-8 32 32)"')+word('FM',54,14,20,'#ffd84a',heavy,'transform="rotate(-8 32 32)"'),
  'live-0':ground('#e3202d')+word('ХІТ',37,27,44,'#fff',heavy,'transform="rotate(-8 32 32)"')+flag,
  'live-1':ground('#15101c')+'<circle cx="32" cy="27" r="22" fill="none" stroke="#ff2f8e" stroke-width="3"/>'+word('KISS',36,23,46,'#ff5aa6')+flag,
  'live-14':ground('#1a1250')+'<g fill="none" stroke="#7d6bff" stroke-width="2"><circle cx="32" cy="32" r="29" opacity=".35"/><circle cx="32" cy="32" r="24" opacity=".6"/></g>'+word('KISS',31,18,36,'#fff')+word('DEEP',47,15,32,'#58e0ff'),
  'live-2':ground('#17171a')+'<path fill="#f4a51c" d="M32 60C18 48 9 33 9 20 9 8 20 5 32 5s23 3 23 15c0 13-9 28-23 40z"/>'+word('ROKS',33,20,42,'#17171a'),
  'live-3':ground('#17171a')+bolt('#f4a51c','translate(23 1) scale(1.1)')+word('ROKS',43,21,48,'#fff',heavy,'stroke="#17171a" stroke-width="4" paint-order="stroke"')+flag,
  'live-15':ground('#3a0d0a')+'<path fill="#ff5a1f" d="M4 64c-2-16 8-18 8-32 8 6 7 13 7 13s7-12 13-24c6 12 13 24 13 24s0-7 7-13c0 14 10 16 8 32z"/><path fill="#ffc23a" d="M18 64c0-9 7-12 14-25 7 13 14 16 14 25z"/>'+word('HARD',28,17,38,'#fff',heavy,'stroke="#3a0d0a" stroke-width="4" paint-order="stroke"')+word('HEAVY',48,18,46,'#fff',heavy,'stroke="#3a0d0a" stroke-width="5" paint-order="stroke"'),
  'live-4':ground('#fff3dc')+'<path fill="#d8362a" d="M0 0h64v11H0zM0 53h64v11H0z"/><path fill="#fff3dc" d="m16 1 4 4-4 4-4-4zm16 0 4 4-4 4-4-4zm16 0 4 4-4 4-4-4zM16 55l4 4-4 4-4-4zm16 0 4 4-4 4-4-4zm16 0 4 4-4 4-4-4z"/>'+word('НАШЕ',40,22,48,'#d8362a',wide),
  'live-5':ground('#ffd500')+word('ЛЮКС',37,23,50,'#141414',wide)+'<path fill="#141414" d="M14 43h36v3H14z"/>'+word('FM',57,11,16,'#141414',wide),
  'live-6':ground('#1c8f95')+'<circle cx="32" cy="21" r="11" fill="#ffd98a"/><path fill="#0f6c78" d="M0 47q8-5 16 0t16 0 16 0 16 0v17H0z"/>'+word('relax',45,20,42,'#fff',soft),
  'live-7':ground('#4a1230')+'<path fill="#f6e7c8" d="M8 41h48v17H8z"/><path fill="#1d0a14" d="M14 41h5v10h-5zm9 0h5v10h-5zm14 0h5v10h-5zm9 0h5v10h-5z"/>'+word('Jazz',34,25,42,'#f3c567',serif,'font-style="italic"'),
  'live-8':ground('#9fe3c4')+'<rect x="9" y="12" width="46" height="31" rx="4" fill="#1e3b47"/><path fill="#ffe9b8" d="M14 17h36v8H14z"/><circle cx="22" cy="33" r="5" fill="#9fe3c4"/><circle cx="42" cy="33" r="5" fill="#9fe3c4"/>'+word('ІНДІ',56,13,27,'#1e3b47',wide),
  'live-9':ground('#8a1fa0')+'<path fill="#ffcf33" d="m32 3 5 13 13-6-6 13 14 5-14 5 6 13-13-6-5 14-5-14-13 6 6-13L6 28l14-5-6-13 13 6z"/>'+word('ГУЛЯЙ',36,18,50,'#fff',wide,'stroke="#8a1fa0" stroke-width="5" paint-order="stroke"'),
  'live-11':ground('#24506e')+'<path fill="#e9f1f5" d="M30 7h4l1 11 24 3v4l-24 1-1 7 7 5v3l-9-2-9 2v-3l7-5-1-7-24-1v-4l24-3z"/>'+word('BAYRAKTAR',52,10,46,'#ffd32e',wide),
  'live-12':ground('#5b3fc4')+'<path fill="#ffb7dc" d="M26 8 46 4v25a6 5 0 1 1-4-5V13l-12 2.5v17a6 5 0 1 1-4-5z"/>'+word('мелодія',50,15,48,'#fff',soft),
  'live-13':ground('#d5001c')+word('NRJ',39,26,42,'#fff',wide,'font-style="italic"')+'<path fill="#fff" d="M12 45h40l-3 4H9z"/>',
  'live-16':ground('#111b2e')+'<path fill="#ff7a1a" d="m32 5 20 17H41v6H23v-6H12z"/>'+word('MAX',51,24,44,'#fff',heavy),
  shovkovytsia:ground('#e8f0cf')+'<path d="M32 15V6" stroke="#5a7d2c" stroke-width="3"/><path fill="#5a7d2c" d="M33 12c5-9 14-8 19-6-3 8-11 11-19 6z"/><g fill="#54204f"><circle cx="25" cy="20" r="7"/><circle cx="39" cy="20" r="7"/><circle cx="21" cy="31" r="7"/><circle cx="43" cy="31" r="7"/><circle cx="26" cy="42" r="7"/><circle cx="38" cy="42" r="7"/><circle cx="32" cy="52" r="7"/></g><g fill="#7f3a78"><circle cx="32" cy="27" r="7"/><circle cx="32" cy="38" r="6"/></g>',
  zmina:ground('#2b2f36')+'<circle cx="32" cy="32" r="22" fill="none" stroke="#e5833a" stroke-width="9" stroke-dasharray="8.64 8.64"/><circle cx="32" cy="32" r="19" fill="#e5833a"/>'+word('3',45,36,20,'#2b2f36'),
  naberezhna:ground('#162347')+'<circle cx="44" cy="17" r="8" fill="#ffe6a8"/><path fill="none" stroke="#f28c9a" stroke-width="3" d="M4 38q28-28 56 0M4 38h56M18 38v-9m14 9V25m14 13v-9"/><path fill="none" stroke="#62c3e8" stroke-width="3" d="M6 47q6-4 13 0t13 0 13 0 13 0M14 55q5-4 9 0t9 0 9 0 9 0"/>',
  proizd:ground('#12806a')+'<path fill="#ffc928" d="M9 19q0-5 5-5h32q7 0 9 12l1 7v10H9z"/><path fill="#123c44" d="M13 19h9v10h-9zm12 0h9v10h-9zm12 0h9q4 1 5 10H37z"/><circle cx="20" cy="44" r="6" fill="#123c44"/><circle cx="45" cy="44" r="6" fill="#123c44"/><circle cx="20" cy="44" r="2.5" fill="#fff"/><circle cx="45" cy="44" r="2.5" fill="#fff"/>'
}

export const stationLogo=(id:string)=>
  badges[id]?`<svg class="stationLogo" viewBox="0 0 64 64" aria-hidden="true">${badges[id]}</svg>`:''
