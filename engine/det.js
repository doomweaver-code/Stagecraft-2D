// Engine: detective profile. Inactive unless the game defines GAME.det.
// The player picks a detective (gender, traits, perks). Every NPC has an attitude toward a male and a female detective
// plus traits they like/dislike; together with perks this gives a rapport that decides how freely they talk.
// detRapport() is pure (no engine state) so the editor can show the detective × NPC matrix with the same code.
//
// GAME.det = {list:[{k,n,g:'m'|'f',tr:[traits],pk:[{n,fx}]}], npc:{key:{m:attitude,f:attitude,like:[traits],dis:[traits]}}}
// Perk effects (fx): charm (+1 rapport with everyone), authority (unwilling witnesses still give their alibi),
//   eye (clue glints visible across the room), medic (the body reveals the means), psych (lies are marked in the notebook).

// ---------- rules (pure) ----------
const DET_ATT={neutral:0,friendly:1,attracted:1,seductive:0,dismissive:-1,appalled:-2};
const DET_FX={charm:'charming',authority:'authority',eye:'keen eye',medic:'medical training',psych:'reads people'};
const detOf=(D,k)=>(D.list||[]).find(d=>d.k===k)||(D.list||[])[0]||null;
const detHas=(d,fx)=>!!d&&(d.pk||[]).some(p=>p.fx===fx);
const detNorm=s=>String(s||'').toLowerCase().trim();
// How many of the names in list the detective has as a trait or perk.
function detMatch(d,list){const t=new Set([...(d.tr||[]),...(d.pk||[]).map(p=>p.n)].map(detNorm));return(list||[]).filter(x=>t.has(detNorm(x))).length}
function detAttitude(D,dk,nk){const d=detOf(D,dk),o=(D.npc||{})[nk];return d&&o&&o[d.g]||'neutral'}
function detRapport(D,dk,nk){const d=detOf(D,dk),o=(D.npc||{})[nk]||{};if(!d)return 0;
  return(DET_ATT[o[d.g]]||0)+detMatch(d,o.like)-detMatch(d,o.dis)+(detHas(d,'charm')?1:0)}

// ---------- runtime ----------
const detCur=()=>S&&S.det&&GAME.det?detOf(GAME.det,S.det.k):null;
const detFx=fx=>detHas(detCur(),fx);
const detAtt=k=>S.det&&GAME.det?detAttitude(GAME.det,S.det.k,k):'neutral';
const detRap=k=>S.det&&GAME.det?detRapport(GAME.det,S.det.k,k)+(S.det.rap[k]||0):0;
function detBump(k,n){if(S.det)S.det.rap[k]=(S.det.rap[k]||0)+(+n||0)}
// Conditions: t = 'g' gender, 't' trait/perk name, 'd' detective key, 'a' attitude of NPC v is x, 'r' rapport of NPC v >= x.
function detIs(t,v,x){const d=detCur();if(!d)return false;
  return t==='g'?d.g===v:t==='t'?detMatch(d,[v])>0:t==='d'?d.k===v:t==='a'?detAtt(v)===x:t==='r'?detRap(v)>=(+x||0):false}
// Text tokens: {detective} {sir} {he} {him} {his} (capitalised token → capitalised word).
const DET_TOK={en:{m:{sir:'sir',he:'he',him:'him',his:'his'},f:{sir:'madam',he:'she',him:'her',his:'her'}},
  sv:{m:{sir:'herrn',he:'han',him:'honom',his:'hans'},f:{sir:'frun',he:'hon',him:'henne',his:'hennes'}}};
function detTok(s){const d=detCur();if(!d||typeof s!=='string'||s.indexOf('{')<0)return s;
  return s.replace(/\{(detective|sir|he|him|his)\}/gi,(m,t)=>{const lo=t.toLowerCase(),w=lo==='detective'?d.n:((DET_TOK[LANG]||DET_TOK.en)[d.g==='f'?'f':'m'])[lo];
    return t[0]!==lo[0]?w.charAt(0).toUpperCase()+w.slice(1):w})}

