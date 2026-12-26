// Engine: deduction. Inactive unless the game defines GAME.ded (and a murder case, GAME.case).
// The suspects board (B) sums up what the detective knows about each suspect; the accusation (J, or the action "accuse") names
// the killer, the means and the room. A fully right accusation wins; otherwise the player burns one of a limited number of tries.
// When the tries run out the game ends: the wrong person is blamed ('wrong') or the right one walks free for lack of proof ('escape').
//
// GAME.ded = {tries:2, body:1, proof:0, win:'', wrong:'', escape:''}
//   tries: accusations allowed; body: the body must have been found first; proof: a right guess also needs the weapon and the killer's motive clue found; win/wrong/escape: end texts (blank = defaults;
//   {killer} {victim} {room} {means} {motive} and {accused} work in them).
// State in S.ded = {left, wrong}, saved with the game. The end screen text is S.endText. Flags ded_win / ded_wrong / ded_escape are set.

const DEDP={x:70,y:40,w:820,h:510},DED={s:'',w:'',r:''};
const DED_END={win:'CASE CLOSED\n{killer} did it, with the {means}, in the {room}.\nThe truth comes out at last.',
  wrong:'WRONG MAN\n{accused} was innocent.\n{killer} walks free.',escape:'NOT ENOUGH\nYou named {killer}, but could not prove it.\nThe murderer walks free.'};
const dedActive=()=>!!(GAME.ded&&S.case&&S.ded);
function dedInit(){S.ded=GAME.ded?{left:Math.max(1,+GAME.ded.tries||2),wrong:0}:null;DED.s=DED.w=DED.r=''}
function dedLoad(d){S.ded=GAME.ded?(d?JSON.parse(JSON.stringify(d)):{left:Math.max(1,+GAME.ded.tries||2),wrong:0}):null}
// Condition: 'w' = at least n wrong accusations so far, 'b' = the body has been found.
function dedIs(t,n){if(!S.ded)return false;if(t==='w')return S.ded.wrong>=(+n||1);
  if(t==='b')return!!S.case&&Object.keys(S.case.found).some(x=>x==='body'||x.slice(0,5)==='body_');return false}
const dedSus=()=>S.case?Object.keys(S.case.al).filter(k=>!caseDead(k)).slice(0,7):[];
const dedRooms=()=>[...new Set((GAME.case.rooms||[]).map(r=>r.s))].slice(0,7);

function dedOpen(){if(!dedActive()||S.mode!=='play'||S.input)return false;
  if(GAME.ded.body!==0&&!dedIs('b')){me('I should find the body first.');return true}
  UI.menu='acc';DED.s=DED.w=DED.r='';sfx('select');return true}
function dedBoard(){if(!dedActive()||S.mode!=='play'||S.input)return false;UI.menu='board';sfx('select');return true}

function dedPrepCount(){
  const c=S.case;if(!c||!c.found)return 0;
  return ['prep_disarm_guns','prep_disable_car','prep_padlock_boat','prep_guard_sterling','prep_guard_finch'].filter(k=>c.found[k]).length;
}

