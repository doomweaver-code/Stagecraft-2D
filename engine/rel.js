// Engine: relations between NPCs (trust/suspicion) and secrets. Inactive unless the game defines GAME.rel.
// The cast relation edges become a trust table. NPCs vouch for friends and accuse rivals when questioned, innocent suspects get
// motives from hostile relations (the case generator reads them), and each NPC's secrets come out when the detective has found
// the right clue or has the right trait. relTrust()/relMotive() are pure (no engine state) so the editor can preview them.
//
// GAME.rel = {e:[{a,b,t,w,l}], sec:[{k,n,c,t,f}]}
//   e: relation a → b of type t; w = trust override (blank = default for the type); l = label (used as the motive text).
//   sec: a secret of NPC k with text n, exposed by the found case clue c (motive/means id) or the detective trait/perk t;
//        f = flag set once exposed.

// ---------- rules (pure) ----------
const REL_TRUST={knows:0,friend:2,ally:2,family:1,spouse:1,romance:2,lover:2,'member of':1,employer:0,owes:-1,rival:-2,enemy:-3};
const REL_ONEWAY={employer:1,owes:1,'member of':1};
const REL_MOTIVE={rival:'Rivalry',enemy:'Old hatred',owes:'A debt',employer:'A grievance at work',family:'A family quarrel',spouse:'A marriage gone sour',
  lover:'A love gone wrong',romance:'A love gone wrong',friend:'A friendship betrayed',ally:'A broken alliance',knows:'Bad blood'};
const relW=e=>e.w==null||e.w===''||isNaN(+e.w)?REL_TRUST[e.t]||0:+e.w;
// How much a trusts b, from -3 (bitter enemies) to +3. adj holds the changes made during play.
function relTrust(R,a,b,adj){let t=0;for(const e of R.e||[]){if(e.a===a&&e.b===b)t+=relW(e);else if(e.a===b&&e.b===a&&!REL_ONEWAY[e.t])t+=relW(e)}
  return Math.max(-3,Math.min(3,t+((adj||{})[a+'>'+b]||0)))}
// The motive that s has against v from the relations alone: the most hostile edge between them, or null.
function relMotive(R,s,v){let best=null;for(const e of R.e||[]){const w=relW(e);if(w>=0)continue;
  if((e.a===s&&e.b===v||e.a===v&&e.b===s&&!REL_ONEWAY[e.t])&&(!best||w<best.w))best={w,t:e.t,n:e.l||REL_MOTIVE[e.t]||'Ill feeling'}}
  return best&&relTrust(R,s,v)<0?best.n:null}

// ---------- runtime ----------
const relMotiveName=id=>typeof id==='string'&&id.slice(0,4)==='rel:'?tr(id.slice(4)):'';
const relAdj=()=>S.rel?S.rel.adj:null;
const relTr=(a,b)=>GAME.rel?relTrust(GAME.rel,a,b,relAdj()):0;
function relStart(){S.rel=GAME.rel?{adj:{},out:{}}:null}
function relLoad(d){S.rel=GAME.rel?(d?JSON.parse(JSON.stringify(d)):{adj:{},out:{}}):null}
// Conditions: t = 't' a trusts b at least n, 's' some secret of a has come out.
function relIs(t,a,b,n){if(!GAME.rel||!S.rel)return false;
  if(t==='t')return relTr(a,b)>=(+n||0);
  if(t==='s')return(GAME.rel.sec||[]).some((s,i)=>s.k===a&&S.rel.out[i]);return false}
function relBump(a,b,n){if(!GAME.rel||!S.rel)return;const k=a+'>'+b;S.rel.adj[k]=(S.rel.adj[k]||0)+(+n||0)}
function relSecretOut(i){const s=GAME.rel.sec[i];if(S.rel.out[i])return false;S.rel.out[i]=1;if(s.f)S.f[s.f]=1;
  if(S.case)caseLog('sec_'+i,s.k,tr('Secret')+': '+tr(s.n));return true}
// Action: bring out every secret of k without a conversation.
function relExpose(k){if(!GAME.rel||!S.rel)return;(GAME.rel.sec||[]).forEach((s,i)=>{if(s.k===k)relSecretOut(i)})}
// Lines added to an NPC's alibi: vouching for friends, accusing rivals, and any secret the detective can now expose.
function relLines(k){const R=GAME.rel,c=S.case;if(!R||!S.rel||!c)return[];const L=[];
  let fr=null,foe=null;for(const o of Object.keys(c.al)){if(o===k||caseDead(o))continue;const t=relTr(k,o);
    if(t>=2&&(!fr||t>fr[1]))fr=[o,t];if(t<=-2&&(!foe||t<foe[1]))foe=[o,t]}
  const say1=(o,text,emo)=>{if(c.mentioned)c.mentioned[o]=1;const s=tr(text).split('{n}').join(agName(o));L.push([k,s,emo]);caseLog('rel_'+k+'_'+o,k,s)};
  if(fr)say1(fr[0],'I would vouch for {n} in a heartbeat. {n} would never hurt a soul.','positive');
  if(foe)say1(foe[0],'If you want my opinion, look to {n}. I would not trust {n} an inch.','threatened');
  (R.sec||[]).forEach((s,i)=>{if(s.k!==k||S.rel.out[i])return;
    const byClue=s.c&&c.found[s.c],byTrait=s.t&&typeof detIs==='function'&&detIs('t',s.t);if(!byClue&&!byTrait)return;
    relSecretOut(i);
    const custom=ROLEPLAY_SECRET_CONFESSIONS[k];
    if(custom){for(const row of custom(byClue))L.push(row)}
    else L.push([k,tr(byClue?'So you found that. Very well, I will not lie to you.':'You have a way of looking at one, {sir}. Very well.'),'threatened'],[k,tr(s.n),'sad'])});
  return L}