function detStart(k){S.det={k,rap:{}};if(GAME.onDet)GAME.onDet(k)}
function detLoad(d){if(!GAME.det)return;S.det=d?JSON.parse(JSON.stringify(d)):null;if(S.det&&GAME.onDet)GAME.onDet(S.det.k)}
// Called from GAME.start before the case is drawn: shows the detective menu when there is a choice.
const DETPICK={cb:null};
function detBegin(cb){const D=GAME.det;if(!D||!(D.list||[]).length){cb&&cb();return}
  if(D.list.length===1){detStart(D.list[0].k);cb&&cb();return}
  DETPICK.cb=cb;UI.menu='det'}
function detPicked(i){const d=GAME.det.list[i];if(!d)return;UI.menu=null;sfx('select');detStart(d.k);const cb=DETPICK.cb;DETPICK.cb=null;cb&&cb()}

// ---------- questioning (called by caseTalk) ----------
const DET_REFUSE={appalled:'I will not be questioned by the likes of you.',dismissive:'Run along. I have nothing to say to you.'};
function detPickOf(seed,list){return list.length?list[caseRng(seed)()*list.length|0]:null}
// A seductive murderer lies: claims to have been with an innocent, whose own alibi will not match.
function detLie(k){const c=S.case;if(!c.lie)c.lie={};if(c.lie[k]===undefined){const w=detPickOf(c.seed+'|lie|'+k,Object.keys(c.al).filter(x=>x!==k&&x!==c.v));c.lie[k]=w||''}return c.lie[k]}
function detLieText(k){const c=S.case,a=c&&c.al[k],w=c&&c.lie&&c.lie[k];if(!a||!w)return caseAlibi(k);
  return tr('I was in the {s} with {w} the whole time.').replace('{s}',tr(GAME.case.sn[a.s]||a.s)).replace('{w}',agName(w))}
// Returns true when the NPC refuses to speak with the detective.
function detRefused(k){const c=S.case;if(!S.det||!GAME.det||!c)return false;
  const att=detAtt(k),r=detRap(k);
  if(r<0&&!detFx('authority')){say(k,tr(DET_REFUSE[att]||'I have nothing to say to you.'),null,'threatened');return true}
  return false}
function detAlibiLines(k){const c=S.case;if(!c)return[];
  const att=S.det&&GAME.det?detAtt(k):'neutral',r=S.det&&GAME.det?detRap(k):0,L=[];
  if(r<0)L.push([k,tr('Very well, if I must.'),'threatened']);
  if(att==='seductive')L.push([k,tr('Must we talk of such grim things, {sir}? Come and sit with me somewhere quieter.'),'happy']);
  const lie=S.det&&GAME.det&&att==='seductive'&&c.k===k&&detLie(k);
  if(lie&&c.mentioned)c.mentioned[lie]=1;
  if(!lie&&c.al[k]&&c.al[k].w&&c.mentioned)for(const w of c.al[k].w)c.mentioned[w]=1;
  const alEmo=lie||c.k===k?'lying':r<0?'threatened':r>=1||att==='friendly'?'positive':'unaffected';
  L.push([k,lie?detLieText(k):caseAlibi(k),alEmo]);
  const curSt=typeof npcRoomStatus==='function'?npcRoomStatus(k,S.scene):'social';
  if((curSt==='out_of_norm'||curSt==='forbidden')&&(!c.al[k]||c.al[k].s!==S.scene)){
    const curPl=tr(GAME.case.sn[S.scene]||S.scene);
    L.push([k,tr('And if you wonder why I am standing here in the {s} right now, {sir}, I only stepped in for a moment to steady my nerves.').replace('{s}',curPl),c.k===k?'lying':'frightened']);
  }
  if(!c.heard[k]){c.heard[k]=1;if(S.sim)wlog(k,S.scene,'alibi',lie?'lie':'',true)}
  return L}