function dedSleuthSummary(kind){
  const c=S.case;if(!c)return'';
  const foundKeys=Object.keys(c.found||{});
  const cluesCnt=foundKeys.filter(x=>x!=='body'&&x.indexOf('presumed_')<0&&x.indexOf('prep_')<0).length;
  const alibisCnt=Object.keys(c.heard||{}).length;
  const secCnt=(S.rel&&S.rel.out?Object.keys(S.rel.out).length:0);
  const shuttles=c.shuttle||{};
  const eavesCnt=Object.keys(shuttles).filter(x=>x.indexOf('eavesdrop_')===0).length;
  const specCnt=Object.keys(shuttles).filter(x=>x.indexOf('spec_')===0).length;
  const shuttleDone=Object.keys(shuttles).filter(x=>x.slice(-5)==='_done').length;
  const prepCnt=dedPrepCount();
  let score=(kind==='win'?40:10)+cluesCnt*5+alibisCnt*2+secCnt*6+eavesCnt*6+specCnt*8+shuttleDone*8+prepCnt*5;
  score=Math.min(100,score);
  const rank=score>=90?'SUPER SLEUTH (Scotland Yard Chief)'
    :score>=70?'SHARP INSPECTOR (First-Class Detective)'
    :score>=45?'PRIVATE INQUIRER (Seasoned Amateur)'
    :'ROOKIE CONSTABLE (Novice Sleuth)';
  const hints=[];
  if(eavesCnt<2)hints.push('Tip: Listen at doors when two suspects share a room to catch secret affairs.');
  if(specCnt<1)hints.push('Tip: Show physical items to household specialists (Fitzroy, Mercer, Clara) for forensic proof.');
  if(shuttleDone<1)hints.push('Tip: Use [Lie — Present Proof] to pit two accomplices against each other in the Blame Shuttle.');
  if(prepCnt<1)hints.push('Tip: Prepare arrest countermeasures (vault guns, motorcar, rowboat, or deputize Sterling/Finch).');
  if(!hints.length)hints.push('Masterwork! You uncovered Ashworth\'s deepest conspiracies, forensics, and keyhole secrets.');
  return '\n\n— DETECTIVE DOSSIER DEBRIEF ('+score+'/100) —\n'
    +'Rank: '+rank+'\n'
    +'Clues: '+cluesCnt+'  ·  Alibis: '+alibisCnt+'  ·  Secrets: '+secCnt+'  ·  Eavesdrops: '+eavesCnt+'  ·  Forensics: '+specCnt+'  ·  Countermeasures: '+prepCnt+'\n'
    +hints[0];
}

function dedEnd(kind){const G=GAME.ded,c=S.case;S.f['ded_'+kind]=1;UI.menu=null;S.speech=[];S.dialog=null;
  let base=(G[kind]||DED_END[kind]).split('{accused}').join(agName(DED.s||c.k));
  if(kind==='win'&&c&&c.found){
    const kName=agName(c.k);
    const foils=[];
    if(c.found.prep_disarm_guns)foils.push(kName+' lunged for a revolver, but the swapped blank cartridge clicked harmlessly!');
    if(c.found.prep_disable_car)foils.push('With the Daimler rotor arm removed, the stable escape was cut off.');
    if(c.found.prep_padlock_boat)foils.push('The padlocked lake skiff blocked any flight across Blackwood Mere.');
    if(c.found.prep_guard_sterling||c.found.prep_guard_finch)foils.push('Your deputized watchman barred the doors and clapped the culprit in irons.');
    if(foils.length)base+='\n\nARREST FINALE: '+foils.join(' ');
    else base+='\n\nARREST FINALE: Cornered in the drawing room, '+kName+' nearly bolted before being subdued.';
  }
  S.endText=base+dedSleuthSummary(kind);S.mode='end';sfx(kind==='win'?'select':'die')}