// Deep multi-line emotional confessions when a character's secret is exposed by evidence or detective intuition.
const ROLEPLAY_SECRET_CONFESSIONS={
  alistair:byClue=>[
    ['alistair',tr(byClue?'You have been rummaging through my chess table, I see.':'You have uncommonly sharp eyes, {sir}.'),'threatened'],
    ['alistair',tr('Lady Beatrice knows I mean to strike her and young Henry from the will.'),'threatened'],
    ['alistair',tr('If she blabs of it before the parchment is witnessed, this house will become a vipers\' nest.'),'threatened'],
    ['alistair',tr('Everything under this roof was bought with my sweat and my iron nerve. I will not leave it to parasites and gamblers.'),'unaffected']
  ],
  sterling:byClue=>[
    ['sterling',tr(byClue?'Good God... you found the regimental ledger in the parlor.':'You look at a man as though you already know his court-martial, {sir}.'),'frightened'],
    ['sterling',tr('The Benevolent Fund is short four thousand pounds — my railway shares collapsed in the spring, and I borrowed against the ledger, meaning to replace every shilling!'),'sad'],
    ['sterling',tr('If Alistair makes that public, thirty years of King\'s commission end in the dock at Old Bailey. A man of honour does not survive disgrace like that.'),'threatened']
  ],
  beatrice:byClue=>[
    ['beatrice',tr(byClue?'So you found the solicitor\'s draft in my botany press.':'You need not stare at me like a magistrate, {sir}.'),'threatened'],
    ['beatrice',tr('Alistair meant to strike me and poor Henry from the entail altogether, leaving Ashworth to some dusty foundation out of sheer spite!'),'threatened'],
    ['beatrice',tr('At seventy years of age, one does not sit quietly in the drawing room waiting to be turned out into a boarding-house.'),'sad']
  ],
  evelyn:byClue=>[
    ['evelyn',tr(byClue?'Those ribboned letters from the Master Suite casket... please, keep your voice down!':'There is something in your eyes that makes it terribly hard to keep up the act, {sir}.'),'frightened'],
    ['evelyn',tr('I wrote those letters when I was twenty-two and foolish. Alistair bought them from a Soho blackguard and has bled me dry for two years.'),'sad'],
    ['evelyn',tr('Every time I sing at his piano and smile at his guests, I am paying interest on my own ruin.'),'threatened']
  ],
  clara:byClue=>[
    ['clara',tr(byClue?'Careful with those glass plates — the fixer is barely dry.':'You spot another investigator quickly, don\'t you, {sir}?'),'unaffected'],
    ['clara',tr('I didn\'t come to Ashworth for a society column on country roses — I came to photograph Lord Alistair\'s private shipping ledgers and expose how he ruined six families.'),'positive'],
    ['clara',tr('Every page in my notebook is true — and someone in this house knows I have it on film.'),'frightened']
  ],
  algernon:byClue=>[
    ['algernon',tr(byClue?'Oh dear Heaven — the specimen labels from the Trophy Room!':'Please don\'t look at me so sternly, {sir}, my heart is not strong!'),'frightened'],
    ['algernon',tr('Yes, I forged the provenance on three of the Goliathus beetles! Do you know what a retired naturalist\'s pension buys in London nowadays?'),'sad'],
    ['algernon',tr('Alistair wrote "Fakes — ruin him" across my catalogue. One letter from him to the Royal Society and my name is mud forever!'),'frightened']
  ],
  mercer:byClue=>[
    ['mercer',tr(byClue?'Put that audit sheet down. Those figures are privileged estate business!':'You have a methodical mind, {sir}. Too methodical by half.'),'threatened'],
    ['mercer',tr('The estate accounts are eleven thousand pounds short because I moved the capital to cover a margin collapse in Threadneedle Street.'),'lying'],
    ['mercer',tr('I meant to put every penny back before the Michaelmas quarter! Instead Alistair pencilled "Explain" in red ink across my life\'s work.'),'sad']
  ],
  henry:byClue=>[
    ['henry',tr(byClue?'Where the devil did you get that humidor note? That is private correspondence!':'Confound it, {sir}, don\'t look at me as if I\'m already in irons!'),'threatened'],
    ['henry',tr('I owe crooked bookmakers in Soho eight thousand guineas. They sent word on Tuesday that if I don\'t settle by Monday, they\'ll break more than my credit.'),'frightened'],
    ['henry',tr('Uncle Alistair was my last hope, and he wrote "Not one penny more" to my face!'),'sad']
  ],
  pendelton:byClue=>[
    ['pendelton',tr(byClue?'The cellar timing log... I had hoped that page would remain below stairs, {sir}.':'After thirty years of reading gentlemen\'s faces, I know when mine has given me away.'),'sad'],
    ['pendelton',tr('I lent out the wine cellar key and signed a false hour in the book to shield Mrs. Higgins, and His Lordship wrote "Dismiss" beside my name.'),'sad'],
    ['pendelton',tr('Thirty years of my life poured into these halls, and at fifty-eight I was to be cast onto the parish without a character reference.'),'threatened']
  ],
  elisabeth:byClue=>[
    ['elisabeth',tr(byClue?'Oh, please don\'t read that letter out loud, {sir}! Please!':'You speak gently, {sir}... I can\'t hold it in any longer.'),'frightened'],
    ['elisabeth',tr('Viscount Henry came down to the lounge when the house was asleep, called me his little moor-rose, and promised me a situation in London... and more.'),'sad'],
    ['elisabeth',tr('Then the next morning he looked right through me as if I were the coal-bucket, and threatened to have Mr. Pendelton turn me out if I breathed a word!'),'threatened']
  ],
  higgins:byClue=>[
    ['higgins',tr(byClue?'Aye, that\'s my pantry ledger. I won\'t play the coward about it.':'You\'ve got honest eyes, {sir}, so I\'ll give you the honest truth.'),'unaffected'],
    ['higgins',tr('I sold eleven bottles of the old port to the carrier at the back lane — do you think a cook\'s wages feed my late sister\'s three bairns in Leeds?'),'sad'],
    ['higgins',tr('His Lordship has cellars rotting with vintage wine he never drinks, yet he\'d have clapped me in gaol for eleven bottles and ruined poor Mr. Pendelton!'),'threatened']
  ],
  thomas:byClue=>[
    ['thomas',tr(byClue?'Those boat receipts were dry under the floorboards till you came poking round.':'You know the look of a man who works by moonless water, don\'t you, {sir}?'),'threatened'],
    ['thomas',tr('There\'s been a quiet trade by rowboat across the north lake since before old Lord Blackwood died — French brandy and tobacco landed by the reeds.'),'lying'],
    ['thomas',tr('His Lordship never minded taking a cut in the old days, then suddenly turned pious this week and swore he\'d hand me to the revenue men.'),'threatened']
  ],
  finch:byClue=>[
    ['finch',tr(byClue?'So you checked the Daimler\'s mileage book against the odometer. Smart work.':'No sense spinning a yarn to someone who knows the smell of burnt petrol.'),'unaffected'],
    ['finch',tr('I drove Mr. Mercer out past the south gates at two in the morning with the headlamps hooded, and we handed over a leather valise by the milestone.'),'lying'],
    ['finch',tr('Mercer paid me five sovereigns to tear the page out of the log, and promised he\'d have my licence revoked if I ever squealed.'),'threatened']
  ]
};

