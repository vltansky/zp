export const style=`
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
`