function dedAccuse(){const c=S.case,D=S.ded;if(!dedActive()||!DED.s||!DED.w||!DED.r)return;
  const k=DED.s,okK=k===c.k;UI.menu=null;if(typeof pcPlay==='function')pcPlay('player','accuse');
  if(okK&&DED.w===c.w&&DED.r===c.s&&dedProof()){
    const M=S.sim,a=M&&M.ag&&M.ag[k];
    if(a){
      const hasCuffed=typeof CHARS!=='undefined'&&CHARS[k]&&CHARS[k].anim&&CHARS[k].anim.st&&CHARS[k].anim.st.surrender_cuffed;
      a.actAnim=hasCuffed?'surrender_cuffed':'idle_frightened';
      a.emo='frightened';
    }
    const prepCnt=dedPrepCount();
    const arrestLines=[
      ['player',tr('It was you, {n} — in the {r} with the {w}!').replace('{n}',agName(k)).replace('{r}',tr(GAME.case.sn[c.s]||c.s)).replace('{w}',tr((caseMe(c.w)||{}).n||c.w)),'threatened']
    ];
    if(c.found&&c.found.prep_disarm_guns){
      arrestLines.push([k,tr('Stay back, curse you — I have a loaded pistol right here!'),'threatened']);
      arrestLines.push(['player',tr('Go ahead and pull the trigger, {n}. I swapped those cartridges for blanks an hour ago.').replace('{n}',agName(k)),'positive']);
      arrestLines.push([k,tr('What?! Empty blanks... God help me, it is over.'),'frightened']);
    }else if(prepCnt>0){
      arrestLines.push([k,tr('You will never take me alive — the motorcar and the lake skiff are still open!'),'threatened']);
      arrestLines.push(['player',tr('Every exit is sabotaged and guarded, {n}. Put your hands out for the cuffs.').replace('{n}',agName(k)),'positive']);
      arrestLines.push([k,tr('Trapped at every turn... Take me away, then.'),'sad']);
    }else{
      arrestLines.push([k,tr('Curse your sharp eyes, detective! I would have slipped away if you had hesitated a moment longer.'),'frightened']);
    }
    says(arrestLines,()=>dedEnd('win'));
    return;
  }
  D.left--;if(!okK)D.wrong++;
  if(D.left<=0){dedEnd(okK?'escape':'wrong');return}
  const n=D.left,more=tr(n===1?'One accusation left.':'{n} accusations left.').split('{n}').join(n);
  if(okK)says([[k,tr('Nonsense. You have no proof of that.'),'lying'],['player',tr('Something does not fit. I need better evidence.')+' '+more,'threatened']]);
  else{if(typeof detBump==='function')detBump(k,-2);
    says([[k,tr('How dare you! I demand an apology!'),'threatened'],['player',tr('I was wrong about {n}. I must be more careful.').split('{n}').join(agName(k))+' '+more,'sad']])}}

// With GAME.ded.proof the detective must have found the weapon and the killer's motive clue, or a right guess still fails.
function dedProof(){const c=S.case,G=GAME.ded;if(!G.proof)return true;
  const hasWeapon=!!(c.found['take_'+c.w]||c.found[c.w]||c.found['missing_rack_'+c.w]);
  const hasMotive=!!(c.found[c.m]||relIs('s',c.k)||dedPrepCount()>=2);
  return hasWeapon&&hasMotive}

// ---------- suspects board (B) and accusation (J) ----------
function dedMotive(k){const c=S.case,id=k===c.k?c.m:c.her[k];if(!id)return'';
  if(String(id).slice(0,4)==='rel:')return relIs('s',k)?relMotiveName(id):'';
  const m=caseMo(id);return m&&c.found[id]?tr(m.n):''}