function detGossipLines(k){const c=S.case;if(!c)return[];
  const att=S.det&&GAME.det?detAtt(k):'neutral',L=[];
  if(att==='attracted'){const t=detPickOf(c.seed+'|tip|'+k,[c.k,...Object.keys(c.her)].filter(x=>x!==k&&x!==c.v));
    if(t){if(c.mentioned)c.mentioned[t]=1;const tip=tr('Between you and me, {sir}: {n} had every reason to want {victim} dead.').replace('{n}',agName(t));L.push([k,tip,'happy']);caseLog('tip_'+k,k,tip)}}
  const seen=S.sim&&S.sim.npcSeen&&S.sim.npcSeen[k]||{};
  for(const o of Object.keys(seen)){
    if(o===k||caseDead(o))continue;
    const sn=seen[o];
    if(sn&&sn.scene&&(sn.status==='forbidden'||sn.status==='out_of_norm')){
      if(c.mentioned)c.mentioned[o]=1;
      const sName=tr(GAME.case.sn[sn.scene]||sn.scene);
      const oonTip=tr('Incidentally, {sir}, I saw {n} lurking in the {s} earlier — completely out of place for them at this hour!').replace('{n}',agName(o)).replace('{s}',sName);
      L.push([k,oonTip,'threatened']);
      caseLog('oon_tip_'+k+'_'+o,k,oonTip);
      break;
    }
  }
  if(typeof relLines==='function')L.push(...relLines(k));
  const last=caseKills().filter(m=>m.found).pop();
  if(last&&k!==last.k){if(c.mentioned)c.mentioned[last.k]=1;L.push([k,tr('Now {n} is dead too. The murderer is still among us!').split('{n}').join(agName(last.k)),'frightened'])}
  if(!L.length)L.push([k,tr('Everyone under this roof is hiding something tonight, {sir}. Keep your eyes open.'),c.k===k?'lying':'unaffected']);
  return L}
// Returns true when it handled the conversation (refusal, flirting, tips, lies).
function detTalk(k){const c=S.case;if(!S.det||!GAME.det||!c)return false;
  if(detRefused(k))return true;
  const L=[...detAlibiLines(k),...detGossipLines(k)];
  says(L);
  return true}

// ---------- suspect stress & detective pressure ----------
function detStress(k){
  const c=S.case;if(!c)return 0;
  if(!c.stress)c.stress={};
  const kills=typeof caseKills==='function'?caseKills().length:0;
  const base=(c.stress[k]||0)+kills+(c.found&&c.found.body?1:0)+(typeof relIs==='function'&&relIs('s',k)?2:0);
  return Math.min(5,base);
}
function detAddStress(k,n){
  const c=S.case;if(!c)return 0;
  if(!c.stress)c.stress={};
  c.stress[k]=(c.stress[k]||0)+(n||1);
  return detStress(k);
}

