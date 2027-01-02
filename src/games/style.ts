import {raceSignalStyle} from './raceSignal.ts'
// Loaded with the games, so none of this reaches the start-up page. Colours
// and radii are the tokens of game.css.
export const style=`
#gameDesk{--gold:oklch(.87 .13 83);width:min(760px,95vw);max-height:92dvh;border-radius:16px}
#gameDesk[open]{display:flex;flex-direction:column}
#gameDesk>header{align-items:flex-start;gap:14px;padding:18px 16px 14px 22px;border-bottom:1px solid var(--line)}
#gameDesk header p{margin:4px 0 0;max-width:54ch}
#gameDesk h2{font-size:1.35rem}
#gameDesk .eyebrow{margin:0 0 3px;color:var(--gold);font-size:.78rem;font-weight:600}
#gameDesk .body{overflow:auto;min-height:0;overscroll-behavior:contain;touch-action:pan-y}
#gameDesk .jar{display:grid;grid-template-columns:auto 1fr auto;align-items:center;gap:12px;padding:12px 22px;font-size:.88rem;font-variant-numeric:tabular-nums}
#gameDesk .jar i{height:8px;border-radius:4px;background:oklch(1 0 0/.12);overflow:hidden}
#gameDesk .jar i::before{content:"";display:block;height:100%;width:var(--fill);background:var(--gold);border-radius:4px}
#gameDesk .jar small{white-space:nowrap}
#gameDesk ol{list-style:none;margin:0;padding:0 12px 14px}
#gameDesk li button{width:100%;display:grid;grid-template-columns:34px 1fr auto;gap:12px;justify-content:stretch;align-items:center;text-align:left;padding:9px 10px;border-radius:10px;min-height:54px}
#gameDesk li .no{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;border:1px solid var(--line);font-size:.86rem;font-weight:600;font-variant-numeric:tabular-nums}
#gameDesk li .no svg{width:16px;height:16px}
#gameDesk li b{display:block;font-weight:600}
#gameDesk li small{display:block;line-height:1.35}
#gameDesk li button[aria-disabled=true]{cursor:default;color:var(--muted)}
#gameDesk li button[aria-disabled=true]:hover{background:none}
#gameDesk li .next{background:oklch(.34 .045 81)}
#gameDesk li .next .no{background:var(--accent);border-color:var(--accent);color:var(--bg)}
#gameDesk li .done .no{background:oklch(.34 .07 152);border-color:oklch(.62 .12 152);color:oklch(.92 .08 152)}
#gameDesk .stars{color:var(--gold);letter-spacing:2px;white-space:nowrap}
#gameDesk .stars i{font-style:normal;color:oklch(1 0 0/.24)}
#gameDesk .talk{display:grid;gap:9px;padding:18px 22px 4px}
#gameDesk .talk p{margin:0;color:var(--ink);font-size:1rem;line-height:1.5;max-width:58ch}
#gameDesk .who{color:var(--accent);font-weight:600;font-size:.9rem}
#gameDesk .rules{display:grid;gap:7px;margin:14px 22px;padding:13px 15px;border:1px solid var(--line);border-radius:11px;list-style:none;font-size:.92rem}
#gameDesk .rules li{display:flex;gap:10px;align-items:baseline}
#gameDesk .rules .off{color:var(--muted)}
#gameDesk .rules span:first-child{color:var(--gold)}#gameDesk .rules .off span:first-child{color:oklch(1 0 0/.3)}
#gameDesk .help{margin:0 22px 16px}
#gameDesk .sum{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px;margin:4px 22px 16px;padding:0;border:0}
#gameDesk .routeResult{margin:4px 22px 14px;width:auto;max-width:none}
#gameDesk .routeResult table{margin:0;border-collapse:collapse;color:var(--ink)}
#gameDesk .routeResult :is(td,th){padding:6px 3px;border-bottom:1px solid var(--line)}
#gameDesk .routeResult .faster td:last-child{color:#81ffb6}
#gameDesk .routeResult span{color:var(--gold);font-weight:600}
@media(max-width:460px){#gameDesk .routeResult{margin-inline:12px;font-size:12px}}
#gameDesk .sum div{display:grid;gap:1px}
#gameDesk .sum dt{color:var(--muted);font-size:.78rem}
#gameDesk .sum dd{color:var(--ink);font-size:1.05rem;font-weight:600;font-variant-numeric:tabular-nums}
#gameDesk .big{padding:20px 22px 0;font-size:2.5rem;line-height:1}
#gameDesk .big span{display:inline-block}
#gameDesk .big .on{animation:gameStar .42s cubic-bezier(.2,.8,.3,1.25) backwards;animation-delay:calc(var(--i)*.16s)}
@keyframes gameStar{from{transform:scale(.2) rotate(-40deg);opacity:0}}
#gameDesk footer{display:flex;flex-wrap:wrap;gap:9px;padding:13px 22px 16px;border-top:1px solid var(--line)}
#gameDesk footer button{flex:1 1 140px;padding:0 16px;border-radius:9px;background:oklch(.29 .008 265);font-weight:560}
#gameDesk footer button:hover{filter:brightness(1.2)}
#gameDesk footer .main{background:var(--accent);color:var(--bg)}
#gameHud{position:absolute;top:var(--pad);left:50%;transform:translateX(-50%);width:min(500px,42vw);display:grid;grid-template-columns:auto minmax(0,1fr);gap:5px 16px;padding:9px 10px 10px 16px;background:var(--panel);border:1px solid var(--line);border-radius:16px;box-shadow:0 2px 12px #0005}
#gameHud>:is(.top,.meters){grid-column:2}
#ui #gameHud #goal{grid-area:1/1/3/2;align-self:center;position:static;transform:none;padding:0;border:0;background:none;max-width:none;min-height:0}
#gameHud .top{display:flex;align-items:center;gap:10px}
#gameHud .line{flex:1;min-width:0;font-weight:600;line-height:1.25}
#gameHud .clock{font-size:1.55rem;line-height:1;font-weight:740;font-variant-numeric:tabular-nums}
#gameHud .clock.low,#gameHud .low b{color:oklch(.82 .14 55)}
#gameHud .quit{width:36px;min-height:36px;height:36px;border-radius:8px;flex:none}
#gameHud .endShift{grid-column:2;justify-self:end;min-height:30px;padding:0 10px;border-radius:8px;font-size:.84rem;background:oklch(1 0 0/.1)}
#gameHud .endShift kbd{margin-right:7px}
#gameHud .restart{width:auto;padding-inline:8px;font-size:.8rem;white-space:nowrap}
#gameHud .meters{display:flex;gap:12px}
#gameHud .meters>div{flex:1;min-width:0;display:grid;grid-template-columns:1fr auto;gap:3px 6px;font-size:.74rem;color:var(--muted)}
#gameHud .meters span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#gameHud .meters b{color:var(--ink);font-variant-numeric:tabular-nums;font-weight:600}
#gameHud .meters i{grid-column:1/3;height:5px;border-radius:3px;background:oklch(1 0 0/.14);overflow:hidden}
#gameHud .meters i::before{content:"";display:block;height:100%;background:var(--accent);transform:scaleX(var(--v,0));transform-origin:left}
#gameHud .meters .low i::before{background:oklch(.78 .15 55)}#gameHud .meters .bare i{visibility:hidden}
#gameTip{position:absolute;left:50%;bottom:var(--pad);transform:translateX(-50%);width:max-content;max-width:min(520px,100vw - 280px);margin:0;padding:9px 13px;border-radius:9px;background:var(--panel);color:var(--ink);text-align:center}
.gaming #hint,.operating :is(#place,#radar,#speed,#goal,#action,#pad.touch,#cityChat){display:none!important}
.gaming.operating #toast{bottom:auto;top:calc(var(--pad) + 112px)}
#gameKeys{position:absolute;right:calc(var(--pad) + var(--safeR,0px));bottom:var(--edge,var(--pad));display:grid;gap:9px;grid-template-columns:auto auto;align-items:center}
#gameKeys button{width:64px;height:64px;border-radius:50%;background:var(--glass,var(--panel));border:1px solid #fff5;font-weight:650;touch-action:none}
#gameKeys [data-key=act]{grid-area:1/1/3/2;width:78px;height:78px;border:2px solid oklch(.87 .13 83/.9)}
#gameKeys button:active{color:var(--accent)}
#ui .kiosk{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:calc(var(--pad) + 92px) var(--pad) var(--pad);pointer-events:none}
.kiosk #gameTip{position:static;transform:none;max-width:min(620px,100%)}
.kiosk .guests,.kiosk .counter{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:8px;width:min(860px,100%)}
.kiosk .guests{margin-bottom:auto}
.kiosk button{position:relative;overflow:hidden;border:1px solid var(--line);border-radius:11px;background:var(--panel)}
.kiosk kbd{position:absolute;top:6px;right:7px;color:var(--muted);font-size:.68rem}
.kiosk button>i{position:absolute;left:0;right:0;bottom:0;height:5px;background:var(--accent);transform:scaleX(0);transform-origin:left}
.kiosk .guest{display:grid;justify-content:start;justify-items:start;align-content:start;gap:3px;min-height:84px;padding:9px 11px 13px;text-align:left;font-size:.84rem;line-height:1.25}
.kiosk .guest em{color:var(--muted);font-style:normal;font-size:.76rem}
.kiosk .guest:disabled{visibility:hidden}
.kiosk .guest.can{border-color:var(--accent);background:oklch(.3 .045 81/.94)}
.kiosk .guest.late>i{background:oklch(.72 .17 40)}
.kiosk .order{display:flex;flex-wrap:wrap;gap:4px;margin-top:2px}
.kiosk .order span{padding:1px 7px;border-radius:9px;background:oklch(.87 .13 83);color:#1d1607;font-weight:600;font-size:.78rem}
.kiosk .order .got{background:oklch(1 0 0/.12);color:var(--muted);text-decoration:line-through}
.kiosk .cook{display:grid;gap:1px;min-height:62px;padding:8px 10px 11px}
.kiosk .cook b{font-size:.95rem;font-weight:620}
.kiosk .cook small{font-size:.76rem}
.kiosk .cook[data-state=ready]{border-color:oklch(.87 .13 83);background:oklch(.36 .07 83/.95)}.kiosk .cook[data-state=ready] small{color:oklch(.92 .1 83)}.kiosk .cook[data-state=ready]>i{background:oklch(.87 .13 83)}
.kiosk .cook[data-state=burnt]{border-color:oklch(.7 .18 35);background:oklch(.3 .07 35/.95)}.kiosk .cook[data-state=burnt]>i{background:oklch(.7 .18 35)}
.kiosk .tray{display:flex;gap:6px;min-height:38px;margin:0;padding:4px 8px;list-style:none;align-items:center;background:var(--panel);border-radius:10px;font-size:.84rem;color:var(--muted)}
/* The 3D tray shows that it is empty. The words stay for screen readers. */
.kiosk .tray:not(:has(button)){opacity:0}
.kiosk .tray button{min-height:30px;padding:0 10px;border-radius:15px;color:var(--ink);background:oklch(1 0 0/.1)}
/* Between the map and the menu: how far, how long, what to do. The task's own button hangs under the menu. */
.touchUi #gameHud{left:calc(var(--pad) + var(--safeL,0px) + 98px);right:calc(var(--pad) + var(--safeR,0px) + 60px);top:var(--top);width:auto;max-width:460px;margin:0 0 0 auto;transform:none;padding:2px 0;gap:4px 10px;font-size:.92rem;background:none;border:0;box-shadow:none;text-shadow:0 1px 3px #000,0 0 8px #000a}
.touchUi:is(.racing,.taxi) #gameHud{background:var(--glass);padding:7px 10px 8px}
.touchUi #gameHud .top{display:contents}
.touchUi #gameHud .clock{grid-area:1/2;justify-self:end;align-self:center}
.touchUi #gameHud :is(.line,.meters){grid-column:1/3}
.touchUi #ui #gameHud #goal{grid-area:1/1;justify-self:start}
.touchUi #gameHud .meters{flex-wrap:wrap;gap:2px 12px;color:var(--ink)}
.touchUi:not(.racing,.taxi) #gameHud .meters>div{flex:none;display:flex;gap:4px;color:var(--ink);font-weight:600}
.touchUi:not(.racing,.taxi) #gameHud .meters i{display:none}
.touchUi #gameHud .quit{position:absolute;right:-60px;top:54px;margin:0;border-radius:50%;background:var(--glass);border:1px solid var(--line)}
.touchUi #gameHud .endShift{grid-column:1/3;min-height:44px;padding:0 14px;border-radius:22px;background:var(--glass);border:1px solid var(--line)}
.touchUi #gameHud .restart{top:106px;padding:0;font-size:1.45rem}
/* The card before the start already says it. */
.touchUi.gaming:not(.operating) #gameTip,.touchUi.gaming #ui #place{display:none}
/* The night meet lights the button at the moment to press it, until the first lap. */
.touchUi.tapBrake #pad #FootBrake{background:#ffc64d;border-color:#ffc64d;color:#111;text-shadow:none;opacity:1;transition:none}
.touchUi.operating #gameHud{left:calc(var(--pad) + var(--safeL,0px));background:var(--glass);padding:7px 11px}
/* The crane's load hangs in the middle, so its strip keeps to the left. */
.operating:not(.touchUi,:has(.kiosk)) #gameHud{left:var(--pad);transform:none;width:min(400px,42vw)}
.touchUi.operating:not(:has(.kiosk)) #gameHud{margin:0;max-width:min(400px,50vw)}
@media(max-aspect-ratio:1/1){.touchUi.operating:not(:has(.kiosk)) #gameHud{max-width:none}}
.touchUi #gameDesk footer button,.touchUi #gameDesk :is(.taxiStart,.freeStart){min-height:44px}
.touchUi #gameDesk .close{flex:none;width:44px;height:44px;border-radius:50%;background:oklch(.27 .008 265)}
.touchUi #gameHud .clock{font-size:1.7rem}
.touchUi #gameHud .quit{width:48px;height:48px;min-height:48px}
.touchUi #gameTip{max-width:88vw;bottom:auto;top:calc(var(--pad) + 104px)}
.touchUi #ui .kiosk{padding-bottom:calc(var(--pad) + var(--safeB,0px))}
.touchUi .kiosk .tray button{min-height:40px}
.touchUi.operating:has(.kiosk) #stick{display:none!important}
@media(max-width:560px){
  #gameDesk>header{padding:14px 10px 12px 16px}#gameDesk ol{padding-inline:6px}
  #gameDesk .talk{padding-inline:16px}#gameDesk :is(.rules,.help,.sum,.vote){margin-inline:16px}#gameDesk .jar{padding-inline:16px}#gameDesk footer{padding-inline:16px}#gameDesk .big{padding-inline:16px}
  .kiosk .guest em{display:none}
  .kiosk .guests{grid-auto-columns:minmax(0,1fr)}.kiosk .guest{padding:8px 7px 12px}
  .kiosk .counter{grid-auto-flow:row;grid-template-columns:1fr 1fr}
  #gameHud .meters>div:nth-child(n+4){display:none}
}
@media(max-height:520px){
  #gameDesk>header{align-items:center;padding:8px 10px 8px 18px}#gameDesk .eyebrow{margin:0}#gameDesk .eyebrow~p:not(.eyebrow){font-size:.8rem;line-height:1.3;max-width:none}
  #gameDesk .jar{padding-block:7px}
  #gameHud{padding-block:6px}
  #ui .kiosk{padding-top:calc(var(--pad) + 84px);gap:5px}
  .kiosk .guest{min-height:58px}.kiosk .guest em{display:none}
  .kiosk .cook{min-height:50px;padding-block:5px 9px}
  #gameKeys button{width:56px;height:56px}#gameKeys [data-key=act]{width:68px;height:68px}
}
@media(prefers-reduced-motion:reduce){#gameDesk .big .on{animation:none}}
#gameDesk li button:has(.track){grid-template-columns:46px 1fr auto;min-height:74px}
#gameDesk li .track{width:46px;height:46px;stroke-width:3}
#gameDesk li .next .track{color:#caff59}
#gameDesk li .done .track{color:oklch(.78 .13 152)}
#gameDesk .cup{display:flex;width:calc(100% - 32px);margin:14px auto 0;justify-content:space-between;flex-wrap:wrap;gap:4px 12px;padding:14px 18px 14px 44px;border-radius:10px;color:#102024;background:linear-gradient(110deg,#caff59,#62e8c9);position:relative;overflow:hidden}
#gameDesk .cup.workshop{align-items:center;padding-block:9px;gap:6px}
#gameDesk .workshop b{flex:1 0 120px}
#gameDesk .workshop button{min-height:44px;flex:auto;border-radius:9px;padding:0 10px;background:#ffffff91;color:#102024;font-weight:750}
#gameDesk .workshop .workshopMake{background:#102024;color:white}
#gameDesk .workshop button:hover{outline:2px solid #102024}
#gameDesk .cup::before{content:"";position:absolute;inset:0 auto 0 -8px;width:38px;transform:skew(-15deg);background:repeating-conic-gradient(#102024 0 25%,transparent 0 50%) 0 0/20px 20px}
#gameDesk .rallyStart{padding-left:18px;background:linear-gradient(110deg,#ffc24d,#ffe2a3)}
#gameDesk .rallyStart::before{content:none}
#gameDesk .cup b{font-size:1.14rem;font-style:italic}
#gameDesk .cup span{font-weight:650}
#gameDesk .cup:hover{filter:brightness(1.1)}
.racing #gameHud{--accent:#caff59;background:#101826ed;border-top:3px solid var(--accent);font-variant-numeric:tabular-nums}
.racing #gameHud .meters>div:first-child b{color:var(--accent)}
.racing #gameHud .line{font-size:1.1em}
.racing #gameTip{display:none}
${raceSignalStyle}
@media(max-width:600px){.racing #gameHud .meters>div{display:flex;flex-direction:column;gap:0}.racing #gameHud .meters i{display:none}}

.taxi #gameHud{--accent:#ffc640;border-top:3px solid var(--accent)}
.taxi #gameHud .line{color:var(--accent)}
.taxi #gameHud .meters>div{display:flex;flex-wrap:wrap;justify-content:space-between}
.taxi #gameHud .meters i{width:100%}
.taxi:not(.touchUi) #gameTip{bottom:calc(var(--pad) + 52px)}
#gameDesk .cabList{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:10px 16px 0}
#gameDesk .cabList button{display:flex;justify-content:space-between;gap:6px;flex-wrap:wrap;background:#ffc640;color:#201807;border-radius:10px;padding:11px 14px}
#gameDesk .cabList .turboStart{background:#52efdd;color:#002e2d}
#gameDesk .turboStart:hover{background:#86fff2}
#gameDesk .turboStart b{font-style:italic}
#gameDesk .turboStart b:before{content:'»';font-size:1.45rem;line-height:.6;margin-right:8px}
.turbo #gameHud{--accent:#52efdd}
.turbo #gameHud .clock:not(.low){color:var(--accent)}
.turbo #gameHud .line{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media(max-width:660px){#gameDesk .cabList button{flex-direction:column;padding:10px 4px}#gameDesk .cabList b:before{display:none}}
#gameDesk .freeStart{margin-block:10px 0;padding-left:18px;background:#ffc640;color:#201807}
#gameDesk .freeStart::before{display:none}
#gameDesk .taxiStart:hover{background:#ffda71}
#gameDesk .taxiStart b{display:flex;align-items:center;gap:14px}
#gameDesk .taxiStart b:before{content:'';width:38px;height:16px;background:repeating-conic-gradient(#201807 0 25%,transparent 0 50%) 0 0/16px 16px}
#gameDesk .cabList span{font-size:.84rem}
#gameDesk .lapStart{display:flex;justify-content:flex-start;width:calc(100% - 32px);margin:14px auto 0;text-align:left;background:#123740;border:1px solid #54e4ee69;border-radius:10px;padding:10px 14px;gap:14px}
#gameDesk .lapStart:hover{background:#1a4851}
#gameDesk .lapStart span{flex:1}
#gameDesk .lapStart small{display:block;color:#b9d6dc}
#gameDesk .lapStart svg{width:38px;height:38px;color:#66f5fa;stroke-width:3}
#gameDesk .meetStart{background:#3a2412;border-color:#ffb25c69;margin-top:10px}
#gameDesk .meetStart:hover{background:#4b3019}
#gameDesk .meetStart small{color:#e6cbb0}
#gameDesk .meetStart svg{color:#ffb25c}
#gameDesk .track path{fill:none;stroke:currentColor}
.trial #gameHud{--accent:#66f5fa}
.trial #gameHud .restart{width:auto;padding-inline:6px;font-size:.85em;color:var(--accent)}
.trial #gameHud .meters>div:nth-child(2):not(.low) b{color:#81ffb6}
.trial #gameHud .meters>div{display:flex;flex-direction:column;gap:0}
.trial #gameHud .meters i{display:none}
.meet #gameHud{--accent:#ffb25c;background:#15120eed!important}
.meet :is(#fireworkHint,#fireworkStatus),.touchUi.meet #photoHud{display:none!important}
.trial.meet #gameHud .meters>div:first-child i{display:block;width:100%}
/* The meet starts without a card, so its tip stays. It keeps clear of the buttons under the menu. */
.touchUi.meet #gameHud{padding:7px 10px 8px}
.touchUi.gaming.trial.meet #gameTip{display:block;max-width:calc(100vw - 150px)}
.trial #gameHud .meters b{font-size:1rem}
.touchUi.trial #gameHud .restart{font-size:1.45rem;width:48px}
@media(max-width:540px){.trial #gameHud .meters b{font-size:.8rem}.trial #gameHud .line{font-size:.9rem}.trial #gameHud .top{gap:4px}}
#gameDesk .vote{display:flex;align-items:center;gap:10px;min-height:48px;margin-inline:22px}
#gameDesk .vote span{flex:1}
#gameDesk .vote button{min-width:56px;min-height:48px;font-size:1.3rem}
`
