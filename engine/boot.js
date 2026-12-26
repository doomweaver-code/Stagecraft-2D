// Engine start-up: load current/title scene first, then queue remaining backgrounds so HTTP isn't flooded.
function loadBgKey(k){if(!BGSRC[k]||BG[k]||BG['__loading_'+k])return;BG['__loading_'+k]=true;
  const im=new Image();im.onload=()=>{bakeBg(k,im,BGPATCH[k],null,{raw:typeof BGALT!=='undefined'&&!!BGALT[k]});
    for(const v in BGVAR)if(BGVAR[v][0]===k)bakeBg(v,BG[k],BGVAR[v][1],BGVAR[v][2])};im.src=BGSRC[k]}
reset();if(typeof S!=='undefined'&&S&&S.scene)loadBgKey(S.scene);
if(typeof envPreloadScene==='function'&&typeof S!=='undefined'&&S&&S.scene)envPreloadScene(S.scene);
setTimeout(()=>{for(const k in BGSRC)loadBgKey(k)},150);
applyRes();addEventListener('resize',()=>{if(RESK==='auto')applyRes()});
document.documentElement.lang=LANG;document.title=GAME.title[LANG]||GAME.title.en;
(function loop(){if(typeof S!=='undefined'&&S&&S.scene&&!BG[S.scene])loadBgKey(S.scene);update();ctx.setTransform(K,0,0,K,0,0);render();if(typeof adbgDraw==='function')adbgDraw();if(typeof dbgDrawMenu==='function')dbgDrawMenu();requestAnimationFrame(loop)})();