// Bespoke character-voiced reactions when asked about someone who is confirmed dead.
const ROLEPLAY_DEATH_LINES={
  alistair:{
    mercer:[['alistair','Mercer died with eleven thousand pounds of my money on his conscience. Murder does not balance a ledger.','unaffected']],
    beatrice:[['alistair','Beatrice was my own blood, however sharp her tongue. I never thought the storm would claim her like this.','sad']],
    henry:[['alistair','Henry was a reckless fool, {sir}, yet he carried the Ashworth name. This house feels colder with him gone.','sad']],
    _:[['alistair','Murder under my own roof is an intolerable insult, {sir}. Find the creature who did this before another door is forced.','threatened']]
  },
  sterling:{
    alistair:[['sterling','Alistair and I rode through the Veldt together thirty years ago.','sad'],['sterling','To see him cut down in his own manor... it turns my stomach, {sir}.','sad']],
    mercer:[['sterling','Mercer and I had fierce words over the regimental fund, I admit it!','threatened'],['sterling','But an officer does not strike a man down in the dark!','threatened']],
    _:[['sterling','I have seen men fall under artillery fire, {sir}, but this skulking butcher in the corridors is another breed of cowardice altogether.','threatened']]
  },
  beatrice:{
    alistair:[['beatrice','Alistair was a tyrant with a pen and a codicil, {sir}, yet we played together as children on this very lawn. I did not wish him butchered.','sad']],
    henry:[['beatrice','My poor, sweet Henry! All the hope of our family line extinguished in a single night... I shall never forgive this house!','sad']],
    _:[['beatrice','At my age one expects acquaintances to die in their beds of apoplexy, {sir}, not to be slaughtered between the drawing room and the stairs.','frightened']]
  },
  evelyn:{
    alistair:[['evelyn','He held my life in a locked box upstairs, {sir}... I hated him for it, God forgive me, but seeing him cold on the floor made my blood stop.','frightened']],
    henry:[['evelyn','Henry... oh God, only an hour ago he was whispering at my door with brandy on his breath, promising we\'d laugh about tonight in Paris!','sad']],
    _:[['evelyn','Please don\'t make me picture the body again, {sir}. My hands haven\'t stopped shaking since the screaming started.','frightened']]
  },
  clara:{
    alistair:[['clara','I came here to ruin Lord Alistair in newsprint, {sir}, not to see him laid out on a slab. A dead man cannot answer for his crimes.','sad']],
    _:[['clara','I have covered dock strikes and tenement fires in Fleet Street, {sir}, but watching a household hunted down room by room is beyond anything I ever wrote.','frightened']]
  },
  algernon:{
    alistair:[['algernon','Lord Alistair was a harsh patron, {sir}, merciless about my specimen labels — yet my knees buckled when I heard he was dead!','frightened']],
    _:[['algernon','Dead! Crushed like a beetle under a boot-heel! Which of us is next in the jar, {sir}?!','frightened']]
  },
  mercer:{
    alistair:[['mercer','Lord Alistair\'s death throws the entire estate into probate chaos, {sir}. Yes, the audit was tense, but I am a solicitor, not an assassin!','lying']],
    _:[['mercer','This is madness, {sir}. Clauses and codicils mean nothing when there is a lunatic prowling the corridors!','frightened']]
  },
  henry:{
    alistair:[['henry','Everyone is staring at me because I\'m the heir! Good Lord, {sir}, Uncle Alistair and I rowed over money every month, that doesn\'t make me Cain!','threatened']],
    evelyn:[['henry','Evelyn... she was the only bright spark in this dreary mausoleum. Whoever touched her deserves the rope ten times over!','sad']],
    _:[['henry','Pour a man a stiff brandy before you ask about the dead, {sir}! We are trapped in a slaughterhouse!','frightened']]
  },
  pendelton:{
    alistair:[['pendelton','I served His Lordship for thirty years, {sir}. Whatever harsh words passed over the cellar keys tonight, seeing him struck down breaks a butler\'s soul.','sad']],
    _:[['pendelton','In thirty years of service I have polished the silver for christenings and funerals alike, {sir}, but never for a night of murder like this.','sad']]
  },
  elisabeth:{
    henry:[['elisabeth','He broke my heart in that lounge, {sir}, and I cried until my eyes burned — but I never prayed for him to lie dead on the floor!','sad']],
    alistair:[['elisabeth','His Lordship terrified me when he rang the bell, {sir}, yet seeing the sheet pulled over him... I can still hear Mrs. Higgins praying in the kitchen!','frightened']],
    _:[['elisabeth','Oh merciful Heaven, {sir}, every time a floorboard creaks upstairs I think the killer has come for the servants too!','frightened']]
  },
  higgins:{
    alistair:[['higgins','The master had a heart like a flintstone, {sir}, I won\'t play the hypocrite — but no Christian soul deserves to be sent to his Maker in blood.','sad']],
    elisabeth:[['higgins','Little Elisabeth! She was like my own daughter by that kitchen hearth... if I get my hands on the devil who hurt her, the police won\'t need a rope!','threatened']],
    _:[['higgins','I\'ve got the kitchen poker hot in the coals, {sir}. Dead bodies in the rooms above and the wind howling — God keep my kitchen safe tonight.','frightened']]
  },
  thomas:{
    alistair:[['thomas','I knew Alistair Blackwood when he rode his first pony through those gates. The moor always takes its debt back in the end, {sir}.','sad']],
    _:[['thomas','Another soul gone out into the rain, {sir}. The earth around Ashworth has drunk bad blood before tonight.','unaffected']]
  },
  finch:{
    mercer:[['finch','Mr. Mercer paid me well to keep my mouth shut about our night drive, {sir}. Looks like someone else shut his for good.','threatened']],
    alistair:[['finch','His Lordship paid my wages on the dot, even if he treated a driver like part of the upholstery. Bad business, him getting topped like that.','sad']],
    _:[['finch','I saw plenty of dead men in Flanders, {sir}, and I didn\'t care for it then either. Keep my motorcar locked and my back to the wall, that\'s my plan.','unaffected']]
  }
};