const DET_PRESSURE_LINES={
  alistair:{
    nora:[
      ['alistair','You stand in my library with that little notebook, Miss Hart, dissecting my household as though we were specimens on a slab.','threatened'],
      ['alistair','I am Lord Blackwood of Ashworth — yet every time you look up from your notes, I feel the noose tightening around this estate\'s neck.','threatened']
    ],
    tom:[
      ['alistair','You have a heavy tread on my carpets, Inspector Reid. You remind me of a provost-marshal waiting for a confession.','threatened'],
      ['alistair','Do not mistake my hospitality for weakness. This is still my house, however many questions you bark!','unaffected']
    ]
  },
  sterling:{
    nora:[
      ['sterling','By Jove, Miss Hart, I have faced Boer riflemen who made me sweat less than your quiet questions!','frightened'],
      ['sterling','You never raise your voice, yet you make an old soldier feel as though his tunic buttons are undone on parade.','sad']
    ],
    tom:[
      ['sterling','Inspector Reid, man to man — you know what duty costs! Stop hounding me like a subaltern on a court-martial!','threatened'],
      ['sterling','Every time you walk into the room with that calm stare of yours, my pulse hammers in my ears.','frightened']
    ]
  },
  beatrice:{
    nora:[
      ['beatrice','In my youth, young women did not cross-examine peeresses of the realm with quite such clinical satisfaction, Miss Hart.','threatened'],
      ['beatrice','Your eyes miss nothing — not even the tremor in an old woman\'s fingers. It is thoroughly exhausting.','sad']
    ],
    tom:[
      ['beatrice','You play the patient country inspector very well, Mr. Reid, but I know a bulldog when it has locked its jaws on my family.','threatened'],
      ['beatrice','Leave an old woman a shred of dignity before you tear down the curtains of this house!','sad']
    ]
  },
  evelyn:{
    nora:[
      ['evelyn','Don\'t look at me with those cool, steady eyes, Miss Hart — you see right past the rouge and the silk dress, don\'t you?','sad'],
      ['evelyn','A girl learns to smile for men in the stalls, but you know every lie before it leaves my lips, and it terrifies me.','frightened']
    ],
    tom:[
      ['evelyn','Inspector Reid, if you keep pacing the hall outside my door, I shall go stark raving mad before midnight!','frightened'],
      ['evelyn','You speak gently enough, {sir}, yet I feel as though every breath I take is being weighed for the hangman.','sad']
    ]
  },
  clara:{
    nora:[
      ['clara','I thought I was the sharpest observer in this house until you walked through the front doors, Miss Hart.','positive'],
      ['clara','Honestly, having you check my alibi and my darkroom trays has my nerves wound tighter than a camera shutter!','frightened']
    ],
    tom:[
      ['clara','I usually interview the police, Inspector Reid — being on the receiving end of your methodical questioning is making my palms sweat.','frightened'],
      ['clara','Every time you clear your throat, I feel as if I\'m the one in the dock!','threatened']
    ]
  },
  algernon:{
    nora:[
      ['algernon','Miss Hart! Please, put that notebook away for one moment — the scratching of your pencil goes right through my temples!','frightened'],
      ['algernon','I feel like a rare scarab under your magnifying glass, waiting for the pin to come down!','frightened']
    ],
    tom:[
      ['algernon','Inspector Reid, you loom over a fellow so! My physician warned me against acute nervous agitation!','frightened'],
      ['algernon','Between the killer in the wainscoting and your relentless questions, my heart is fluttering like a trapped moth!','sad']
    ]
  },
  mercer:{
    nora:[
      ['mercer','I am an officer of the courts, Miss Hart, yet your clinical cross-examination leaves me scarcely able to draw breath!','threatened'],
      ['mercer','You audit human alibis the way Lord Alistair audits a balance sheet — without a drop of mercy.','frightened']
    ],
    tom:[
      ['mercer','Inspector Reid, I must protest! Your constant presence outside the study door is reducing my nerves to shreds!','threatened'],
      ['mercer','You wait for a man to trip over his own tongue. I can feel the sweat cold beneath my collar!','lying']
    ]
  },
  henry:{
    nora:[
      ['henry','Look here, Miss Hart, stop watching my hands shake! Anyone would drink a third brandy with you prowling the corridors!','threatened'],
      ['henry','You don\'t miss a single creak on the bedroom stairs, do you? A chap can\'t even have a private word with a lady without landing in your notebook!','frightened']
    ],
    tom:[
      ['henry','Confound it, Reid, stop following me from the Billiard Room to the Parlor like my shadow!','threatened'],
      ['henry','I\'m the Viscount Ashworth, not a Soho pickpocket! Though God knows, under your stare I feel half-hanged already!','frightened']
    ]
  },
  pendelton:{
    nora:[
      ['pendelton','I endeavour to assist you in every particular, Miss Hart, though I confess your scrutiny of the service stairs tries my composure sorely.','sad'],
      ['pendelton','A butler is trained never to perspire, madam, yet tonight my hands tremble on the silver salver whenever you enter the hall.','frightened']
    ],
    tom:[
      ['pendelton','You have a fair way with the staff, Inspector Reid, and I am grateful for it — yet the weight of your badge in this house is crushing.','sad'],
      ['pendelton','Every bell that rings on the servants\' board sounds like a summons to the gallows tonight.','frightened']
    ]
  },
  elisabeth:{
    nora:[
      ['elisabeth','Oh, Miss Hart, I\'m so glad you\'re a lady — I couldn\'t bear to speak of Viscount Henry to a harsh magistrate, yet your questions make my knees go weak!','frightened'],
      ['elisabeth','Every time you ask me what time I was on the landing, I\'m terrified I\'ll say the wrong thing and be clapped in prison!','sad']
    ],
    tom:[
      ['elisabeth','Please don\'t be angry with me, Inspector Reid! You have a kind voice, {sir}, like my father on the moor, but my heart is beating right out of my apron!','frightened'],
      ['elisabeth','Mrs. Higgs told me to tell the detective the truth, only I\'m so frightened of the gentry upstairs and of your notebook!','sad']
    ]
  },
  higgins:{
    nora:[
      ['higgins','You\'re a sharp one, Miss Hart — not much gets past you, whether it\'s blood on the carpet or eleven missing bottles in my pantry!','unaffected'],
      ['higgins','Truth be told, having a detective poking behind my flour sacks has me jumpy as a scalded cat, and poor Elisabeth is half-fainting by the range.','frightened']
    ],
    tom:[
      ['higgins','Sit yourself by the range a moment, Inspector Reid — you look like a man who appreciates a hot kettle, even if your questions have my kitchen in an uproar!','positive'],
      ['higgins','Still, {sir}, every time your heavy boots come down the service corridor, my heart drops into my slippers thinking you\'ve come to arrest Mr. Pendelton or me!','frightened']
    ]
  },
  thomas:{
    nora:[
      ['thomas','You walk soft as a vixen in the wet grass, Miss Hart. A man don\'t like being watched round his own gatehouse.','threatened'],
      ['thomas','Ask your questions and be done with \'em. The storm\'s bad enough without a detective shining a lantern in every dark corner.','unaffected']
    ],
    tom:[
      ['thomas','You\'ve got the build of a gamekeeper, Inspector Reid, and the patience of a pike in the reeds. Makes an old man uneasy.','threatened'],
      ['thomas','Folks in this house are cracking like dry twigs under your boots, {sir}.','unaffected']
    ]
  },
  finch:{
    nora:[
      ['finch','Blimey, Miss Hart, you\'ve got eyes like micrometer calipers — checked the mud on the wings and the oil on my cuffs in ten seconds flat!','positive'],
      ['finch','Tell you straight, having a detective breathing down my neck in the garage has me sweating worse than a blown gasket.','frightened']
    ],
    tom:[
      ['finch','You remind me of my old transport sergeant at Ypres, Inspector Reid — quiet voice, and heaven help the driver whose logbook don\'t add up!','unaffected'],
      ['finch','The gentry upstairs are losing their heads with you pacing the halls, guv\'nor, and I ain\'t far behind \'em.','frightened']
    ]
  }
};