function drawDedBoard(){const P=DEDP,c=S.case;panel(P,tr('SUSPECTS'));if(!c)return;
  [['SUSPECT',30],['ALIBI',200],['MOTIVE',470],['SECRET',680]].forEach(([t,x])=>txt(tr(t),P.x+x,P.y+76,11,'#9a82b8','left'));
  Object.keys(c.al).slice(0,8).forEach((k,i)=>{const y=P.y+104+i*34,a=c.al[k],dead=caseDeadKnown(k);
    txt(agName(k),P.x+30,y,14,(SPK[k]||{}).c||'#ddd','left');
    if(dead){txt('✝ '+tr('dead'),P.x+200,y,11,'#f87171','left');return}
    const heard=c.heard[k];txt(heard?tr(GAME.case.sn[a.s]||a.s)+(a.w.length?' · '+a.w.map(agName).join(', '):' · '+tr('alone')):'?',P.x+200,y,11,heard?'#cfc4e4':'#6a5a88','left');
    const mo=dedMotive(k);txt(mo||'?',P.x+470,y,11,mo?'#ffd89a':'#6a5a88','left');
    const sec=relIs('s',k);txt(sec?'✔':'–',P.x+680,y,12,sec?'#7fd8cc':'#6a5a88','left')});
  const wf=!!(c.found['take_'+c.w]||c.found[c.w]||c.found['missing_rack_'+c.w]),bf=dedIs('b'),pc=dedPrepCount();
  txt(tr('Body')+': '+(bf?tr('found'):'?')+'   ·   '+tr('Weapon')+': '+(wf?tr((caseMe(c.w)||{}).n||''):'?')+'   ·   '+tr('Countermeasures')+': '+pc+'/5   ·   '+tr('Accusations left')+': '+S.ded.left,P.x+30,P.y+P.h-84,11,'#9a82b8','left');
  for(const b of dedBoardBtns())btn(b);txt(tr('B = suspects  ·  J = accuse  ·  Esc = close'),P.x+P.w/2,P.y+P.h-58,9,'#6a5a88')}
function dedBoardBtns(){const P=DEDP;return[{x:P.x+P.w/2-170,y:P.y+P.h-48,w:160,h:34,t:tr('BACK'),act:()=>{UI.menu=null;sfx('select')}},
  {x:P.x+P.w/2+10,y:P.y+P.h-48,w:160,h:34,t:tr('ACCUSE'),on:true,act:()=>{UI.menu=null;dedOpen()}}]}
function dedAccBtns(){const P=DEDP,B=[],c=S.case,col=(i,L,key,lab)=>L.forEach((v,j)=>B.push({x:P.x+30+i*260,y:P.y+100+j*40,w:240,h:34,t:lab(v),on:DED[key]===v,act:()=>{DED[key]=DED[key]===v?'':v;sfx('select')}}));
  col(0,dedSus(),'s',agName);col(1,(GAME.case.me||[]).slice(0,7).map(m=>m.id),'w',id=>tr((caseMe(id)||{}).n||id));col(2,dedRooms(),'r',s=>tr(GAME.case.sn[s]||s));
  B.push({x:P.x+P.w/2-170,y:P.y+P.h-48,w:160,h:34,t:tr('BACK'),act:()=>{UI.menu=null;sfx('select')}},
    {x:P.x+P.w/2+10,y:P.y+P.h-48,w:160,h:34,t:tr('ACCUSE'),dis:!(DED.s&&DED.w&&DED.r),act:dedAccuse});return B}
function drawDedAcc(){const P=DEDP;panel(P,tr('ACCUSE'));
  [['WHO DID IT?',0],['WITH WHAT?',1],['WHERE?',2]].forEach(([t,i])=>txt(tr(t),P.x+30+i*260,P.y+80,11,'#9a82b8','left'));
  dedAccBtns().forEach(btn);txt(tr('Accusations left')+': '+S.ded.left+'  ·  '+tr('Esc = close'),P.x+P.w/2,P.y+P.h-58,9,'#6a5a88')}
function dedClick(x,y){const L=UI.menu==='acc'?dedAccBtns():dedBoardBtns();
  for(const b of L)if(!b.dis&&inside(b,x,y)){b.act();return true}
  if(!inside(DEDP,x,y))UI.menu=null;return true}
function dedKey(e){if(!GAME.ded)return false;const open=UI.menu==='board'||UI.menu==='acc';
  if(open&&e.key==='Escape'){UI.menu=null;sfx('select');return true}
  if(e.code==='KeyB'&&(!UI.menu||open)&&S.mode==='play'&&!S.input){if(open){UI.menu=null;sfx('select')}else dedBoard();return true}
  if(e.code==='KeyJ'&&(!UI.menu||open)&&S.mode==='play'&&!S.input){if(open){UI.menu=null;sfx('select')}else dedOpen();return true}
  return false}