// Deep character-to-character roleplay opinions (who they socialize with, bedroom affairs, staff confidences, rivalries).
const ROLEPLAY_PAIR_OPINIONS={
  // --- Below-Stairs Staff Dynamics & Confidences ---
  'elisabeth>higgins':[
    ['elisabeth','Mrs. Higgins — Mrs. Higgs, I call her when we\'re alone by the range — is the only reason I haven\'t drowned myself in the lake tonight, {sir}.','positive'],
    ['elisabeth','When Viscount Henry treated me so cruelly after that night in the lounge, I crept down to the scullery shaking and sobbing into my apron.','sad'],
    ['elisabeth','Mrs. Higgs didn\'t scold me once; she sat me on the stool, wrapped her shawl round my shoulders, and swore no gentleman would trample me while she held a copper pan.','positive']
  ],
  'higgins>elisabeth':[
    ['higgins','Poor little Elisabeth! She\'s only twenty-four, {sir}, come down from a shepherd\'s cottage on the moor with hands red from scrubbing flagstones.','positive'],
    ['higgins','She comes into my kitchen every night after the bells stop ringing, trembling like a wet robin, and pours her heart out to me over a mug of sweet tea.','sad'],
    ['higgins','I know all about how that gilded serpent Viscount Henry cornered her in the lounge with his soft promises. If anyone lays a finger on that lass tonight, they\'ll meet my meat-cleaver!','threatened']
  ],
  'elisabeth>henry':[
    ['elisabeth','Viscount Henry... oh, {sir}, please don\'t tell Mr. Pendelton! Last month when the rain kept the guests indoors, Henry found me mending the fire in the lounge after midnight.','frightened'],
    ['elisabeth','He smelled of brandy and cologne; he took my chin in his hand, said I had eyes too fine for a housemaid\'s cap, and promised me a lady\'s-companion post in Mayfair.','sad'],
    ['elisabeth','Then the next morning at breakfast he laughed with Miss St. Clair and told me to fetch a clean napkin as if I were dirt beneath his boots.','sad'],
    ['elisabeth','I wrote him a letter, {sir}, begging him to remember his promise, but I never dared hand it to him.','sad']
  ],
  'henry>elisabeth':[
    ['henry','The little housemaid? Elisabeth, is it? Good Lord, {sir}, you aren\'t listening to below-stairs tittle-tattle at a time like this, are you?','lying'],
    ['henry','Perhaps I paid the girl a harmless compliment one evening when I\'d had a glass too many in the lounge — country maids always mistake polite manners for a proposal.','unaffected'],
    ['henry','She keeps hovering in the West Corridor clutching some crumpled scrap of paper and staring at me with saucer eyes. It sets a fellow\'s nerves on edge!','threatened']
  ],
  'pendelton>higgins':[
    ['pendelton','Mrs. Higgins and I have kept Ashworth Estate standing for over twenty years, {sir}. Upstairs they think the roasts appear by magic and the fires light themselves.','positive'],
    ['pendelton','Her late sister\'s children in Leeds were starving this winter; if a few bottles of old Madeira went missing from the cellar bins, I considered it a Christian duty to look the other way.','sad'],
    ['pendelton','I signed the cellar key log myself so His Lordship would blame the butler rather than call the constable on his cook. We protect our own below stairs, {sir}.','unaffected']
  ],
  'higgins>pendelton':[
    ['higgins','Mr. Pendelton acts stiff as a church poker when the gentry are watching, {sir}, but there\'s more true nobility in his little finger than in all the Blackwoods combined.','positive'],
    ['higgins','He knew right well why my pantry ledger was eleven bottles short, and never breathed a word of reproach — just quietly took the blame on his own key-log.','sad'],
    ['higgins','Thirty years he\'s given this cold house, and Alistair threatened to turn him out without a reference! It makes my blood boil right over the range.','threatened']
  ],
  'pendelton>elisabeth':[
    ['pendelton','Elisabeth is a conscientious girl, {sir}, though far too gentle for a house full of wolves like ours.','positive'],
    ['pendelton','In the corridors I must keep her to the mark — a butler cannot show favour — yet when I see her crying by Mrs. Higgins\'s stove because of Viscount Henry, my heart aches for her.','sad'],
    ['pendelton','I told her tonight to bolt the Servants\' Hall door from the inside if she hears footsteps on the back stairs.','frightened']
  ],
  'elisabeth>pendelton':[
    ['elisabeth','Mr. Pendelton frightens me when he rings the service bell and inspects the silver, {sir} — he sees every smudge on an apron.','unaffected'],
    ['elisabeth','But when Viscount Henry shouted at me in the hall last week, Mr. Pendelton stepped quietly between us, sent me down to Mrs. Higgins for hot broth, and carried my heavy coal-scuttle up two flights himself.','positive']
  ],
  'thomas>finch':[
    ['thomas','George Finch knows how to keep his tongue behind his teeth, {sir}, which is more than I can say for the peacocks in the drawing room.','positive'],
    ['thomas','We share a pipe by the stable arch when the rain lets up: I don\'t ask why his Daimler comes back covered in crossroad mud at three in the morning, and he don\'t ask what I haul in the rowboat by the reeds.','lying']
  ],
  'finch>thomas':[
    ['finch','Old Thomas? Salt of the earth, {sir}, if a bit grim round the edges. He knows every mole-run and sunken stone between the gates and the lake.','positive'],
    ['finch','He gives me a hand wiping down the motorcar bonnet when I come in late, and I turn a blind eye when his lantern bobs down by the boathouse jetty with contraband kegs.','lying']
  ],
  'higgins>thomas':[
    ['higgins','Old Thomas tracks half the bog onto my scullery flagstones every time he comes in for a bowl of mutton dripping, {sir}!','unaffected'],
    ['higgins','Still, he brings me fresh split kindling before the frost hits and leaves a little flask of French cognac behind the flour sacks when the wind is cruel. Just don\'t cross him when his temper\'s black.','positive']
  ],
  'thomas>higgins':[
    ['thomas','Martha Higgins keeps the only warm hearth on this whole God-forsaken estate, {sir}.','positive'],
    ['thomas','Without her soup-kettle, my bones would have frozen in the gatehouse ten winters back.','positive']
  ],
  'higgins>finch':[
    ['higgins','George Finch has a cheeky London grin, {sir}, always tapping on the scullery window for a warm pasty between drives.','positive'],
    ['higgins','Wait till you ask him who he was driving out the south gates two nights ago when the Daimler\'s engine woke me at two in the morning!','lying']
  ],
  'finch>higgins':[
    ['finch','Mrs. Higgins is a proper diamond, {sir}. Slip into her kitchen with wet oilskins and she\'ll curse your muddy boots while shoving a hot meat pie into your hands.','happy']
  ],
  'elisabeth>finch':[
    ['elisabeth','George Finch is always kind to me in the Servants\' Hall, {sir}. He fixed the heel on my shoe last Tuesday and told me not to let the upstairs folk grind me down.','positive']
  ],
  'finch>elisabeth':[
    ['finch','Poor kid looks like a rabbit caught in the Daimler\'s headlamps tonight, {sir}. Way Viscount Henry treats her ought to earn him a thick ear behind the stables.','threatened']
  ],
  'pendelton>thomas':[
    ['pendelton','Thomas has kept the grounds since the old Lord\'s time, {sir}. He is a law unto himself outside the house walls, and I prefer not to inquire into his nocturnal boat trips.','unaffected']
  ],
  'thomas>pendelton':[
    ['thomas','Pendelton wears a boiled shirt and bows to folk who ain\'t fit to polish his boots, {sir}. If Alistair turns him out after thirty years, there\'s no justice under heaven.','threatened']
  ],
  'pendelton>finch':[
    ['pendelton','Finch is a capable mechanic, {sir}, though somewhat lacking in deference. I noticed the motorcar keys were missing from the board two nights ago, and Mr. Mercer was conspicuously absent at the same hour.','unaffected']
  ],
  'finch>pendelton':[
    ['finch','Mr. Pendelton runs the house like a sergeant-major, {sir}, but he\'s fair. Never grassed on a fellow servant in his life.','positive']
  ],
  'elisabeth>thomas':[
    ['elisabeth','Old Thomas scares me when he comes out of the trees with his lantern, {sir}... his eyes look right through you, though Mrs. Higgs says he\'d never harm a servant girl.','frightened']
  ],
  'thomas>elisabeth':[
    ['thomas','Little maid flits past the windows like a moth in a storm, {sir}. This house eats soft things like her alive.','sad']
  ],

  // --- Upstairs Bedroom Rendezvous, Secret Affairs & Conspiracies ---
  'evelyn>henry':[
    ['evelyn','Henry? Why, {sir}, you blush like a curate when you ask! Yes, Henry and I have grown... remarkably close during these dreary country weekends.','happy'],
    ['evelyn','When the house goes dark and the grandfather clock strikes eleven, we sometimes share a cigarette and a glass of sherry in the upstairs bedrooms.','lying'],
    ['evelyn','Tonight we met quietly in the Master Suite corridor because neither of us could bear to be alone. He is reckless, broke, and utterly weak, {sir} — which makes us a matched pair under Alistair\'s thumb.','sad']
  ],
  'henry>evelyn':[
    ['henry','Evelyn St. Clair is the only woman in this county with an ounce of spirit, {sir}!','happy'],
    ['henry','If you saw me slipping out of her bedroom corridor earlier... look here, a gentleman does not kiss and tell! We were merely comforting one another against the storm.','lying'],
    ['henry','She knows Uncle Alistair has been squeezing us both. Between her old letters and my turf debts, we had plenty to whisper about behind closed doors.','threatened']
  ],
  'evelyn>alistair':[
    ['evelyn','Alistair invites me to Ashworth so he can watch me sing at his baby grand piano while knowing he owns my soul, {sir}.','threatened'],
    ['evelyn','Yes, I went up to his Master Suite earlier tonight — not for an affair, those days died long ago, but to beg him on my knees for the bundle of letters in his velvet casket.','sad'],
    ['evelyn','He just smiled over his port and told me the price had gone up again.','threatened']
  ],
  'alistair>evelyn':[
    ['alistair','Miss St. Clair adorns a drawing room admirably, {sir}, provided one remembers that every note she sings is calculated.','unaffected'],
    ['alistair','She came into my bedroom suite earlier claiming she had left her wrap; in truth, she was looking for the key to my jewel casket, and when she isn\'t searching my drawers, she is creeping into my nephew Henry\'s room.','threatened']
  ],
  'clara>evelyn':[
    ['clara','Evelyn St. Clair? She plays the carefree West End siren to perfection, {sir}, but watch her eyes when the doors close.','unaffected'],
    ['clara','My room is Guest Bedroom 1 on the East Corridor, and twice tonight I heard whispered voices and a latch clicking between the Master Suite and the guest bedrooms — Evelyn and Viscount Henry having a tryst while blood was barely dry!','threatened']
  ],
  'evelyn>clara':[
    ['evelyn','Miss Whitmore sits in Guest Bedroom 1 with the door cracked an inch, listening to every footstep on the runner and scribbling in that dreadful little notebook!','threatened'],
    ['evelyn','She claims she is writing about country-house architecture, yet her fingers smell of darkroom hypo and she looks at me as though I\'m tomorrow\'s front-page scandal.','frightened']
  ],
  'beatrice>algernon':[
    ['beatrice','Mr. Fitzroy is a man of delicate sensibilities and admirable botanical learning, {sir}.','positive'],
    ['beatrice','We spent a quiet half-hour together in the Glasshouse and the old Nursery upstairs discussing the bruised *Atropa belladonna* leaves on the potting bench. He understands that certain weeds in a family garden must be pruned.','lying']
  ],
  'algernon>beatrice':[
    ['algernon','Lady Beatrice is a grand dame of the old school, {sir}! Most sympathetic to my entomological research.','positive'],
    ['algernon','We met in the Conservatory and later spoke in hushed tones near the upstairs Nursery — she was terribly agitated about Lord Alistair\'s new draft will, and asked me pointed questions about how quickly nightshade alkaloids stop a man\'s heart!','frightened']
  ],
  'beatrice>henry':[
    ['beatrice','Henry is my sister\'s grandson and the last true Ashworth of the blood, {sir}. Yes, he gambles and keeps questionable company in bedrooms, but youth is meant to be extravagant!','positive'],
    ['beatrice','I called him into the Drawing Room and later into Guest Bedroom 2 to warn him that Alistair meant to beggar us both in the new will. Everything I have done tonight was to protect his birthright.','threatened']
  ],
  'henry>beatrice':[
    ['henry','Aunt Beatrice is an ironclad old battleship, {sir} — the only relative I have who hasn\'t turned her back on me.','positive'],
    ['henry','She pulled me aside behind the bedroom doors tonight with her eyes blazing, whispering that Uncle Alistair had drafted a new will cutting us both off without a shilling.','frightened']
  ],
  'mercer>finch':[
    ['mercer','George Finch is the estate chauffeur, {sir}. Why would a partner in Mercer, Finch & Grimsby — no relation — socialize with a mechanic?','lying'],
    ['mercer','If we were seen speaking low in the stable yard earlier, I was merely verifying the petrol expenditures for the audit. Nothing more!','threatened']
  ],
  'finch>mercer':[
    ['finch','Mr. Mercer likes to pretend he doesn\'t know my face when we pass in the hall, {sir}, but he knew my name well enough at two in the morning in the stable yard!','lying'],
    ['finch','He came creeping out to my quarters tonight, sweating through his collar, begging me to swear the Daimler never left the garage on Tuesday night. Man\'s hiding a mountain of crooked numbers.','threatened']
  ],
  'sterling>mercer':[
    ['sterling','Mercer is a bloodless ledger-worm, {sir}! He cornered me in Guest Bedroom 2 and the Morning Parlor waving his fountain pen like a sabre!','threatened'],
    ['sterling','He threatened to lay the Regimental Benevolent Fund shortfall before the trustees unless I backed his own cooked estate audit. A blackmailer in a stiff collar!','threatened']
  ],
  'mercer>sterling':[
    ['mercer','Brigadier Sterling blusters about cavalry honour in the Billiard Room, {sir}, while four thousand pounds of widows\' pension money has vanished under his signature.','unaffected'],
    ['mercer','We had a heated confrontation in his bedroom corridor earlier because he tore three pages straight out of the fund ledger!','threatened']
  ],
  'sterling>alistair':[
    ['sterling','Alistair and I have been comrades since the Relief of Mafeking, {sir}. Hard as nails, yes, and merciless when a man falls into his debt — even an old friend.','sad']
  ],
  'alistair>sterling':[
    ['alistair','Arthur Sterling would charge a cannon with a sabre, {sir}, yet he trembles like a schoolboy before a column of figures. He thought I wouldn\'t notice the torn pages in the Regimental Fund.','unaffected']
  ],
  'mercer>alistair':[
    ['mercer','Lord Alistair trusts no one, {sir}. He summoned me to the Private Study tonight and went through my ledgers line by line with a red pencil until my collar was soaked through.','frightened']
  ],
  'alistair>mercer':[
    ['alistair','Mercer thinks double-entry bookkeeping can hide eleven thousand pounds of theft from the man who built this fortune, {sir}. By morning he will be in handcuffs or a coffin.','threatened']
  ],
  'clara>alistair':[
    ['clara','Lord Alistair built his fortune on rotten hull insurance and foreclosed mortgages, {sir}. Every person in these bedrooms tonight is either his debtor or his victim.','threatened']
  ],
  'alistair>clara':[
    ['alistair','Miss Whitmore flatters herself that I did not notice the developer stains on her fingers or the camera lens in Guest Bedroom 1, {sir}. I keep my enemies where I can watch them.','unaffected']
  ],
  'algernon>alistair':[
    ['algernon','Lord Alistair has the finest cabinet of Coleoptera in the north of England, {sir}, and the temper of a butcher-bird impaling a beetle on a thorn!','frightened']
  ],
  'alistair>algernon':[
    ['alistair','Fitzroy sold me common Brazilian scarabs with forged Madagascar labels, {sir}. Pitiful little fraud, sweating in the Trophy Room every time I pick up a magnifying glass.','unaffected']
  ],
  'beatrice>alistair':[
    ['beatrice','Alistair sits in that Library like a spider in the centre of its web, {sir}, pulling one thread to make Evelyn weep and another to make Henry beg.','threatened']
  ],
  'alistair>beatrice':[
    ['alistair','Cousin Beatrice glides along the West Bedroom Corridor at all hours, listening at keyholes and plotting how to spend my money before I am cold.','threatened']
  ],
  'henry>alistair':[
    ['henry','Uncle Alistair lectures me on thrift from a house with thirty-four rooms while leaving me to face Soho razor-gangs over a few thousand guineas!','threatened']
  ],
  'alistair>henry':[
    ['alistair','My nephew Henry smells of cheap brandy, bad horses, and other men\'s bedrooms, {sir}. He will not see a farthing of the Ashworth capital while I draw breath.','unaffected']
  ],
  'clara>finch':[
    ['clara','George Finch is the smartest pair of eyes on this estate, {sir}. We met in the stable yard earlier — for ten shillings he told me all about the Daimler\'s secret midnight run.','positive']
  ],
  'finch>clara':[
    ['finch','Miss Whitmore? Proper sharp lady, {sir}. Came down to the stables with her camera and asked the right questions about the mud on the Daimler\'s wings.','positive']
  ]
};