function detStressLines(k){
  const c=S.case;if(!c)return[];
  const d=detCur(),dk=d&&d.k==='tom'?'tom':'nora';
  const st=detAddStress(k,1);
  const L=[];
  const entry=DET_PRESSURE_LINES[k]&&(DET_PRESSURE_LINES[k][dk]||DET_PRESSURE_LINES[k].nora);
  if(entry){
    for(const [spk,tx,em] of entry)L.push([spk,tr(tx),c.k===k&&em!=='frightened'?'lying':em]);
  }
  if(st>=4){
    L.push([k,tr('I cannot take much more of this cross-examination, {sir} — between the bodies on the floor and your relentless questions, my nerves are completely shattered!'),c.k===k?'lying':'frightened']);
  }else if(st>=2){
    L.push([k,tr('Every time you open that notebook, {sir}, the air in this room grows harder to breathe.'),'frightened']);
  }
  caseLog('stress_'+k,k,L[0]?L[0][1]:'');
  return L;
}

const DET_ALIBI_PRESS={
  alistair:[
    ['alistair','You dare question my word under my own roof?! I was going over estate papers between the Library and the Private Study!','threatened'],
    ['alistair','Yes, I stepped up toward the Master Suite to check the jewel casket lock — Evelyn St. Clair had been hovering near my corridor earlier, and I trust no one tonight!','lying']
  ],
  sterling:[
    ['sterling','Damnation, {sir}, are you calling a King\'s officer a liar?! I was between the Morning Parlor, the Billiard Room, and Guest Bedroom 2!','threatened'],
    ['sterling','If I was pacing the bedroom corridor, it was because Edmund Mercer cornered me earlier about the regimental fund ledger and I needed air to cool my temper!','frightened']
  ],
  beatrice:[
    ['beatrice','Do not take that tone with me, {sir}! I walked from the Drawing Room to the Glasshouse and up to the West Bedroom Corridor because my neuralgia kept me waking!','threatened'],
    ['beatrice','If I paused by the Nursery and the study door with Mr. Fitzroy, we were merely discussing how Alistair\'s new will would ruin the family!','lying']
  ],
  evelyn:[
    ['evelyn','Why must you twist everything, {sir}?! Yes, I left the baby grand piano in the Drawing Room and slipped upstairs!','frightened'],
    ['evelyn','If you must know the whole shameful truth, I met Viscount Henry by the bedroom doors for five stolen minutes, and checked whether Alistair\'s Master Suite was unlocked!','sad']
  ],
  clara:[
    ['clara','All right, {sir}, off the record! I wasn\'t just sitting in Guest Bedroom 1 powdering my nose.','unaffected'],
    ['clara','I slipped down to the Stable Yard to question George Finch about the Daimler, and when I came back up I heard whispered voices behind the Master Suite door!','positive']
  ],
  algernon:[
    ['algernon','Please don\'t shout at me, {sir}! My hands are shaking so badly I nearly dropped my lens!','frightened'],
    ['algernon','I was between the Trophy Room and the Upper Attic checking my specimen cases, though I did step into the Conservatory when Lady Beatrice asked about the *Atropa belladonna*!','lying']
  ],
  mercer:[
    ['mercer','Careful, {sir} — a false accusation is actionable at law! I was working between the Private Study and the Library!','threatened'],
    ['mercer','If someone saw me near the back corridor or the stables earlier, I was merely speaking with George Finch about a private matter of carriage mileage!','lying']
  ],
  henry:[
    ['henry','Dash it all, {sir}, you\'re worse than a bailiff! I was in the Billiard Room and the Morning Parlor having a quiet peg of brandy!','threatened'],
    ['henry','And if anyone saw me on the East Bedroom Corridor near Guest Bedroom 1, Evelyn St. Clair was feeling faint from the storm and asked me to sit with her!','lying']
  ],
  pendelton:[
    ['pendelton','I have accounted for every minute of my evening, {sir}, between the Entrance Foyer, the Main Landing, and the Servants\' Hall.','unaffected'],
    ['pendelton','If I paused by the Wine Cellar steps, it was only to make certain Mrs. Higgins had locked the grate and that young Elisabeth was safely below stairs.','sad']
  ],
  elisabeth:[
    ['elisabeth','I\'m telling you the truth, {sir}, I swear it on my mother\'s Bible! I was dusting the West Corridor and the Main Landing before hurrying down to the Servants\' Hall!','frightened'],
    ['elisabeth','I hid in the kitchen with Mrs. Higgs because I heard angry voices near the upstairs bedrooms and couldn\'t bear to pass Viscount Henry on the stairs!','sad']
  ],
  higgins:[
    ['higgins','Don\'t you badger me, {sir}! My bread dough don\'t knead itself! I was between the Kitchen, the Scullery, and the Wine Cellar all evening!','threatened'],
    ['higgins','And for a good quarter-hour poor little Elisabeth was sitting right by my coal range crying her eyes out while I poured her hot tea!','positive']
  ],
  thomas:[
    ['thomas','Press me all you like, {sir}, the mud on my boots tells you where I\'ve been: South Gates, West Woodland, and the North Lake Jetty.','unaffected'],
    ['thomas','I had tarpaulins to lash down on the rowboat before the gale swamped the boathouse — what was inside those crates under the tarp is my business, not the coroner\'s!','threatened']
  ],
  finch:[
    ['finch','Ease off the throttle, {sir}! I was in the Courtyard Stable wiping down the Daimler, then out by the Gates and into the Servants\' Hall for a mug of tea.','unaffected'],
    ['finch','If Mr. Mercer came knocking on the stable door earlier looking pale as a ghost, that\'s on him — I didn\'t leave my post when the murder happened!','lying']
  ]
};

