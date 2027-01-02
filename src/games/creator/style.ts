import cover from '../../../assets/gold-chase.webp'
import {raceSignalStyle} from '../raceSignal.ts'
export const style=`
${raceSignalStyle}
#goldRace{position:fixed;z-index:12;left:50%;transform:translateX(-50%);top:max(88px,env(safe-area-inset-top));pointer-events:auto;background:#14242bee;color:#fff;border-radius:14px;padding:9px 14px;font:600 14px system-ui;width:max-content;max-width:95vw}
#goldRace button{margin-left:10px;background:#c0fa67;color:#132025;border:0;padding:7px;border-radius:8px;cursor:pointer}
#goldCreator{box-sizing:border-box;width:min(1150px,97vw);height:min(720px,94dvh);padding:0;margin:auto;background:#122129;color:#f3f7f7;border:1px solid #506068;border-radius:18px;font:14px system-ui;overflow:hidden}
#goldCreator::backdrop{background:#06151ca3}
#goldCreator[open]{display:flex;flex-direction:column}
#goldCreator *{box-sizing:border-box}
#goldCreator :is(header,.line,nav,.zoom){display:flex;gap:6px;align-items:center;flex-wrap:wrap}
#goldCreator header{padding:12px}
#goldCreator #close svg{width:18px;height:18px}
#goldCreator header strong{font-size:20px;margin-right:auto}
#goldCreator button,#goldCreator select{background:#263e4a;color:white;border:1px solid #42555e;border-radius:9px;padding:9px;font:600 14px system-ui;cursor:pointer;min-width:0}
#goldCreator button:hover,#goldCreator .chosen{border-color:#bafa65}
#goldCreator button:disabled{opacity:.45;cursor:default}
#goldCreator button.on,#goldCreator #make,#goldCreator .team{background:#bafa65;color:#13232a}
#goldCreator.afterRound #make{display:none}
#goldCreator .createNext{padding:12px;border-radius:13px;margin-bottom:14px;background:#283f43}
#goldCreator .createNext button{width:100%;min-height:44px;font-size:15px}
#goldCreator .createNext p{margin:8px 0 0;font-size:13px;color:#deeeed}
#goldCreator #resumeDraft{margin-top:8px}
#goldCreator .layout{flex:1;min-height:0;display:grid;grid-template-columns:1fr 355px}
#goldCreator .plan{position:relative;min-width:0;min-height:0;background:#19292f}
#goldCreator canvas{display:block;width:100%;height:100%;position:absolute;inset:0;touch-action:none;cursor:crosshair}
#goldCreator .zoom{position:absolute;right:10px;bottom:10px}
#goldCreator section{padding:18px;overflow:auto;background:#1a2b33}
#goldCreator .line{justify-content:space-between;margin:12px 0}
#goldCreator p{line-height:1.4;color:#c6dae3}
#goldCreator h2{margin:4px 0 10px}
#goldCreator small{font-size:13px;color:#c6dae3}
#goldCreator .pin{display:flex;width:100%;gap:9px;align-items:center;opacity:1;margin-bottom:6px}
#goldCreator .pin i{font-style:normal;border-radius:50%;padding:3px 8px;color:#132025}
#goldCreator .pin small{margin-left:auto}
#goldCreator .team{flex:1}
#goldCreator #publish{width:100%}
#goldCreator output{padding:7px 14px;color:#e0ffab}
#goldCreator[data-view=list] .layout{display:block;overflow:auto}
#goldCreator[data-view=list] .plan{display:none}
#goldCreator .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(290px,100%),1fr));gap:12px}
#goldCreator .cards button{display:block;text-align:left;padding:18px}
#goldCreator[aria-busy] .layout{pointer-events:none;opacity:.75}
@media(max-width:760px){
 #goldCreator.afterRound .pin{display:none}
 #goldCreator.afterRound .plan{flex-basis:28%}
 #goldCreator .layout{display:flex;flex-direction:column}
 #goldCreator .plan{flex:0 0 35%}
 #goldCreator header strong{display:none}
 #goldCreator header,#goldCreator section{padding:7px}
 #goldCreator header{justify-content:space-between}
 #goldCreator button,#goldCreator select{font-size:12px;padding:6px}
 #goldCreator .line,#goldCreator p{margin:7px 0}
 #goldRace{font-size:12px}
}

#goldCreator .progress,#goldCreator #back,#goldCreator output:empty{display:none}
#goldCreator:not([data-step=""]){
 --lime:#c2fb28;background:#0c162b;
 & :is(.normal,#make,#games){display:none}
 & header{flex-wrap:nowrap}
 & .progress{display:flex;align-items:center;gap:10px;font-weight:850;font-size:clamp(17px,4.4vw,25px)}
 & .progress span{border-radius:50%;background:var(--lime);color:#10182a;width:1.6em;line-height:1.6;text-align:center}
 & #back{display:block;font:27px/1 system-ui;padding:0}
 & header button{flex:none;width:40px;height:40px;background:transparent;border:0}
 & button,& select{min-height:44px;font-size:15px;border-radius:12px;font-weight:700}
 & .plan{background:#314c47}
 & section{background:#111d2f;padding:18px;align-content:center}
 & section button{width:100%}
 & section>button+button{margin-top:8px}
 & .line{flex-wrap:nowrap;margin:10px 0}
 & .line button{flex:1}
 & .primary{background:var(--lime);color:#0e1826;border:0;font-size:18px;font-weight:850;min-height:50px}
 & .markers{display:flex;gap:10px}
 & [data-pin]{background:#114acc;border:2px solid transparent}
 & [data-pin=robbers]{background:#b3420a}
 & [data-pin=gold]{background:#805606}
 & [aria-pressed=true]{border-color:var(--lime)}
 & .markers svg{display:block;margin:0 auto 3px;width:30px;height:30px}
 & label{display:flex;align-items:center;justify-content:space-between;font-size:16px;font-weight:bold;margin-bottom:10px}
 & select{width:47%}
 & p{margin:10px 0;text-align:center;font-weight:650;color:white}
 & h2{text-align:center}
 & .cover{background:center 54%/cover url("${cover}")}
 & .cover{height:100px;border-radius:12px;margin-bottom:12px}
 &:is([data-step=published],[data-step=review]) canvas{cursor:grab}
 @media(max-width:760px) and (orientation:portrait){
   & .plan{flex:1}
   & section{flex:0 1 auto;max-height:55%;padding:14px;border-radius:18px 18px 0 0}
   & .layout{background:#314c47}
 }
 @media(orientation:landscape) and (max-height:540px){
   & .layout{display:grid;grid-template-columns:1fr min(46%,335px)}
   & section{padding:10px}
   & .cover{display:none}
 }
}
body:has(#goldRace) :is(#controlsGuide,#voiceGuide,#fireworkStatus,#fireworkHint){display:none}
#goldCreator[data-step=new]{width:min(490px,94vw);height:fit-content;max-height:94dvh}
#goldCreator[data-step=new] .layout{display:block;flex:auto;overflow:auto;background:#0c162b}
#goldCreator[data-step=new] .plan{display:none}
#goldCreator[data-step=new] section{background:transparent;max-height:none;padding:4px 16px 18px}
#goldCreator .creatorChoices{display:grid;gap:14px}
#goldCreator .creatorChoices .mode{display:flex;align-items:center;gap:12px;text-align:left;background:#1b3049;color:white;border:1px solid #41546d;padding:18px 12px;font-size:clamp(16px,4.3vw,20px);font-weight:800}
#goldCreator .creatorChoices .mode:is(:hover,:focus-visible){border-color:var(--lime);background:#213c59}
#goldCreator .mode svg{flex:none;width:36px;height:36px;color:var(--lime)}
#goldCreator #clear svg{color:#73c7ff}
#goldCreator .mode small{display:block;color:#c9d7e7;font-size:14px;font-weight:500;margin-top:4px}
#goldCreator .mode span:last-child{margin-left:auto;font-size:26px}
#goldCreator .creatorChoices button+button{margin-top:6px}
#goldCreator #undoStop{width:auto}
#goldCreator #driveTrack{width:100%;min-height:44px;margin-bottom:8px}
#goldCreator .line #driveTrack{margin:0}
#goldCreator[data-step=route] section{min-height:min(200px,43vh)}
#goldCreator[data-step=route] .line{margin:0}
#goldCreator[data-step=route] .zoom button{min-width:36px}
`