// Character-voiced observations for any remaining pair (k speaking about o), ensuring all 156 combinations sound authentic.
const ROLEPLAY_SPEAKER_STYLE={
  alistair:(on,trait)=>['alistair',tr('As master of Ashworth I keep an eye on everyone under my roof: {n} {d}.').replace('{n}',on).replace('{d}',trait),'unaffected'],
  sterling:(on,trait)=>['sterling',tr('In my regiment you took a person\'s measure on parade, {sir}: {n} {d}.').replace('{n}',on).replace('{d}',trait),'unaffected'],
  beatrice:(on,trait)=>['beatrice',tr('One observes a great deal from the drawing room sofa, {sir}: {n} {d}.').replace('{n}',on).replace('{d}',trait),'unaffected'],
  evelyn:(on,trait)=>['evelyn',tr('Darlings in country houses always think nobody notices, {sir}, yet {n} {d}.').replace('{n}',on).replace('{d}',trait),'positive'],
  clara:(on,trait)=>['clara',tr('I wrote a whole paragraph in my press notebook about {n}, {sir}: {n} {d}.').split('{n}').join(on).replace('{d}',trait),'unaffected'],
  algernon:(on,trait)=>['algernon',tr('If one studies this household like a glass vivarium, {sir}, {n} {d}.').replace('{n}',on).replace('{d}',trait),'frightened'],
  mercer:(on,trait)=>['mercer',tr('Speaking strictly as a man who audits human liabilities, {sir}, {n} {d}.').replace('{n}',on).replace('{d}',trait),'unaffected'],
  henry:(on,trait)=>['henry',tr('Between you, me, and the decanter, {sir}, {n} {d}.').replace('{n}',on).replace('{d}',trait),'lying'],
  pendelton:(on,trait)=>['pendelton',tr('A butler sees the household when its mask is off, {sir}: {n} {d}.').replace('{n}',on).replace('{d}',trait),'unaffected'],
  elisabeth:(on,trait)=>['elisabeth',tr('When I\'m dusting the upstairs landings, {sir}, I try to stay out of sight, because {n} {d}.').replace('{n}',on).replace('{d}',trait),'frightened'],
  higgins:(on,trait)=>['higgins',tr('Down in my kitchen we know the truth of everyone above stairs and below, {sir}: {n} {d}.').replace('{n}',on).replace('{d}',trait),'unaffected'],
  thomas:(on,trait)=>['thomas',tr('You watch the lit windows from the wet shrubbery long enough, {sir}, you see that {n} {d}.').replace('{n}',on).replace('{d}',trait),'unaffected'],
  finch:(on,trait)=>['finch',tr('Folks talk free around a chauffeur, {sir}, and I can tell you straight that {n} {d}.').replace('{n}',on).replace('{d}',trait),'unaffected']
};
const ROLEPLAY_TARGET_HABIT={
  alistair:'paces between the Library and Private Study locking drawers whenever a footstep approaches',
  sterling:'has been drinking double brandies in the Billiard Room and muttering about torn ledger pages',
  beatrice:'glides between the Conservatory and the upstairs bedrooms watching every door latch',
  evelyn:'slips upstairs toward the Master Suite and guest bedrooms long after the piano falls silent',
  clara:'keeps Guest Bedroom 1 locked while developing glass-plate photographs of this household\'s secrets',
  algernon:'darts between the Trophy Room and the Attic clutching his cyanide specimen jars like a miser',
  mercer:'carries those estate ledgers under his arm like a shield and whispers with Finch by the stables',
  henry:'cannot stay out of the upstairs bedrooms or the brandy decanter, and his hands shake whenever debts are mentioned',
  pendelton:'guards the cellar keys and shields Mrs. Higgins and young Elisabeth like a father hen',
  elisabeth:'jumps at every shadow in the West Corridor and slips down to cry on Mrs. Higgins\'s shoulder by the stove',
  higgins:'rules the kitchen with an iron ladle, slips hot tea to poor Elisabeth, and hides her pantry tally from His Lordship',
  thomas:'prowls the gates and the black lake jetty with a muddy lantern at hours no honest gardener keeps',
  finch:'watches the courtyard from the stable arch with motor-oil on his gloves and Mr. Mercer\'s hush money in his pocket'
};