function detPressAlibiLines(k){
  const c=S.case;if(!c)return[];
  detAddStress(k,1);
  const L=[[ 'player',tr('Your story leaves too many gaps, {n}. Tell me what you are holding back about your movements tonight.').replace('{n}',agName(k)),'unaffected']];
  const base=detAlibiLines(k);
  for(const r of base)L.push(r);
  const custom=DET_ALIBI_PRESS[k];
  if(custom){
    for(const [spk,tx,em] of custom)L.push([spk,tr(tx),c.k===k?'lying':em]);
  }
  caseLog('press_'+k,k,L[L.length-1][1]);
  return L;
}
// Notebook text for an alibi entry (lies are marked when the detective reads people).
function detAlibiText(e){const n=agName(e.who);if(e.v!=='lie')return n+': "'+caseAlibi(e.who)+'"';
  return n+': "'+detLieText(e.who)+'"'+(detFx('psych')?'  ✗ '+tr('a lie'):'')}

// ---------- detective menu ----------
const DPP={x:110,y:34,w:740,h:482};
function detCards(){const L=GAME.det.list.slice(0,4),P=DPP,ch=Math.min(92,(P.h-130)/L.length);
  return L.map((d,i)=>({x:P.x+30,y:P.y+70+i*(ch+6),w:P.w-60,h:ch,d,i}))}
function drawDetPick(){const P=DPP,dc=typeof decoOn==='function'&&decoOn();panel(P,tr('CHOOSE YOUR DETECTIVE'));
  for(const b of detCards()){const d=b.d,hv=inside(b,mx,my),col=dc?DK.gold2:(d.g==='f'?'#f0a8d0':'#9cc8f0');
    if(dc){decoPlate(b.x,b.y,b.w,b.h,hv?1:0,8);decoCorners(b.x+2,b.y+2,b.w-4,b.h-4,3,.18,'rgba(201,162,74,.55)')}
    else{R(b.x,b.y,b.w,b.h,'rgba(255,255,255,.05)');R(b.x,b.y,4,b.h,col)}
    txt((b.i+1)+'.',b.x+24,b.y+24,16,dc?DK.gold:'#fd3');txt(d.n,b.x+46,b.y+24,17,col,'left');
    txt(tr(d.g==='f'?'Female':'Male'),b.x+b.w-16,b.y+24,11,dc?DK.mute:'#9a82b8','right');
    if((d.tr||[]).length)txt(d.tr.map(t=>trn(t)).join(' · '),b.x+46,b.y+46,11,dc?DK.cream:'#cfc4e4','left');
    const pk=(d.pk||[]).map(p=>tr(p.n||DET_FX[p.fx]||'')+(p.fx&&p.n?' ('+tr(DET_FX[p.fx])+')':'')).filter(Boolean);
    if(pk.length)txt('★ '+pk.join('   ★ '),b.x+46,b.y+66,11,dc?DK.gold:'#7fd8cc','left')}
  txt(tr('1–4 = choose'),P.x+P.w/2,P.y+P.h-20,10,dc?DK.mute:'#6a5a88')}
function detPickClick(x,y){for(const b of detCards())if(inside(b,x,y)){detPicked(b.i);break}return true}
function detPickKey(e){const d=/^(Digit|Numpad)([1-4])$/.exec(e.code);if(d)detPicked(+d[2]-1);return true}