function relOpinion(k,o){
  const R=GAME.rel,c=S.case;if(!c)return[];
  const L=[],on=agName(o),a=c.al&&c.al[k],sn=S.sim&&S.sim.npcSeen&&S.sim.npcSeen[k]&&S.sim.npcSeen[k][o];
  const snText=()=>{
    if(!sn||!sn.scene)return null;
    const sName=tr(GAME.case.sn[sn.scene]||sn.scene);
    const where=typeof vaguePlace==='function'?vaguePlace(sn.scene):('in the '+sName);
    const when=typeof vagueTime==='function'?vagueTime(sn.t):tr('not long ago');
    const cName=typeof vagueWho==='function'?vagueWho(o):on;
    if(sn.scene===S.scene&&typeof agPresent==='function'&&agPresent(o,S.scene))
      return tr('{n} is right here in the room with us, {sir}.').replace('{n}',cName);
    if(sn.to){
      const toWhere=typeof vaguePlace==='function'?vaguePlace(sn.to):('toward the '+tr(GAME.case.sn[sn.to]||sn.to));
      return tr('If you\'re looking for {n}, I believe I saw them {s} {t}, heading {to}.').replace('{n}',cName).replace('{s}',where).replace('{t}',when).replace('{to}',toWhere);
    }
    return tr('Hard to keep track of everyone tonight, {sir}, though I think I passed {n} {s} {t}.').replace('{n}',cName).replace('{s}',where).replace('{t}',when);
  };
  const bodyConfirmed=(o===c.v&&c.found&&c.found.body)||(typeof caseKills==='function'&&caseKills().some(m=>m.k===o&&m.found));
  if(bodyConfirmed){
    const dCustom=ROLEPLAY_DEATH_LINES[k]&&(ROLEPLAY_DEATH_LINES[k][o]||ROLEPLAY_DEATH_LINES[k]._);
    if(dCustom){for(const [spk,tx,em] of dCustom)L.push([spk,tr(tx).split('{n}').join(on),c.k===k?'lying':em])}
    const m=relMotive(R||{},k,o);
    if(m)L.push([k,tr('Everyone knows there was {m} between {n} and me — yet I never wished it to end in murder.').replace('{m}',tr(m).toLowerCase()).replace('{n}',on),c.k===k?'lying':'sad']);
    else if(!dCustom)L.push([k,tr('A dreadful fate for {n}. This house will never recover from tonight.').replace('{n}',on),c.k===k?'lying':'sad']);
    const wLine=snText();if(wLine){L.push([k,wLine,c.k===k?'lying':'unaffected']);caseLog('seen_'+k+'_'+o,k,wLine)}
    return L;
  }
  if(c.presumedDead&&c.presumedDead[o]){
    const gRoom=c.gather&&c.gather.scene?tr(GAME.case.sn[c.gather.scene]||c.gather.scene):tr('the room');
    L.push([k,tr('Since {n} failed to join us in the {s}, I fear we must presume {n} is dead.').split('{n}').join(on).replace('{s}',gRoom),'frightened']);
    const m=relMotive(R||{},k,o);
    if(m)L.push([k,tr('Everyone knows there was {m} between {n} and me — yet I never wished it to end in murder.').replace('{m}',tr(m).toLowerCase()).replace('{n}',on),c.k===k?'lying':'sad']);
    const wLine=snText();if(wLine){L.push([k,wLine,c.k===k?'lying':'unaffected']);caseLog('seen_'+k+'_'+o,k,wLine)}
    return L;
  }
  const sharedAlibi=!!(a&&a.w&&a.w.includes(o));
  if(sharedAlibi){
    const pl=tr(GAME.case.sn[a.s]||a.s);
    L.push([k,tr('As I told you, {n} was with me in the {s}. We did not let each other out of sight.').replace('{n}',on).replace('{s}',pl),'positive']);
  }
  const pairCustom=ROLEPLAY_PAIR_OPINIONS[k+'>'+o];
  if(pairCustom){
    for(const [spk,tx,em] of pairCustom){
      const s=tr(tx).split('{n}').join(on);
      L.push([spk,s,em]);
    }
    caseLog('rel_'+k+'_'+o,k,L[L.length-1][1]);
  }else{
    const t=R?relTr(k,o):0;
    let edge=null;if(R)for(const e of R.e||[])if(e.a===k&&e.b===o||e.a===o&&e.b===k){edge=e;break}
    if(t>=2){
      const s=tr('I would vouch for {n} in a heartbeat. {n} would never hurt a soul.').split('{n}').join(on);
      L.push([k,s,'happy']);caseLog('rel_'+k+'_'+o,k,s);
    }else if(t<=-2){
      const s=tr('If you want my opinion, look to {n}. I would not trust {n} an inch.').split('{n}').join(on);
      L.push([k,s,'threatened']);caseLog('rel_'+k+'_'+o,k,s);
    }else if(edge&&edge.l){
      L.push([k,tr('Regarding {n} — {l}. Make of that what you will, {sir}.').replace('{n}',on).replace('{l}',tr(edge.l)),t<0?'threatened':'unaffected']);
    }else if(ROLEPLAY_SPEAKER_STYLE[k]&&ROLEPLAY_TARGET_HABIT[o]){
      const row=ROLEPLAY_SPEAKER_STYLE[k](on,tr(ROLEPLAY_TARGET_HABIT[o]));
      L.push(row);caseLog('rel_'+k+'_'+o,k,row[1]);
    }else if(t>0){
      L.push([k,tr('{n} has always seemed respectable enough to me, {sir}.').replace('{n}',on),'positive']);
    }else if(t<0){
      L.push([k,tr('There has been some tension with {n}, I cannot deny it.').replace('{n}',on),'threatened']);
    }else if(!sharedAlibi){
      L.push([k,tr('I must confess I don\'t know much about {n} personally, {sir}.').replace('{n}',on),'unaffected']);
    }
  }
  // Witnessed whereabouts / last seen report
  if(!sharedAlibi||(sn&&sn.scene&&sn.scene!==a.s)){
    const wLine=snText();
    if(wLine){
      const sameRoomNow=sn&&sn.scene===S.scene&&typeof agPresent==='function'&&agPresent(o,S.scene);
      L.push([k,wLine,sameRoomNow?'frightened':'unaffected']);
      caseLog('seen_'+k+'_'+o,k,wLine);
      if(sn&&sn.scene&&!sameRoomNow&&typeof npcRoomStatus==='function'){
        const st=sn.status||npcRoomStatus(o,sn.scene);
        const sName=tr(GAME.case.sn[sn.scene]||sn.scene);
        if(st==='forbidden'){
          const ex=tr('And frankly, {sir}, what on earth was {n} doing in the {s}? {n} has no business there whatsoever!').split('{n}').join(on).replace('{s}',sName);
          L.push([k,ex,'threatened']);
          caseLog('oon_'+k+'_'+o,k,ex);
        }else if(st==='out_of_norm'){
          const ex=tr('It struck me as rather odd, {sir} — one rarely sees {n} lingering in the {s} at an hour like this.').replace('{n}',on).replace('{s}',sName);
          L.push([k,ex,'unaffected']);
          caseLog('oon_'+k+'_'+o,k,ex);
        }
      }
    }else if(!sharedAlibi){
      L.push([k,tr('I haven\'t seen where {n} has been at all this evening, {sir}.').replace('{n}',on),c.k===k&&o===c.v?'lying':'unaffected']);
    }
  }
  return L;
}
