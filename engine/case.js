// Engine: murder-mystery case generator. Inactive unless the game defines GAME.case.
// A seeded generator picks victim, murderer, motive, means and murder room from the authored pool (or a fixed story),
// places the body, the weapon and motive clues (real and red herrings), and gives every suspect an alibi.
// caseGen() is pure (no engine state) so the editor can preview seeds and check solvability with the same code.
//
// GAME.case = {pick:'random'|'stories'|'menu', seed, sus:[agent keys], vic:[keys], sn:{scene:name}, places:[scenes for alibis],
//   rooms:[{id,s,x,y}], mo:[{id,who,vs,n,s,x,y,hn,look}], me:[{id,n,c,item,s,x,y,hn,look}], st:[{n,v,k,m,w,r}],
//   more:{on,after,every,max,tg:[keys]}  (optional) the murderer strikes again, see "more murders" below}

// ---------- generator (pure) ----------
function caseRng(seed){let h=1779033703;for(const ch of String(seed))h=Math.imul(h^ch.charCodeAt(0),3432918353),h=h<<13|h>>>19;
  let a=h>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// Every valid (victim, killer, motive, means, room); a story fixes some of them.
function caseCombos(C,st){st=st||{};const out=[],vPool=st.v?[st.v]:C.vic;
  for(const v of vPool)for(const k of C.sus)if(k!==v&&(!st.k||st.k===k))
    for(const m of C.mo)if(m.who===k&&(!m.vs||m.vs===v)&&(!st.m||st.m===m.id))
      for(const w of C.me)if(!st.w||st.w===w.id)for(const r of C.rooms)if(!st.r||st.r===r.id)out.push({v,k,m:m.id,w:w.id,r:r.id});
  return out}
// Alibis: innocents with a motive of their own (red herrings) are always vouched for by someone, so the only suspect
// with both a motive and no alibi is the murderer. Innocents without a motive may have been alone.
function caseGen(C,seed,story,R){const rnd=caseRng(seed),pk=a=>a[rnd()*a.length|0],st=story!=null&&story>=0?C.st[story]:null;
  const all=caseCombos(C,st);if(!all.length)return null;const c=pk(all),room=C.rooms.find(r=>r.id===c.r);
  const inn=C.sus.filter(s=>s!==c.k&&s!==c.v);for(let i=inn.length-1;i>0;i--){const j=rnd()*(i+1)|0;[inn[i],inn[j]]=[inn[j],inn[i]]}
  const her={};for(const s of inn){const ms=C.mo.filter(m=>m.who===s&&(!m.vs||m.vs===c.v));if(ms.length)her[s]=pk(ms).id}
  if(R&&typeof relMotive==='function')for(const s of inn)if(!her[s]){const n=relMotive(R,s,c.v);if(n)her[s]='rel:'+n}
  let pl=(C.places||[]).filter(s=>s!==room.s);if(!pl.length)pl=[room.s];
  const al={},alone=inn.filter(s=>!her[s]&&rnd()<.4),grp=inn.filter(s=>!alone.includes(s)),groups=[];
  for(let i=0;i<grp.length;i+=2)groups.push(grp.slice(i,i+2));
  if(groups.length>1&&groups[groups.length-1].length===1)groups[groups.length-2].push(groups.pop()[0]);
  for(const g of groups){const s=pk(pl);for(const x of g)al[x]=g.length>1?{w:g.filter(y=>y!==x),s}:{w:[],s,staff:1}}
  for(const x of alone)al[x]={w:[],s:pk(pl),alone:1};
  al[c.k]={w:[],s:pk(pl),alone:1};
  return{...c,s:room.s,x:room.x,y:room.y,her,al,seed:String(seed),story:st?story:-1,env:st&&st.env||'standard',title:st&&st.n||''}}

// ---------- runtime ----------
const CASE_CAUSE={blunt:'Struck on the head with something heavy.',stab:'Stabbed. A single, deep wound.',shot:'Shot at close range.',
  poison:'Not a mark on the body — but the lips are blue. Poison.',strangle:'Bruises around the throat. Strangled.',drown:'Soaked through. Drowned.',
  fall:'A terrible fall. The neck is broken.',impact:'A terrible fall. The neck is broken.',burn:'Badly burned.',car:'Crushed, as if run down.'};
const caseMo=id=>GAME.case.mo.find(m=>m.id===id),caseMe=id=>GAME.case.me.find(m=>m.id===id);
const caseKills=()=>S.case&&S.case.kills||[];
const caseDead=k=>!!S.case&&(S.case.v===k||caseKills().some(m=>m.k===k));
const caseAlive=k=>!caseDead(k);
const caseDeadKnown=k=>!!S.case&&(S.case.v===k||caseKills().some(m=>m.k===k&&m.found));
function caseIs(t,v){const c=S.case;if(!c)return false;return t==='v'?c.v===v:t==='k'?c.k===v:t==='r'?c.s===v:t==='w'?c.w===v:t==='m'?c.m===v:false}
// Text tokens, resolved in every translated string: {victim} {killer} {room} {means} {motive}.
function caseTok(s){const c=typeof S!=='undefined'&&S&&S.case;if(!c||typeof s!=='string'||s.indexOf('{')<0)return s;
  return s.replace(/\{(victim|killer|room|means|motive)\}/g,(_,t)=>t==='victim'?agName(c.v):t==='killer'?agName(c.k):
    t==='room'?tr(GAME.case.sn[c.s]||c.s):t==='means'?tr((caseMe(c.w)||{}).n||''):tr((caseMo(c.m)||{}).n||''))}

function caseStart(story,seed){const C=GAME.case;if(!C)return;
  if(seed==null||seed==='')seed=C.seed||String(Math.random()*1e6|0);
  const g=caseGen(C,seed,story,GAME.rel);if(!g){S.case=null;console.warn('GAME.case: no valid victim/killer/motive/means/room combination');return}
  S.case={...g,found:{},heard:{},met:{},mentioned:{},asked:{},presumedDead:{},gather:null};if(typeof relStart==='function')relStart();caseApply();S.ckpt=snapshot()}
function caseApply(){const c=S.case;if(!c||!S.sim)return;
  c.met=c.met||{};c.mentioned=c.mentioned||{};c.asked=c.asked||{};c.presumedDead=c.presumedDead||{};
  if(!c._envInit&&typeof actSt==='function'){
    c._envInit=1;
    const A=actSt(),lo=c.env==='power_out'||c.env==='dark_storm'||c.env==='all_out'||c.env==='midnight_storm';
    if(lo)for(const k in SCENES)if(!(typeof FRAME_ENV!=='undefined'&&FRAME_ENV[k]&&FRAME_ENV[k].ext))A.off[k]=1;
  }
  for(const k of[c.v,...caseKills().map(m=>m.k)]){const a=S.sim.ag[k];if(a){a.gone=true;a.i=1e9;a.st=null;a.bub=null}}
  // Seed initial shared-room / shared-alibi sightings so NPCs know whom they were with earlier in the evening
  S.sim.npcSeen=S.sim.npcSeen||{};
  const t0=Math.floor(S.sim.clock||540);
  for(const k of Object.keys(c.al||{})){
    const al=c.al[k];if(!al)continue;
    S.sim.npcSeen[k]=S.sim.npcSeen[k]||{};
    for(const w of al.w||[])if(!S.sim.npcSeen[k][w])S.sim.npcSeen[k][w]={t:t0,scene:al.s,to:null};
  }
  const ags=Object.keys(S.sim.ag||{}).filter(k=>!S.sim.ag[k].gone);
  for(let i=0;i<ags.length;i++)for(let j=i+1;j<ags.length;j++){
    const a=ags[i],b=ags[j],sa=S.sim.ag[a].scene,sb=S.sim.ag[b].scene;
    if(sa&&sa===sb){
      (S.sim.npcSeen[a]=S.sim.npcSeen[a]||{})[b]={t:t0,scene:sa,to:null};
      (S.sim.npcSeen[b]=S.sim.npcSeen[b]||{})[a]={t:t0,scene:sb,to:null};
    }
  }
}
function caseLoad(d){S.case=d?JSON.parse(JSON.stringify(d)):null;caseApply()}

function caseButlerIntro(){return (typeof GAME==="undefined"?null:GAME.household)?.intro?.()}
// ---------- butler guest gathering in common social rooms ----------
const SOCIAL_ROOMS=(typeof GAME==="undefined"?null:GAME.household)?.rooms||[], GATHER_SPOTS=(typeof GAME==="undefined"?null:GAME.household)?.spots||[[480,410]];

function caseGatherGuests(rm){
  const c=S.case,M=S.sim;if(!c||!M)return;
  if(typeof chaseStop==='function')chaseStop();
  const rName=tr(GAME.case.sn[rm]||rm);
  const allChars=[c.v,...Object.keys(c.al||{})].filter((x,i,a)=>x&&a.indexOf(x)===i);
  const missing=allChars.filter(x=>caseDead(x));
  c.presumedDead=c.presumedDead||{};
  for(const mk of missing){
    c.presumedDead[mk]=1;
    c.mentioned[mk]=1;
    caseLog('presumed_'+mk,'pendelton',tr('{n} failed to join the gathering in the {s} — presumed dead.').replace('{n}',agName(mk)).replace('{s}',rName));
  }
  c.gather={active:true,scene:rm,startClock:Math.floor(M.clock),arrivedAll:false,reported:false,missing,playerInRoom:S.scene===rm};
  const liv=Object.keys(M.ag).filter(k=>!caseDead(k));
  liv.forEach((nk,idx)=>{
    const a=M.ag[nk];if(!a)return;
    a.gone=false;a.st=null;a.bub=null;
    const sp=GATHER_SPOTS[idx%GATHER_SPOTS.length];
    const gx=sp[0],gy=sp[1],gf=gx<480?1:-1;
    const rt=a.scene===rm?[]:(typeof sceneRoute==='function'?sceneRoute(a.scene,rm):null)||[];
    const here=a.scene===rm&&Math.hypot(a.x-gx,(a.y||420)-gy)<18;
    a.gather={scene:rm,x:gx,y:gy,face:gf,route:rt.slice(),tr:null,path:null,goal:null,arrived:here};
    if(here){a.x=gx;a.y=gy;a.face=gf;a.moving=false;a.dir='side'}
  });
  S.dialog=null;
  const L=[
    ['player',tr('Pendelton, please ring the household bells and gather all the guests in the {s}.').replace('{s}',rName)],
    ['pendelton',tr('At once, {sir}. I shall summon every guest and servant to the {s} immediately.').replace('{s}',rName)],
    ['pendelton',tr('Anyone who does not answer the bell... I fear we must presume the worst.')]
  ];
  says(L,()=>{
    caseEndTalk('pendelton');
    const missTxt=missing.length?tr(' ({n} missing — presumed dead)').replace('{n}',missing.map(agName).join(', ')):'';
    toast(tr('Guests are moving to the {s}...').replace('{s}',rName)+missTxt);
  });
}

function caseLeaveGatherRoom(){
  const c=S.case,M=S.sim;if(!c||!c.gather||!M)return;
  const rName=tr(GAME.case.sn[c.gather.scene]||c.gather.scene);
  c.gather=null;
  for(const k in M.ag){const a=M.ag[k];if(a){a.gather=null;a.st=null;a.bub=null}}
  toast(tr('As you leave the {s}, the guests return to their own business.').replace('{s}',rName));
}

function caseDismissGather(){
  const c=S.case,M=S.sim;if(!c||!M)return;
  c.gather=null;
  for(const k in M.ag){const a=M.ag[k];if(a){a.gather=null;a.st=null;a.bub=null}}
  S.dialog=null;
  const L=[
    ['player',tr('Thank you, Pendelton. You may dismiss the gathering and let everyone return to their quarters.')],
    ['pendelton',tr('Very good, {sir}. I shall let the household know they may disperse.')]
  ];
  says(L,()=>{caseEndTalk('pendelton');toast(tr('The gathering has been dismissed.'))});
}

// ---------- ambient personality banter, context-aware idle sentences & NPC-to-NPC call-and-response ----------
const NPC_BANTER=(typeof GAME==="undefined"?null:GAME.household)?.banter||{_default:["It has been quite an evening."]};
const NPC_IDLE_CONTEXT={
  alistair:{
    weather:'Listen to that rain lashing the casements — the culvert by the south gates will be six inches under water by midnight.',
    drink:'Ah... nothing like a dram of aged Highland single malt to keep the moorland damp out of one\'s marrow.',
    old_chap:'I\'d say, old chap, the damp in this wainscoting is enough to warp a pair of Purdey shotguns.',
    war:'During the War I sat on the Ministry of Munitions shipping board in Whitehall — moving forty colliers through U-boat waters was simpler than ruling this house.',
    news1920s:'Did you read The Morning Post? Winston has put the pound sterling back on the Gold Standard, and the coal pits are already muttering about a strike.',
    brag:'Three Dukes and the Director of Sotheby\'s begged me to part with my 1878 claret and my Holbein miniatures last season — naturally, I turned them all down flat.'
  },
  sterling:{
    weather:'By Jove, listen to that gale! Reminds me of the monsoon in Poona in ninety-seven — rain coming down like stair-rods, what?',
    drink:'A generous dram of smoky Scotch in cut crystal — I\'d say, old chap, there is no finer medicine on God\'s earth!',
    old_chap:'I\'d say, old chap, pass the Swan Vestas if you have \'em — a man thinks twice as clearly behind a good Havana corona.',
    war:'Odd thing to say, I suppose, but some nights I miss the War... This one time in the War, near Messines Ridge in \'17, a shell took the roof off our dugout while we were pouring the port — and not a single subaltern spilled a drop!',
    news1920s:'The papers are full of Locarno pacts and modern jazz bands — give me a regimental march and a copy of The Morning Post any day!',
    brag:'Did I ever tell you how I bagged a ten-foot man-eating tiger in Rajputana from the howdah of a bolting elephant? Single shot with a Holland & Holland express rifle, what!'
  },
  beatrice:{
    weather:'This moorland tempest is rattling every leaded pane in the gallery. One can feel the draught right through one\'s shawl.',
    drink:'Mmm... warm and comforting Darjeeling tea in Crown Derby bone china. Nothing else truly settles the nerves on such a night.',
    old_chap:'One used to visit country houses for bridge and polite conversation, not to be catechised in draughty corridors.',
    war:'In nineteen-fifteen we turned the Drawing Room into a convalescent ward for officers. Young men had manners then — nobody played wireless jazz at midnight.',
    news1920s:'Ever since Mr. Howard Carter opened King Tutankhamun\'s burial chamber at Luxor and poor Lord Carnarvon died in Cairo, I have believed in curses.',
    brag:'Before the War, the Duchess of Devonshire herself asked for a cutting of my black Cattleya orchids — there is not another private glasshouse in Yorkshire to rival mine.'
  },
  evelyn:{
    weather:'God, listen to the rain hammering the glass! If this storm washes out the road to York, we shall all be buried alive in the country.',
    drink:'A glass of dry Amontillado sherry — or better yet, a gin and tonic with lime. Warm and comforting in its own wicked way, darling.',
    old_chap:'I say, darling, has anyone a gold-tipped Virginia cigarette? My silver case is down to its very last one.',
    war:'In \'17 we sang three shows a day at the Alhambra for the troop trains leaving Victoria. Every boy in the stalls looked at the stage lights as if he were memorising London.',
    news1920s:'Have you seen young Noël Coward in The Vortex in the West End? Half Mayfair was scandalised, darling, and the other half booked boxes for Tuesday!',
    brag:'On my opening night at the Gaiety, darling, three earls and a shipping millionaire sent so many white roses to my dressing room that the stage doorkeeper couldn\'t shut the door!'
  },
  clara:{
    weather:'The wind off the moor sounds almost human in the chimneys tonight. Even the telegraph wires down the lane must be humming.',
    drink:'Mmm... warm and comforting tea. Honestly, a steaming cup of China tea is the best friend a working journalist ever had.',
    old_chap:'I\'d say, old thing, if the lights flicker once more I shall keep my Ever Ready pocket torch in my hand all evening.',
    war:'This one time in the War, when I drove a V.A.D. ambulance near Étaples in \'18, three Gotha bombers came over in the rain — yet the orderlies never stopped brewing hot cocoa in tin mugs.',
    news1920s:'Everyone on the train from King\'s Cross was bent over the Sunday Express crossword puzzle — seven letters across for an Egyptian pharaoh!',
    brag:'When I broke the Marconi share scandal for the Gazette last winter, two Cabinet secretaries tried to buy up the morning edition before it hit the Strand!'
  },
  algernon:{
    weather:'I\'d say, old chap, the mercury in the hall barometer has tumbled half an inch since dinner — a textbook cyclonic depression over the Pennines!',
    drink:'Ah, warm and comforting tea with a slice of lemon — though I confess I wouldn\'t say no to a small dram of Alistair\'s port to fortify the spirit.',
    old_chap:'I say, old chap, my wire-rimmed spectacles keep fogging up every time I step out of the Conservatory into this chilly corridor.',
    war:'This one time in the War, while patrolling Hampstead Heath as a Special Constable during a zeppelin alert in \'16, I discovered a wholly unrecorded water-beetle by the searchlight battery!',
    news1920s:'We went down to the British Empire Exhibition at Wembley in the summer — saw the Palace of Engineering and the Prince of Wales sculpted entirely in Canadian butter!',
    brag:'Did I mention that the Keeper of Entomology at South Kensington called my Goliathus scarab monograph a stroke of genius? Bagged the specimen myself up the Limpopo — or near enough, what!'
  },
  mercer:{
    weather:'With this deluge sweeping the moors, the low road to the railway station will be impassable before dawn.',
    drink:'Warm vintage cognac in a balloon glass... nothing like a quiet dram to steady a man\'s pulse when the world turns upside down.',
    old_chap:'I\'d say, old chap, my gold hunter pocket watch has never lost a second in twenty years, yet tonight every minute feels like an hour.',
    war:'During the War, the War-Loan conversions and death-duty schedules in Chancery Lane nearly ruined half the ancient entails in England. I spent Armistice night balancing trust ledgers by candlelight.',
    news1920s:'Did you see the City column in The Morning Post? Since Churchill restored the Gold Standard at four dollars eighty-six, credit in Threadneedle Street has been tight as a drum.',
    brag:'In thirty years at the Chancery Bar, no King\'s Counsel has ever overturned a single trust settlement drafted by my hand.'
  },
  henry:{
    weather:'Dash this Yorkshire weather! Rain coming down in buckets and the wind howling like a banshee round the billiard-room skylights.',
    drink:'Ah... nothing like a dram of thirty-year-old brandy to put stiffness back into a chap\'s spine, what?',
    old_chap:'I\'d say, old chap, this house is a regular ice-box — if the pater hadn\'t locked the best cigars up, a fellow might bear it better.',
    war:'Funny thing, old chap — some nights I actually miss the War. This one time in the War, in the RFC at Saint-Omer in \'18, my Sopwith Camel lost oil pressure over Arras and I glided dead-stick into a French general\'s turnip patch!',
    news1920s:'Mrs. Meyrick\'s 43 Club in Gerrard Street was raided by Scotland Yard again last week — three peers of the realm had to shinny out the pantry skylight in white tie and tails!',
    brag:'I lapped the outer circuit at Brooklands at ninety-four miles an hour in Sammy Davis\'s three-litre Bentley last month — left the whole racing club eating my castor-oil smoke, what!'
  },
  pendelton:{
    weather:'A most tempestuous night on the moor. I have placed extra brass drip-trays beneath the East Gallery casements.',
    drink:'There is nothing quite so restorative as a cup of warm and comforting tea in the Servants\' Hall once the silver salvers are cleared.',
    old_chap:'When the barometer falls this low at Ashworth, the upstairs call-bells ring twice as often and tempers grow twice as short.',
    war:'In nineteen-seventeen, when every footman on the estate was in Flanders with the West Ridings, I tended thirty-four rooms alone. One learned that routine is the armour of the soul.',
    news1920s:'Lord Alistair had a valve wireless set installed in the Master Suite to hear Savoy Hill 2LO, though in this storm it yields more static than music.',
    brag:'When the late King Edward dined at Ashworth in ought-six, His Majesty remarked that my decanting of the \'78 port was the finest north of St. James\'s.'
  },
  elisabeth:{
    weather:'Listen to the wind tearing at the ivy outside! On nights like this the whole manor groans like an old ship at sea.',
    drink:'Mmm... warm and comforting tea with a drop of milk. Mrs. Higgins always says a hot cup of tea mends everything short of a broken heart.',
    old_chap:'I\'ve polished six brass chambersticks since supper, and the draughts blow the candles out almost as fast as you light them.',
    war:'I was only a schoolgirl on the moor during the War, knitting grey worsted socks by tallow light and watching the coastal searchlights sweep the clouds.',
    news1920s:'The young ladies upstairs talk of bobbed hair and dancing the Charleston in London, while down here we\'re lucky if the wireless reaches the pantry.',
    brag:'My mother won first ribbon at the Skipton parish fair three years running for her fine tambour lace — she taught me every stitch before I came into service.'
  },
  higgins:{
    weather:'Hark at that rain! If the wind shifts north-east, the soot will blow straight down the kitchen chimney onto my clean range.',
    drink:'Here we are — warm and comforting tea, brewed strong in a brown earthenware pot. Worth all the fancy French claret in the cellar!',
    old_chap:'Thirty years I\'ve kept the kettle singing in this kitchen, and I can tell a guilty conscience by the way folks leave their teacups.',
    war:'Don\'t talk to me of the War — four years of ration books, bone-marrow dripping, and watching the telegraph boy bicycle up the lane while my nephew was at Ypres.',
    news1920s:'The butcher\'s boy says they\'ve got moving pictures in York now that practically talk, and women cutting their skirts up to the knee — heaven preserve us!',
    brag:'The Ritz Hotel in Piccadilly can keep its French chefs — the old Earl himself told me my raised Yorkshire game pie has no equal in the Three Ridings!'
  },
  thomas:{
    weather:'Black rain off the high moor and white water on the lake — I\'ve seen the jetty pilings go under in a squall like this.',
    drink:'Naught like a dram of dark whisky in a horn cup when the rain\'s soaked clean through your oilskin cape.',
    old_chap:'A brass storm lantern and dry boot-leather — that\'s all a man can trust after dark on these grounds.',
    war:'This one time in the War, when the timber corps requisitioned the north plantation in \'16, two of my young under-keepers went to the Somme and never came home.',
    news1920s:'Folks in the village inn talk of motor-buses and wireless sets from London, but out on the moor it\'s still the same wind and the same stone walls.',
    brag:'I can track a twelve-point stag across dry heather in a moonless fog — there isn\'t a poacher in the West Riding who\'s ever got past Old Thomas.'
  },
  finch:{
    weather:'Proper Pea-Souper turning into a cloudburst out there — the gravel drive by the south gates is running like a mill-race.',
    drink:'Give me a mug of warm and comforting tea — or a quick dram when the boss isn\'t looking — to take the chill off the garage.',
    old_chap:'I\'d say, old chap, if you don\'t keep a box of Swan Vestas in an oilskin pouch on a night like this, you\'ll never get a cigarette lit.',
    war:'Funny how a man\'s head works — sometimes I miss the War. This one time in the War, driving an Albion ammo lorry up the Menin Road in \'17, a whizz-bang blew my radiator cap into a ditch and we plugged it with bully-beef tins!',
    news1920s:'Did you read about Malcolm Campbell down at Pendine Sands? A hundred and fifty miles an hour in Blue Bird — and here\'s me nursing a six-cylinder Daimler through Yorkshire mud!',
    brag:'Give me a spanner and a feeler gauge, and I\'ll tune a six-cylinder Daimler sleeve-valve engine till you can balance a silver sixpence on the radiator cap at sixty miles an hour!'
  }
};

// Room-aware descriptions of what each NPC is doing so other NPCs can comment on their activities
const NPC_ROOM_ACT={
  alistair:{
    library:'pouring himself a glass of port beside the chess table in the Library',
    study:'checking the private trust ledgers under lock and key in the Study',
    master:'pacing between the jewel casket and the valve radio in the Master Suite',
    _:'nursing a glass of port and watching the household like a hawk'
  },
  sterling:{
    parlor:'puffing a Havana cigar and warming a brandy snifter by the Parlor hearth',
    billiard:'lining up a cannon shot with a Havana corona between his teeth in the Billiard Room',
    guest2:'pacing the floorboards in Guest Bedroom 2 with his hands behind his back',
    _:'standing at military attention with a dram of Scotch in hand'
  },
  beatrice:{
    drawing:'sipping dry Amontillado sherry in the Drawing Room and watching the corridor',
    conservatory:'tending her nightshade bell-jars and orchids in the Conservatory',
    nursery:'lingering among the old rocking-horse and faded portraits in the Nursery',
    guest2:'speaking in hushed tones behind the door of Guest Bedroom 2',
    _:'gliding through the draughty halls with her shawl drawn tight'
  },
  evelyn:{
    drawing:'playing a half-finished West End jazz tune at the Drawing Room piano with a sherry glass nearby',
    master:'touching up her carmine lipstick by the vanity mirror in the Master Suite',
    guest1:'smoking a gold-tipped Virginia cigarette by the window in Guest Bedroom 1',
    _:'tapping her silver cigarette holder and humming a Savoy Orpheans melody'
  },
  clara:{
    guest1:'developing glass-plate camera negatives in the washstand tray of Guest Bedroom 1',
    stable:'inspecting the muddy tyre tracks and motorcar lamps out in the Stable Yard',
    drawing:'jotting rapid Gregg shorthand into her reporter\'s notebook in the Drawing Room',
    _:'scribbling notes into her Fleet Street notebook whenever she thinks nobody is looking'
  },
  algernon:{
    trophy:'peering through his brass magnifying lens at the Goliathus beetles in the Trophy Room',
    conservatory:'examining the glass apothecary stoppers among the ferns in the Conservatory',
    nursery:'searching the dusty toy cupboards in the old Nursery',
    attic:'rummaging through the old steamer trunks up in the Attic',
    _:'adjusting his wire-rimmed spectacles and clutching a specimen jar'
  },
  mercer:{
    study:'poring over red-ink balance sheets through his gold-wire spectacles in the Study',
    library:'comparing Chancery Lane draft clauses beneath the Library reading lamp',
    guest2:'conferring in a low, urgent murmur in Guest Bedroom 2',
    stable:'checking the chauffeur\'s mileage log out in the Stable Yard',
    _:'clutching his leather ledger portfolio as if his life depended on it'
  },
  henry:{
    billiard:'chalking his Burroughes & Watts billiard cue and nursing a brandy in the Billiard Room',
    master:'lingering nervously near the dressing table in the Master Suite',
    guest1:'pacing outside the dressing screen in Guest Bedroom 1',
    parlor:'pouring himself another stiff brandy from the Parlor tantalus',
    _:'smoothing his evening cuffs and looking for a fresh dram'
  },
  pendelton:{
    foyer:'standing by the Foyer grandfather clock with his brass handbell and key-ring',
    landing:'checking the chamber candlesticks along the Upper Landing balustrade',
    kitchen:'inspecting the silver drinks salver by the Kitchen dresser',
    servants:'reviewing the leather-bound call-bell timing log in the Servants\' Hall',
    _:'making his silent rounds with thirty years of butler\'s precision'
  },
  elisabeth:{
    westcorr:'folding fresh linen with trembling hands in the West Corridor',
    kitchen:'warming her fingers over a comforting cup of tea in the Kitchen',
    servants:'polishing the brass chambersticks at the Servants\' Hall table',
    landing:'hurrying past the upstairs bedroom doors on the Upper Landing',
    _:'starting at every creak of the wainscoting as she carries her tray'
  },
  higgins:{
    kitchen:'keeping the kettle on the boil and the coal range roaring in the Kitchen',
    scullery:'scrubbing the copper saucepans in the Scullery sink',
    servants:'pouring hot, sweet Darjeeling tea in the Servants\' Hall',
    cellar:'counting the dusty claret and vintage port bins down in the Wine Cellar',
    _:'wiping her floury apron and muttering about the upstairs gentry'
  },
  thomas:{
    gates:'trimming the wick of his brass storm lantern out by the South Front Gates',
    stable:'leaning his hunting rifle against the timber post in the Stable Yard',
    woodland:'patrolling the soaked bracken along the Woodland Path',
    jetty:'checking the mooring rope on the rowboat down at the North Lake Jetty',
    _:'shaking moorland rain from his oilskins and muttering about the lake wind'
  },
  finch:{
    stable:'wiping down the warm bonnet of the Daimler with an oily rag in the Stable Yard',
    gates:'shining his 1920s electric torch along the flooded gravel drive at the Gates',
    kitchen:'warming his hands over a steaming mug of tea by the Kitchen range',
    servants:'checking his chauffeur\'s mileage log in the Servants\' Hall',
    _:'tapping a box of Swan Vestas in his coat pocket'
  }
};

const NPC_ACT_TEMPLATES={
  alistair:'I\'d say, old chap, have you noticed {n} {act}? Most peculiar behaviour under my roof.',
  sterling:'I\'d say, old chap — I just spotted {n} {act}. Dashed rum behaviour at this hour, what?',
  beatrice:'Between ourselves, I observed {n} {act}. People in this house have lost all sense of composure.',
  evelyn:'Darling, did you notice {n} {act}? Everyone at Ashworth has such restless little habits tonight.',
  clara:'From a reporter\'s eye, it is hard not to notice {n} {act}. Everyone is leaving traces tonight.',
  algernon:'I say, old thing — I happened to see {n} {act}. Quite a study in nervous habits, what?',
  mercer:'As a matter of strict observation, I noticed {n} {act} not long ago.',
  henry:'I say, old chap, did you see {n} {act}? Makes a fellow wonder what they\'re really up to.',
  pendelton:'If I may observe discreetly, {n} was just seen {act}. A butler notices every break in routine.',
  elisabeth:'Begging your pardon, I saw {n} {act} just a little while ago, and it gave me quite a turn.',
  higgins:'Bless my soul, there\'s {n} {act} — as if we haven\'t enough commotion in the house tonight!',
  thomas:'Aye, I clocked {n} {act}. Folks think an old gamekeeper\'s blind in the dark, but I see plenty.',
  finch:'Bit of a rum do — I spotted {n} {act} not ten minutes back.'
};

// Character-voiced call-and-response replies when another NPC {n} in the same room speaks on a topic
const NPC_TOPIC_REPLIES={
  alistair:{
    weather:'Quite so, {n} — the Ashworth roof has weathered three centuries of Yorkshire gales, though tonight\'s storm is trying its best.',
    drink:'A sound sentiment, {n}. Whether it is Darjeeling below stairs or thirty-year malt in the Library, a warm glass keeps the spine straight.',
    old_chap:'Indeed, {n}. At least someone under this roof can still hold a civilised conversation.',
    war:'The War changed everything, {n} — taxes, estates, and the price of coal. Nothing has been settled since nineteen-eighteen.',
    news1920s:'The papers are full of alarms, {n}, from Churchill\'s Gold Standard to City trusts. A landowner must guard his own.',
    activity:'You have sharp eyes, {n}. Nobody in my house moves tonight without a reason of their own.',
    brag:'Spare us the trumpet-blowing, {n} — half the triumphs people boast of in this house wouldn\'t survive a five-minute audit.'
  },
  sterling:{
    weather:'Spot on, {n}! Haven\'t heard thunder like that since the relief of Ladysmith, I can tell you!',
    drink:'Hear, hear, {n}! Warm tea or a stiff dram of Scotch — finest rations in the Empire when the night turns foul, what?',
    old_chap:'Quite right, {n}, old chap! Keeps a fellow\'s chin up when the whole dashed manor is at sixes and sevens.',
    war:'By Jove, {n}, you speak the truth! Say what you will of the trenches at Ypres, a man knew his comrades in the line.',
    news1920s:'Too true, {n}! Between modern jazz on the wireless and Pharaoh\'s curses in Cairo, nineteen-twenty-five is a rum year indeed.',
    activity:'Good observation, {n}! In the regiment we\'d call that reconnaissance — keep your eyes peeled!',
    brag:'Hah! Capital yarn, {n}, old chap — though it scarcely holds a candle to the tiger I bagged outside Poona in \'ninety-eight!'
  },
  beatrice:{
    weather:'Pray do not remind me, {n} — the chill off the moor goes straight to one\'s joints.',
    drink:'Indeed, {n}. A cup of warm, comforting tea in proper china is the only civilised remedy left to us tonight.',
    old_chap:'Quite so, {n}. Though I fear good manners are becoming as scarce as dry firewood in this house.',
    war:'The War took the best of the old world, {n}, and left us with noisy motorcars and impossible death duties.',
    news1920s:'I quite agree, {n}. What with Tutankhamun\'s tomb and Mr. Coward\'s scandalous plays, London has lost its senses.',
    activity:'I noticed the very same thing, {n}. One cannot be too careful who is wandering the corridors tonight.',
    brag:'Really, {n}, must we listen to such shameless boasting when our nerves are already in shreds?'
  },
  evelyn:{
    weather:'Ugh, don\'t speak of the rain, {n} — the damp is taking every last wave out of my hair!',
    drink:'Cheers to that, {n}, darling! Warm tea or a splash of brandy — anything to take the chill off this mausoleum.',
    old_chap:'Too true, {n}, darling. At least we can still amuse ourselves with a bit of small talk while we wait.',
    war:'God, {n}, everyone who lived through seventeen and eighteen carries ghosts behind their eyes — we just learned to dance faster.',
    news1920s:'Honestly, {n}, I would trade this whole Yorkshire moor for five minutes of Savoy Orpheans jazz in Piccadilly!',
    activity:'How deliciously observant of you, {n}! Everyone in this house has a secret errand tonight.',
    brag:'Oh, bravo, {n}, darling! You tell that tall tale almost as convincingly as an actor on Shaftesbury Avenue!'
  },
  clara:{
    weather:'If the rain keeps rising like that, {n}, even the morning milk-cart won\'t reach the gates.',
    drink:'You\'re quite right, {n} — a cup of warm and comforting tea works wonders when the night grows this long.',
    old_chap:'I couldn\'t agree more, {n}. It\'s always the small details that give a house away.',
    war:'Anyone who saw the hospital tents in eighteen knows what real endurance looks like, {n}.',
    news1920s:'That story has been the talk of Fleet Street all week, {n} — nineteen-twenty-five is moving faster than the printing presses!',
    activity:'I made a note of that myself, {n}. People show their true colours when they think nobody is watching.',
    brag:'Careful what you boast about in front of a reporter, {n} — I might just check the facts in the morning clippings!'
  },
  algernon:{
    weather:'Fascinating meteorological specimen of a storm, {n}, old thing — though rather hard on the nerves!',
    drink:'Splendidly put, {n}! A warm and comforting cup of tea or a drop of port is pure ambrosia on a night like this.',
    old_chap:'My word, yes, {n}, old chap! Small mercies and small talk keep the wolves from the door, what?',
    war:'Ah, the War years were a queer chapters for all of us, {n} — ration cards, blackouts, and making do!',
    news1920s:'Quite right, {n}! Between Wembley, crosswords, and young Tutankhamun at Luxor, the twenties are never dull!',
    activity:'Most intriguing, {n}, old thing! You observe the household with the precision of a fellow naturalist.',
    brag:'Impressive, {n}, old thing — though wait until I tell you how I netted the Imperial Goliathus beetle single-handed in the tropics!'
  },
  mercer:{
    weather:'If the telephone wires come down in this gale, {n}, we shall be cut off from York until noon tomorrow.',
    drink:'I second that, {n}. A warm dram of cognac or a cup of hot tea is a practical necessity in this draught.',
    old_chap:'A fair point, {n}. Even in a crisis, one must maintain a modicum of composure.',
    war:'The War left a mountain of debt and broken entails across every county in England, {n}. We are still paying the bill.',
    news1920s:'The Morning Post was right about that, {n} — the financial tremors in London are felt all the way to Yorkshire.',
    activity:'A shrewd observation, {n}. In my profession, one learns never to ignore an unexplained movement.',
    brag:'In Chancery Lane, {n}, we prefer documentary evidence to grandiloquent claims.'
  },
  henry:{
    weather:'Foulest night of the autumn, {n}, old chap — wouldn\'t turn a hound out in it!',
    drink:'By Jove, yes, {n}! Nothing like a warm dram — or a hot cup of tea — to put heart back into a fellow.',
    old_chap:'Spot on, {n}, old thing! A bit of civilised chin-wagging beats staring at the wallpaper any day.',
    war:'Hah! Those were the days, {n} — when a chap\'s biggest worry was a misfiring magneto over Saint-Omer!',
    news1920s:'I heard the very same thing at my club in St. James\'s, {n}! Town is positively fizzing this season.',
    activity:'Glad I\'m not the only one who clocked that, {n}, old boy. Dash it all, everyone\'s skulking about tonight!',
    brag:'Oh, draw it mild, {n}, old chap! You\'ll be telling us next you won the Derby on a three-legged mule!'
  },
  pendelton:{
    weather:'Indeed, {n}. I have seldom heard the moorland wind beat so fiercely against the north wing.',
    drink:'Quite so, {n}. Whether it is warm, comforting tea on the silver salver or a decanter of port, I endeavour to keep the house supplied.',
    old_chap:'Very true, {n}. In thirty years of service, one learns that small courtesies hold a household together.',
    war:'Those were trying years for every household in the shire, {n}. One does not easily forget them.',
    news1920s:'The world outside Ashworth changes rapidly in nineteen-twenty-five, {n}, though the manor keeps its old ways.',
    activity:'Thank you for mentioning it, {n}. It is my duty to keep a quiet eye on all goings-on under this roof.',
    brag:'A most distinguished accomplishment, {n}, if I may say so.'
  },
  elisabeth:{
    weather:'Oh, {n}, every time the thunder cracks I feel as if the roof-beams are going to come right down on us!',
    drink:'Yes indeed, {n} — a cup of warm and comforting tea is a true blessing when your hands won\'t stop shivering.',
    old_chap:'You\'re very kind to say so, {n}. A friendly word means a great deal on a night like this.',
    war:'My brothers spoke of the War just like that, {n} — it seems a whole lifetime ago and yet only yesterday.',
    news1920s:'It sounds like another world altogether in the papers, {n}, compared to these dark corridors.',
    activity:'I saw it too, {n}! I kept my head down by the wainscoting, but you can\'t miss how restless everyone is.',
    brag:'My word, {n}, fancy that! Folks in the village would marvel to hear such a tale.'
  },
  higgins:{
    weather:'You may well say so, {n}! That moorland rain would soak through a stone wall tonight.',
    drink:'Bless you, {n} — a pot of warm and comforting tea off the kitchen hob is worth all the doctors in Yorkshire!',
    old_chap:'That\'s the truth and no mistake, {n}. Folks need a bit of plain sense when the house goes mad.',
    war:'Aye, {n}, we all did our bit in those dark years — ration books in the kitchen and prayers at the chapel rail.',
    news1920s:'Well I never, {n}! The things they print in the London papers nowadays would make my old mother spin in her grave.',
    activity:'Hmph! Nothing gets past us, {n}. Folks upstairs think nobody notices their comings and goings!',
    brag:'Fine words butter no parsnips, {n} — though I\'ll grant you know how to blow your own horn!'
  },
  thomas:{
    weather:'Aye, {n}, when the wind backs round to the north lake like that, we\'re in for three days of flood.',
    drink:'True enough, {n} — a warm dram or a mug of hot tea is the only thing that keeps the rheumatism from biting.',
    old_chap:'Right you are, {n}. Plain speaking is rare enough inside these walls tonight.',
    war:'Aye, {n}... nineteen-sixteen left a gap in every parish in the Riding. A man doesn\'t forget.',
    news1920s:'London can keep its gold standards and jazz bands, {n} — out here on the moor, stone and water don\'t change.',
    activity:'I reckoned you\'d seen that too, {n}. Plenty of folks treading where they\'ve no business tonight.',
    brag:'Aye, {n}, talk\'s cheap enough by a warm fire — out on the moor it\'s deeds that count.'
  },
  finch:{
    weather:'Too right, {n} — if that culvert by the lodge gates bursts, nobody\'s driving a motorcar out of here till Friday.',
    drink:'Spot on, {n}! A mug of warm tea or a quick nip of spirits puts the spark right back in your plugs.',
    old_chap:'Not half, {n}! A bit of regular talk keeps a chap from jumping at his own shadow.',
    war:'Strike me, {n}, it takes you right back to Flanders mud and tin hats, doesn\'t it?',
    news1920s:'That\'s nineteen-twenty-five for you, {n} — wireless aerials on the roof and a hundred and fifty miles an hour on the sands!',
    activity:'So you clocked that as well, {n}? Nobody\'s staying put in their own room tonight, and that\'s a fact.',
    brag:'Blimey, {n}, you\'ve got more brass than a Daimler radiator with a yarn like that!'
  }
};

function caseNpcActivityDesc(o){
  const M=S.sim,a=M&&M.ag&&M.ag[o];
  if(a&&a.actDesc)return tr(a.actDesc);
  const sc=a&&a.scene||S.scene||'drawing';
  const tbl=NPC_ROOM_ACT[o];
  if(!tbl)return tr('wandering through the {s}').replace('{s}',tr(GAME.case.sn[sc]||sc));
  return tr(tbl[sc]||tbl._);
}

const NPC_CASUAL_NAME=(typeof GAME==="undefined"?null:GAME.household)?.names||{}, NPC_VAGUE_PLACE=(typeof GAME==="undefined"?null:GAME.household)?.places||{};
function vagueWho(o){return tr(NPC_CASUAL_NAME[o]||agName(o))}
function vaguePlace(sc){return tr(NPC_VAGUE_PLACE[sc]||'somewhere in the house')}
function vagueTime(t){
  const M=S&&S.sim,age=M?Math.max(0,(M.clock||0)-(t||0)):20;
  if(age<8)return tr('just a moment ago');
  if(age<20)return tr('not long ago');
  if(age<40)return tr('a little while back');
  if(age<75)return tr('earlier on');
  return tr('some time ago');
}

function casePickIdleTopicAndLine(k){
  const c=S.case,M=S.sim;if(!c||!M)return{topic:'old_chap',line:'',target:null};
  c.chatterIdx=c.chatterIdx||{};
  const idx=c.chatterIdx[k]=((c.chatterIdx[k]||0)+1);
  const ctxTbl=NPC_IDLE_CONTEXT[k]||NPC_IDLE_CONTEXT.pendelton;
  // Build live NPC activity observations about other living NPCs
  const actObs=[];
  const ns=M.npcSeen&&M.npcSeen[k]||{};
  for(const o of Object.keys(M.ag||{})){
    if(o===k||caseDead(o))continue;
    const sn=ns[o];
    if(M.ag[o]&&(M.ag[o].scene===S.scene||(sn&&sn.scene))){
      const actStr=caseNpcActivityDesc(o);
      const tmpl=tr(NPC_ACT_TEMPLATES[k]||NPC_ACT_TEMPLATES.pendelton);
      actObs.push({target:o,line:tmpl.replace('{n}',vagueWho(o)).replace('{act}',actStr)});
    }
  }
  const topics=['weather','drink','old_chap','brag','war','news1920s','activity','gossip'];
  const pickTopic=topics[idx%topics.length];
  if(pickTopic==='activity'&&actObs.length){
    const ob=actObs[(idx>>1)%actObs.length];
    return{topic:'activity',line:ob.line,target:ob.target};
  }
  if(pickTopic==='gossip'){
    const l=caseChatterLine(k);
    return{topic:'old_chap',line:l,target:null};
  }
  const raw=ctxTbl[pickTopic]||ctxTbl.old_chap;
  return{topic:pickTopic,line:tr(raw),target:null};
}

function caseChatterLine(k){
  const c=S.case,M=S.sim;if(!c||!M)return'';
  c.chatterIdx=c.chatterIdx||{};
  // Build pool of hearsay gossip & live activity lines (strictly unrecorded in Notebook!)
  const gossip=[];
  const ns=M.npcSeen&&M.npcSeen[k]||{};
  for(const o of Object.keys(ns)){
    if(o===k)continue;
    const sn=ns[o];if(!sn||!sn.scene)continue;
    const on=vagueWho(o),where=vaguePlace(sn.scene),when=vagueTime(sn.t);
    if(sn.to){
      const toWhere=vaguePlace(sn.to);
      gossip.push(tr('I could have sworn {n} slipped off {to} {t}, though I didn\'t care to pry.').replace('{n}',on).replace('{to}',toWhere).replace('{t}',when));
      gossip.push(tr('Did {n} have some business {to}? I noticed them hurrying that way {t}.').replace('{n}',on).replace('{to}',toWhere).replace('{t}',when));
    }else if(sn.scene!==S.scene){
      gossip.push(tr('Wasn\'t that {n} I caught sight of {s} {t}? Looked rather odd, if you ask me.').replace('{n}',on).replace('{s}',where).replace('{t}',when));
      gossip.push(tr('Somebody — {n}, I think it was — was hanging about {s} {t}...').replace('{n}',on).replace('{s}',where).replace('{t}',when));
    }
    if(!caseDead(o)){
      const tmpl=tr(NPC_ACT_TEMPLATES[k]||NPC_ACT_TEMPLATES.pendelton);
      gossip.push(tmpl.replace('{n}',on).replace('{act}',caseNpcActivityDesc(o)));
    }
  }
  if(c.presumedDead){
    for(const mk of Object.keys(c.presumedDead)){
      if(mk===k)continue;
      gossip.push(tr('Where on earth is {n}? Not answering the summons at an hour like this...').replace('{n}',agName(mk)));
    }
  }
  if(GAME.rel&&typeof relTr==='function'){
    for(const o of Object.keys(c.al||{})){
      if(o===k)continue;
      const t=relTr(k,o);
      if(t<=-2)gossip.push(tr('Don\'t quote me, but I wouldn\'t trust {n} an inch tonight...').replace('{n}',agName(o)));
    }
  }
  const bList=NPC_BANTER[k]||NPC_BANTER._default;
  const idx=c.chatterIdx[k]=((c.chatterIdx[k]||0)+1);
  if(gossip.length&&idx%2===0){
    return gossip[(idx>>1)%gossip.length];
  }
  return tr(bList[idx%bList.length]);
}

// ---------- Character Room-Presence, Socializing & Trespass Matrix ----------
const NPC_ROOM_MATRIX=(typeof GAME==="undefined"?null:GAME.household)?.matrix||{};
function npcRoomStatus(k,sc){
  const m=NPC_ROOM_MATRIX[k];
  if(!m||!sc)return'social';
  if(m.preferred&&m.preferred.includes(sc))return'preferred';
  if(m.social&&m.social.includes(sc))return'social';
  if(m.out_of_norm&&m.out_of_norm.includes(sc))return'out_of_norm';
  if(m.forbidden&&m.forbidden.includes(sc))return'forbidden';
  return'out_of_norm';
}

const NPC_OUT_OF_NORM_CALLOUTS={
  alistair:'What on earth are you doing in the {s}, {n}? You have no business in this part of the house!',
  sterling:'Hold hard, {n} — isn\'t the {s} rather off your beat at this hour of the night?',
  beatrice:'Good heavens, {n}, what possible reason could bring you creeping into the {s}?',
  evelyn:'My word, {n}, you gave me a fright — what are you doing skulking in the {s}?',
  clara:'Well now, {n}, finding you in the {s} is a surprise — looking for something you shouldn\'t?',
  algernon:'Dear me, {n}! I hardly expected to bump into you here in the {s}!',
  mercer:'Excuse me, {n}, what brings you into the {s} unannounced at an hour like this?',
  henry:'I say, {n}, bit out of your usual territory here in the {s}, aren\'t you?',
  pendelton:'Forgive me, {n}, but is there something you require in the {s}? It is most irregular.',
  elisabeth:'Oh! You startled me, {n} — I never expected to find you here in the {s}!',
  higgins:'Lord have mercy, {n}, what are you doing poking round the {s} at this hour?!',
  thomas:'What brings the likes of you into the {s}, {n}? Folkses don\'t wander here by accident.',
  finch:'Blimey, {n}, you\'re a long way from your usual perch, creeping round the {s}!'
};

const NPC_OUT_OF_NORM_EXCUSES={
  alistair:'Every room under this roof belongs to me, {n} — I am checking the locks before another tragedy strikes!',
  sterling:'Confound it, {n}, a man\'s nerves are frayed to ribbons! I thought I heard a latch click down here.',
  beatrice:'Mind your tongue, {n}! The draughts upstairs were unbearable and I stepped into the {s} for a moment\'s peace.',
  evelyn:'Don\'t stare at me like that, {n}! I lost my way in these beastly dark corridors and my heart is racing!',
  clara:'Keep your voice down, {n} — I thought I heard footsteps toward the {s} and came to check an angle for my notes.',
  algernon:'Good gracious, {n}, don\'t startle me so! I was merely looking for a quiet corner to steady my spectacles!',
  mercer:'I had an urgent estate matter to verify in private, {n} — kindly do not make a scene.',
  henry:'Dash it all, {n}, a fellow takes a wrong turn looking for a decanter and everyone acts like Scotland Yard!',
  pendelton:'I was inspecting the doors and latches in the {s}, {n}. A butler must be thorough on a night like this.',
  elisabeth:'Please don\'t scold me, {n}! I heard a dreadful creak on the stairs and ducked into the {s} to catch my breath!',
  higgins:'I came looking for a missing tray and a draughty window latch, {n}, if you must know!',
  thomas:'Heard a shutter banging against the stone near the {s}, {n}. Just making sure the storm didn\'t force it.',
  finch:'Easy now, {n} — Mr. Pendelton asked me to check if the back latches near the {s} were bolted tight!'
};

function caseOutOfNormLines(k,sc,byWho){
  const c=S.case;if(!c)return[];
  const sName=tr(GAME.case.sn[sc]||sc),n=agName(k),st=npcRoomStatus(k,sc);
  const L=[];
  if(byWho&&byWho!=='player'){
    const wName=agName(byWho);
    L.push(['player',tr('{w} mentioned seeing you in the {s} earlier, {n} — that is hardly where one would expect to find you. What were you doing there?').replace('{w}',wName).replace('{s}',sName).replace('{n}',n),'unaffected']);
  }else{
    L.push(['player',tr('{n}, the {s} is completely out of your usual territory. What are you doing in here right now?').replace('{n}',n).replace('{s}',sName),'unaffected']);
  }
  const exRaw=NPC_OUT_OF_NORM_EXCUSES[k]||NPC_OUT_OF_NORM_EXCUSES.pendelton;
  L.push([k,tr(exRaw).replace('{n}',tr('{sir}')).replace('{s}',sName),c.k===k?'lying':st==='forbidden'?'threatened':'frightened']);
  if(k==='evelyn'&&(sc==='master'||sc==='guest2')){
    L.push(['evelyn',tr('All right — if you must know, {sir}, I was either trying to get my blackmail letters out of Alistair\'s casket or stealing a quiet word with Henry!'),'sad']);
  }else if(k==='henry'&&(sc==='guest1'||sc==='master'||sc==='westcorr')){
    L.push(['henry',tr('Look here, {sir}, between Evelyn St. Clair upstairs and little Elisabeth below stairs, a chap has to tread carefully in these corridors!'),'lying']);
  }else if(k==='mercer'&&(sc==='guest2'||sc==='stable'||sc==='vault')){
    L.push(['mercer',tr('With Lord Alistair auditing the estate trust and Brigadier Sterling panicking over the regimental fund, I could hardly sit idle at my desk, {sir}!'),'lying']);
  }else if(k==='clara'){
    L.push(['clara',tr('A Fleet Street reporter doesn\'t crack a story by sitting politely in the drawing room, {sir} — I was following a lead!'),'positive']);
  }else if(k==='beatrice'&&(sc==='nursery'||sc==='study')){
    L.push(['beatrice',tr('When one\'s own brother drafts a codicil to disinherit his bloodline, {sir}, one does not wait meekly in the parlor!'),'threatened']);
  }else if(k==='algernon'&&(sc==='attic'||sc==='scullery'||sc==='study')){
    L.push(['algernon',tr('My specimen trunks and botanical notes are scattered half across this house, {sir} — I swear I meant no harm!'),'frightened']);
  }else if(k==='pendelton'||k==='higgins'||k==='elisabeth'||k==='finch'||k==='thomas'){
    L.push([k,tr('When murder strikes a house, {sir}, the servants are sent running to every corner whether we belong there or not!'),c.k===k?'lying':'sad']);
  }
  caseLog('oon_ask_'+k+'_'+sc,k,L[1][1]);
  return L;
}

function caseChatterTick(){
  const c=S.case,M=S.sim;
  if(!c||!M||S.mode!=='play'||(typeof playerInConvo==='function'&&playerInConvo())||UI.menu||S.p.mode==='dead'){
    if(typeof clearNpcBubbles==='function')clearNpcBubbles();
    return;
  }
  const present=Object.keys(M.ag).filter(k=>{
    const a=M.ag[k];
    return a&&!a.gone&&a.scene===S.scene&&!a.moving&&!caseDead(k);
  });
  if(!present.length){c.pendingReply=null;return}
  const anyBub=present.some(k=>M.ag[k].bub);
  const now=performance.now();
  if(anyBub){
    if((c.nextChatterAt||0)<now+1400)c.nextChatterAt=now+1400+Math.random()*1400;
    return;
  }
  // 0. If an NPC in the room has a queued call-and-response reply to another NPC's remark, deliver it now!
  if(c.pendingReply){
    const pr=c.pendingReply;
    if(present.includes(pr.speaker)&&present.includes(pr.to)&&M.ag[pr.speaker]){
      if(now<pr.at)return;
      c.pendingReply=null;
      M.ag[pr.speaker].bub={text:pr.text,t:now,hearsay:true};
      c.lastChatterWho=pr.speaker;
      c.nextChatterAt=now+2400+Math.random()*1400;
      return;
    }
    c.pendingReply=null;
  }
  if(now<(c.nextChatterAt||0))return;
  // 0.5. Out-of-Norm / Trespass Callout: if an NPC is in an out_of_norm or forbidden room and another NPC spots them!
  if(present.length>=2&&!(c.gather&&c.gather.active)){
    c.oonChatter=c.oonChatter||{};
    for(const o of present){
      const st=npcRoomStatus(o,S.scene);
      if(st!=='out_of_norm'&&st!=='forbidden')continue;
      const caller=present.find(k=>k!==o&&!c.oonChatter[k+'>'+o+'@'+S.scene]);
      if(caller){
        c.oonChatter[caller+'>'+o+'@'+S.scene]=1;
        c.outOfNormSeen=c.outOfNormSeen||{};
        c.outOfNormSeen[o]={scene:S.scene,by:caller,t:Math.floor(M.clock),status:st};
        const sName=tr(GAME.case.sn[S.scene]||S.scene);
        const callTxt=tr(NPC_OUT_OF_NORM_CALLOUTS[caller]||NPC_OUT_OF_NORM_CALLOUTS.pendelton).replace('{n}',agName(o)).replace('{s}',sName);
        const excTxt=tr(NPC_OUT_OF_NORM_EXCUSES[o]||NPC_OUT_OF_NORM_EXCUSES.pendelton).replace('{n}',agName(caller)).replace('{s}',sName);
        M.ag[caller].bub={text:callTxt,t:now,hearsay:true};
        c.lastChatterWho=caller;
        c.pendingReply={
          speaker:o,
          to:caller,
          text:excTxt,
          at:now+2300+Math.random()*500
        };
        c.nextChatterAt=now+3000+Math.random()*1200;
        return;
      }
    }
  }
  // 1. When two NPCs with a shared roleplay relationship are in the same room, let them alternate between their dramatic scene & 1920s small talk!
  if(present.length>=2){
    let bestPair=null;
    for(let i=0;i<present.length&&!bestPair;i++){
      for(let j=i+1;j<present.length;j++){
        const pk=casePairKey(present[i],present[j]);
        if(ROLEPLAY_PAIR_SCENES[pk]){bestPair=[present[i],present[j],ROLEPLAY_PAIR_SCENES[pk]];break}
      }
    }
    if(bestPair&&Math.random()<.48){
      c.pairStep=c.pairStep||{};
      const pk=casePairKey(bestPair[0],bestPair[1]),sc=bestPair[2];
      const step=(c.pairStep[pk]||0)%sc.length;
      c.pairStep[pk]=step+1;
      const row=sc[step];
      if(row&&M.ag[row[0]]){
        M.ag[row[0]].bub={text:tr(row[1]),t:now,hearsay:true};
        c.lastChatterWho=row[0];
        c.nextChatterAt=now+2200+Math.random()*1200;
        return;
      }
    }
  }
  // 2. Context-aware idle sentence (weather, tea/dram, "I'd say, old chap...", War memory, 1925 news/culture, or commenting on another NPC's activity)
  const pool=present.length>1?present.filter(k=>k!==c.lastChatterWho):present;
  const spk=pool[Math.random()*pool.length|0];
  const kills=caseBodyCountKnown();
  let line='',topic='old_chap';
  if(kills>=2&&ROLEPLAY_PANIC_STAGES[spk]&&Math.random()<.35){
    const stg=Math.min(3,kills),pRows=ROLEPLAY_PANIC_STAGES[spk][stg];
    if(pRows&&pRows[0])line=tr(pRows[0][1]);
  }
  if(!line){
    const picked=casePickIdleTopicAndLine(spk);
    line=picked.line;
    topic=picked.topic;
  }
  if(line){
    // Hearsay only: show overhead speech bubble, NEVER record in Notebook (wlog / caseLog)
    M.ag[spk].bub={text:line,t:now,hearsay:true};
    c.lastChatterWho=spk;
    // If another NPC is in the same room, queue an aware call-and-response reply from them!
    const listeners=present.filter(k=>k!==spk);
    if(listeners.length&&NPC_TOPIC_REPLIES[listeners[0]]){
      const respWho=listeners[Math.random()*listeners.length|0];
      const repTbl=NPC_TOPIC_REPLIES[respWho]||NPC_TOPIC_REPLIES.pendelton;
      const repRaw=repTbl[topic]||repTbl.old_chap;
      if(repRaw){
        c.pendingReply={
          speaker:respWho,
          to:spk,
          text:tr(repRaw).replace('{n}',agName(spk)),
          at:now+2100+Math.random()*600
        };
      }
    }
  }
  c.nextChatterAt=now+(present.length>=4?1600:3200)+Math.random()*1600;
}
// Called from GAME.start: picks the case (or shows the case menu first), then continues with cb.
const CASEPICK={cb:null};
function caseBegin(cb){const C=GAME.case;if(!C){cb&&cb();return}
  if((C.pick==='menu'||C.st&&C.st.length)&&C.st.length){CASEPICK.cb=cb;UI.menu='case';return}
  caseStart(C.pick==='stories'&&C.st.length?Math.random()*C.st.length|0:null);cb&&cb()}
function casePicked(i){UI.menu=null;sfx('select');caseStart(i);const cb=CASEPICK.cb;CASEPICK.cb=null;cb&&cb()}

// ---------- NPC-to-NPC roleplay pair scenes (staff confidences, bedroom affairs & conspiracies) ----------
const ROLEPLAY_PAIR_SCENES={
  'elisabeth+higgins':[
    ['elisabeth','Oh, Mrs. Higgs... my hands are shaking so badly I nearly dropped the silver tea-tray on the landing!','frightened'],
    ['higgins','Sit yourself down on that stool by the range, Elisabeth love.','positive'],
    ['higgins','And drink this mug of hot sweet tea before you faint clean away.','positive'],
    ['elisabeth','I saw Viscount Henry coming out of the East Bedroom Corridor again, Mrs. Higgs.','sad'],
    ['elisabeth','He looked right through me — after everything he promised me that night in the lounge!','sad'],
    ['higgins','Hush now, my lamb. Dry your eyes on your apron.','threatened'],
    ['higgins','That gilded young viper isn\'t worth one salt tear from a decent moorland lass.','threatened'],
    ['higgins','And he won\'t come near you while I\'ve got a copper skillet in my hand!','threatened'],
    ['elisabeth','What if the detective finds the letter I wrote him, Mrs. Higgs?','frightened'],
    ['elisabeth','Or what if the killer comes down the back stairs for us next?','frightened'],
    ['higgins','Then you let Martha Higgins do the talking, sweetheart. We stick together below stairs, come tempest or hangman.','positive']
  ],
  'higgins+pendelton':[
    ['higgins','Arthur Pendelton, don\'t you stand there straightening your waistcoat as if the sky isn\'t falling in on our heads!','frightened'],
    ['pendelton','Keep your voice down, Martha. The dining room door carries every whisper to the hall.','unaffected'],
    ['higgins','You signed your own name to that cellar key-log to cover for my eleven missing bottles, Arthur!','sad'],
    ['higgins','If His Lordship\'s papers come out, the detective will think we robbed the house together!','sad'],
    ['pendelton','Thirty years we have kept this roof over their heads, Martha.','positive'],
    ['pendelton','I would sooner face the magistrate myself than see you or little Elisabeth turned out into the winter rain.','positive']
  ],
  'elisabeth+pendelton':[
    ['pendelton','Elisabeth, child, your cap is crooked and your eyes are red again. Have you been crying in the pantry?','sad'],
    ['elisabeth','Forgive me, Mr. Pendelton! Every time a door slams upstairs I think of the blood on the floor.','frightened'],
    ['elisabeth','And Viscount Henry told me if I spoke a word to the police, I\'d lose my place!','frightened'],
    ['pendelton','Listen to me, Elisabeth. As long as I hold the keys to Ashworth Manor, Viscount Henry does not dismiss the staff.','positive'],
    ['pendelton','Stay close to Mrs. Higgins in the kitchen and keep the back bolt drawn.','positive']
  ],
  'finch+thomas':[
    ['thomas','Rain\'s washing the tyre-ruts out of the drive, George. Lucky thing for you and Mr. Mercer, I\'d say.','unaffected'],
    ['finch','Keep your voice down, Thomas! You\'re one to talk, with two crates of French brandy still sitting damp under the boathouse tarpaulin.','lying'],
    ['thomas','The lake keeps its secrets, lad. Just make sure that slick London lawyer don\'t throw you to the detective when his cooked books come to light.','threatened'],
    ['finch','Let him try. If Mercer tries to pin his dirt on the chauffeur, I\'ll sing loud enough for the whole county to hear.','threatened']
  ],
  'finch+higgins':[
    ['higgins','Here\'s a hot mutton pasty for your pocket, George Finch — and don\'t drip engine oil on my scrubbed flagstones!','positive'],
    ['finch','Bless you, Mrs. Higgs. Yours is the only room in this madhouse that don\'t smell of fear and expensive perfume.','happy'],
    ['higgins','Aye, well, eat it quick and tell me straight.','unaffected'],
    ['higgins','Was it Mr. Mercer you drove out the south gates at two in the morning on Tuesday?','unaffected'],
    ['finch','Ask no questions and I\'ll tell you no lies, Mrs. Higgs. Five gold sovereigns says the Daimler never moved an inch.','lying']
  ],
  'evelyn+henry':[
    ['evelyn','Henry, darling, are you out of your mind coming into my room while the detective is prowling the landing?!','frightened'],
    ['henry','Shut the door, Evie, for Heaven\'s sake! My nerves are shot to pieces.','frightened'],
    ['henry','I needed to see your face for two minutes without everyone staring at me like a cutthroat!','frightened'],
    ['evelyn','If Clara Whitmore hears us whispering behind the bedroom latch, we\'ll be in every Sunday paper from here to Piccadilly!','threatened'],
    ['henry','Damn Clara Whitmore! Listen to me, sweet.','lying'],
    ['henry','Keep quiet about what time I slipped into your room after ten.','lying'],
    ['henry','And once the Ashworth money is mine, we\'ll take the boat-train to Paris and never look back!','lying'],
    ['evelyn','Oh, Henry... you always promise Paris when your pockets are empty and the walls are closing in.','sad']
  ],
  'alistair+evelyn':[
    ['evelyn','For pity\'s sake, Alistair, lower your voice! I have paid you twice already this year.','sad'],
    ['evelyn','Give me back the letters from your bedroom casket!','sad'],
    ['alistair','My dear Evelyn, those letters are the only thing ensuring your charming company at my country weekends.','unaffected'],
    ['alistair','Why would I part with such a souvenir?','unaffected'],
    ['evelyn','You know Henry has been coming to my room, don\'t you? That is why you\'re twisting the knife tonight!','threatened'],
    ['alistair','I know everything that happens under my roof, my dear. Go back to the piano and play something cheerful.','unaffected']
  ],
  'elisabeth+henry':[
    ['elisabeth','My Lord... please, just one word! Have you read the letter I folded under your napkin?','sad'],
    ['henry','Are you mad, girl?! Keep away from me in the open corridor!','threatened'],
    ['henry','Do you want Aunt Beatrice or the detective to see you tugging at my sleeve?','threatened'],
    ['elisabeth','But that night in the lounge you swore you cared for me, Henry! You promised you\'d take me away from the scrubbing-brushes!','sad'],
    ['henry','I had drunk half a decanter of port!','lying'],
    ['henry','Forget it ever happened, Elisabeth, and keep your mouth shut if the detective asks who was on the stairs!','lying']
  ],
  'algernon+beatrice':[
    ['beatrice','Speak softly, Mr. Fitzroy. Did you examine the bruised leaves by the potting bench in the Glasshouse?','lying'],
    ['algernon','Lady Beatrice, I beg you — my heart is palpitating!','frightened'],
    ['algernon','Yes, it was *Atropa belladonna* — deadly nightshade — steeped in warm water!','frightened'],
    ['beatrice','Compose yourself, Algernon! If the detective connects my knowledge of the draft will with your botanical expertise, we shall both be ruined.','threatened'],
    ['algernon','I only told you which alkaloids mimic a natural stroke over tea!','frightened'],
    ['algernon','I never meant for bodies to start piling up in the rooms!','frightened']
  ],
  'beatrice+henry':[
    ['beatrice','Stand up straight, Henry, and stop reeking of the brandy decanter! The detective is watching every move you make.','threatened'],
    ['henry','It\'s all very well for you to lecture, Aunt Beatrice.','frightened'],
    ['henry','But Soho bookmakers don\'t wait for probate, and Alistair\'s new will leaves us both paupers!','frightened'],
    ['beatrice','Leave the will to me, my boy. Just stay out of Evelyn St. Clair\'s bedroom.','lying'],
    ['beatrice','And do not breathe a word about our conversation in Guest Bedroom 2!','lying']
  ],
  'mercer+sterling':[
    ['sterling','Keep your voice down, Mercer! If you breathe one word about the Regimental Benevolent Fund to that detective, I\'ll break my cane across your back!','threatened'],
    ['mercer','Don\'t bluster at me, Brigadier! Four thousand pounds of widows\' money is missing from your ledger, and three pages are torn out!','threatened'],
    ['sterling','And what about the eleven thousand pounds missing from Alistair\'s estate trust under your own signature, eh, lawyer?!','frightened'],
    ['sterling','We are in the same leaky boat tonight!','frightened']
  ],
  'finch+mercer':[
    ['mercer','Finch! Did the detective question you about the Daimler\'s mileage log yet?!','frightened'],
    ['finch','Keep your shirt on, Mr. Mercer. You\'re sweating through your waistcoat.','lying'],
    ['finch','Nobody knows about our two-o\'clock spin to the crossroads unless you give it away yourself.','lying'],
    ['mercer','Swear to me you locked the garage ledger!','threatened'],
    ['mercer','If they tie that midnight handover to my audit deficit, I am a ruined man!','threatened']
  ],
  'clara+evelyn':[
    ['clara','That\'s a lovely shade of silk, darling.','positive'],
    ['clara','Though it must be terribly drafty slipping between Guest Bedroom 1 and the Master Suite at midnight.','positive'],
    ['evelyn','You little viper, Clara! Have you been listening at your bedroom keyhole with that filthy notebook again?!','threatened'],
    ['clara','A good journalist never sleeps when the aristocracy starts locking bedroom doors and burning letters in the grate.','unaffected'],
    ['evelyn','Print one word about Henry and me, or about Alistair\'s casket, and I\'ll scratch those sharp eyes out!','threatened']
  ],
  'clara+finch':[
    ['clara','There\'s another half-crown in it for you, George, if you tell me whose muddy boots climbed into the Daimler on Tuesday night.','positive'],
    ['finch','You don\'t miss a trick with that camera of yours, Miss Whitmore.','lying'],
    ['finch','Let\'s just say a certain gentleman with spectacles and a leather ledger-bag was in a tearing hurry.','lying']
  ],
  'alistair+beatrice':[
    ['beatrice','You cannot cut your own flesh and blood out of Ashworth, Alistair! My grandfather built the East Wing before you were born!','threatened'],
    ['alistair','And your great-nephew Henry would gamble the East Wing away at Newmarket in a single afternoon, Beatrice. The draft will stands.','unaffected']
  ],
  'alistair+mercer':[
    ['alistair','Eleven thousand pounds, Edmund. Did you truly imagine a red pencil would not find the gap in your columns?','threatened'],
    ['mercer','My Lord, if you will only grant me until the Monday clearing-house opens in London, every penny will be restored!','frightened']
  ],
  'alistair+sterling':[
    ['sterling','For the love of old times at Mafeking, Alistair, give me a month before you lay the regimental ledger before the committee!','sad'],
    ['alistair','Friendship ends where forgery begins, Arthur. We shall speak of it when this storm passes.','unaffected']
  ]
};

function casePairKey(a,b){return [a,b].sort().join('+')}
function caseGetPairScene(k,o){
  const key=casePairKey(k,o),sc=ROLEPLAY_PAIR_SCENES[key];
  if(sc)return sc.map(r=>[r[0],tr(r[1]),r[2]]);
  const kills=caseBodyCountKnown(),rName=tr(GAME.case.sn[S.scene]||S.scene);
  if(kills>=2){
    return [
      [k,tr('Stay where I can see your hands, {o}! Two people are dead already in this house!').replace('{o}',agName(o)),'frightened'],
      [o,tr('Don\'t point your finger at me in the {s}, {k} — we are all trapped in the same nightmare!').replace('{s}',rName).replace('{k}',agName(k)),'threatened'],
      [k,tr('Hush! Look sharp — the detective is watching us both.').replace('{o}',agName(o)),'lying']
    ];
  }
  return [
    [k,tr('Keep your voice low in the {s}, {o}. Even the walls have ears tonight.').replace('{s}',rName).replace('{o}',agName(o)),'lying'],
    [o,tr('With the detective pacing the corridors, {k}, nobody\'s secrets are safe for long.').replace('{k}',agName(k)),'frightened']
  ];
}

function caseBodyCountKnown(){
  const c=S.case;if(!c)return 0;
  let n=c.found&&c.found.body?1:0;
  if(typeof caseKills==='function')n+=caseKills().filter(m=>m.found).length;
  if(c.presumedDead)for(const k of Object.keys(c.presumedDead))if(k!==c.v)n++;
  return n;
}

// 4-Stage Murder Escalation Reactions (0: storm tension, 1: first body shock, 2: dying one after another, 3+: total breakdown/hysteria)
const ROLEPLAY_PANIC_STAGES={
  alistair:[
    [['alistair','The storm has cut the telephone lines across the moor, {sir}.','unaffected'],['alistair','And every soul under my roof has a grievance they think they have hidden from me.','unaffected']],
    [['alistair','A murder inside Ashworth Manor! Lock the doors, {sir} — whoever dared spill blood on my carpets is still breathing my air!','threatened']],
    [['alistair','Good God, {sir}, a second murder! They are striking down my household one after another while you take notes!','frightened'],['alistair','Nobody is safe behind a bedroom latch!','frightened']],
    [['alistair','Three dead under my roof! This is a massacre, {sir}!','threatened'],['alistair','Are you waiting until every room in Ashworth is a morgue before you clap the butcher in irons?!','threatened']]
  ],
  sterling:[
    [['sterling','Filthy weather on the moor, {sir}. Reminds me of a monsoon in Poona.','unaffected'],['sterling','Tempers in the drawing room are already frayed to the snapping point.','unaffected']],
    [['sterling','A body on the floor! Stand firm, {sir}.','threatened'],['sterling','We must keep discipline in the ranks or panic will rout the whole house!','threatened']],
    [['sterling','Another one dead?! By heaven, {sir}, I have faced cavalry charges that rattled me less than this!','frightened'],['sterling','Someone is picking us off one by one in the dark!','frightened']],
    [['sterling','My hands are shaking, {sir}, I don\'t mind admitting it!','frightened'],['sterling','Guests dropping one after another like ninepins — give me a service revolver and let me guard the landing!','frightened']]
  ],
  beatrice:[
    [['beatrice','There is electricity in the air tonight, {sir}, and not merely from the storm.','unaffected'],['beatrice','Half this family is at the other half\'s throat.','unaffected']],
    [['beatrice','Murder in an English country house! In my father\'s day, disputes were settled through solicitors, not with blood on the wainscoting.','threatened']],
    [['beatrice','A second body! Do you realize what this means, {sir}?!','frightened'],['beatrice','There is a homicidal maniac stalking these corridors, striking us down one after another!','frightened']],
    [['beatrice','Dear merciful Heaven, {sir}, we are being exterminated like rats in a trap!','frightened'],['beatrice','My heart cannot endure another scream in the night — arrest someone at once!','frightened']]
  ],
  evelyn:[
    [['evelyn','What a dreary, gothic night for a country party, {sir}. Everyone is drinking too much sherry and watching the doors.','positive']],
    [['evelyn','Someone has been murdered! Oh God, {sir}, I came here for a weekend in the country — not to be locked in with a killer!','frightened']],
    [['evelyn','Another guest dead?! No, no, let me out of this house!','frightened'],['evelyn','They\'re killing us one after another in the dark! I won\'t go back to my bedroom alone!','frightened']],
    [['evelyn','Stop it, stop it! Three bodies cold on the floor and the front doors bolted!','frightened'],['evelyn','We\'re all going to die before morning, {sir} — look at my hands, I can\'t stop shaking!','frightened']]
  ],
  clara:[
    [['clara','If you ask me, {sir}, the tension around the dinner table tonight could have been cut with a fish-knife.','unaffected'],['clara','Everyone here has something to hide.','unaffected']],
    [['clara','One dead body already, {sir}. My Fleet Street editor wanted a society profile, and instead we\'ve got a capital murder investigation!','threatened']],
    [['clara','A second murder! Good Lord, {sir}, this isn\'t a crime of passion anymore — someone is methodically eliminating witnesses one after another!','frightened']],
    [['clara','I\'ve locked my camera plates away and pushed a chair under my doorknob, {sir}!','frightened'],['clara','People are dropping dead in every wing of the manor — nobody is safe!','frightened']]
  ],
  algernon:[
    [['algernon','The barometric pressure is terribly low tonight, {sir}. It makes the insects restless in the wainscoting — and the guests even worse.','frightened']],
    [['algernon','Murder! Oh dear Lord, {sir}, the sight of blood makes me violently faint! Please tell me the doors have working bolts!','frightened']],
    [['algernon','Another one killed?! Merciful Providence, {sir}, we are sealed inside a killing-jar with a hornet!','frightened'],['algernon','We are being stung to death one after another!','frightened']],
    [['algernon','I am hiding behind the specimen cabinets until daylight, {sir}! Three bodies!','frightened'],['algernon','Every shadow on the stairs is the angel of death coming for me next!','frightened']]
  ],
  mercer:[
    [['mercer','A most contentious evening, {sir}. Financial audits and family wills should never be discussed during a moorland gale.','unaffected']],
    [['mercer','This murder alters every legal equation in the house, {sir}. I demand police protection while I gather my papers!','threatened']],
    [['mercer','A second body found?! Good God, {sir}, my spectacles are fogging with sweat! A lunatic is slaughtering the household one after another!','frightened']],
    [['mercer','Burn the ledgers, burn the wills — what do figures matter when we are being butchered room by room?!','frightened'],['mercer','Keep away from me, {sir}, I trust nobody left alive!','frightened']]
  ],
  henry:[
    [['henry','Beastly storm out there, {sir}. Nothing for it but to keep the brandy decanter moving and avoid Uncle Alistair\'s foul temper.','happy']],
    [['henry','A murder in the house! Pour yourself a stiff peg, {sir}.','threatened'],['henry','And don\'t let anyone tell you I had a hand in it!','threatened']],
    [['henry','Good God, another one dead?! Look here, {sir}, we\'re being hunted down like pheasants in a drive!','frightened'],['henry','One after another! Unlock the front doors and let us make a run for the motorcar!','frightened']],
    [['henry','I can\'t breathe in this cursed house, {sir}! Body after body turning up on the carpets!','frightened'],['henry','Whoever it is wants the whole bloodline wiped out before dawn!','frightened']]
  ],
  pendelton:[
    [['pendelton','The storm has made the household uncommonly restless tonight, {sir}. The service bells have scarcely stopped ringing since eight o\'clock.','unaffected']],
    [['pendelton','To think that murder has stained the floors of Ashworth Manor, {sir}.','sad'],['pendelton','I have instructed the staff to remain vigilant and report every sound.','sad']],
    [['pendelton','A second soul taken from us, {sir}... In thirty years of service I have never known such horror.','frightened'],['pendelton','Poor Elisabeth is weeping in the kitchen, and the guests are near mutiny.','frightened']],
    [['pendelton','May Heaven preserve what remains of this household, {sir}.','sad'],['pendelton','Guests dying one after another while the rain hammers the glass... Ashworth Estate has become a tomb.','sad']]
  ],
  elisabeth:[
    [['elisabeth','The thunder always makes the gallery portraits rattle, {sir}, and the gentry have been shouting behind closed doors all evening.','frightened']],
    [['elisabeth','Oh, {sir}, a dead body in the house!','frightened'],['elisabeth','I daren\'t walk down the West Corridor alone — I ran straight down to Mrs. Higgs in the kitchen!','frightened']],
    [['elisabeth','Another one murdered?! Oh merciful Father, {sir}, they\'re killing everyone one after another!','frightened'],['elisabeth','Mrs. Higgs put her arm round me by the stove, but I\'m shaking from head to foot!','frightened']],
    [['elisabeth','Please don\'t make me go back upstairs, {sir}! Please!','sad'],['elisabeth','Dead bodies everywhere we turn — let me stay on the kitchen floor by Mrs. Higgs\'s apron until morning!','sad']]
  ],
  higgins:[
    [['higgins','There\'s bad blood bubbling upstairs tonight like a pot left to boil dry, {sir}.','unaffected'],['higgins','You can smell it all the way down the service stairs.','unaffected']],
    [['higgins','Murder above stairs! I\'ve bolted the scullery door and told young Elisabeth not to stir a step from my coal range without a lantern!','threatened']],
    [['higgins','Two of \'em dead now?! Lord save us all, {sir}.','frightened'],['higgins','There\'s a fiend loose in the bedrooms picking folk off one after another! I\'ve got my meat-cleaver right beside the rolling pin!','frightened']],
    [['higgins','It\'s the end of days in this house, {sir}!','frightened'],['higgins','Bodies piling up upstairs and poor Elisabeth clinging to my skirt praying the Lord\'s Prayer.','frightened'],['higgins','Find that butcher before he comes down the cellar steps!','frightened']]
  ],
  thomas:[
    [['thomas','Black wind off the lake tonight, {sir}. When the owls go quiet in the woodland like that, bad work ain\'t far behind.','unaffected']],
    [['thomas','One cold corpse under the roof already, {sir}. Told you the rot in this big house was coming to a head.','unaffected']],
    [['thomas','Two dead now, {sir}. Dropping like rooks off a branch, one after another.','threatened'],['thomas','A man\'s safer out in the driving rain than inside those velvet walls.','threatened']],
    [['thomas','Whole manor\'s running red tonight, {sir}. Never seen the like in sixty-seven years.','frightened'],['thomas','Whoever\'s got the taste for blood in there won\'t stop till the lamps go out.','frightened']]
  ],
  finch:[
    [['finch','Drive\'s flooded six inches deep by the culvert, {sir}. Nobody\'s taking the Daimler out of here till the rain eases.','unaffected']],
    [['finch','A murder in the manor, eh? Glad my quarters are out by the stable arch, {sir}.','unaffected'],['finch','The gentry upstairs have gone clean off their rockers.','unaffected']],
    [['finch','Blimey, {sir}, another corpse?! Folks are getting knocked off one after another like tin ducks at a fairground!','frightened'],['finch','I\'m keeping a heavy spanner in my coat pocket!','frightened']],
    [['finch','This is worse than a trench raid at Passchendaele, {sir}!','frightened'],['finch','Three dead bodies and no way through the flooded gates — catch this maniac before he comes out to the garage!','frightened']]
  ]
};

// Deep character study & roleplay branches: Personal Backstory, Class Dynamics, Bedroom Affairs & Conspiracies
const ROLEPLAY_BACKSTORY={
  alistair:{
    who:[
      ['alistair','I inherited Ashworth at twenty-eight when the roof was leaking and the bailiffs were knocking at the oak doors, {sir}.','unaffected'],
      ['alistair','Where my ancestors squandered farms at the gaming tables, I built shipping lines and colonial trusts.','positive'],
      ['alistair','Every person in this house lives on my sufferance or my credit.','positive']
    ],
    alistair:[
      ['alistair','Ask anyone under this roof and they will call me a tyrant, {sir}.','unaffected'],
      ['alistair','Yet none of them ever refused a cheque signed in my hand.','unaffected'],
      ['alistair','When you hold the secrets of twelve desperate people in your desk drawer, you learn to sleep with one eye open.','threatened']
    ],
    class:[
      ['alistair','My guests upstairs wear evening dress and smile over the port while plotting how to plunder my estate, {sir}.','threatened'],
      ['alistair','And below stairs? Pendelton and Mrs. Higgins run a silent conspiracy of their own.','unaffected'],
      ['alistair','Covering for missing cellar wine and whispering behind the baize door whenever I ring.','unaffected']
    ],
    conscience:[
      ['alistair','Conscience is a luxury for men who do not manage an earldom\'s debts, {sir}.','sad'],
      ['alistair','Though I confess... tonight the ghosts in these corridors feel uncommonly close.','sad']
    ]
  },
  sterling:{
    who:[
      ['sterling','Arthur Sterling, late Brigadier General of His Majesty\'s Lancers, {sir}. Thirty-two years under the colours in South Africa, India, and France.','positive'],
      ['sterling','An old soldier expects a quiet retirement at his club.','sad'],
      ['sterling','Not to be ruined by a crash in railway stocks and trapped in a house of murder.','sad']
    ],
    alistair:[
      ['sterling','Alistair Blackwood and I shared a canteen at Mafeking, {sir}.','positive'],
      ['sterling','I saved his life when his horse went down, and for twenty years I called him my closest friend.','positive'],
      ['sterling','Yet when he audited the Regimental Benevolent Fund this week and saw my shortfall, his eyes turned to grey iron.','threatened'],
      ['sterling','Not an ounce of mercy for an old comrade.','threatened']
    ],
    class:[
      ['sterling','A household is like a regiment, {sir}: the officers upstairs must set an example for the rank and file below stairs.','unaffected'],
      ['sterling','Instead we have Henry chasing petticoats in the corridors.','sad'],
      ['sterling','Mercer skulking by the stables with Finch, and poor Pendelton holding the house together with sealing-wax!','sad']
    ],
    conscience:[
      ['sterling','I meant to put every shilling back into the widows\' fund, {sir}.','sad'],
      ['sterling','I swear it on my sword! Disgrace is a heavier bullet than lead.','sad']
    ]
  },
  beatrice:{
    who:[
      ['beatrice','I am Lady Beatrice Kensington, {sir} — born in the tapestried room upstairs seventy years ago.','unaffected'],
      ['beatrice','When Ashworth was still a house of breeding rather than a counting-house.','unaffected'],
      ['beatrice','My late husband left me a London townhouse and an annuity that barely pays the coal bill.','sad'],
      ['beatrice','Family is all an old woman has left to fight for.','sad']
    ],
    alistair:[
      ['beatrice','Alistair was a cold, calculating boy in Eton collars, and he has grown into a cold, calculating old man, {sir}.','threatened'],
      ['beatrice','To think he drafted a new will behind my back.','threatened'],
      ['beatrice','Cutting out both me and my darling great-nephew Henry to endow some municipal museum!','threatened']
    ],
    class:[
      ['beatrice','The servants know far too much in this house, {sir}.','unaffected'],
      ['beatrice','That little maid Elisabeth darts away like a frightened hare whenever Henry passes.','unaffected'],
      ['beatrice','And Mrs. Higgins glares up the kitchen stairs like a revolutionary.','unaffected'],
      ['beatrice','Only Pendelton remembers how to bow without listening at the keyhole — or at least he pretends not to hear.','positive']
    ],
    conscience:[
      ['beatrice','At seventy, {sir}, one does not fear God half so much as dying poor while strangers auction off one\'s mother\'s pearls.','sad']
    ]
  },
  evelyn:{
    who:[
      ['evelyn','You know my name from the theatre posters in Shaftesbury Avenue, {sir} — Evelyn St. Clair, the toast of the Gaiety lounge.','happy'],
      ['evelyn','Nobody at these grand country weekends needs to know I grew up over a chandler\'s shop in Lambeth and learned to sing so I wouldn\'t starve.','sad']
    ],
    alistair:[
      ['evelyn','Four years ago I wrote half a dozen foolish, desperate letters to a married peer.','frightened'],
      ['evelyn','Alistair bought them from a broker and locked them in his Master Suite casket.','frightened'],
      ['evelyn','He calls me his "favourite songbird," {sir}, which means I come when he whistles.','threatened'],
      ['evelyn','And I pay him half my stage salary to keep my name out of the divorce courts.','threatened']
    ],
    class:[
      ['evelyn','Because I sing for my supper, the fine ladies like Beatrice treat me as half-servant, half-courtesan, {sir}.','sad'],
      ['evelyn','Honestly, I have more in common with poor little Elisabeth in her housemaid\'s apron than with these blue-blooded sharks.','positive'],
      ['evelyn','We\'ve both been burned by the men of this house.','positive']
    ],
    conscience:[
      ['evelyn','I let Henry come into my bedroom because I was lonely and frightened, {sir}...','sad'],
      ['evelyn','And because I hoped together we might break free of Alistair\'s web.','sad']
    ]
  },
  clara:{
    who:[
      ['clara','Clara Whitmore, special correspondent for the London press, {sir}.','positive'],
      ['clara','They invited me here thinking I only write fluff about debutantes and rose shows.','positive'],
      ['clara','My father lost his shipyard in Bristol to one of Lord Alistair\'s predatory foreclosure syndicates.','threatened'],
      ['clara','I brought a folding Kodak camera in my dressing-case to settle the score.','threatened']
    ],
    alistair:[
      ['clara','Lord Alistair is the polite face of high-society robbery, {sir}.','threatened'],
      ['clara','His Private Study ledger reads like a graveyard of ruined partners and blackmailed guests.','threatened']
    ],
    class:[
      ['clara','If you want the truth of a country manor, {sir}.','positive'],
      ['clara','Never ask the drawing room — ask the stable yard and the scullery.','positive'],
      ['clara','George Finch and Mrs. Higgins see every midnight visitor and every stained sheet.','unaffected'],
      ['clara','While the gentry upstairs think the servants are deaf and blind.','unaffected']
    ],
    conscience:[
      ['clara','I came here to expose a scandal in print, {sir}.','frightened'],
      ['clara','Not to watch human beings slaughtered in the corridors while my camera plates dry in the basin.','frightened']
    ]
  },
  algernon:{
    who:[
      ['algernon','Algernon Fitzroy, Fellow of the Royal Entomological Society, at your service, {sir}!','positive'],
      ['algernon','Thirty years devoted to the taxonomy of rare Coleoptera and greenhouse flora.','positive'],
      ['algernon','Alas, scholarly distinction does not pay the landlord in Bloomsbury.','sad'],
      ['algernon','Which is how I fell into Lord Alistair\'s debt as his private curator.','sad']
    ],
    alistair:[
      ['alistair'==='algernon'?'algernon':'algernon','Lord Alistair funded my monograph, {sir}, then discovered I had falsified the Madagascar provenance labels on three prized scarabs in the Trophy Room.','frightened'],
      ['algernon','He threatened to publish my fraud in the Society proceedings this Monday! It would be the death of me!','sad']
    ],
    class:[
      ['algernon','I occupy an awkward perch here, {sir} — too shabby-genteel for Viscount Henry\'s bridge table, yet too scholarly for the Servants\' Hall.','sad'],
      ['algernon','Only Lady Beatrice takes an interest in my botanical knowledge, though her questions in the Glasshouse tonight made my blood run cold.','frightened']
    ],
    conscience:[
      ['algernon','A man who alters a beetle label is a weak sinner, {sir}, not a murderer!','frightened'],
      ['algernon','And I regret ever explaining the properties of *Atropa belladonna* to Lady Beatrice!','frightened']
    ]
  },
  mercer:{
    who:[
      ['mercer','Edmund Mercer, senior solicitor and chartered accountant to the Ashworth trust for twenty-two years, {sir}.','unaffected'],
      ['mercer','My father kept the old Lord\'s books before me.','sad'],
      ['mercer','A lifetime of impeccable balances — undone by one disastrous season on the Stock Exchange.','sad']
    ],
    alistair:[
      ['mercer','Lord Alistair treats his advisers like tally-sticks, {sir}.','threatened'],
      ['mercer','Useful until a notch is out of place, then snapped across his knee and thrown on the fire.','threatened']
    ],
    class:[
      ['mercer','Upstairs they despise me because I know the exact figure of their overdrafts, {sir}.','lying'],
      ['mercer','Below stairs George Finch holds me over a barrel because he drove me on Tuesday night.','lying'],
      ['mercer','A man caught between aristocratic blackmailers and a sharp-eyed chauffeur has nowhere to rest his head.','sad']
    ],
    conscience:[
      ['mercer','Eleven thousand pounds, {sir}... I wake at three every morning seeing that red-ink deficit burning behind my eyelids.','frightened']
    ]
  },
  henry:{
    who:[
      ['henry','Viscount Henry Ashworth, at your service, {sir} — heir to the oldest title in the Riding and the emptiest pockets in Mayfair!','happy'],
      ['henry','After the War a fellow wanted a bit of life.','sad'],
      ['henry','Fast horses, chemmy at Crockford\'s, a pretty face at the Gaiety. How was I to know the luck would turn so sour?','sad']
    ],
    alistair:[
      ['henry','Uncle Alistair dangles the inheritance over my head like a carrot before a donkey, {sir}.','threatened'],
      ['henry','Then he lectures me on morality while refusing to cover a single turf voucher!','threatened']
    ],
    class:[
      ['henry','Look here, {sir}, the servants in this house have forgotten their place altogether!','lying'],
      ['henry','Pendelton eyes me like a bishop, and that little maid Elisabeth goes round weeping in corners.','lying'],
      ['henry','A fellow shows a pretty housemaid a bit of harmless kindness in the lounge one rainy night, and suddenly the whole kitchen treats him like Bluebeard!','threatened']
    ],
    conscience:[
      ['henry','Between Soho razor-gangs waiting for eight thousand guineas on Monday and Elisabeth\'s tearful letter, I can scarce draw breath.','frightened'],
      ['henry','And with Evelyn begging me to run away with her... I\'m at my wits\' end, {sir}!','frightened']
    ]
  },
  pendelton:{
    who:[
      ['pendelton','I am Arthur Pendelton, head butler of Ashworth Manor these thirty years, {sir}.','unaffected'],
      ['pendelton','I came here as a second footman when the old oak trees by the drive were saplings.','unaffected'],
      ['pendelton','I have no wife and no house of my own, {sir}.','sad'],
      ['pendelton','These halls, and the staff who serve in them, are the whole of my life.','sad']
    ],
    alistair:[
      ['pendelton','I have poured Lord Alistair\'s port through every triumph and every cruelty of his life, {sir}, keeping his counsel as a butler must.','unaffected'],
      ['pendelton','Yet when he found the cellar key log tonight and pencilled "Dismiss" beside my name without a hearing... thirty years of loyalty turned to ashes.','sad']
    ],
    class:[
      ['pendelton','Upstairs they believe the staff are clockwork figures who feel neither cold nor humiliation, {sir}.','sad'],
      ['pendelton','Down in the Servants\' Hall and the Kitchen, Mrs. Higgins and I do what we can.','positive'],
      ['pendelton','We shield young Elisabeth from the gentry\'s vices and keep a roof over each other\'s heads.','positive']
    ],
    conscience:[
      ['pendelton','If falsifying a cellar ledger to keep an honest widow like Mrs. Higgins out of prison is a sin, {sir}, I shall answer for it gladly.','positive']
    ]
  },
  elisabeth:{
    who:[
      ['elisabeth','I\'m Elisabeth Miller, {sir}, upstairs housemaid. My father tends sheep on the high moor five miles west.','unaffected'],
      ['elisabeth','And I send half my wages home every quarter.','unaffected'],
      ['elisabeth','I was so proud when Mr. Pendelton hired me in the spring...','sad'],
      ['elisabeth','I didn\'t know how lonely and frightening a great house could be after dark.','sad']
    ],
    alistair:[
      ['elisabeth','Lord Alistair scarcely knows my name, {sir}.','frightened'],
      ['elisabeth','He only rings the brass bell and expects the fire mended before the echo dies.','frightened'],
      ['elisabeth','It isn\'t His Lordship who broke my heart here... it was his nephew, Viscount Henry.','sad']
    ],
    class:[
      ['elisabeth','If it weren\'t for Mrs. Higgins — Mrs. Higgs, she lets me call her when we\'re alone — and Mr. Pendelton, I couldn\'t survive a day in this house, {sir}!','positive'],
      ['elisabeth','When the gentry upstairs speak sharply to me or when Viscount Henry pretends I don\'t exist after what happened in the lounge, I slip down to the kitchen.','sad'],
      ['elisabeth','Mrs. Higgs puts the kettle on, dries my eyes, and treats me like her own daughter.','sad']
    ],
    conscience:[
      ['elisabeth','I still have the unsent letter in my apron pocket, {sir}...','frightened'],
      ['elisabeth','And tonight, when I was coming off the landing, I heard bedroom latches clicking and angry whispers that terrified me!','frightened']
    ]
  },
  higgins:{
    who:[
      ['higgins','Martha Higgins, head cook at Ashworth for twenty-two years, {sir}.','unaffected'],
      ['higgins','My late husband went down with a Hull trawler, and I\'ve stood before this coal range ever since.','unaffected'],
      ['higgins','I bake the bread, roast the joints, and keep a warm hearth.','positive'],
      ['higgins','For the working folk of this house when the moor wind howls.','positive']
    ],
    alistair:[
      ['higgins','His Lordship wants ten-course French dinners on a scullery maid\'s budget, {sir}.','threatened'],
      ['higgins','While his wine cellar groans with hundreds of bottles going corked in the dark!','threatened'],
      ['higgins','And when eleven bottles went to feed my dead sister\'s hungry children in Leeds.','sad'],
      ['higgins','He\'d have turned both me and Mr. Pendelton out onto the parish!','sad']
    ],
    class:[
      ['higgins','We look after our own below stairs, {sir}, because Heaven knows the quality upstairs won\'t!','positive'],
      ['higgins','Take poor little Elisabeth — Viscount Henry filled her head with sweet talk in the lounge one night.','sad'],
      ['higgins','Then broke her heart and threatened her place.','sad'],
      ['higgins','She comes into my kitchen shaking like a leaf, and I hold her by the stove until she stops crying.','sad']
    ],
    conscience:[
      ['higgins','My conscience is clear before the Almighty regarding those eleven bottles of port, {sir}.','sad'],
      ['higgins','My only grief is that fine Mr. Pendelton endangered his own post to cover for me!','sad']
    ]
  },
  thomas:{
    who:[
      ['thomas','Old Thomas, folk call me, {sir}. Sixty-seven winters on Ashworth land, tending the woodland, the gatehouse, and the north lake jetty.','unaffected'],
      ['thomas','Lords come and lords go in the big house, {sir}, but the moor and the black water stay the same.','unaffected']
    ],
    alistair:[
      ['thomas','I taught young Alistair how to set a rabbit snare fifty years back, {sir}.','threatened'],
      ['thomas','Now he sits in silk slippers and threatens to set the revenue magistrates on me over a few boatloads of brandy.','threatened']
    ],
    class:[
      ['thomas','I keep out of the velvet rooms when I can, {sir}.','positive'],
      ['thomas','Down in the stable yard with George Finch or by Martha Higgins\'s back door.','positive'],
      ['thomas','A man gets a straight word and a hot mug.','positive'],
      ['thomas','Upstairs it\'s all perfumed lies, stolen money, and folks creeping into each other\'s bedrooms when the lamps go out.','unaffected']
    ],
    conscience:[
      ['thomas','A bit of moonlight cargo across the lake never hurt a soul, {sir}.','lying'],
      ['thomas','Not like the butcher\'s work happening inside those manor walls tonight.','lying']
    ]
  },
  finch:{
    who:[
      ['finch','George Finch, chauffeur and chief mechanic, {sir}. Drove ammunition lorries at Ypres for four years before taking the wheel of Lord Alistair\'s Daimler.','unaffected'],
      ['finch','Give me a six-cylinder engine over high-society manners any day of the week.','positive'],
      ['finch','When a piston knocks, at least it don\'t lie to your face about why.','positive']
    ],
    alistair:[
      ['finch','His Lordship treats his chauffeur like an extra gear-lever, {sir}, though he pays regular.','lying'],
      ['finch','It\'s his solicitor, Mr. Mercer, who tangled me up in midnight business this week.','lying']
    ],
    class:[
      ['finch','You learn everything about the gentry from the driver\'s seat and the stable arch, {sir}.','positive'],
      ['finch','Down in the Servants\' Hall, Mrs. Higgins slips me hot pies, Old Thomas shares his tobacco.','positive'],
      ['finch','And we all keep an eye out for little Elisabeth so Viscount Henry don\'t bully her.','positive']
    ],
    conscience:[
      ['finch','Taking five sovereigns from Mr. Mercer to keep a midnight drive out of the logbook felt harmless on Tuesday, {sir}...','frightened'],
      ['finch','Now there\'s blood on the floor and I\'m sweating bullets.','frightened']
    ]
  }
};

const ROLEPLAY_AFFAIRS_CONSPIRACIES={
  alistair:{
    bedrooms:[
      ['alistair','My houseguests treat the upstairs corridors like a French farce, {sir}.','threatened'],
      ['alistair','Evelyn St. Clair was slipping into my Master Suite after dinner.','threatened'],
      ['alistair','And later meeting my nephew Henry behind the Guest Bedroom 1 door.','threatened'],
      ['alistair','Meanwhile Lady Beatrice and Fitzroy were whispering near the old Nursery at the end of the West Corridor.','unaffected']
    ],
    affair:[
      ['alistair','Henry fancies himself a great lover, {sir}: first he corners the housemaid Elisabeth in the lounge after midnight.','unaffected'],
      ['alistair','And now he is carrying on a clandestine affair with Evelyn St. Clair right under my roof.','unaffected'],
      ['alistair','Evelyn only tolerates the young fool because she hopes he will inherit the money.','threatened'],
      ['alistair','To buy back her letters from my jewel casket.','threatened']
    ],
    staff:[
      ['alistair','Do not be fooled by below-stairs deference, {sir}.','threatened'],
      ['alistair','Mrs. Higgins mothers the housemaid like a conspirator.','threatened'],
      ['alistair','Pendelton doctors the cellar timing log for her, and Finch covers for Mercer in the garage.','threatened']
    ],
    conspiracy:[
      ['alistair','Every guest at my table tonight is conspiring against me.','threatened'],
      ['alistair','Mercer cooked the estate trust by eleven thousand pounds, Sterling bled the regimental fund.','threatened'],
      ['alistair','Beatrice wants my new will destroyed, and Miss Whitmore brought a hidden camera!','threatened']
    ]
  },
  sterling:{
    bedrooms:[
      ['sterling','My room is Guest Bedroom 2 on the West Corridor, {sir}.','threatened'],
      ['sterling','Twice tonight I heard soft footsteps passing toward the Nursery.','threatened'],
      ['sterling','And Edmund Mercer came knocking at my bedroom door to badger me about the fund ledger!','threatened'],
      ['sterling','And across the landing on the East Corridor.','unaffected'],
      ['sterling','Henry and Miss St. Clair were slipping in and out of Guest Bedroom 1 as if the house were a Brighton hotel!','unaffected']
    ],
    affair:[
      ['sterling','An officer does not gossip about ladies, {sir}.','lying'],
      ['sterling','But blind Freddie could see Viscount Henry and Evelyn St. Clair are having an affair behind closed doors!','lying'],
      ['sterling','Worse still, the boy behaved shockingly toward young Elisabeth the housemaid last month.','sad'],
      ['sterling','No wonder Mrs. Higgins glares at him when she serves the soup.','sad']
    ],
    staff:[
      ['sterling','Pendelton and Mrs. Higgins are the old guard below stairs, {sir}.','positive'],
      ['sterling','Loyal to each other to the death, and fiercely protective of little Elisabeth.','positive']
    ],
    conspiracy:[
      ['sterling','If you are looking for conspiracies, {sir}, look to Edmund Mercer!','threatened'],
      ['sterling','He tried to blackmail me over the regimental fund so I would back his own eleven-thousand-pound fraud in the study!','threatened']
    ]
  },
  beatrice:{
    bedrooms:[
      ['beatrice','My insomnia keeps me walking the West Bedroom Corridor, {sir}.','lying'],
      ['beatrice','I spoke quietly with Mr. Fitzroy near the Nursery, and stepped into Guest Bedroom 2 to warn Henry about the will.','lying'],
      ['beatrice','As for the East Corridor, Evelyn St. Clair has been creeping between Alistair\'s Master Suite and Guest Bedroom 1 all night!','threatened']
    ],
    affair:[
      ['beatrice','That West End singer has sunk her claws into poor Henry, {sir}!','threatened'],
      ['beatrice','They think nobody knows they have been meeting in the upstairs bedrooms after eleven!','threatened'],
      ['beatrice','And as for that ridiculous story about Henry and the housemaid Elisabeth in the lounge.','unaffected'],
      ['beatrice','Young men of family are always being entrapped by tearful maids!','unaffected']
    ],
    staff:[
      ['beatrice','Mrs. Higgins and Elisabeth are thick as thieves down in the kitchen, {sir}.','threatened'],
      ['beatrice','Whispering over the teacups whenever one of us rings the bell, while Pendelton shields them both.','threatened']
    ],
    conspiracy:[
      ['beatrice','Mr. Fitzroy and I merely shared a scholarly interest in the Glasshouse nightshade and the injustice of Alistair\'s draft will, {sir}.','lying'],
      ['beatrice','Whereas Mercer and Brigadier Sterling have been cooking ledgers for months!','lying']
    ]
  },
  evelyn:{
    bedrooms:[
      ['evelyn','Why does everyone care whose bedroom door was unlatched, {sir}?!','lying'],
      ['evelyn','Yes, Henry came to sit with me in the upstairs bedroom corridor because I was terrified of the storm and the killer!','lying'],
      ['evelyn','And yes, I slipped into the Master Suite earlier to look for my ribboned letters in Alistair\'s casket.','sad'],
      ['evelyn','Wouldn\'t you, if a man held your life under lock and key?!','sad']
    ],
    affair:[
      ['evelyn','Henry and I have an... understanding, {sir}. He is warm when he isn\'t desperate.','happy'],
      ['evelyn','And tonight in the bedroom we held each other and talked of escaping to Paris.','happy'],
      ['evelyn','Though when I saw how poor little Elisabeth the maid looked at him on the stairs with tears in her eyes, my heart sank.','sad'],
      ['evelyn','Henry swore to me she meant nothing, yet I know how carelessly men lie.','sad']
    ],
    staff:[
      ['evelyn','When I passed the service stairs earlier, I heard Elisabeth sobbing in the kitchen.','positive'],
      ['evelyn','And Mrs. Higgins comforting her in the kindest voice, calling her "my lamb" and cursing the gentlemen upstairs.','positive']
    ],
    conspiracy:[
      ['evelyn','Clara Whitmore has Guest Bedroom 1 turned into a regular spy\'s nest with her camera and notebook, {sir}.','frightened'],
      ['evelyn','And Lady Beatrice was whispering with Mr. Fitzroy in the Glasshouse over a bruised teacup!','frightened']
    ]
  },
  clara:{
    bedrooms:[
      ['clara','Guest Bedroom 1 is the best press box in England tonight, {sir}!','positive'],
      ['clara','From behind my door I logged Evelyn St. Clair slipping into the Master Suite.','positive'],
      ['clara','And ten minutes later Viscount Henry sneaking in to meet her!','positive'],
      ['clara','Meanwhile across the landing in the West Corridor, Lady Beatrice was huddling with Algernon Fitzroy by the Nursery.','unaffected'],
      ['clara','And Mercer was arguing with Brigadier Sterling outside Guest Bedroom 2!','unaffected']
    ],
    affair:[
      ['clara','There are two affairs tangled together here, {sir}.','positive'],
      ['clara','Upstairs, Evelyn St. Clair and Viscount Henry are having a frantic bedroom romance while both are broke and desperate.','positive'],
      ['clara','And below stairs, Henry seduced young Elisabeth Miller in the lounge last month and tossed her aside.','sad'],
      ['clara','I found her unsent letter in the West Corridor and saw her crying on Mrs. Higgins\'s shoulder.','sad']
    ],
    staff:[
      ['clara','The below-stairs solidarity in this house is remarkable, {sir}.','positive'],
      ['clara','Mrs. Higgins mothers Elisabeth, Mr. Pendelton falsified the cellar log to save Mrs. Higgins.','positive'],
      ['clara','And Finch and Old Thomas cover each other\'s tracks in the courtyard.','positive']
    ],
    conspiracy:[
      ['clara','My glass-plate negatives prove that Mercer skimmed eleven thousand pounds from the estate.','positive'],
      ['clara','Sterling drained the regimental fund, and Finch drove Mercer on a secret midnight run on Tuesday!','positive']
    ]
  },
  algernon:{
    bedrooms:[
      ['algernon','I sleep near the upper stairs, {sir}, and the bedrooms tonight have been busier than Charing Cross station!','frightened'],
      ['algernon','Lady Beatrice asked me to meet her near the Nursery off the West Bedroom Corridor to discuss Lord Alistair\'s new will.','lying'],
      ['algernon','And I saw Miss St. Clair and Viscount Henry slipping toward the East bedrooms together!','lying']
    ],
    affair:[
      ['algernon','A naturalist observes courtship rituals even when he wishes he didn\'t, {sir}.','sad'],
      ['algernon','Viscount Henry and Miss St. Clair have been meeting secretly in the bedrooms.','sad'],
      ['algernon','While poor little Elisabeth weeps in the corridors over Henry\'s broken promises!','sad']
    ],
    staff:[
      ['algernon','Whenever I go down to the scullery for distilled water, {sir}.','positive'],
      ['algernon','Mrs. Higgins is fussing over young Elisabeth with hot tea and scones.','positive'],
      ['algernon','Glaring at me as if my beetle jars might frighten the girl!','positive']
    ],
    conspiracy:[
      ['algernon','Lady Beatrice cornered me in the Conservatory beside the *Atropa belladonna* plants, {sir}.','frightened'],
      ['algernon','Whispering that Alistair\'s draft will would ruin the family unless something stopped him!','frightened']
    ]
  },
  mercer:{
    bedrooms:[
      ['mercer','I went up to Guest Bedroom 2 on the West Corridor.','lying'],
      ['mercer','To speak privately with Brigadier Sterling regarding the Regimental Fund audit, {sir}.','lying'],
      ['mercer','On my way across the Main Landing, I distinctly saw Viscount Henry.','unaffected'],
      ['mercer','And Miss St. Clair ducking into the East Bedroom Corridor with their heads together!','unaffected']
    ],
    affair:[
      ['mercer','Viscount Henry\'s indiscretions are notorious, {sir}: he is carrying on a clandestine bedroom affair.','unaffected'],
      ['mercer','With Evelyn St. Clair while the housemaid Elisabeth carries an unsent letter begging him to honour his word.','unaffected']
    ],
    staff:[
      ['mercer','The servants are a closed ranks guild, {sir}.','threatened'],
      ['mercer','Pendelton shields Mrs. Higgins over the cellar deficit, Mrs. Higgins shields Elisabeth.','threatened'],
      ['mercer','And George Finch thinks he can squeeze me over a private drive!','threatened']
    ],
    conspiracy:[
      ['mercer','Look to Lady Beatrice and Mr. Fitzroy in the Conservatory, {sir}.','threatened'],
      ['mercer','She knew the new draft will cut her out entirely, and she was not about to let Lord Alistair sign it!','threatened']
    ]
  },
  henry:{
    bedrooms:[
      ['henry','Look here, {sir}, a fellow has a right to walk the upstairs corridors without a timetable!','threatened'],
      ['henry','Yes, Aunt Beatrice called me into Guest Bedroom 2 to warn me about the will.','threatened'],
      ['henry','And yes, I stepped into the East Corridor to see Evelyn in her bedroom.','lying'],
      ['henry','We were both rattled to death by the storm and needed company!','lying']
    ],
    affair:[
      ['henry','If you\'re going to rake up every private entanglement, {sir}.','happy'],
      ['henry','Yes, Evelyn and I have been seeing each other quietly behind closed bedroom doors.','happy'],
      ['henry','She\'s a marvelous woman and we\'re both in deep water.','happy'],
      ['henry','As for little Elisabeth the housemaid... confound it, {sir}.','sad'],
      ['henry','I said a few soft words to her in the lounge one rainy night.','sad'],
      ['henry','And now I feel like a cad every time I see her red eyes!','sad']
    ],
    staff:[
      ['henry','That cook Mrs. Higgins looks at me as if she\'d gladly season my soup with arsenic because of Elisabeth, {sir}.','frightened'],
      ['henry','And Pendelton guards the two of them like a dragon!','frightened']
    ],
    conspiracy:[
      ['henry','Aunt Beatrice told me in Guest Bedroom 2 that Uncle Alistair meant to disinherit us both.','threatened'],
      ['henry','And meanwhile Mercer and Brigadier Sterling have been tearing pages out of every ledger in the house!','threatened']
    ]
  },
  pendelton:{
    bedrooms:[
      ['pendelton','A butler knows which bedroom latches click after ten o\'clock, {sir}.','unaffected'],
      ['pendelton','Miss St. Clair visited the Master Suite and later received Viscount Henry in the East Bedroom Corridor.','unaffected'],
      ['pendelton','On the West side, Lady Beatrice and Mr. Fitzroy were conversing in low voices near the Nursery.','unaffected'],
      ['pendelton','While Mr. Mercer visited Brigadier Sterling in Guest Bedroom 2.','unaffected']
    ],
    affair:[
      ['pendelton','What Viscount Henry and Miss St. Clair do behind the guest bedroom doors is their own affair, {sir}.','unaffected'],
      ['pendelton','What I cannot forgive is how Viscount Henry trifled with young Elisabeth\'s affections.','threatened'],
      ['pendelton','In the lounge and left a decent servant girl heartbroken and terrified for her situation.','threatened']
    ],
    staff:[
      ['pendelton','Below stairs we have only one another, {sir}.','positive'],
      ['pendelton','When Elisabeth comes down from the corridors trembling.','positive'],
      ['pendelton','Mrs. Higgins sits her by the kitchen fire and comforts her like a mother.','positive'],
      ['pendelton','And I see to it that neither of them faces His Lordship\'s wrath alone.','positive']
    ],
    conspiracy:[
      ['pendelton','Every room upstairs holds a conspiracy tonight, {sir}.','sad'],
      ['pendelton','Stolen trust funds in the Study, forged beetles in the Trophy Room.','sad'],
      ['pendelton','A hidden camera in Guest Bedroom 1, and a draft will hidden in the Conservatory.','sad']
    ]
  },
  elisabeth:{
    bedrooms:[
      ['elisabeth','I was turning down the beds along the upstairs corridors, {sir}.','frightened'],
      ['elisabeth','When I saw Miss Evelyn slip out of the Master Suite looking pale as a sheet.','frightened'],
      ['elisabeth','And later Viscount Henry crept into her bedroom!','frightened'],
      ['elisabeth','And over by the Nursery on the West Corridor, Lady Beatrice and Mr. Fitzroy were whispering so fiercely they made me jump!','frightened']
    ],
    affair:[
      ['elisabeth','It breaks my heart to say it, {sir}...','sad'],
      ['elisabeth','Viscount Henry told me in the lounge that he cared for me.','sad'],
      ['elisabeth','Yet tonight I saw him slipping into Miss Evelyn\'s bedroom whispering the very same sweet words to her!','sad'],
      ['elisabeth','I ran straight down the back stairs with my apron over my mouth so they wouldn\'t hear me crying.','sad']
    ],
    staff:[
      ['elisabeth','When I got down to the kitchen, {sir}.','positive'],
      ['elisabeth','Mrs. Higgs took one look at my face.','positive'],
      ['elisabeth','Pulled me onto the stool by the warm coal range, and held my hands until I stopped shaking.','positive'],
      ['elisabeth','She and Mr. Pendelton are the only good souls in this dreadful place.','positive'],
      ['elisabeth','Mr. Pendelton even risked his own thirty-year post on the cellar log just to keep Mrs. Higgs safe!','positive']
    ],
    conspiracy:[
      ['elisabeth','Miss Clara in Guest Bedroom 1 has trays of chemical photographs hidden by her washstand, {sir}.','frightened'],
      ['elisabeth','And George Finch told us in the Servants\' Hall that Mr. Mercer paid him for a secret midnight drive!','frightened']
    ]
  },
  higgins:{
    bedrooms:[
      ['higgins','I don\'t climb the bedroom stairs if I can help it, {sir}, though Elisabeth comes down and tells me everything over the teakettle!','unaffected'],
      ['higgins','She saw Viscount Henry sneaking into Miss Evelyn\'s bedroom on the East Corridor.','threatened'],
      ['higgins','And Lady Beatrice plotting with Mr. Fitzroy up by the old Nursery!','threatened']
    ],
    affair:[
      ['higgins','That shameless Viscount Henry! First he turns poor little Elisabeth\'s head in the lounge after midnight, promising her the moon.','threatened'],
      ['higgins','And now he\'s carrying on a bedroom affair with Miss St. Clair right in front of the poor girl!','threatened'],
      ['higgins','When Elisabeth came down to my kitchen tonight sobbing her heart out about seeing them together, I gave her hot tea.','positive'],
      ['higgins','And I wished I could take a rolling pin to his lordship\'s ear!','positive']
    ],
    staff:[
      ['higgins','Below stairs we\'re family, {sir}. Elisabeth confides every sorrow in her heart to old Mrs. Higgs.','positive'],
      ['higgins','Mr. Pendelton covered the cellar key log so I wouldn\'t go to gaol for feeding my sister\'s orphans, and Finch and Thomas watch the yard.','positive']
    ],
    conspiracy:[
      ['higgins','If you want conspiracies, {sir}, ask George Finch about driving Mr. Mercer out the south gates at two in the morning.','threatened'],
      ['higgins','Or check the herb shelf and the Conservatory where someone\'s been meddling with bitter leaves!','threatened']
    ]
  },
  thomas:{
    bedrooms:[
      ['thomas','When you look up at the manor windows from the rose garden in the rain, {sir}, you see the bedroom curtains twitching where they shouldn\'t.','unaffected'],
      ['thomas','Two shadows behind the East Bedroom glass where Miss St. Clair and young Henry was meeting.','lying'],
      ['thomas','And a candle moving in the old Nursery where nobody\'s slept in twenty years.','lying']
    ],
    affair:[
      ['thomas','Young Viscount Henry\'s always been a poacher in other men\'s preserves, {sir}.','unaffected'],
      ['thomas','Broke the little housemaid Elisabeth\'s heart in the lounge, and now he\'s sneaking into the singer lady\'s bedroom upstairs.','unaffected']
    ],
    staff:[
      ['thomas','Martha Higgins keeps little Elisabeth under her wing by the kitchen stove, {sir}.','positive'],
      ['thomas','And George Finch and I keep our mouths shut out in the wet yard. That\'s how working folk survive Ashworth.','positive']
    ],
    conspiracy:[
      ['thomas','Mr. Mercer paid George Finch gold to drive him out to the crossroads in the dead of night, {sir}.','threatened'],
      ['thomas','And Mr. Fitzroy\'s been creeping round the Glasshouse and the Trophy Room sweating fear.','threatened']
    ]
  },
  finch:{
    bedrooms:[
      ['finch','From the stable courtyard you can see right up to the Morning Parlor and the East Bedroom windows, {sir}.','unaffected'],
      ['finch','Saw Viscount Henry and Miss St. Clair\'s shadows together in the upstairs bedroom window.','positive'],
      ['finch','And Miss Whitmore\'s red darkroom lamp burning in Guest Bedroom 1!','positive']
    ],
    affair:[
      ['finch','Viscount Henry\'s playing a double game, {sir}: carrying on a proper affair with Miss St. Clair.','threatened'],
      ['finch','In the upstairs bedrooms after giving poor little Elisabeth the run-around in the lounge.','threatened'],
      ['finch','If Mrs. Higgins catches Henry near the kitchen stairs after making Elisabeth cry like that, there\'ll be another body for your notebook!','happy']
    ],
    staff:[
      ['finch','Down in the Servants\' Hall and the Kitchen we stick together, {sir}.','positive'],
      ['finch','Elisabeth confides in Mrs. Higgins like a daughter, Mr. Pendelton covers for the pantry, and Old Thomas and I watch the gates.','positive']
    ],
    conspiracy:[
      ['finch','I\'ll tell you straight, {sir}: Mr. Mercer came out to the stables shaking like a leaf.','lying'],
      ['finch','To make sure I wouldn\'t blab about our midnight drive.','lying'],
      ['finch','And he and Brigadier Sterling were nearly at each other\'s throats over the ledgers!','lying']
    ]
  }
};
// ---------- 1925 Small Talk, Great War Reminiscences, Weather, Drinks & 60-Item Dialogue Trees ----------
const ROLEPLAY_SMALLTALK_TREES={
  alistair:{
    weather:[
      ['alistair','Look at the rain lashing the mullions, {sir}.','unaffected'],
      ['alistair','When a Pennine gale sets in from the north-west.','unaffected'],
      ['alistair','The beck rises four feet in an hour and cuts the south drive off from the village.','unaffected'],
      ['alistair','Three centuries of Blackwoods have listened to this wind howling down the chimneys.','threatened'],
      ['alistair','It has a way of locking everyone inside with their own consciences.','threatened']
    ],
    drink:[
      ['alistair','Ah... nothing like a dram of thirty-year-old Highland single malt when the damp gets into one\'s bones, {sir}.','positive'],
      ['alistair','Warm, peaty, and far more honest than anyone sitting at my dinner table.','positive'],
      ['alistair','Pendelton keeps the decanters filled and Mrs. Higgins keeps her Darjeeling tea steaming below stairs — the twin pillars of Ashworth Manor.','happy']
    ],
    old_chap:[
      ['alistair','I\'d say, old chap, if a man wants peace.','unaffected'],
      ['alistair','In his own library he has to guard it like the Crown Jewels.','unaffected'],
      ['alistair','Between falling rents and rising death duties, a country estate is a siege engine.','unaffected']
    ],
    war:[
      ['alistair','People talk as if the War ended in November nineteen-eighteen, {sir}.','sad'],
      ['alistair','This one time in the War, when I sat on the Ministry of Munitions shipping board in Whitehall in \'17.','sad'],
      ['alistair','We lost three colliers off the Dogger Bank in a single fog.','sad'],
      ['alistair','Every family in the West Riding gave its blood or its timber.','unaffected'],
      ['alistair','And the world that came back was colder, faster, and pitiless to old land.','unaffected']
    ],
    news1920s:[
      ['alistair','Did you read The Morning Post today, {sir}?','unaffected'],
      ['alistair','Winston Churchill has put sterling back on the Gold Standard at four dollars eighty-six.','unaffected'],
      ['alistair','And the Yorkshire coal owners are already bracing for a general strike.','unaffected'],
      ['alistair','Meanwhile the young people only care whether the valve wireless.','threatened'],
      ['alistair','In my Master Suite can pick up Savoy Orpheans jazz from Savoy Hill!','threatened']
    ],
    brag:[
      ['alistair','Three Dukes and the Director of Sotheby\'s begged me to part with my 1878 claret and my Holbein miniatures last season, {sir}.','happy'],
      ['alistair','Naturally, I turned them all down flat.','happy'],
      ['alistair','There is not a connoisseur north of Piccadilly who can match the Ashworth cellar or the Blackwood eye for a thoroughbred.','positive']
    ]
  },
  sterling:{
    weather:[
      ['sterling','By Jove, {sir}, listen to that thunder! I haven\'t seen rain come down like stair-rods since the monsoon hit our cantonment at Poona in ninety-seven!','unaffected'],
      ['sterling','The gravel drive by the lodge gates is already a regular duck-pond, what?','positive']
    ],
    drink:[
      ['sterling','Nothing like a dram of smoky Scotch whisky in a heavy crystal tumbler, {sir}!','happy'],
      ['sterling','Warms the cockles of a soldier\'s heart when the wind is howling round the gables.','happy'],
      ['sterling','Mind you, Mrs. Higgins\'s hot, sweet Darjeeling tea is capital stuff too when a chap\'s been standing sentry in a draughty hall!','positive']
    ],
    old_chap:[
      ['sterling','I\'d say, old chap, there\'s great comfort in small things on a rum night like this.','happy'],
      ['sterling','A dry box of Swan Vestas, a clean briar pipe, and a clock that keeps regimental time!','happy']
    ],
    war:[
      ['sterling','Odd thing for an old soldier to confess, {sir}, but some nights I miss the War...','sad'],
      ['sterling','A man knew his duty and knew who stood on his flank.','sad'],
      ['sterling','This one time in the War — October \'17, just below Passchendaele — a five-nine shell took the sandbags clean off our mess dugout while we were passing the port.','happy'],
      ['sterling','My adjutant brushed the Flanders mud off his moustache and said, "I\'d say, old chap, pass the decanter before the roof comes down!"','happy']
    ],
    news1920s:[
      ['sterling','Have you seen the papers, {sir}? Between Herr Stresemann signing treaties at Locarno and Mr. Howard Carter digging up Pharaoh Tutankhamun\'s curse in Egypt, the world\'s gone topsy-turvy!','unaffected'],
      ['sterling','At my club in Pall Mall half the fellows are doing the newspaper crossword puzzles instead of reading the regimental gazette!','positive']
    ],
    brag:[
      ['sterling','Did I ever tell you how I bagged a ten-foot man-eating tiger in Rajputana from the howdah of a bolting elephant, {sir}?','happy'],
      ['sterling','Single shot through the shoulder with a Holland & Holland express rifle!','happy'],
      ['sterling','And the very next afternoon I rode four chukkas at Poona and carried off the Viceroy\'s Cavalry Polo Cup!','happy']
    ]
  },
  beatrice:{
    weather:[
      ['beatrice','This moorland storm is positively gothic, {sir}. Every casement in the East Gallery is rattling.','sad'],
      ['beatrice','And the damp rises straight through the floorboards.','sad'],
      ['beatrice','On nights like this, Ashworth feels less like a country house and more like an island in a black sea.','frightened']
    ],
    drink:[
      ['beatrice','Mmm... warm and comforting tea in Crown Derby bone china, {sir}.','positive'],
      ['beatrice','When one\'s nerves are frayed to threads, a fragrant cup of Darjeeling is the only civilised consolation.','positive'],
      ['beatrice','Though before dinner, a small glass of dry Amontillado sherry by the Drawing Room fire is quite indispensable.','happy']
    ],
    old_chap:[
      ['beatrice','One tries to keep up small courtesies, {sir}, even when the house is crawling with suspicion.','unaffected'],
      ['beatrice','Without breeding and routine, we are no better than savages.','unaffected']
    ],
    war:[
      ['beatrice','Nothing has been the same since the War, {sir}.','sad'],
      ['beatrice','In nineteen-fifteen we turned the Drawing Room into a forty-bed convalescent hospital for wounded officers from Ypres.','sad'],
      ['beatrice','This one time in the War, a young captain played Chopin.','sad'],
      ['beatrice','On that very piano with one arm in a sling while the snow fell outside.','sad'],
      ['beatrice','We had grace and courage then, before this noisy jazz age began.','sad']
    ],
    news1920s:[
      ['beatrice','Ever since Mr. Howard Carter broke the seal on King Tutankhamun\'s tomb at Luxor.','frightened'],
      ['beatrice','And poor Lord Carnarvon died in Cairo when all the lights went out, I have felt an ill wind over England, {sir}.','frightened'],
      ['beatrice','And in London they flock to see Mr. Noël Coward\'s The Vortex.','threatened'],
      ['beatrice','Young people airing their nerves and vices on the public stage!','threatened']
    ],
    brag:[
      ['beatrice','Before the War, {sir}, the Duchess of Devonshire herself begged for a cutting of my black Cattleya orchids.','happy'],
      ['beatrice','There is not another private glasshouse in the north of England to rival mine.','happy'],
      ['beatrice','Every rare specimen under that glass roof blooms at my touch, whatever my brother may say of the expense.','positive']
    ]
  },
  evelyn:{
    weather:[
      ['evelyn','Listen to that downpour, darling! If the moor road washes out any further.','sad'],
      ['evelyn','My satin evening shoes will be ruined before I ever see Piccadilly again.','sad'],
      ['evelyn','Still, there is something deliciously dramatic about being snowed — or rained — into a haunted Yorkshire manor, don\'t you think?','happy']
    ],
    drink:[
      ['evelyn','A sip of dry Amontillado sherry — or a warm, comforting cup of tea when the dawn chill creeps in.','positive'],
      ['evelyn','Is the only thing keeping me upright tonight, {sir}.','positive'],
      ['evelyn','And if Brigadier Sterling offers you a dram from the tantalus, take it, darling.','happy'],
      ['evelyn','The cellar is the one thing Alistair never stinted on.','happy']
    ],
    old_chap:[
      ['evelyn','I\'d say, old thing, if you have a gold-tipped Virginia cigarette and a light.','happy'],
      ['evelyn','I\'ll forgive you half your detective questions right now.','happy']
    ],
    war:[
      ['evelyn','People think we West End girls only know champagne and the Charleston, {sir}.','sad'],
      ['evelyn','This one time in the War — autumn of \'17 at the Alhambra.','sad'],
      ['evelyn','We sang through a Gotha air-raid with shrapnel pattering on the glass dome.','sad'],
      ['evelyn','Every boy in khaki in the front row sang the chorus back to us before marching to Victoria Station.','sad'],
      ['evelyn','That\'s why we dance so hard in nineteen-twenty-five, darling — we know how short the music is.','sad']
    ],
    news1920s:[
      ['evelyn','London is electric this year, {sir}! Noël Coward\'s The Vortex is the talk of Shaftesbury Avenue.','happy'],
      ['evelyn','And the Savoy Orpheans broadcast the latest American jazz from 2LO every night!','happy'],
      ['evelyn','Even Queen Mary went down to the Wembley Empire Exhibition — though I prefer Kate Meyrick\'s 43 Club in Soho after midnight!','positive']
    ],
    brag:[
      ['evelyn','On my opening night at the Gaiety, darling.','happy'],
      ['evelyn','Three earls and a shipping millionaire sent so many white roses.','happy'],
      ['evelyn','To my dressing room that the stage doorkeeper couldn\'t shut the door!','happy'],
      ['evelyn','And when I was in Paris in the spring, Mademoiselle Chanel herself pinned the beading on this very evening gown!','happy']
    ]
  },
  clara:{
    weather:[
      ['clara','That gale off the high moor is fierce enough to snap the telegraph poles along the lane, {sir}.','unaffected'],
      ['clara','We may be completely cut off from York by morning.','unaffected'],
      ['clara','Good atmospheric colour for a feature story, though hard on anyone with a guilty conscience.','positive']
    ],
    drink:[
      ['clara','Mmm... warm and comforting tea, {sir}! Ask any Fleet Street reporter on the night desk.','happy'],
      ['clara','A steaming mug of strong tea beats champagne every day of the week.','happy'],
      ['clara','Mrs. Higgins slipped me a hot cup in the Kitchen earlier, and it brought the feeling right back into my fingers.','positive']
    ],
    old_chap:[
      ['clara','I\'d say, old chap, between my shorthand pencil, a spare glass camera plate.','positive'],
      ['clara','And a dry pocket torch, a working girl is ready for anything Ashworth throws at her.','positive']
    ],
    war:[
      ['clara','Sometimes I look at this polite drawing-room crowd and remember the Western Front, {sir}.','sad'],
      ['clara','This one time in the War, when I drove a V.A.D. motor-ambulance near Étaples in the spring of \'18, we drove forty hours without headlamps in the mud.','sad'],
      ['clara','After you\'ve changed a burst tyre under star-shells, Lord Alistair\'s temper doesn\'t frighten you nearly so much.','positive']
    ],
    news1920s:[
      ['clara','Fleet Street is mad for two things this autumn, {sir}: the new crossword puzzle craze — the Sunday Express prints one every week — and whether Chancellor Churchill\'s Gold Standard will hold!','happy'],
      ['clara','And of course every sub-editor still keeps a file open on the Curse of the Pharaohs whenever anyone connected to Luxor catches a cold.','positive']
    ],
    brag:[
      ['clara','When I broke the Marconi share scandal for the Gazette last winter, {sir}, two Cabinet secretaries tried to buy up the morning edition before it hit the Strand!','happy'],
      ['clara','I can take a hundred and forty words a minute in Gregg shorthand in the dark and develop a glass-plate negative in a bedroom washbasin!','positive']
    ]
  },
  algernon:{
    weather:[
      ['algernon','I\'d say, old chap, did you tap the barometer in the hall?','positive'],
      ['algernon','Twenty-eight point nine inches and falling like a stone — a classic Pennine squall!','positive'],
      ['algernon','Splendid weather for amphibians down by the lake jetty, though decidedly damp for the rest of us, what?','happy']
    ],
    drink:[
      ['algernon','Ah, warm and comforting tea with a biscuit — or, between ourselves, a small dram of Alistair\'s vintage port!','happy'],
      ['algernon','Nothing like it to restore the vital humours on a filthy night, old thing.','happy']
    ],
    old_chap:[
      ['algernon','I\'d say, old chap, there is nothing so soothing to the cerebral cortex as small bits-and-bobs of civilised talk while the tempest rages without!','positive']
    ],
    war:[
      ['algernon','My flat feet kept me out of the trenches, {sir}, so they made me a Special Constable in Hampstead!','happy'],
      ['algernon','This one time in the War — during the great zeppelin raid of September \'16 — I was ordered to blow my whistle on Parliament Hill.','happy'],
      ['algernon','Right in the beam of the anti-aircraft searchlight, sitting on a sandbag, was a rare Dytiscus water-beetle!','happy'],
      ['algernon','I popped him into my tin matchbox before the all-clear sounded!','happy']
    ],
    news1920s:[
      ['algernon','What an age we live in, {sir}! At the Wembley Empire Exhibition I marvelled at the Palace of Engineering.','happy'],
      ['algernon','And now the British Museum is buzzing over Howard Carter\'s scarabs from Tutankhamun\'s tomb!','happy'],
      ['algernon','Though I confess the Sunday crossword puzzle still defeats me at fourteen across!','positive']
    ],
    brag:[
      ['algernon','Did I mention, {sir}, that the Keeper of Entomology at South Kensington called my forthcoming monograph on the Goliathus scarab a work of sheer genius?','happy'],
      ['algernon','I tracked that specimen for three weeks through the fever-swamps of the Upper Limpopo with nothing but a butterfly net, a pith helmet, and two bearers!','lying'],
      ['algernon','Of course, one doesn\'t like to blow one\'s own trumpet, old thing, but without my guidance Lord Alistair\'s Trophy Room would be a mere curiosity shop!','happy']
    ]
  },
  mercer:{
    weather:[
      ['mercer','Listen to the rain hammering the lead gutters, {sir}.','unaffected'],
      ['mercer','The low road across the moor will be under two feet of peat-water before first light.','unaffected'],
      ['mercer','Nobody leaves Ashworth tonight by motorcar or on foot without soaking themselves to the waist.','threatened']
    ],
    drink:[
      ['mercer','Warm Fine Champagne cognac in a crystal snifter.','positive'],
      ['mercer','Nothing like a quiet dram to steady a man\'s nerves after a night of ledgers and cross-examination, {sir}.','positive'],
      ['mercer','Though at three in the morning, even a cup of Mrs. Higgins\'s hot tea is welcome.','unaffected']
    ],
    old_chap:[
      ['mercer','I\'d say, old chap, in thirty years at the law in Chancery Lane I have learned that small talk is often the mask people wear when they dare not speak of large sums.','unaffected']
    ],
    war:[
      ['mercer','I fought the War in Whitehall and Chancery Lane, {sir}.','sad'],
      ['mercer','This one time in the War — July nineteen-sixteen, after the first week on the Somme — seven grieving peers walked into my chambers in a single morning to execute death-duty codicils.','sad'],
      ['mercer','We converted half the family trusts into five-per-cent War Loan, and the great estates have been bleeding capital ever since.','sad']
    ],
    news1920s:[
      ['mercer','If you read the financial pages of The Morning Post, {sir}, you\'ll know why men of property are sleepless in nineteen-twenty-five.','unaffected'],
      ['mercer','Churchill\'s return to the Gold Standard has tightened credit across the City, and one bad audit can topple a name older than the Tudors.','threatened']
    ],
    brag:[
      ['mercer','In thirty years at the Chancery Bar, {sir}, not a single settlement or entail drafted by my hand has ever been overturned by the House of Lords.','positive'],
      ['mercer','Half the great estates in the West Riding would have gone under the auctioneer\'s hammer ten years ago if I had not restructured their mortgages.','unaffected']
    ]
  },
  henry:{
    weather:[
      ['henry','Dash this moorland rain, {sir}! It\'s coming down like stair-rods on the billiard-room skylight.','unaffected'],
      ['henry','And the draught under the doors would freeze a brass monkey.','unaffected']
    ],
    drink:[
      ['henry','I\'d say, old chap, there\'s nothing like a stiff dram of brandy.','happy'],
      ['henry','Or a hot toddy — when the thunder is cracking overhead! Warm and comforting right down to a fellow\'s boots.','happy'],
      ['henry','Even a cup of hot tea from the kitchen hob looks inviting on a night like this, what?','positive']
    ],
    old_chap:[
      ['henry','I\'d say, old chap, a spot of civilized small talk.','positive'],
      ['henry','And a cigarette is the only thing keeping us from flying at each other\'s throats tonight!','positive']
    ],
    war:[
      ['henry','I know it sounds barmy, {sir}, but some nights I miss the War.','happy'],
      ['henry','This one time in the War — August \'18, flying Sopwith Camels out of Saint-Omer.','happy'],
      ['henry','My rotary engine threw a rod at six thousand feet over the Scarpe.','happy'],
      ['henry','I glided down dead-stick through the morning mist, hopped a sunken lane.','sad'],
      ['henry','And came to rest nose-first in a French brigadier\'s onion garden!','sad'],
      ['henry','Simpler days than owing money in St. James\'s, I can tell you.','sad']
    ],
    news1920s:[
      ['henry','Town is a regular circus this year, {sir}!','happy'],
      ['henry','Malcolm Campbell just drove his Blue Bird at a hundred and fifty miles an hour on Pendine Sands.','happy'],
      ['henry','And everyone in Mayfair is dancing the Charleston to Savoy Orpheans records!','happy'],
      ['henry','And did you hear Scotland Yard raided Ma Meyrick\'s 43 Club in Soho again?','happy'],
      ['henry','Half the House of Lords had to bolt through the coal-cellar!','happy']
    ],
    brag:[
      ['henry','I lapped the outer circuit at Brooklands at ninety-four miles an hour in Sammy Davis\'s three-litre Bentley last month, {sir}.','happy'],
      ['henry','Left the whole club eating my castor-oil smoke!','happy'],
      ['henry','And wait till the Cesarewitch runs at Newmarket next week.','lying'],
      ['henry','I have a twenty-to-one tip straight from the trainer\'s stable lad that will clear every debt I owe in St. James\'s!','lying']
    ]
  },
  pendelton:{
    weather:[
      ['pendelton','The barometer in the Foyer fell to stormy before eight o\'clock, {sir}.','unaffected'],
      ['pendelton','When the wind quarters from the north lake, the East Gallery casements always weep.','unaffected'],
      ['pendelton','I have seen to the shutters and laid extra coal on every grate.','positive']
    ],
    drink:[
      ['pendelton','On such a night, {sir}, there is nothing quite like warm and comforting tea brewed in the Servants\' Hall.','positive'],
      ['pendelton','Or, for the gentlemen upstairs, a measured dram of the 1878 vintage port.','positive'],
      ['pendelton','A well-timed tray of hot refreshment does more to preserve order in a house than a dozen locks.','happy']
    ],
    old_chap:[
      ['pendelton','In thirty years as butler at Ashworth, {sir}, I have found that attending to the small bits and bobs.','positive'],
      ['pendelton','The trimmed wick, the polished salver, the wound clock — keeps terror at bay.','positive']
    ],
    war:[
      ['pendelton','The War tested this house sorely, {sir}. This one time in the War.','sad'],
      ['pendelton','The winter of nineteen-seventeen — all four of my footmen were in the trenches at Arras.','sad'],
      ['pendelton','And the coal ration was cut in half.','sad'],
      ['pendelton','Mrs. Higgins and I kept the kitchen range alight with windfall timber from the park.','positive'],
      ['pendelton','So the convalescent officers upstairs would never know the larder was bare.','positive']
    ],
    news1920s:[
      ['pendelton','His Lordship had the valve wireless set installed to hear the news bulletins and Savoy Hill concerts from 2LO, {sir}.','unaffected'],
      ['pendelton','And he reads The Morning Post over breakfast with an eagle eye.','unaffected'],
      ['pendelton','Though for myself, I find the modern nineteen-twenty-five pace a trifle breathless compared to King Edward\'s day.','positive']
    ],
    brag:[
      ['pendelton','If a butler may be permitted a modest pride, {sir}: when King Edward VII dined at Ashworth in ought-six, His Majesty remarked that my decanting of the 1878 vintage port was the finest north of St. James\'s.','happy'],
      ['pendelton','Not a single silver salver has borne a fingerprint in this house in thirty years.','positive']
    ]
  },
  elisabeth:{
    weather:[
      ['elisabeth','Oh, {sir}, listen to the rain beating against the panes!','frightened'],
      ['elisabeth','Every time the wind shrieks down the chimney, I think of the old ghost stories they tell in the village about the moor.','frightened']
    ],
    drink:[
      ['elisabeth','Mmm... warm and comforting tea, {sir}! When my hands were shaking so hard I nearly dropped the silver salver, Mrs. Higgins poured me a mug of hot sweet tea by the range.','positive'],
      ['elisabeth','It felt like a warm shawl round my shoulders.','positive']
    ],
    old_chap:[
      ['elisabeth','It\'s a mercy just to speak of ordinary bits and bobs for a moment, {sir}.','positive'],
      ['elisabeth','The linen press, the beeswax for the banisters, and keeping the candle-snuffer polished.','positive']
    ],
    war:[
      ['elisabeth','I was only twelve when the War ended, {sir}, living in our cottage on the edge of the moor.','frightened'],
      ['elisabeth','This one time in the War, a German zeppelin drifted off course in the clouds above the Humber, and we heard the great engines humming in the dark like a giant bee.','frightened'],
      ['elisabeth','My eldest brother came home from the West Riding Regiment in nineteen-nineteen with a medal ribbon and never spoke a word of what he saw.','sad']
    ],
    news1920s:[
      ['elisabeth','Miss Evelyn and Miss Clara talk about London all the time, {sir}.','happy'],
      ['elisabeth','Bobbed hair, cloche hats, wireless concerts from Savoy Hill, and picture-palaces in the West End!','happy'],
      ['elisabeth','Down in the scullery we mostly look at the picture pages in yesterday\'s Morning Post after Mr. Pendelton brings it down.','positive']
    ],
    brag:[
      ['elisabeth','It isn\'t much to boast of, {sir}, but my mother won first ribbon at the Skipton parish fair three years running for her fine tambour lace, and she taught me every stitch!','happy'],
      ['elisabeth','Even Lady Beatrice admitted my darning on the Belgian lace altar-cloths was the neatest she had ever seen.','positive']
    ]
  },
  higgins:{
    weather:[
      ['higgins','Hark at that downpour, {sir}! A proper Yorkshire moorland tempest.','unaffected'],
      ['higgins','Blows the smoke right back down the kitchen flue if you don\'t watch the damper!','unaffected'],
      ['higgins','Nobody\'s walking to the village tonight unless they fancy swimming the beck.','positive']
    ],
    drink:[
      ['higgins','You listen to me, {sir} — there\'s nothing on God\'s green earth like a mug of warm and comforting tea fresh off a cast-iron coal range!','happy'],
      ['higgins','The gentlemen upstairs can have their drams of Scotch and French cognac, and welcome to \'em.','positive'],
      ['higgins','But good strong tea with a spoonful of sugar is what keeps body and soul together!','positive']
    ],
    old_chap:[
      ['higgins','A bit of homely talk over the kettle does a world of good, {sir}.','positive'],
      ['higgins','Half the trouble in this house comes from folks brooding in cold rooms on an empty stomach!','positive']
    ],
    war:[
      ['higgins','Don\'t talk to me of the War, {sir} — I remember every day of it!','sad'],
      ['higgins','This one time in the War, in the turnip winter of \'17, the butcher had two pounds of mutton for the whole parish and sugar was worth its weight in sovereigns.','sad'],
      ['higgins','Yet when the wounded lads from the hospital ward came down to my kitchen door, I always found a hot scone and a mug of tea for every man jack of them!','happy']
    ],
    news1920s:[
      ['higgins','The things they get up to in nineteen-twenty-five, {sir}!','unaffected'],
      ['higgins','Skirts up to the kneecap, crosswords in the Sunday paper, and that wireless box upstairs squawking dance tunes from London!','unaffected'],
      ['higgins','Give me a clean copper saucepan and an honest joint of beef any day of the week.','positive']
    ],
    brag:[
      ['higgins','The Ritz Hotel in Piccadilly can keep its French chefs, {sir}.','happy'],
      ['higgins','The old Earl himself told me my raised Yorkshire game pie and feather-light scones have no equal in the Three Ridings!','happy'],
      ['higgins','Nobody has ever left Martha Higgins\'s kitchen hungry in thirty years!','positive']
    ]
  },
  thomas:{
    weather:[
      ['thomas','Black rain off the high peat and a gale out of the north-west, {sir}.','unaffected'],
      ['thomas','The lake water\'s lapping right over the lower planks of the jetty tonight.','unaffected'],
      ['thomas','Good weather for water-fowl and bad weather for men with secrets.','threatened']
    ],
    drink:[
      ['thomas','When you\'ve walked the woodland path in wet oilskins for three hours, {sir}, there\'s naught like a dram of dark whisky.','positive'],
      ['thomas','Or a mug of Mrs. Higgins\'s scalding hot tea by the back door.','positive']
    ],
    old_chap:[
      ['thomas','A dry box of matches, a well-trimmed storm lantern, and a pair of greased boots.','unaffected'],
      ['thomas','Those are the bits and bobs that matter on Ashworth land, {sir}.','unaffected']
    ],
    war:[
      ['thomas','I was too old for Kitchener\'s army in fourteen, {sir}, though I served in the Veldt back in nineteen-hundred.','sad'],
      ['thomas','This one time in the War — autumn of \'16 — the Canadian forestry chaps came up to fell our north pine plantation for trench props.','sad'],
      ['thomas','Two of my own under-keepers went out with the West Ridings that summer and never came back to hear the pheasants call.','sad']
    ],
    news1920s:[
      ['thomas','Folks in the village taproom talk of King Tut\'s curse in Egypt and motor-cars doing a hundred and fifty on the sand, {sir}, while George Finch brags about valve radios.','unaffected'],
      ['thomas','Out on the moor, nineteen-twenty-five looks just the same as eighteen-ninety-five.','positive']
    ],
    brag:[
      ['thomas','I can track a twelve-point stag across dry heather in a moonless fog, {sir}.','positive'],
      ['thomas','And tell you within ten minutes when a man crossed the bracken by the bruising on the fern.','positive'],
      ['thomas','There isn\'t a poacher in the West Riding who\'s ever got past Old Thomas in forty winters.','happy']
    ]
  },
  finch:{
    weather:[
      ['finch','Proper cloudburst out in the yard, {sir}! The rainwater barrel by the coach-house overflowed an hour ago.','unaffected'],
      ['finch','And the ruts by the south gates are axle-deep in mud.','unaffected']
    ],
    drink:[
      ['finch','Give me a mug of Mrs. Higgins\'s warm and comforting tea with a sly dram of rum in it when Mr. Pendelton\'s back is turned — and I\'m right as ninepence, {sir}!','happy']
    ],
    old_chap:[
      ['finch','I\'d say, old chap, keep your Swan Vestas dry and your magneto points clean, and you\'ll get through most rough nights in one piece!','positive']
    ],
    war:[
      ['finch','Funny thing, {sir} — some nights I actually miss the War.','happy'],
      ['finch','This one time in the War, hauling eighteen-pounder shells up the Menin Road in November \'17 in an Albion lorry, a shell-splinter punctured my brass radiator in three places.','happy'],
      ['finch','My mate and I chewed up two bars of issue soap and a handful of oatmeal, packed the holes tight, filled her from a shell-crater, and made the battery before dawn!','happy']
    ],
    news1920s:[
      ['finch','Nineteen-twenty-five is a grand year for engines, {sir}!','happy'],
      ['finch','Captain Malcolm Campbell hit a hundred and fifty miles an hour in Blue Bird down at Pendine Sands, and Imperial Airways is flying twin-engine biplanes to Paris every day!','happy'],
      ['finch','Even the valve wireless in His Lordship\'s room pulls 2LO straight out of the London air when the storm doesn\'t drown it in static.','positive']
    ],
    brag:[
      ['finch','Give me a spanner and a feeler gauge, {sir}, and I\'ll tune a six-cylinder Daimler sleeve-valve engine till you can balance a silver sixpence on edge on the radiator cap at sixty miles an hour!','happy'],
      ['finch','There isn\'t a gearbox or magneto between here and Coventry I can\'t strip and rebuild blindfolded.','positive']
    ]
  }
};

// 60 Items organized into 5 thematic categories matching the exact 60 keys in ITEMS
const ROLEPLAY_ITEM_CATEGORIES=[
  {id:'cat_weapons',n:'Weapons, Firearms & Lethal Implements (13 items)...',items:['dagger','revolver','nightshade','cue','shears','candelabra','pistol','rifle','axe','shovel','poison_bottle','gasoline_can','garrote_cord']},
  {id:'cat_papers',n:'Ledgers, Wills, Letters & 1925 Newspaper (14 items)...',items:['audit_sheet','bookmaker_notice','blackmail_letters','expose_notebook','specimen_labels','fund_ledger','solicitor_draft_will','timing_log','pantry_ledger','boat_receipts','mileage_log','unsent_letter','chess_notation','newspaper_1925']},
  {id:'cat_drink_smoke',n:'Warm Tea, Drams, Wine & Cigars (10 items)...',items:['whisky_tumbler','brandy_snifter','sherry_glass','teacup_saucer','claret_glass','gin_tonic_glass','silver_tray_drinks','cigarette','cigar','ash_ground']},
  {id:'cat_valuables',n:'Jewels, Blackmail Notes & Banknotes (7 items)...',items:['engagement_ring','note_blackmail','note_suicide','note_threat','money_bundle','jewelry_necklace','gems_pouch']},
  {id:'cat_keys_traces',n:'Keys, Lanterns, Watches & Forensic Traces (16 items)...',items:['matches','storm_lantern','candle_holder','flashlight_1920s','spectacles','handkerchief_bloody','brass_key','pocket_watch','butler_bell','blood_drops','blood_smear','blood_small_pool','blood_large_pool','footprints_wet','footprints_muddy','broken_glass']}
];

// Character-voiced overrides for the 60 items tied to each character's personal background & secrets
const ROLEPLAY_ITEM_SPECIFIC={
  alistair:{
    dagger:'I picked up that Indo-Persian jambiya in Cairo thirty years ago, {sir}. Sterling brought it from Poona and I kept it in the East Gallery curio case — not for carving up guests.',
    solicitor_draft_will:'My red-ribboned Chancery Lane draft codicil! Only Mercer and I had any business touching that parchment, though Beatrice has been snooping around my desk like a hawk.',
    chess_notation:'My ivory-ink chess score sheet from the Library... Yes, I wrote that Beatrice knew about the draft codicil and had to be silenced — financially, {sir}, not murdered!',
    timing_log:'Pendelton\'s leather-bound key register. An unsigned midnight entry for the Wine Cellar key — thirty years of service does not give my staff licence to plunder my bins!',
    whisky_tumbler:'A generous dram of smoky Highland single malt in cut crystal — my nightly medicine against this accursed Yorkshire damp.',
    brandy_snifter:'My 1878 Fine Champagne cognac. Half the men in this house have been helping themselves to my decanter tonight to steady their guilty nerves.',
    jewelry_necklace:'The Blackwood heirloom rivière of South Sea pearls and cabochon emerald. Beatrice considers it hers by birthright; Evelyn considers it hers by charm.',
    gems_pouch:'My Lyons velvet pouch of unset Burmese rubies and Ceylon sapphires. When coal royalties fall and taxes rise, a prudent peer keeps portable capital.',
    newspaper_1925:'Today\'s Morning Post. Chancellor Churchill has restored the Gold Standard, Locarno is signed, and City trusts are wobbling.'
  },
  sterling:{
    revolver:'A .455 Webley Mk VI officer\'s service revolver from the Great War, {sir}! Standard issue from Ypres to Passchendaele — and if a chamber\'s been fired tonight, you can smell the cordite ten paces off!',
    fund_ledger:'The Royal West Riding Regimental Widows\' & Orphans\' Benevolent Fund ledger... For God\'s sake keep your voice down, {sir}! I only borrowed against the reserve to cover a short position — Mercer and I meant to square every penny!',
    cigar:'A thick Romeo y Julieta Havana corona from the Billiard Room humidor — my brand, I won\'t deny it. A soldier thinks twice as clearly behind good Cuban leaf.',
    whisky_tumbler:'Single malt Scotch, two fingers neat in heavy crystal. Finest ration in the British Empire on a filthy night like this, what?',
    rifle:'Old Thomas\'s .303 Lee-Enfield stalking rifle. Clean bore, oiled bolt — reminds me of shooting stags in the Highlands and tigers above Poona!',
    gin_tonic_glass:'London Dry gin, Indian tonic water, and a slice of lime! First tasted that in the Poona Gymkhana mess in ninety-seven — capital tonic against malaria and low spirits alike!',
    matches:'Bryant & May\'s Swan Vestas — the smoker\'s match! Never go into the line or the billiard room without a dry box in my waistcoat.'
  },
  beatrice:{
    nightshade:'That amber apothecary bottle of Atropa belladonna from the Conservatory... I brew diluted tinctures strictly for my prize orchids and my dreadful neuralgia, {sir}!',
    poison_bottle:'A ribbed cobalt poison phial embossed "NOT TO BE TAKEN" — Algernon uses potassium cyanide for his beetle killing-jars, and I warned him never to leave it on the potting bench!',
    solicitor_draft_will:'Mercer\'s vile draft codicil cutting me out of the Ashworth entail without a shilling! My own brother, turning thirty years of family devotion to dust!',
    sherry_glass:'A fluted glass of dry Jerez Amontillado sherry from the Drawing Room sideboard. One small glass before dinner is my only comfort in this draughty house.',
    teacup_saucer:'Royal Crown Derby bone china with warm, comforting Darjeeling tea. Mrs. Higgins knows nothing else settles my nerves when the storm howls.',
    jewelry_necklace:'My mother\'s South Sea pearl and emerald rivière! Alistair promised it to me ten years ago, and it sickens me to see Miss St. Clair eyeing it.',
    chess_notation:'Alistair\'s note beside the chessmen saying I must be silenced before I warn the others about the will... You see how my own brother treated me, {sir}?'
  },
  evelyn:{
    blackmail_letters:'My indiscreet post-War letters tied in faded grosgrain ribbon... Alistair kept them under the velvet of his casket and put a price on my reputation, darling.',
    unsent_letter:'Elisabeth\'s tear-stained letter to Henry? Poor little mouse — men like Henry always promise the moon in a dark lounge and lose their memory by breakfast.',
    engagement_ring:'The platinum Art Deco solitaire diamond from Bond Street! Henry pawned it twice to pay his Newmarket bookmakers, and Alistair bought the ticket just to hold him on a leash.',
    pistol:'A nickel-plated .25 Baby Browning vest-pocket automatic. Half the women in Mayfair and Paris carry one in a beaded evening bag nowadays, darling.',
    sherry_glass:'Dry Amontillado sherry — crisp, golden, and far kinder than the company in this house.',
    gin_tonic_glass:'Gin and tonic with lime in tall cut glass — tastes just like midnight at Kate Meyrick\'s 43 Club in Soho!',
    cigarette:'A hand-rolled Turkish-and-Virginia gold-tipped cigarette from my silver case. Yes, that\'s my carmine rouge on the tip — a girl has to breathe, detective.',
    garrote_cord:'A braided crimson silk bell-pull cord from the upstairs suites... God in heaven, don\'t hold that thing near my throat!'
  },
  clara:{
    expose_notebook:'My Gregg-shorthand Fleet Street reporter\'s notebook headed "Blackwood: the Munitions & Trust Evidence"! Every word and photograph in there is verified fact, {sir}.',
    newspaper_1925:'Autumn 1925 Morning Post — Churchill\'s Gold Standard debate on page one, the Tutankhamun exhibition, and rumours of a City trust collapse that points straight to Chancery Lane!',
    teacup_saucer:'Warm and comforting Darjeeling tea in bone china. On the Fleet Street night desk we drink it by the gallon, and Mrs. Higgins brews a champion pot.',
    flashlight_1920s:'An Ever Ready nickel-and-vulcanite electric pocket torch. Worth its weight in gold when you\'re checking dark corridors and muddy tyre tracks without striking a match.',
    footprints_wet:'Fresh Yorkshire rainwater sole-prints leading indoors from the terrace — someone came in out of the squall only minutes before we found the body.',
    footprints_muddy:'Heavy clots of peaty moorland mud and stable-yard clay. Compare that tread with the boots by the Stable Yard and North Jetty, {sir}!'
  },
  algernon:{
    specimen_labels:'Good heavens — my calligraphic Latin museum labels for the Goliathus beetles, backdated to 1912! Pray lower your voice, {sir}; if the Royal Society hears of that little date adjustment, I am ruined!',
    poison_bottle:'My ribbed glass potassium cyanide phial for entomological killing-jars! It was locked in my specimen kit in the Trophy Room — someone must have pilfered it!',
    nightshade:'Lady Beatrice\'s belladonna extract from the Glasshouse bench. Deadly nightshade — Atropa belladonna — dilates the pupils and stops the heart if taken in a draught.',
    spectacles:'Round nine-carat gold-wire reading spectacles. Mercer and I wear almost identical pairs, though that smudge of red ledger ink on the left lens is decidedly his!',
    teacup_saucer:'Mmm, warm and comforting tea in Crown Derby china! Quite the most civilised restorative in Christendom when the barometer is falling.',
    chess_notation:'Alistair\'s chess notation from the Library... He played the Queen\'s Gambit like a hanging judge, and it seems he annotated his family intrigues on the same sheet!'
  },
  mercer:{
    audit_sheet:'My private estate balance sheet with the struck-through columns... Eleven thousand pounds was only temporarily re-allocated between the Blackwood trust and London securities, {sir}!',
    solicitor_draft_will:'The Chancery Lane draft codicil I drew up at Alistair\'s express command, cutting Lady Beatrice out of the entail. Until signed and witnessed, it is merely parchment.',
    fund_ledger:'Brigadier Sterling\'s regimental benevolent fund ledger with the three torn pages. He came to me in desperation when Alistair underlined the deficit.',
    mileage_log:'George Finch\'s chauffeur logbook for the Daimler... Yes, those are my initials on the thirty-four-mile midnight run toward York. I had urgent papers to meet on the night mail train!',
    brandy_snifter:'A hand-warmed balloon glass of 1878 Fine Champagne cognac. After ten hours of Alistair\'s threats over the trust books, a man needed a dram.',
    spectacles:'My nine-carat gold-wire reading glasses — you can tell them by the speck of red audit ink on the left lens.',
    pocket_watch:'My eighteen-carat gold Savonnette hunter watch on an Albert chain. The crystal cracked and the hands froze at the exact minute of the struggle.',
    money_bundle:'A Threadneedle Street band of crisp white five-pound Bank of England notes — drawn to settle an urgent call before Monday\'s audit.'
  },
  henry:{
    bookmaker_notice:'That final demand from my Jermyn Street turf accountant for four thousand guineas lost at Newmarket... And Uncle Alistair\'s charming little note: "Not one penny more."',
    unsent_letter:'Elisabeth\'s letter to me... Dash it all, {sir}, I\'m not proud of how things ended after that night in the lounge, but a fellow in my financial corner couldn\'t marry a housemaid!',
    cue:'My Burroughes & Watts ash-and-ebony billiard cue, weighted with lead at the butt. I left it on the rack in the Billiard Room after my last frame!',
    engagement_ring:'The platinum Art Deco diamond solitaire... Yes, I pawned it in Bond Street when my filly lost at Newmarket, and Uncle Alistair bought the ticket just to hold it over my head.',
    brandy_snifter:'Warm 1878 cognac in a snifter — nothing like a stiff dram when your creditors and your uncle are both baying for your blood, old chap.',
    cigar:'A Romeo y Julieta Havana corona from the Billiard Room humidor. Sterling and I smoked a pair while listening to the rain.',
    note_blackmail:'Cut-out Morning Post letters demanding five hundred pounds in the conservatory urn by midnight... Half the people under this roof had a secret worth five hundred quid!'
  },
  pendelton:{
    candelabra:'The heavy single-arm Georgian brass candlestick from the ancestral Crypt, {sir} — dented at the base and crusted with tallow.',
    timing_log:'My leather-bound key and call-bell register from the Servants\' Hall. I... I left the midnight Wine Cellar entry unsigned to shield Mrs. Higgins from instant dismissal, {sir}.',
    silver_tray_drinks:'My engraved Sheffield silver salver. For thirty years I have carried every decanter, teacup, and calling card in Ashworth across that tray.',
    claret_glass:'Crystal stemware breathed with the 1914 Château Margaux claret — the very vintage His Lordship accused the staff of pilfering.',
    teacup_saucer:'Gilt-rimmed Royal Crown Derby china, still warm with comforting Darjeeling tea. I served a fresh pot to the Drawing Room at nine.',
    candle_holder:'A brass saucer chamberstick with finger-ring and snuffer cone from the Upper Landing table — someone carried it in haste, judging by the spilled stearine wax.',
    brass_key:'The heavy warded Chubb skeleton key from my keyboard in the Servants\' Hall. It turns the mortise locks of the Wine Cellar, the Study, and the Master Suite.',
    butler_bell:'My polished brass service handbell with the Cuban mahogany handle. Its chime has governed the rhythm of Ashworth Manor for three decades.'
  },
  elisabeth:{
    unsent_letter:'My letter to Viscount Henry... I folded and unfolded that sheet twenty times in my apron pocket, {sir}, begging him not to cast me off after what he promised in the lounge!',
    shears:'The nine-inch Sheffield steel dressmaking shears from the Sewing Room! I used them at five o\'clock to mend Lady Beatrice\'s hem — there wasn\'t a spot on the points then!',
    teacup_saucer:'Warm and comforting Darjeeling tea... When I came down the back stairs crying over Viscount Henry and Miss Evelyn, Mrs. Higgins poured me a hot cup to stop my shivering.',
    candle_holder:'One of the brass chamber candlesticks I polished in the Servants\' Hall! The draughts in the West Bedroom Corridor blow them out if you hurry.',
    handkerchief_bloody:'A fine lawn cambric handkerchief with an embroidered corner... Wait — that smells of lavender water and gun-smoke, and someone wiped fresh blood on it!'
  },
  higgins:{
    pantry_ledger:'My oilcloth housekeeper\'s book from the Kitchen dresser... Yes, eleven bottles of vintage port and cognac are missing! I sold them to the village innkeeper to buy coal and mutton for my widowed sister\'s bairns, and I\'m not ashamed to say so!',
    timing_log:'Mr. Pendelton\'s key register. That saint of a man risked his own thirty-year post by leaving my Wine Cellar key entry unsigned when His Lordship checked the books.',
    teacup_saucer:'There now — warm and comforting Darjeeling tea from my own kitchen kettle! Worth all the doctors in Harley Street when the house is full of murder and fright.',
    claret_glass:'A glass of the 1914 Château Margaux from the cellar bins. The gentry drink a week\'s wages in three sips and begrudge a crust below stairs!',
    shovel:'The blackened wrought-iron coal scoop from the cellar boiler room, dusted with Welsh anthracite grit. Belongs beside the furnace door, not upstairs!'
  },
  thomas:{
    rifle:'My oiled .303 Lee-Enfield sporting rifle from the estate gun-rack, {sir}. Zeroed for moorland stags at two hundred yards — I keep it clean as a whistle.',
    axe:'The heavy hickory-hafted splitting axe from the Paddock woodshed. I notched that iron bit myself chopping damp Yorkshire oak for the hall hearths.',
    boat_receipts:'Those water-stained chits from my North Lake skiff... Aye, {sir}, I rowed a few cases of untaxed French brandy across the lake after midnight. A gamekeeper\'s wages don\'t buy winter boots.',
    storm_lantern:'My heavy brass hurricane oil lantern. Burns paraffin steady through the worst squall off the north lake.',
    footprints_muddy:'Those are outdoor boot-tracks carrying black peat-bog silt and stable clay right across the carpet, {sir}. Somebody came in from the rain in a hurry.'
  },
  finch:{
    mileage_log:'My leather motorcar logbook for the Daimler! Look at the entry: thirty-four miles toward York in the dead of night, initialled "E.M." by Mr. Edmund Mercer himself!',
    gasoline_can:'A scarlet two-gallon Pratts Perfection Spirit tin from my garage bench. Reeks of motor petrol — I use it to prime the Daimler on frosty mornings.',
    flashlight_1920s:'My ribbed nickel-and-vulcanite Ever Ready electric torch. Throws a clean beam thirty yards down the flooded drive when the storm knocks the porch lamps out.',
    matches:'A cardboard striker box of Bryant & May\'s Swan Vestas. Keep \'em in my oilskin pocket for lighting a quiet gasper out by the motor-house.',
    teacup_saucer:'A hot cup of Mrs. Higgins\'s warm and comforting tea — only thing that puts life back into a chauffeur\'s fingers after cranking a cold six-cylinder engine!'
  }
};

// Voice templates by character so every one of the 60 items gets an authentic, character-contextual reaction
const ROLEPLAY_ITEM_VOICE={
  alistair:[
    ['alistair','Look at the {item}, {sir}: {desc}','unaffected'],
    ['alistair','Everything under Ashworth\'s roof belongs to my inventory.','threatened'],
    ['alistair','And it infuriates me to see my household effects turned into exhibits in a murder case!','threatened']
  ],
  sterling:[
    ['sterling','Aha, the {item}, what? {desc}','unaffected'],
    ['sterling','I\'d say, old chap, in the military intelligence branch we\'d call that a dashed telling piece of kit!','positive']
  ],
  beatrice:[
    ['beatrice','You wish to ask me about the {item}, {sir}? {desc}','unaffected'],
    ['beatrice','It is dreadful how every familiar object in this house has taken on a sinister shadow tonight.','sad']
  ],
  evelyn:{
    lines:[
      ['evelyn','Oh, the {item}, darling? {desc}','positive'],
      ['evelyn','Honestly, in a house full of secrets like Ashworth, even the smallest trifle could hang someone before breakfast.','threatened']
    ]
  },
  clara:[
    ['clara','Let me look at the {item} with a reporter\'s eye, {sir}: {desc}','positive'],
    ['clara','I\'ve already jotted a note about it in my shorthand book — it fits right into the timeline of tonight\'s panic.','unaffected']
  ],
  algernon:[
    ['algernon','By Jove, the {item}, old thing! {desc}','happy'],
    ['algernon','Examine it through a pocket lens and I daresay it tells the whole story of who handled it last, what?','positive']
  ],
  mercer:[
    ['mercer','Speaking strictly as a solicitor regarding the {item}, {sir}: {desc}','unaffected'],
    ['mercer','In a court of assize, physical exhibits of that nature carry more weight than a dozen alibis.','threatened']
  ],
  henry:[
    ['henry','I say, old chap, that\'s the {item}, isn\'t it? {desc}','unaffected'],
    ['henry','Dash it all, you detectives have a way of making an ordinary household article look like the gallows!','frightened']
  ],
  pendelton:[
    ['pendelton','Ah, the {item}, {sir}. As butler of Ashworth Manor, I can tell you: {desc}','unaffected'],
    ['pendelton','I keep a strict mental inventory of every room, and finding it out of place tonight troubles me deeply.','sad']
  ],
  elisabeth:[
    ['elisabeth','Oh, {sir}, that\'s the {item}! {desc}','frightened'],
    ['elisabeth','When I was doing my rounds with the linen tray earlier, I was terrified of touching anything the detective might ask about!','sad']
  ],
  higgins:[
    ['higgins','Bless my soul, the {item}! {desc}','unaffected'],
    ['higgins','Thirty years I\'ve worked at Ashworth, {sir}, and I know the history of every stick and stone in the place!','positive']
  ],
  thomas:[
    ['thomas','Aye, {sir}, that\'s the {item}. {desc}','unaffected'],
    ['thomas','Out on the grounds or inside the hall, tools and gear don\'t move themselves without a pair of hands behind \'em.','threatened']
  ],
  finch:[
    ['finch','Right you are, {sir} — the {item}. {desc}','positive'],
    ['finch','A mechanic learns to read wear and grease on a tool, and somebody\'s been making busy with that tonight!','unaffected']
  ]
};

// Specialist Forensics Map:
// Showing a physical item to its household domain specialist unlocks a verified forensic proof token (🔍) for [Lie — Present Proof].
const SPECIALIST_FORENSICS={
  algernon:{
    items:['nightshade','laudanum_bottle','specimen_labels'],
    target:'beatrice',
    id:'spec_algernon_botany',
    label:'Fitzroy\'s Magnifying-Glass Botanical Analysis (Atropa belladonna alkaloid)',
    lines:[
      ['algernon','Let me examine this through my entomologist\'s pocket lens, {sir}.','positive'],
      ['algernon','See the crushed purple veins and the bitter almond residue on the rim?','positive'],
      ['algernon','That is concentrated Atropa belladonna from the Glasshouse potting bench!','frightened']
    ]
  },
  mercer:{
    items:['solicitor_draft_will','audit_sheet','fund_ledger','bookmaker_notice'],
    target:'sterling',
    id:'spec_mercer_forensic_ink',
    label:'Mercer\'s Legal Ink & Handwriting Verification (Chancery watermark match)',
    lines:[
      ['mercer','Hold this page up to the lamp, {sir}, and inspect the Chancery watermark.','unaffected'],
      ['mercer','The iron-gall ink was blotted in haste less than two hours ago.','positive'],
      ['mercer','In a court of assize, this handwriting proves premeditated financial motive!','threatened']
    ]
  },
  clara:{
    items:['expose_notebook','blackmail_letters','chess_notation'],
    target:'evelyn',
    id:'spec_clara_press_plate',
    label:'Clara\'s Darkroom Glass-Plate Verification (matched typewriter & stationery)',
    lines:[
      ['clara','I matched this paper stock against my glass-plate negatives in Guest Bedroom 1, {sir}.','positive'],
      ['clara','Look at the ribbon ink and the watermarked Mayfair stationery!','happy'],
      ['clara','Whoever wrote this was being blackmailed to the brink of ruin tonight.','unaffected']
    ]
  },
  higgins:{
    items:['pantry_ledger','timing_log','unsent_letter'],
    target:'pendelton',
    id:'spec_higgins_kitchen_tally',
    label:'Mrs. Higgins\'s Below-Stairs Tally Verification (kitchen & cellar timestamps)',
    lines:[
      ['higgins','Give that here by the coal range where the light is honest, {sir}.','unaffected'],
      ['higgins','I know every hand below stairs and every bell that rang after nine o\'clock!','positive'],
      ['higgins','Somebody upstairs has been trying to pin their dirt on the servants!','threatened']
    ]
  },
  finch:{
    items:['mileage_log','boat_receipts','revolver','candelabra','dagger','cue','shears'],
    target:'mercer',
    id:'spec_finch_mechanic_trace',
    label:'Finch\'s Mechanic & Toolmark Inspection (fresh oil, powder, and brass wear)',
    lines:[
      ['finch','Let an old army mechanic look at the wear on this, {sir}.','positive'],
      ['finch','See the fresh smudge on the grip and the scrape along the edge?','unaffected'],
      ['finch','That wasn\'t sitting idle on a shelf tonight — somebody used it with force!','threatened']
    ]
  }
};

function caseCheckSpecialistForensics(k,itemKey){
  const c=S.case;if(!c)return[];
  c.shuttle=c.shuttle||{};
  const sf=SPECIALIST_FORENSICS[k];
  if(!sf||!sf.items.includes(itemKey)||c.shuttle[sf.id])return[];
  c.shuttle[sf.id]=1;
  // Also unlock knockout/accusation leverage on the specialist's target pair if applicable
  const sdTarget=ROLEPLAY_SHUTTLE_DATA[sf.target];
  if(sdTarget)c.shuttle[sdTarget.koId]=1;
  caseLog(sf.id,k,tr(sf.label));
  if(typeof toast==='function')toast('🔍 '+tr('Forensic Proof Verified: ')+tr(sf.label));
  return sf.lines.map(r=>[r[0],tr(r[1]),r[2]]);
}

function caseItemLines(k,itemKey,isShowing){
  const it=typeof ITEMS!=='undefined'&&ITEMS[itemKey];
  if(!it)return[[k,tr('I am not sure what to make of that, {sir}.'),'unaffected']];
  const iName=trn(it.n||itemKey),iDesc=tr(it.look||'');
  const q=isShowing
    ?tr('I have this {item} here, {n} — what can you tell me about it?').replace('{item}',iName).replace('{n}',agName(k))
    :tr('What do you know about the {item}?').replace('{item}',iName);
  const L=[['player',q,'unaffected']];
  const spec=ROLEPLAY_ITEM_SPECIFIC[k]&&ROLEPLAY_ITEM_SPECIFIC[k][itemKey];
  const isKillerWeapon=S.case&&S.case.k===k&&caseMe(S.case.w)&&caseMe(S.case.w).item===itemKey;
  if(spec){
    L.push([k,tr(spec),isKillerWeapon?'lying':'threatened']);
    L.push([k,iDesc,isKillerWeapon?'lying':'unaffected']);
  }else{
    const vEntry=ROLEPLAY_ITEM_VOICE[k]||ROLEPLAY_ITEM_VOICE.pendelton;
    const rows=Array.isArray(vEntry)?vEntry:vEntry.lines;
    for(const [spk,tmpl,em] of rows){
      L.push([spk,tr(tmpl).replace('{item}',iName).replace('{desc}',iDesc),isKillerWeapon?'lying':em]);
    }
  }
  if(isShowing){
    const sfLines=caseCheckSpecialistForensics(k,itemKey);
    for(const r of sfLines)L.push(r);
  }
  // Cross-NPC Item Discussion Memory: if another suspect was already questioned about this item, react to what they claimed!
  const c=S.case;
  if(c){
    c.itemDiscussed=c.itemDiscussed||{};
    const prevList=(c.itemDiscussed[itemKey]||[]).filter(p=>p!==k);
    if(prevList.length){
      const prevK=prevList[prevList.length-1],pName=agName(prevK);
      const prevSpec=ROLEPLAY_ITEM_SPECIFIC[prevK]&&ROLEPLAY_ITEM_SPECIFIC[prevK][itemKey];
      if(prevSpec){
        L.push(['player',tr('When I asked {p} about the {item}, they had quite a story to tell.').replace('{p}',pName).replace('{item}',iName),'unaffected']);
        L.push([k,tr('Did {p} indeed, {sir}? Half of what {p} says about the {item} is self-serving camouflage to protect their own standing in this house!').replace(/\{p\}/g,pName).replace('{item}',iName),isKillerWeapon?'lying':'threatened']);
      }else{
        L.push([k,tr('I know you have been showing the {item} to {p} as well, {sir} — just remember who actually had access to it before the storm broke.').replace('{item}',iName).replace('{p}',pName),isKillerWeapon?'lying':'unaffected']);
      }
    }
    if(!c.itemDiscussed[itemKey])c.itemDiscussed[itemKey]=[];
    if(!c.itemDiscussed[itemKey].includes(k))c.itemDiscussed[itemKey].push(k);
  }
  // If another NPC is in the same room, let them chime in if they have specific personal lore on this item!
  const peers=caseRoomPeers(k);
  if(peers.length){
    for(const p0 of peers){
      if(ROLEPLAY_ITEM_SPECIFIC[p0]&&ROLEPLAY_ITEM_SPECIFIC[p0][itemKey]){
        L.push([p0,tr(ROLEPLAY_ITEM_SPECIFIC[p0][itemKey]),S.case&&S.case.k===p0?'lying':'threatened']);
        break;
      }
    }
  }
  return L;
}

function caseShowItem(k,itemKey){
  const c=S.case;if(!c||!c.al[k])return false;
  if(typeof clearNpcBubbles==='function')clearNpcBubbles();
  c.met=c.met||{};c.asked=c.asked||{};
  c.met[k]=1;c.asked[k+'_item_'+itemKey]=1;
  S.item=null;
  S.talkTo=k;
  const L=caseItemLines(k,itemKey,true);
  caseMentionScan(k,L);
  says(L,()=>{S.talkTo=null});
  return true;
}

// Map motive suspect keys (`o.who`) to their corresponding 60-item keys so inspecting/taking a motive clue can also add the physical item to inventory
const MOTIVE_ITEM_MAP={
  mercer:'audit_sheet',
  henry:'bookmaker_notice',
  evelyn:'blackmail_letters',
  clara:'expose_notebook',
  algernon:'specimen_labels',
  sterling:'fund_ledger',
  beatrice:'solicitor_draft_will',
  pendelton:'timing_log',
  higgins:'pantry_ledger',
  thomas:'boat_receipts',
  finch:'mileage_log',
  elisabeth:'unsent_letter',
  alistair:'chess_notation'
};

function caseAlibi(k){const c=S.case,a=c&&c.al[k];if(!a)return'';const pl=tr(GAME.case.sn[a.s]||a.s);
  const t=a.alone?tr('At the time I was alone in the {s}.'):a.staff?tr('I was in the {s}. The staff will vouch for me.'):tr('I was in the {s} with {w} the whole time.');
  return t.replace('{s}',pl).replace('{w}',a.w.map(agName).join(' '+tr('and')+' '))}

function caseMentionScan(k,lines){
  const c=S.case;if(!c||!c.mentioned)return;
  const txtAll=lines.map(l=>Array.isArray(l)?l[1]:l).join(' ');
  for(const o of Object.keys(GAME.agents||{})){
    if(o===k)continue;
    const nm=agName(o),last=nm.split(' ').pop();
    if(txtAll.includes(nm)||(last&&last.length>3&&txtAll.includes(last)))c.mentioned[o]=1;
  }
}

function caseAllMet(){
  const c=S.case;if(!c||!c.al)return false;
  const liv=Object.keys(c.al).filter(s=>!caseDead(s));
  return liv.length>0&&liv.every(s=>c.met&&c.met[s]);
}

function caseAskableFor(k){
  const c=S.case;if(!c||!c.al)return[];
  const pool=[];
  if((c.found.body||(c.presumedDead&&c.presumedDead[c.v]))&&c.v&&c.v!==k)pool.push(c.v);
  for(const o of Object.keys(c.al)){
    if(o===k||pool.includes(o))continue;
    if((c.mentioned&&c.mentioned[o])||(c.presumedDead&&c.presumedDead[o])||(c.met&&c.met[o]))pool.push(o);
  }
  for(const o of Object.keys(c.al)){
    if(o!==k&&!pool.includes(o))pool.push(o);
  }
  return pool;
}

function caseRoomPeers(k){
  const M=S.sim;if(!M||!M.ag)return[];
  const peers=Object.keys(M.ag).filter(o=>{
    if(o===k||caseDead(o))return false;
    const a=M.ag[o];
    return a&&!a.gone&&a.scene===S.scene;
  });
  peers.sort((a,b)=>{
    const ha=ROLEPLAY_PAIR_SCENES[casePairKey(k,a)]?1:0;
    const hb=ROLEPLAY_PAIR_SCENES[casePairKey(k,b)]?1:0;
    return hb-ha;
  });
  return peers;
}

function caseSecretAvail(k){
  const R=GAME.rel,c=S.case;if(!R||!S.rel||!c)return null;
  for(let i=0;i<(R.sec||[]).length;i++){
    const s=R.sec[i];if(s.k!==k||S.rel.out[i])continue;
    const byClue=s.c&&c.found[s.c],byTrait=s.t&&typeof detIs==='function'&&detIs('t',s.t);
    if(byClue||byTrait)return{s,i,byClue};
  }
  return null;
}

function caseEndTalk(k){
  S.dialog=null;
  S.talkTo=null;
  const M=S.sim,a=M&&k&&M.ag&&M.ag[k];
  if(a&&!a.gather&&a.st&&a.st.until!=null){
    a.st.until=Math.max(a.st.until,M.clock+4);
  }
}

function caseRunLines(k,L,nextMode,nextPage){
  if(typeof clearNpcBubbles==='function')clearNpcBubbles();
  caseMentionScan(k,L);
  if(!L.length){caseDialogOpen(k,nextMode,nextPage);return}
  S.dialog=null;
  S.talkTo=k;
  const seq=L.map(x=>[x[0],x[1],x[2]]);
  says(seq,()=>caseDialogOpen(k,nextMode,nextPage));
}

function caseAskAbout(k,o,page){
  const c=S.case;if(!c)return;
  c.asked=c.asked||{};c.asked[k+'_'+o]=1;
  const q=tr('What can you tell me about {n}?').replace('{n}',agName(o));
  const ans=typeof relOpinion==='function'?relOpinion(k,o):[];
  const L=[['player',q,'unaffected'],...(ans.length?ans:[[k,tr('I must confess I don\'t know much about {o}, and I haven\'t seen where {o} has been tonight.').split('{o}').join(agName(o)),'unaffected']])];
  caseRunLines(k,L,'ask',page||0);
}

function caseConfrontSecret(k,sec,returnMode){
  relSecretOut(sec.i);
  const custom=typeof ROLEPLAY_SECRET_CONFESSIONS!=='undefined'&&ROLEPLAY_SECRET_CONFESSIONS[k];
  const L=[['player',tr('I think you are holding something back from me, {n}.').replace('{n}',agName(k)),'unaffected']];
  if(custom){
    for(const row of custom(sec.byClue))L.push(row);
  }else{
    L.push([k,tr(sec.byClue?'So you found that. Very well, I will not lie to you.':'You have a way of looking at one, {sir}. Very well.'),'threatened']);
    L.push([k,tr(sec.s.n),'sad']);
  }
  caseRunLines(k,L,returnMode||'main',0);
}

// ---------- Combined Pillar 1 (Accept / Doubt / Lie + Proof) + Pillar 2 (Two-Suspect Blame Shuttle) ----------
const ROLEPLAY_SHUTTLE_DATA={
  alistair:{
    partner:'beatrice',pairKey:'alistair_beatrice',clue:'chess_notation',item:'chess_notation',
    claim:['alistair','I spent the evening reviewing estate papers between the Library and the Study, {sir}.','unaffected'],
    coax:[
      ['player','A man carrying the weight of Ashworth Estate has every reason to guard his privacy, my Lord.','unaffected'],
      ['alistair','Quite so, {sir}. Watch Lady Beatrice and Edmund Mercer closely — both of them had their hands in my drawers tonight.','positive']
    ],
    doubt:[
      ['player','Look me in the eye, Lord Alistair — you were checking more than estate papers on that staircase.','unaffected'],
      ['alistair','Careful, {sir}! I am master of Ashworth, not a clerk in the dock!','threatened'],
      ['alistair','If I went up to the Master Suite, it was because Evelyn and Beatrice were prowling my corridor!','lying']
    ],
    deflect:[
      ['alistair','My chess notation? You think I would leave a private memorandum on the library table by accident, {sir}?!','threatened'],
      ['alistair','Beatrice was rifling through my desk before dinner — ask her what she stole from my solicitor\'s file!','lying']
    ],
    counter:[
      ['player','Lady Beatrice swears you drafted a secret codicil to strike the family from the entail tonight.','unaffected'],
      ['alistair','So Beatrice talked, did she? Very well — every heir under this roof was bleeding my estate dry!','threatened']
    ],
    accId:'shuttle_alistair_acc',accLabel:'Alistair\'s Accusation (Beatrice rifled the study desk)',
    koId:'shuttle_beatrice_ko',koLabel:'Beatrice\'s Testimony (Alistair\'s secret disinheritance codicil)'
  },
  beatrice:{
    partner:'algernon',pairKey:'beatrice_algernon',clue:'solicitor_draft_will',item:'solicitor_draft_will',
    claim:['beatrice','I remained between the Drawing Room and the Conservatory tending my neuralgia, {sir}.','unaffected'],
    coax:[
      ['player','A night like this is hard on the nerves, Lady Beatrice. Take your time and tell me what you saw.','unaffected'],
      ['beatrice','Thank you, {sir}. I did see Mr. Fitzroy trembling near the Glasshouse bench with a bruised amber phial.','positive']
    ],
    doubt:[
      ['player','A peeress does not pace the West Bedroom Corridor at midnight merely for neuralgia, Lady Beatrice.','unaffected'],
      ['beatrice','Do not take that magistrate\'s tone with me, {sir}! My family built these walls!','threatened'],
      ['beatrice','If I whispered with Mr. Fitzroy by the Nursery, it was because Alistair\'s new will ruins us all!','frightened']
    ],
    deflect:[
      ['beatrice','You found that draft will in the botany press? Do you imagine I would hide parchment among damp ferns, {sir}?!','threatened'],
      ['beatrice','Algernon Fitzroy uses that press every afternoon — and he was steeping deadly nightshade in the Glasshouse tonight!','lying']
    ],
    counter:[
      ['player','Algernon Fitzroy says you cornered him in the Glasshouse and asked which alkaloids mimic a natural stroke.','unaffected'],
      ['beatrice','That cowardly little beetle-collector betrayed me?! Very well, {sir} — I could not sit idle while Alistair disinherited us!','threatened']
    ],
    accId:'shuttle_beatrice_acc',accLabel:'Beatrice\'s Accusation (Algernon\'s botany press & nightshade)',
    koId:'shuttle_algernon_ko',koLabel:'Algernon\'s Testimony (Beatrice asked for stroke alkaloids)'
  },
  algernon:{
    partner:'beatrice',pairKey:'beatrice_algernon',clue:'specimen_labels',item:'specimen_labels',
    claim:['algernon','I was mounting beetles between the Trophy Room and the Attic all evening, {sir}!','frightened'],
    coax:[
      ['player','Easy, Mr. Fitzroy. Nobody is accusing a Fellow of the Royal Society of murder — tell me who pressured you.','unaffected'],
      ['algernon','Bless your kindness, {sir}! Lady Beatrice cornered me in the Glasshouse and demanded to know how *Atropa belladonna* acts on the heart!','frightened']
    ],
    doubt:[
      ['player','Your hands are shaking on that magnifying lens, Fitzroy. What happened in the Conservatory?','unaffected'],
      ['algernon','Please don\'t shout at me, {sir} — my heart is fluttering like a trapped moth!','frightened'],
      ['algernon','I only answered Lady Beatrice\'s questions about the deadly nightshade tincture over tea!','sad']
    ],
    deflect:[
      ['algernon','My backdated Madagascar beetle labels?! Oh merciful Heaven, {sir}, someone planted those by the Trophy Room case to frame me!','frightened'],
      ['algernon','Lady Beatrice knew Lord Alistair had marked my catalogue — she used it to force me into the Glasshouse tonight!','sad']
    ],
    counter:[
      ['player','Lady Beatrice claims the draft will in the botany press was yours and that you steeped the nightshade alone.','unaffected'],
      ['algernon','She blamed *me*?! That ruthless woman stood over the potting bench asking how many drops stop a man\'s pulse!','threatened']
    ],
    accId:'shuttle_algernon_ko',accLabel:'Algernon\'s Testimony (Beatrice asked for stroke alkaloids)',
    koId:'shuttle_beatrice_acc',koLabel:'Beatrice\'s Accusation (Algernon\'s botany press & nightshade)'
  },
  mercer:{
    partner:'finch',pairKey:'mercer_finch',clue:'audit_sheet',item:'audit_sheet',
    claim:['mercer','I was working strictly between the Private Study and the Library over the trust books, {sir}.','unaffected'],
    coax:[
      ['player','Estate audits are delicate work, Mr. Mercer. Did anyone else come near the study ledgers tonight?','unaffected'],
      ['mercer','As a matter of fact, {sir}, Brigadier Sterling cornered me over the regimental fund, and Finch has been restless in the yard.','positive']
    ],
    doubt:[
      ['player','A chartered solicitor doesn\'t sweat through his collar over routine trust books, Mr. Mercer.','unaffected'],
      ['mercer','Careful, {sir} — a false insinuation against an officer of the courts is actionable at law!','threatened'],
      ['mercer','If I stepped toward the stable arch earlier, it was merely to check the morning train schedule with Finch!','lying']
    ],
    deflect:[
      ['mercer','You think if I had skimmed eleven thousand pounds, I would leave the red-ink audit sheet sitting in the study, {sir}?!','threatened'],
      ['mercer','George Finch took the Daimler out past the south gates himself and forged my initials in his mileage log!','lying']
    ],
    counter:[
      ['player','George Finch swears you paid him five sovereigns to drive you to the crossroads at two a.m. with hooded lamps.','unaffected'],
      ['mercer','Finch squealed, did he?! Blast the man — my Threadneedle Street margin collapsed on Monday, and I was ruined!','threatened']
    ],
    accId:'shuttle_mercer_acc',accLabel:'Mercer\'s Accusation (Finch forged the Daimler mileage log)',
    koId:'shuttle_finch_ko',koLabel:'Finch\'s Sworn Statement (Mercer\'s 2 a.m. crossroads handover)'
  },
  finch:{
    partner:'mercer',pairKey:'mercer_finch',clue:'mileage_log',item:'mileage_log',
    claim:['finch','I was out in the Courtyard Stable wiping down the Daimler and checking the gates, {sir}.','unaffected'],
    coax:[
      ['player','Look, Finch, I don\'t care about five sovereigns on the side — I want to know who made you drive that car.','unaffected'],
      ['finch','Fair enough, {sir}. Mr. Mercer paid me five sovereigns to drive him to the crossroads at two a.m. with a valise!','positive']
    ],
    doubt:[
      ['player','That Daimler\'s radiator was still warm and the odometer is thirty-four miles ahead of your book, Finch.','unaffected'],
      ['finch','Ease off the throttle, {sir}! A driver takes his orders from the gentlemen upstairs!','threatened'],
      ['finch','If that motorcar went out in the dark, ask Mr. Edmund Mercer whose valise was on the back seat!','lying']
    ],
    deflect:[
      ['finch','You found the torn page in my mileage book? Blimey, {sir}, I wasn\'t the one carrying the leather bag of money!','frightened'],
      ['finch','Mr. Mercer stood right over me in the garage and threatened to revoke my licence if I logged that York run!','threatened']
    ],
    counter:[
      ['player','Mr. Mercer says you took the Daimler out on your own and forged his initials in the mileage logbook.','unaffected'],
      ['finch','He pinned it on *me*?! That lying city shark met a man by the milestone at two a.m. with eleven thousand quid!','threatened']
    ],
    accId:'shuttle_finch_ko',accLabel:'Finch\'s Sworn Statement (Mercer\'s 2 a.m. crossroads handover)',
    koId:'shuttle_mercer_acc',koLabel:'Mercer\'s Accusation (Finch forged the Daimler mileage log)'
  },
  henry:{
    partner:'elisabeth',pairKey:'henry_elisabeth',clue:'bookmaker_notice',item:'bookmaker_notice',
    claim:['henry','I was in the Billiard Room and the Morning Parlor having a quiet peg of brandy, {sir}.','happy'],
    coax:[
      ['player','Between Soho bookmakers and family rows, you\'ve had a rough week, Viscount. Tell me straight who met you upstairs.','unaffected'],
      ['henry','Decent of you not to bark, {sir}. Evelyn asked me into her room after ten, and Elisabeth saw me.','sad']
    ],
    doubt:[
      ['player','You weren\'t in the Billiard Room at ten, Viscount. Two people saw you slipping down the bedroom corridor.','unaffected'],
      ['henry','Confound it, {sir}, you\'re worse than a Jermyn Street bailiff! A gentleman doesn\'t broadcast a lady\'s bedroom door!','threatened'],
      ['henry','And if that housemaid Elisabeth has been weeping to you about the lounge, she\'s exaggerating a harmless glass of port!','lying']
    ],
    deflect:[
      ['henry','That Soho bookmaker demand from the humidor? Anyone in this house could have planted that to make me look desperate, {sir}!','threatened'],
      ['henry','Ask the housemaid Elisabeth why she\'s been creeping round my door with a tear-stained blackmail letter in her apron!','lying']
    ],
    counter:[
      ['player','Elisabeth showed me the letter, Henry — and Mrs. Higgins confirmed you threatened to have the girl turned out without a reference.','unaffected'],
      ['henry','Oh Lord, {sir}, don\'t look at me like that! I owed eight thousand guineas and feared Uncle Alistair would cut me off!','frightened']
    ],
    accId:'shuttle_henry_acc',accLabel:'Henry\'s Accusation (Elisabeth\'s letter was an entrapment scheme)',
    koId:'shuttle_elisabeth_ko',koLabel:'Elisabeth & Higgins Testimony (Henry\'s midnight promise & threat)'
  },
  elisabeth:{
    partner:'henry',pairKey:'henry_elisabeth',clue:'unsent_letter',item:'unsent_letter',
    claim:['elisabeth','I was turning down the beds along the West Corridor before hurrying down to Mrs. Higgs, {sir}!','frightened'],
    coax:[
      ['player','You need not be afraid of me, Elisabeth. Sit down and tell me what Viscount Henry said on the stairs.','unaffected'],
      ['elisabeth','Thank you, {sir}! He caught me by the sleeve outside Miss Evelyn\'s bedroom and swore I\'d lose my place if I spoke!','sad']
    ],
    doubt:[
      ['player','Your eyes are red and your apron is crumpled, Elisabeth. You heard something on the bedroom landing tonight.','unaffected'],
      ['elisabeth','Please don\'t send me to gaol, {sir}! I swear on my mother\'s Bible I only ran down to the kitchen!','frightened'],
      ['elisabeth','I couldn\'t bear watching Viscount Henry slip into Miss Evelyn\'s room after everything he promised me in the lounge!','sad']
    ],
    deflect:[
      ['elisabeth','Oh, {sir}, you found my unsent letter! It wasn\'t blackmail, I swear — he promised me a post in London!','frightened'],
      ['elisabeth','Ask Mrs. Higgs in the kitchen! And ask Viscount Henry why he was whispering with Miss Evelyn behind her locked door!','sad']
    ],
    counter:[
      ['player','Viscount Henry claims you invented that story in the lounge to entrap him for money, Elisabeth.','unaffected'],
      ['elisabeth','He said *that*?! After holding my hands by the fire and swearing on his honour?! I\'ll tell you every word he spoke!','threatened']
    ],
    accId:'shuttle_elisabeth_ko',accLabel:'Elisabeth & Higgins Testimony (Henry\'s midnight promise & threat)',
    koId:'shuttle_henry_acc',koLabel:'Henry\'s Accusation (Elisabeth\'s letter was an entrapment scheme)'
  },
  pendelton:{
    partner:'higgins',pairKey:'pendelton_higgins',clue:'timing_log',item:'timing_log',
    claim:['pendelton','I have accounted for every minute between the Foyer, the Main Landing, and the Servants\' Hall, {sir}.','unaffected'],
    coax:[
      ['player','Thirty years of service speaks for itself, Mr. Pendelton. You were trying to protect your staff tonight, weren\'t you?','unaffected'],
      ['pendelton','You understand a butler\'s duty, {sir}. I left the midnight Wine Cellar entry unsigned solely to shield Mrs. Higgins from ruin.','sad']
    ],
    doubt:[
      ['player','A head butler who times every bell to the minute never leaves a blank cellar line by mistake, Pendelton.','unaffected'],
      ['pendelton','I endeavour to maintain composure, {sir}, yet your scrutiny of the service stairs cuts very deep tonight.','sad'],
      ['pendelton','If the Wine Cellar grate was unlocked after nine, it was a private matter below stairs between Mrs. Higgins and myself.','threatened']
    ],
    deflect:[
      ['pendelton','The cellar timing log? I will not deny my handwriting, {sir}, though I never removed a single bottle from those bins myself.','sad'],
      ['pendelton','Pray speak gently with Mrs. Higgins in the kitchen — whatever was taken went to feed her sister\'s orphaned children in Leeds.','positive']
    ],
    counter:[
      ['player','Mrs. Higgins confessed to selling the eleven bottles of port and begged me not to blame you for covering the cellar log.','unaffected'],
      ['pendelton','God bless Martha Higgins, {sir}. When His Lordship wrote "Dismiss" beside my name without a hearing, thirty years of loyalty broke.','sad']
    ],
    accId:'shuttle_pendelton_acc',accLabel:'Pendelton\'s Statement (The cellar log covered for Mrs. Higgins)',
    koId:'shuttle_higgins_ko',koLabel:'Mrs. Higgins\'s Confession (Eleven vintage bottles sold for Leeds orphans)'
  },
  higgins:{
    partner:'pendelton',pairKey:'pendelton_higgins',clue:'pantry_ledger',item:'pantry_ledger',
    claim:['higgins','I was between my Kitchen coal range, the Scullery, and the Cellar steps all evening, {sir}!','unaffected'],
    coax:[
      ['player','Nobody in this kitchen is going to gaol over a few dusty bottles of port, Mrs. Higgins. Tell me what happened.','unaffected'],
      ['higgins','Bless your heart, {sir}! I sold eleven bottles for my sister\'s bairns in Leeds, and Mr. Pendelton hid the key log!','positive']
    ],
    doubt:[
      ['player','Come now, Mrs. Higgins — eleven bottles of vintage port don\'t walk out of a locked cellar on their own.','unaffected'],
      ['higgins','Don\'t you badger me in my own kitchen, {sir}! His Lordship lets hundreds of bottles rot in the dark!','threatened'],
      ['higgins','And if Mr. Pendelton left the cellar book unsigned at ten, it was out of pure Christian charity for my family!','sad']
    ],
    deflect:[
      ['higgins','My oilcloth pantry ledger?! Aye, {sir}, the numbers are short, and I won\'t let you hang Arthur Pendelton for my doing!','threatened'],
      ['higgins','Go ask Mr. Pendelton how His Lordship threatened to cast him onto the parish after thirty years of service!','sad']
    ],
    counter:[
      ['player','Mr. Pendelton already took the blame for the cellar key register to shield you, Mrs. Higgins.','unaffected'],
      ['higgins','Arthur took the blame for me?! That saint of a man! Then hear the whole truth, {sir}, and spare nothing!','sad']
    ],
    accId:'shuttle_higgins_ko',accLabel:'Mrs. Higgins\'s Confession (Eleven vintage bottles sold for Leeds orphans)',
    koId:'shuttle_pendelton_acc',koLabel:'Pendelton\'s Statement (The cellar log covered for Mrs. Higgins)'
  },
  evelyn:{
    partner:'clara',pairKey:'evelyn_clara',clue:'blackmail_letters',item:'blackmail_letters',
    claim:['evelyn','I was at the baby grand piano in the Drawing Room before retiring to Guest Bedroom 1, {sir}.','positive'],
    coax:[
      ['player','It takes courage to hold your head up in a house like this, Miss St. Clair. Who has been hounding you tonight?','unaffected'],
      ['evelyn','You have kinder eyes than the gentry here, {sir}. Clara Whitmore caught me leaving the Master Suite and threatened to print everything!','sad']
    ],
    doubt:[
      ['player','Save the Shaftesbury Avenue smile for the stalls, Miss St. Clair. You were inside the Master Suite tonight.','unaffected'],
      ['evelyn','Why must you twist every step I take, {sir}?! A girl isn\'t safe behind a single door in this house!','frightened'],
      ['evelyn','Yes, I met Henry in the corridor and checked Alistair\'s casket — and Clara Whitmore spied through her keyhole the whole time!','threatened']
    ],
    deflect:[
      ['evelyn','Those ribboned letters from the casket?! How dare you read them — and how dare you assume I was alone in there!','threatened'],
      ['evelyn','Clara Whitmore slipped into the upper rooms with a folding Kodak camera and a bottle of developing fluid to frame us all!','lying']
    ],
    counter:[
      ['player','Clara Whitmore\'s shorthand log records you entering the Master Suite at nine-forty and whispering with Viscount Henry ten minutes later.','unaffected'],
      ['evelyn','That Fleet Street viper logged the exact minute?! Oh God, {sir}, Alistair bled me dry for two years over those letters!','sad']
    ],
    accId:'shuttle_evelyn_acc',accLabel:'Evelyn\'s Accusation (Clara entered the upper rooms with a Kodak camera)',
    koId:'shuttle_clara_ko',koLabel:'Clara\'s Keyhole Log (Evelyn in Master Suite at 9:40 & Henry at 9:50)'
  },
  clara:{
    partner:'evelyn',pairKey:'evelyn_clara',clue:'expose_notebook',item:'expose_notebook',
    claim:['clara','I was writing up my notes in Guest Bedroom 1 and taking a turn by the Stable Yard, {sir}.','unaffected'],
    coax:[
      ['player','From one investigator to another, Miss Whitmore — share your corridor timeline with me and I\'ll protect your press credentials.','unaffected'],
      ['clara','Deal, {sir}! At nine-forty I logged Evelyn St. Clair slipping into the Master Suite, and at nine-fifty Henry ducked into her room!','positive']
    ],
    doubt:[
      ['player','A Fleet Street correspondent doesn\'t bring glass-plate negatives to a country weekend for rose shows, Miss Whitmore.','unaffected'],
      ['clara','All right, {sir}, off the record! My father lost his Bristol shipyard to Lord Alistair\'s foreclosure syndicate!','threatened'],
      ['clara','I came here to photograph his private ledgers — and along the way I caught Evelyn St. Clair rifling the Master Suite!','positive']
    ],
    deflect:[
      ['clara','My Gregg-shorthand exposé notebook? Writing the truth about a high-society robber baron isn\'t murder, {sir}!','threatened'],
      ['clara','If you want someone who touched the Master Suite casket tonight, ask Evelyn St. Clair what she burned in her grate!','positive']
    ],
    counter:[
      ['player','Evelyn St. Clair says you crept into the upper suites with a Kodak camera to blackmail the guests yourself.','unaffected'],
      ['clara','Evelyn called *me* a blackmailer?! Here is my minute-by-minute keyhole log of her and Henry, {sir} — use it to break her!','threatened']
    ],
    accId:'shuttle_clara_ko',accLabel:'Clara\'s Keyhole Log (Evelyn in Master Suite at 9:40 & Henry at 9:50)',
    koId:'shuttle_evelyn_acc',koLabel:'Evelyn\'s Accusation (Clara entered the upper rooms with a Kodak camera)'
  },
  sterling:{
    partner:'mercer',pairKey:'sterling_mercer',clue:'fund_ledger',item:'fund_ledger',
    claim:['sterling','I was between the Morning Parlor, the Billiard Room, and Guest Bedroom 2 all evening, {sir}!','unaffected'],
    coax:[
      ['player','One old campaigner to another, Brigadier — thirty years under the colours counts with me. Who backed you into a corner tonight?','unaffected'],
      ['sterling','Spoken like an officer, {sir}. Edmund Mercer tried forcing me to sign off on his trust fraud to hide my shortfall!','sad']
    ],
    doubt:[
      ['player','Drop the parade-ground bluster, Brigadier. You were heard shouting outside the Study over a missing four thousand pounds.','unaffected'],
      ['sterling','Damnation, {sir}, are you calling a King\'s officer a liar to his face?!','threatened'],
      ['sterling','If my temper flared, it was because Edmund Mercer held the Regimental Benevolent Fund over my head to cover his own theft!','frightened']
    ],
    deflect:[
      ['sterling','The Regimental Fund ledger with the three torn pages?! Good God, {sir}, I didn\'t tear those pages out — Edmund Mercer did!','threatened'],
      ['sterling','Mercer audited the fund on Thursday and kept the missing sheets in his Study safe so he could blackmail me tonight!','lying']
    ],
    counter:[
      ['player','Edmund Mercer says you came to him in desperation after Lord Alistair underlined the four-thousand-pound deficit in red ink.','unaffected'],
      ['sterling','Mercer betrayed a confidence of honour?! God forgive me, {sir} — my railway shares crashed, and Old Bailey would have killed me!','sad']
    ],
    accId:'shuttle_sterling_acc',accLabel:'Sterling\'s Accusation (Mercer tore three pages to blackmail him)',
    koId:'shuttle_mercer_ko',koLabel:'Mercer\'s Audit Note (Sterling begged to hide the £4,000 deficit)'
  },
  thomas:{
    partner:'finch',pairKey:'thomas_finch',clue:'boat_receipts',item:'boat_receipts',
    claim:['thomas','The mud on my boots tells you where I\'ve been, {sir} — South Gates, Woodland, and the North Jetty.','unaffected'],
    coax:[
      ['player','I\'m no revenue man, Thomas. A few crates of brandy on the lake don\'t matter — tell me who moved tonight.','unaffected'],
      ['thomas','You talk straight, {sir}. George Finch had the Daimler out at two a.m. for Mr. Mercer, and someone came back wet!','positive']
    ],
    doubt:[
      ['player','You weren\'t just lashing down tarpaulins at the boathouse, Thomas. What were you hiding under those crates?','unaffected'],
      ['thomas','Press me all you like, {sir}, sixty-seven winters on this moor taught me to keep my mouth shut!','threatened'],
      ['thomas','If you want midnight errands, ask George Finch whose muddy boots climbed into the Daimler by the stable arch!','lying']
    ],
    deflect:[
      ['thomas','Those water-stained boat receipts from the skiff?! Bringing in a drop of untaxed brandy across the lake ain\'t murder, {sir}!','threatened'],
      ['thomas','George Finch helped me stow two cases behind the stable — ask him what Mr. Mercer paid him five sovereigns for!','lying']
    ],
    counter:[
      ['player','George Finch already told me about the two crates of French brandy sitting damp under your boathouse tarpaulin, Thomas.','unaffected'],
      ['thomas','Young George couldn\'t hold his tongue, eh? Aye, {sir}, His Lordship swore he\'d hand me to the magistrates on Monday morning!','sad']
    ],
    accId:'shuttle_thomas_acc',accLabel:'Thomas\'s Tip (Finch stowed brandy & drove Mercer for five sovereigns)',
    koId:'shuttle_finch_thomas_ko',koLabel:'Finch\'s Statement (Thomas\'s smuggled brandy crates at the jetty)'
  }
};

function caseGetProofList(k){
  const c=S.case;if(!c)return[];
  c.shuttle=c.shuttle||{};
  const out=[],seen={};
  const pushProof=(id,label,kind)=>{if(!id||seen[id])return;seen[id]=1;out.push({id,label,kind})};
  // 1. Shuttle Testimony tokens unlocked from any suspect
  for(const sk of Object.keys(ROLEPLAY_SHUTTLE_DATA)){
    const sd=ROLEPLAY_SHUTTLE_DATA[sk];
    if(c.shuttle[sd.accId])pushProof(sd.accId,'🗣 '+tr(sd.accLabel),'testimony');
    if(c.shuttle[sd.koId])pushProof(sd.koId,'🗣 '+tr(sd.koLabel),'testimony');
  }
  // 1b. Keyhole / Peephole Eavesdropped Conversations (👁)
  for(const pk of Object.keys(ROLEPLAY_PAIR_SCENES)){
    if(c.shuttle['eavesdrop_'+pk]){
      const [a,b]=pk.split('+');
      pushProof('eavesdrop:'+pk,'👁 '+tr('Overheard {a} & {b} whispering behind doors').replace('{a}',agName(a)).replace('{b}',agName(b)),'eavesdrop');
    }
  }
  // 1c. Specialist Forensic Verifications (🔍)
  for(const spk of Object.keys(SPECIALIST_FORENSICS)){
    const sf=SPECIALIST_FORENSICS[spk];
    if(c.shuttle[sf.id])pushProof(sf.id,'🔍 '+tr(sf.label),'forensic');
  }
  // 2. Carried inventory items (60-item system / motive items)
  if(S.inv&&S.inv.length){
    for(const ik of S.inv){
      const it=typeof ITEMS!=='undefined'&&ITEMS[ik];
      if(it)pushProof('item:'+ik,'★ '+trn(it.n||ik),'item');
    }
  }
  // 3. Discovered case clues in notebook (c.found)
  const sdK=ROLEPLAY_SHUTTLE_DATA[k];
  if(sdK&&sdK.clue&&c.found&&c.found[sdK.clue]){
    const mObj=caseMo(sdK.clue);
    pushProof('clue:'+sdK.clue,'📋 '+tr(mObj&&mObj.n||sdK.clue),'clue');
  }
  for(const [who,mId] of [[c.k,c.m],...Object.entries(c.her||{})]){
    if(c.found&&c.found[mId]){
      const mObj=caseMo(mId);
      if(mObj)pushProof('clue:'+mId,'📋 '+tr(mObj.n||mId),'clue');
    }
  }
  const wObj=caseMe(c.w);
  if(wObj&&c.found&&(c.found[wObj.id]||c.found['missing_rack_'+wObj.id])){
    pushProof('clue:'+wObj.id,'🗡 '+tr(wObj.n||wObj.id),'weapon');
  }
  if(c.planted&&c.found&&c.found['planted_frame_'+c.planted.target]){
  pushProof('planted:'+c.planted.target,'⚠ '+tr('Planted {w} found in {n}\'s quarters').replace('{w}',tr(wObj&&wObj.n||'weapon')).replace('{n}',agName(c.planted.target)),'planted');
  }
  // 6. Concealed / Moved Body Proof (vanishing bodies)
  for(const o of caseKills()){
    if(o.moved&&(c.found['concealed_body_'+o.k]||c.found['drag_trail_'+o.k])){
      pushProof('moved_body:'+o.k,'🔦 '+tr('Moved Corpse of {n} ({s})').replace('{n}',agName(o.k)).replace('{s}',tr(GAME.case.sn[o.s]||o.s)),'moved_body');
    }
  }
  return out;
}

function casePresentShuttleProof(k,proof,returnMode){
  const c=S.case;if(!c)return;
  c.shuttle=c.shuttle||{};
  const sd=ROLEPLAY_SHUTTLE_DATA[k],sec=caseSecretAvail(k);
  const pid=proof.id;
  if(pid.indexOf('moved_body:')===0){
    const vic=pid.slice(11),killObj=caseKills().find(m=>m.k===vic);
    const mover=killObj&&killObj.mover||c.k,destName=tr(GAME.case.sn[killObj&&killObj.s||'crypt']||'crypt');
    if(k===mover||k===c.k){
      if(typeof detAddStress==='function')detAddStress(k,2);
      c.shuttle['confronted_mover_'+vic]=1;
      const L=k===c.k?[
        ['player',tr('You dragged {v}\'s body down to the {d} to hide your crime, {n}!').replace('{v}',agName(vic)).replace('{d}',destName).replace('{n}',agName(k)),'unaffected'],
        [k,tr('Moved a corpse?! You are raving — anyone could have dragged {v} down there in the dark!').replace('{v}',agName(vic)),'lying']
      ]:[
        ['player',tr('Your cuff fibres were on {v}\'s shroud in the {d}, {n}. Why did you move the body?!').replace('{v}',agName(vic)).replace('{d}',destName).replace('{n}',agName(k)),'unaffected'],
        [k,tr('Good God, I panicked! I did not kill {v}, I swear — {p} begged me to help hide the body!').replace('{v}',agName(vic)).replace('{p}',agName(c.k)),'frightened']
      ];
      caseLog('confronted_mover_'+vic,k,tr('Confronted {n} about dragging {v}\'s corpse to the {d}.').replace('{n}',agName(k)).replace('{v}',agName(vic)).replace('{d}',destName));
      caseRunLines(k,L,returnMode||'alibi',0);
      return;
    }
  }
  if(pid.indexOf('planted:')===0){
  const framed=pid.slice(8),wObj=caseMe(c.w),wName=tr(wObj&&wObj.n||'murder weapon');
  if(k===framed){
    if(typeof detAddStress==='function')detAddStress(k,1);
    c.shuttle['cleared_frame_'+framed]=1;
    const killerClue=sd&&sd.partner?agName(sd.partner):tr('someone who slipped upstairs unseen');
    const L=[
      ['player',tr('Explain why the {w} was hidden inside your quarters, {n}!').replace('{w}',wName).replace('{n}',agName(k)),'unaffected'],
      [k,tr('What?! I swear on my life I never touched that {w}, {sir}!').replace('{w}',wName),'frightened'],
      [k,tr('Wait — I heard footsteps sneaking past my door while I was out, near {p}!').replace('{p}',killerClue),'threatened']
    ];
    caseLog('cleared_frame_'+framed,k,tr('{n} swore the {w} was planted in their quarters to frame them.').replace('{n}',agName(k)).replace('{w}',wName));
    toast('⚠ '+tr('Frame-Up Exposed: ')+agName(k));
    caseRunLines(k,L,returnMode||'alibi',0);
    return;
  }
  if(k===c.k){
    if(typeof detAddStress==='function')detAddStress(k,2);
    const L=[
      ['player',tr('You planted the {w} in {f}\'s quarters to frame an innocent suspect!').replace('{w}',wName).replace('{f}',agName(framed)),'unaffected'],
      [k,tr('Planted it? Why, {f} must have hidden it there themselves and lied to save their neck!').replace('{f}',agName(framed)),'lying']
    ];
    caseRunLines(k,L,returnMode||'alibi',0);
    return;
  }
  }
  const isKillerWeapon=c.k===k&&caseMe(c.w)&&(pid==='clue:'+c.w||pid==='item:'+(caseMe(c.w).item||''));
  const matchesOwnClue=sd&&(pid==='clue:'+sd.clue||pid==='item:'+sd.item);
  const matchesEavesdrop=pid.indexOf('eavesdrop:')===0&&pid.slice(10).split('+').includes(k);
  const matchesForensic=Object.values(SPECIALIST_FORENSICS).some(sf=>sf.id===pid&&(sf.target===k||c.k===k));
  const matchesKo=sd&&(pid===sd.koId||(sd.partner&&ROLEPLAY_SHUTTLE_DATA[sd.partner]&&pid===ROLEPLAY_SHUTTLE_DATA[sd.partner].accId)||matchesEavesdrop||matchesForensic);
  // Case A: Knockout Testimony from partner (Round 3 of Shuttle!) -> shatters ego shield & triggers full secret confession
  if(matchesKo){
    c.shuttle[sd.pairKey+'_done']=1;
    if(typeof detAddStress==='function')detAddStress(k,2);
    const L=[...sd.counter.map(r=>[r[0],tr(r[1]),r[2]])];
    if(sec)relSecretOut(sec.i);
    else if(typeof relExpose==='function')relExpose(k);
    const custom=typeof ROLEPLAY_SECRET_CONFESSIONS!=='undefined'&&ROLEPLAY_SECRET_CONFESSIONS[k];
    if(custom)for(const row of custom(true))L.push(row);
    caseLog('shuttle_break_'+k,k,L[L.length-1][1]);
    caseRunLines(k,L,returnMode||'alibi',0);
    return;
  }
  // Case B: Physical Motive Clue / Item presented to suspect
  if(matchesOwnClue||isKillerWeapon){
    if(typeof detAddStress==='function')detAddStress(k,1);
    // Round 1 of Shuttle: Suspect deflects onto their partner & unlocks Accusation Testimony!
    if(sd&&!c.shuttle[sd.accId]&&!c.shuttle[sd.pairKey+'_done']){
      c.shuttle[sd.accId]=1;
      if(sd.partner&&ROLEPLAY_SHUTTLE_DATA[sd.partner]){
        c.shuttle[ROLEPLAY_SHUTTLE_DATA[sd.partner].koId]=1;
      }
      if(sd.partner&&c.mentioned)c.mentioned[sd.partner]=1;
      const L=[
        ['player',tr('Then explain this proof, {n}: {p}!').replace('{n}',agName(k)).replace('{p}',proof.label.replace(/^[^\s]+\s/, '')),'unaffected'],
        ...sd.deflect.map(r=>[r[0],tr(r[1]),c.k===k?'lying':r[2]])
      ];
      caseLog(sd.accId,k,tr(sd.accLabel));
      toast('🗣 '+tr('New Testimony Unlocked: ')+tr(sd.accLabel));
      caseRunLines(k,L,returnMode||'alibi',0);
      return;
    }
    // Already deflected or partner already flipped -> full confession!
    if(sec)relSecretOut(sec.i);
    else if(typeof relExpose==='function')relExpose(k);
    const custom=typeof ROLEPLAY_SECRET_CONFESSIONS!=='undefined'&&ROLEPLAY_SECRET_CONFESSIONS[k];
    const L=[['player',tr('You cannot talk your way past this evidence, {n}: {p}.').replace('{n}',agName(k)).replace('{p}',proof.label.replace(/^[^\s]+\s/, '')),'unaffected']];
    if(custom)for(const row of custom(true))L.push(row);
    caseRunLines(k,L,returnMode||'alibi',0);
    return;
  }
  // Case C: If it's a carried item with bespoke lore on this suspect, play their item reaction
  if(pid.indexOf('item:')===0){
    const ik=pid.slice(5);
    if(ROLEPLAY_ITEM_SPECIFIC[k]&&ROLEPLAY_ITEM_SPECIFIC[k][ik]){
      caseRunLines(k,caseItemLines(k,ik,true),returnMode||'alibi',0);
      return;
    }
  }
  // Case D: Wrong proof presented — suspect smirks and raises stress slightly
  if(typeof detAddStress==='function')detAddStress(k,1);
  const L=[
    ['player',tr('Does this {p} refresh your memory, {n}?').replace('{p}',proof.label.replace(/^[^\s]+\s/, '')).replace('{n}',agName(k)),'unaffected'],
    [k,tr('You are grasping at straws in the dark, {sir}. That has nothing whatsoever to do with my movements tonight.'),'unaffected']
  ];
  caseRunLines(k,L,'challenge',0);
}

function caseDialogOpen(k,mode='main',page=0){
  const c=S.case;if(!c)return;
  if(typeof clearNpcBubbles==='function')clearNpcBubbles();
  c.asked=c.asked||{};
  S.talkTo=k;
  S.dialog={
    who:k,
    opts:()=>{
      const sec=caseSecretAvail(k),askList=caseAskableFor(k),allMet=caseAllMet(),peers=caseRoomPeers(k);
      if(mode==='gather'){
        const out=SOCIAL_ROOMS.map(rm=>{
          const rName=tr(GAME.case.sn[rm]||rm),cur=c.gather&&c.gather.active&&c.gather.scene===rm;
          return{t:(cur?'✓ ':'')+tr('Gather everyone in the {s}').replace('{s}',rName),do:()=>caseGatherGuests(rm)};
        });
        if(c.gather&&c.gather.active){
          out.push({t:tr('Dismiss the gathering (return to routine)'),do:()=>caseDismissGather()});
        }
        out.push({t:tr('← Back to main questions'),do:()=>caseDialogOpen(k,'main',0)});
        return out;
      }
      if(mode==='backstory'){
        const bs=ROLEPLAY_BACKSTORY[k]||ROLEPLAY_BACKSTORY.pendelton,out=[];
        const items=[
          ['bs_who','Who are you to Ashworth Estate, and what brought you here?',bs.who],
          ['bs_ali','What is your true history with Lord Alistair Blackwood?',bs.alistair],
          ['bs_cls','How do the upstairs gentry and below-stairs staff treat each other?',bs.class],
          ['bs_con','What is weighing on your conscience tonight?',bs.conscience]
        ];
        for(const [id,q,rows] of items){
          if(!rows)continue;
          const done=c.asked[k+'_'+id];
          out.push({
            t:(done?'✓ ':'')+tr(q),
            do:()=>{
              c.asked[k+'_'+id]=1;
              const L=[['player',tr(q),'unaffected'],...rows.map(r=>[r[0],tr(r[1]),c.k===k&&r[2]==='unaffected'?'lying':r[2]])];
              caseRunLines(k,L,'backstory',0);
            }
          });
        }
        out.push({t:tr('← Back to main questions'),do:()=>caseDialogOpen(k,'main',0)});
        return out;
      }
      if(mode==='alibi'){
        const out=[],sd=ROLEPLAY_SHUTTLE_DATA[k],proofs=caseGetProofList(k);
        c.shuttle=c.shuttle||{};
        const curSt=npcRoomStatus(k,S.scene),oonRec=c.outOfNormSeen&&c.outOfNormSeen[k];
        if(curSt==='out_of_norm'||curSt==='forbidden'){
          const rName=tr(GAME.case.sn[S.scene]||S.scene);
          out.push({
            t:(c.asked[k+'_oon_'+S.scene]?'✓ ':'⚠ ')+tr('Question {n}: What are you doing in the {s}? (Out of character)').replace('{n}',agName(k)).replace('{s}',rName),
            do:()=>{
              c.asked[k+'_oon_'+S.scene]=1;
              caseRunLines(k,caseOutOfNormLines(k,S.scene,null),'alibi',0);
            }
          });
        }else if(oonRec&&oonRec.scene){
          const rName=tr(GAME.case.sn[oonRec.scene]||oonRec.scene),wName=oonRec.by?agName(oonRec.by):tr('someone');
          out.push({
            t:(c.asked[k+'_oon_'+oonRec.scene]?'✓ ':'⚠ ')+tr('Confront {n}: Why did {w} see you in the {s} earlier?').replace('{n}',agName(k)).replace('{w}',wName).replace('{s}',rName),
            do:()=>{
              c.asked[k+'_oon_'+oonRec.scene]=1;
              caseRunLines(k,caseOutOfNormLines(k,oonRec.scene,oonRec.by),'alibi',0);
            }
          });
        }
        if(c.planted&&c.planted.target===k&&c.found&&c.found['planted_frame_'+k]&&!c.shuttle['cleared_frame_'+k]){
          out.push({
            t:'⚠ '+tr('Confront {n} about the {w} found in their quarters!').replace('{n}',agName(k)).replace('{w}',tr((caseMe(c.w)||{}).n||'weapon')),
            do:()=>casePresentShuttleProof(k,{id:'planted:'+k,label:tr('Planted {w}').replace('{w}',tr((caseMe(c.w)||{}).n||'weapon'))},'alibi')
          });
        }
        out.push({
          t:(c.heard[k]?'✓ ':'')+tr(c.found.body?'Where were you at the time of the murder?':'Where have you been this evening?'),
          do:()=>{
            const L=[['player',tr(c.found.body?'Where were you at the time of the murder?':'Where have you been this evening?'),'unaffected'],
              ...(typeof detAlibiLines==='function'?detAlibiLines(k):[[k,caseAlibi(k),'unaffected']])];
            if(!c.heard[k]){c.heard[k]=1;if(S.sim)wlog(k,S.scene,'alibi','',true)}
            if(c.al[k]&&c.al[k].w)for(const w of c.al[k].w)c.mentioned[w]=1;
            caseRunLines(k,L,'challenge',0);
          }
        });
        out.push({
          t:(c.shuttle[sd&&sd.pairKey+'_done']?'✓ ':'⚡ ')+tr('Challenge Statement: [Accept / Coax] · [Doubt / Press] · [Lie + Proof]...'),
          do:()=>caseDialogOpen(k,'challenge',0)
        });
        out.push({
          t:(c.asked[k+'_press']?'✓ ':'')+tr('Press {n} hard on gaps in their alibi').replace('{n}',agName(k)),
          do:()=>{
            c.asked[k+'_press']=1;
            const L=typeof detPressAlibiLines==='function'?detPressAlibiLines(k):[['player',tr('Are you telling me the whole truth?'),'unaffected'],[k,caseAlibi(k),'threatened']];
            caseRunLines(k,L,'alibi',0);
          }
        });
        const ac=ROLEPLAY_AFFAIRS_CONSPIRACIES[k]||ROLEPLAY_AFFAIRS_CONSPIRACIES.pendelton;
        out.push({
          t:(c.asked[k+'_bed_move']?'✓ ':'')+tr('Did you visit any of the upstairs bedrooms or corridors tonight?'),
          do:()=>{
            c.asked[k+'_bed_move']=1;
            const L=[['player',tr('Did you visit any of the upstairs bedrooms or corridors tonight?'),'unaffected'],
              ...(ac.bedrooms||[]).map(r=>[r[0],tr(r[1]),c.k===k?'lying':r[2]])];
            caseRunLines(k,L,'alibi',0);
          }
        });
        out.push({
          t:(c.asked[k+'_obs']?'✓ ':'')+tr('What can you tell me about the others\' movements tonight?'),
          do:()=>{
            c.asked[k+'_obs']=1;
            const gLines=typeof detGossipLines==='function'?detGossipLines(k):(typeof relLines==='function'?relLines(k):[]);
            const L=[['player',tr('What can you tell me about the others\' movements tonight?'),'unaffected'],...(gLines.length?gLines:[[k,tr('Everyone under this roof is hiding something tonight, {sir}.'),'unaffected']])];
            caseRunLines(k,L,'alibi',0);
          }
        });
        if(k==='pendelton'){
          const gLabel=c.gather&&c.gather.active
            ?tr('Move or dismiss the guest gathering ({s})...').replace('{s}',tr(GAME.case.sn[c.gather.scene]||c.gather.scene))
            :tr('Ask Mr. Pendelton to gather all guests in a social room...');
          out.push({t:gLabel,do:()=>caseDialogOpen(k,'gather',0)});
        }
        if((k==='sterling'||k==='finch')&&c.found&&c.found.body&&(!c.shuttle||!c.shuttle['prep_guard_'+k])){
          out.push({
            t:'🛡 '+tr('Deputize {n} to guard the exits before your final accusation').replace('{n}',agName(k)),
            do:()=>{
              c.shuttle=c.shuttle||{};
              c.shuttle['prep_guard_'+k]=1;
              c.found['prep_guard_'+k]=1;
              const M=S.sim,a=M&&M.ag&&M.ag[k];
              if(a&&typeof CHARS!=='undefined'&&CHARS[k]&&CHARS[k].anim&&CHARS[k].anim.st&&CHARS[k].anim.st.disarm_hazard){
                a.actAnim='disarm_hazard';
              }
              caseLog('prep_guard_'+k,k,tr('{n} agreed to stand watch and intercept the culprit during the arrest.').replace('{n}',agName(k)));
              if(typeof toast==='function')toast('🛡 '+tr('{n} Deputized for the Finale Arrest!').replace('{n}',agName(k)));
              const L=k==='sterling'?[
                ['player',tr('Brigadier, I am about to name the killer. Will you secure the doors if they bolt?'),'unaffected'],
                ['sterling',tr('Count on me, {sir}. No scoundrel will break past a King\'s officer while I draw breath!'),'positive']
              ]:[
                ['player',tr('Finch, I am ready to make an arrest. Can you watch the drive and back doors?'),'unaffected'],
                ['finch',tr('Right you are, {sir}. I have my heavy spanner handy if anyone tries to bolt!'),'positive']
              ];
              caseRunLines(k,L,'alibi',0);
            }
          });
        }
        out.push({t:tr('← Back to main questions'),do:()=>caseDialogOpen(k,'main',0)});
        return out;
      }
      if(mode==='challenge'){
        const out=[],sd=ROLEPLAY_SHUTTLE_DATA[k]||ROLEPLAY_SHUTTLE_DATA.pendelton,proofs=caseGetProofList(k);
        c.shuttle=c.shuttle||{};
        // Option 1: [Accept / Coax] — 'Truth / Sympathy' stance
        out.push({
          t:(c.asked[k+'_ch_coax']?'✓ ':'')+tr('[Accept / Coax] Sympathize & lower {n}\'s guard').replace('{n}',agName(k)),
          do:()=>{
            c.asked[k+'_ch_coax']=1;
            if(sd.partner&&c.mentioned)c.mentioned[sd.partner]=1;
            const L=sd.coax.map(r=>[r[0],tr(r[1]),r[2]]);
            caseRunLines(k,L,'challenge',0);
          }
        });
        // Option 2: [Doubt / Press Pride] — 'Doubt' stance (raises stress, exposes tell)
        out.push({
          t:(c.asked[k+'_ch_doubt']?'✓ ':'')+tr('[Doubt / Press Pride] Challenge {n}\'s demeanour without proof').replace('{n}',agName(k)),
          do:()=>{
            c.asked[k+'_ch_doubt']=1;
            if(typeof detAddStress==='function')detAddStress(k,1);
            if(sd.partner&&c.mentioned)c.mentioned[sd.partner]=1;
            const L=sd.doubt.map(r=>[r[0],tr(r[1]),c.k===k&&r[2]==='threatened'?'lying':r[2]]);
            caseRunLines(k,L,'challenge',0);
          }
        });
        // Option 3: [Lie — Present Proof / Testimony] — 'Lie' + Blame Shuttle
        const hasKo=sd&&c.shuttle[sd.koId];
        out.push({
          t:(c.shuttle[sd.pairKey+'_done']?'✓ ':hasKo?'🔥 ':'')+tr('[Lie — Present Proof] Back your accusation with a Clue, Item, or Testimony ({c})...').replace('{c}',String(proofs.length)),
          do:()=>{
            if(!proofs.length){
              const L=[
                ['player',tr('You are lying to me, {n} — though I am still gathering the physical proof.').replace('{n}',agName(k)),'unaffected'],
                [k,tr('Come back when you have more than bare suspicion, {sir}. Until then, my word stands.'),'unaffected']
              ];
              caseRunLines(k,L,'challenge',0);
            }else{
              caseDialogOpen(k,'present_proof',0);
            }
          }
        });
        // Quick direct shortcut if the player already holds the partner's Knockout Testimony!
        if(hasKo&&!c.shuttle[sd.pairKey+'_done']){
          out.push({
            t:'🔥 '+tr('Counter with {p}: "{lbl}"').replace('{p}',agName(sd.partner)).replace('{lbl}',tr(sd.koLabel)),
            do:()=>casePresentShuttleProof(k,{id:sd.koId,label:tr(sd.koLabel),kind:'testimony'},'alibi')
          });
        }
        out.push({t:tr('← Back to Whereabouts & Alibi'),do:()=>caseDialogOpen(k,'alibi',0)});
        return out;
      }
      if(mode==='present_proof'){
        const proofs=caseGetProofList(k),perPage=5,start=page*perPage,slice=proofs.slice(start,start+perPage),out=[];
        for(const pf of slice){
          out.push({
            t:tr('Present: {p}').replace('{p}',pf.label),
            do:()=>casePresentShuttleProof(k,pf,'alibi')
          });
        }
        if(start+perPage<proofs.length)out.push({t:tr('More proof & testimonies →'),do:()=>caseDialogOpen(k,'present_proof',page+1)});
        if(page>0)out.push({t:tr('← Earlier proof...'),do:()=>caseDialogOpen(k,'present_proof',page-1)});
        out.push({t:tr('← Withdraw accusation (Back to Challenge)'),do:()=>caseDialogOpen(k,'challenge',0)});
        return out;
      }
      if(mode==='panic'){
        const kills=caseBodyCountKnown(),stg=Math.min(3,kills),out=[];
        const pStage=(ROLEPLAY_PANIC_STAGES[k]||ROLEPLAY_PANIC_STAGES.pendelton)[stg];
        const pLabel=kills>=2
          ?tr('How are you coping now that guests are dying one after another?')
          :kills===1
          ?tr('How are you holding up after discovering the murder?')
          :tr('How are nerves in the household holding up tonight?');
        out.push({
          t:(c.asked[k+'_panic_'+stg]?'✓ ':'')+pLabel,
          do:()=>{
            c.asked[k+'_panic_'+stg]=1;
            const L=[['player',pLabel,'unaffected'],...pStage.map(r=>[r[0],tr(r[1]),c.k===k&&r[2]==='frightened'?'lying':r[2]])];
            const lastKill=typeof caseKills==='function'?caseKills().filter(m=>m.found).pop():null;
            const recVic=lastKill?lastKill.k:(c.found&&c.found.body?c.v:null);
            if(recVic&&recVic!==k&&typeof ROLEPLAY_DEATH_LINES!=='undefined'&&ROLEPLAY_DEATH_LINES[k]){
              const dRows=ROLEPLAY_DEATH_LINES[k][recVic]||ROLEPLAY_DEATH_LINES[k]._;
              if(dRows)for(const [spk,tx,em] of dRows)L.push([spk,tr(tx).split('{n}').join(agName(recVic)),c.k===k?'lying':em]);
            }
            caseRunLines(k,L,'panic',0);
          }
        });
        out.push({
          t:(c.asked[k+'_det_stress']?'✓ ':'')+tr('Does the detectives\' presence and questioning stress you?'),
          do:()=>{
            c.asked[k+'_det_stress']=1;
            const L=[['player',tr('You look on edge with me questioning the household, {n}.').replace('{n}',agName(k)),'unaffected'],
              ...(typeof detStressLines==='function'?detStressLines(k):[[k,tr('Having a detective watching every door is enough to fray anyone\'s nerves, {sir}.'),'frightened']])];
            caseRunLines(k,L,'panic',0);
          }
        });
        if(sec){
          out.push({
            t:tr(sec.byClue?'Confront {n} with what you discovered':'Press {n} on what they are hiding (detective insight)').replace('{n}',agName(k)),
            do:()=>caseConfrontSecret(k,sec,'panic')
          });
        }
        out.push({t:tr('← Back to main questions'),do:()=>caseDialogOpen(k,'main',0)});
        return out;
      }
      if(mode==='affairs'){
        const ac=ROLEPLAY_AFFAIRS_CONSPIRACIES[k]||ROLEPLAY_AFFAIRS_CONSPIRACIES.pendelton,out=[];
        const sev=c.lastSocialEvent&&c.lastSocialEvent[k];
        if(sev){
          out.push({
            t:(c.asked[k+'_sev_'+sev.type]?'✓ ':'! ')+tr(sev.q).replace('{o}',agName(sev.with)),
            do:()=>{
              c.asked[k+'_sev_'+sev.type]=1;
              const L=[['player',tr(sev.q).replace('{o}',agName(sev.with)),'unaffected'],...sev.reply.map(r=>[r[0],tr(r[1]).replace('{o}',agName(sev.with)),c.k===k?'lying':r[2]])];
              caseRunLines(k,L,'affairs',0);
            }
          });
        }
        if(peers.length){
          const p0=peers[0];
          out.push({
            t:(c.asked[k+'_pair_'+p0]?'✓ ':'')+tr('Listen in on {k} & {o} socializing here').replace('{k}',agName(k)).replace('{o}',agName(p0)),
            do:()=>{
              c.asked[k+'_pair_'+p0]=1;c.asked[p0+'_pair_'+k]=1;
              const L=[...caseGetPairScene(k,p0),['player',tr('Excuse me — I couldn\'t help overhearing the two of you.'),'unaffected']];
              caseRunLines(k,L,'affairs',0);
            }
          });
        }
        const items=[
          ['af_rom','Are any of the guests or staff having a secret affair?',ac.affair],
          ['af_stf','How do the staff treat and confide in each other below stairs?',ac.staff],
          ['af_bed','Who has been socializing or sneaking into the bedrooms?',ac.bedrooms],
          ['af_con','What conspiracies are going on over the will and the ledgers?',ac.conspiracy]
        ];
        for(const [id,q,rows] of items){
          if(!rows)continue;
          out.push({
            t:(c.asked[k+'_'+id]?'✓ ':'')+tr(q),
            do:()=>{
              c.asked[k+'_'+id]=1;
              const L=[['player',tr(q),'unaffected'],...rows.map(r=>[r[0],tr(r[1]),c.k===k&&r[2]==='unaffected'?'lying':r[2]])];
              caseRunLines(k,L,'affairs',0);
            }
          });
        }
        out.push({t:tr('← Back to main questions'),do:()=>caseDialogOpen(k,'main',0)});
        return out;
      }
      if(mode==='smalltalk_items'){
        const out=[];
        out.push({
          t:(c.asked[k+'_st_weather']&&c.asked[k+'_st_drink']?'✓ ':'')+tr('Weather, Warm Tea, Drams & "I\'d say, old chap..."'),
          do:()=>caseDialogOpen(k,'st_chat',0)
        });
        out.push({
          t:(c.asked[k+'_st_war']&&c.asked[k+'_st_news']?'✓ ':'')+tr('Memories of the Great War & 1925 News/Culture...'),
          do:()=>caseDialogOpen(k,'st_war_1925',0)
        });
        for(const cat of ROLEPLAY_ITEM_CATEGORIES){
          out.push({
            t:tr(cat.n),
            do:()=>caseDialogOpen(k,cat.id,0)
          });
        }
        out.push({t:tr('← Back to main questions'),do:()=>caseDialogOpen(k,'main',0)});
        return out;
      }
      if(mode==='st_chat'){
        const st=ROLEPLAY_SMALLTALK_TREES[k]||ROLEPLAY_SMALLTALK_TREES.pendelton,out=[];
        const topics=[
          ['st_weather','weather','Dreadful weather on the moor tonight, isn\'t it?',st.weather],
          ['st_drink','drink','Warm and comforting tea — or nothing like a stiff dram on a night like this?',st.drink],
          ['st_oldchap','old_chap','I\'d say, old chap — how are you passing the time with small bits and bobs?',st.old_chap],
          ['st_brag','brag','What is your proudest achievement or favourite boast?',st.brag]
        ];
        for(const [id,topKey,q,rows] of topics){
          out.push({
            t:(c.asked[k+'_'+id]?'✓ ':'')+tr(q),
            do:()=>{
              c.asked[k+'_'+id]=1;
              const L=[['player',tr(q),'unaffected'],...(rows||[]).map(r=>[r[0],tr(r[1]),r[2]])];
              if(peers.length&&NPC_TOPIC_REPLIES[peers[0]]){
                const p0=peers[0],rep=NPC_TOPIC_REPLIES[p0][topKey]||NPC_TOPIC_REPLIES[p0].old_chap;
                if(rep)L.push([p0,tr(rep).replace('{n}',agName(k)),'positive']);
              }
              caseRunLines(k,L,'st_chat',0);
            }
          });
        }
        out.push({
          t:(c.asked[k+'_st_act']?'✓ ':'')+tr('Have you noticed what the others have been up to around the house?'),
          do:()=>{
            c.asked[k+'_st_act']=1;
            const L=[['player',tr('Have you noticed what the others have been up to around the house?'),'unaffected']];
            const M=S.sim,tm=tr(NPC_ACT_TEMPLATES[k]||NPC_ACT_TEMPLATES.pendelton);
            const others=Object.keys(M&&M.ag||{}).filter(o=>o!==k&&!caseDead(o));
            const pick1=others[((c.chatterIdx&&c.chatterIdx[k]||0))%Math.max(1,others.length)];
            const pick2=others[((c.chatterIdx&&c.chatterIdx[k]||0)+3)%Math.max(1,others.length)];
            if(pick1)L.push([k,tm.replace('{n}',vagueWho(pick1)).replace('{act}',caseNpcActivityDesc(pick1)),'unaffected']);
            if(pick2&&pick2!==pick1)L.push([k,tm.replace('{n}',vagueWho(pick2)).replace('{act}',caseNpcActivityDesc(pick2)),'threatened']);
            if(peers.length&&NPC_TOPIC_REPLIES[peers[0]]){
              const p0=peers[0],rep=NPC_TOPIC_REPLIES[p0].activity;
              if(rep)L.push([p0,tr(rep).replace('{n}',agName(k)),'positive']);
            }
            caseRunLines(k,L,'st_chat',0);
          }
        });
        if(S.inv&&S.inv.length){
          for(const ik of S.inv.slice(0,3)){
            const it=typeof ITEMS!=='undefined'&&ITEMS[ik];if(!it)continue;
            const iName=trn(it.n||ik);
            out.push({
              t:(c.asked[k+'_item_'+ik]?'✓ ':'')+tr('Show {item} (in your pocket)').replace('{item}',iName),
              do:()=>{
                c.asked[k+'_item_'+ik]=1;
                caseRunLines(k,caseItemLines(k,ik,true),'st_chat',0);
              }
            });
          }
        }
        out.push({t:tr('← Back to Small Talk & Estate Items'),do:()=>caseDialogOpen(k,'smalltalk_items',0)});
        return out;
      }
      if(mode==='st_war_1925'){
        const st=ROLEPLAY_SMALLTALK_TREES[k]||ROLEPLAY_SMALLTALK_TREES.pendelton,out=[];
        out.push({
          t:(c.asked[k+'_st_war']?'✓ ':'')+tr('"Some nights I miss the War... This one time in the War..." — how was it for you?'),
          do:()=>{
            c.asked[k+'_st_war']=1;
            const q=tr('"Some nights I miss the War... This one time in the War..." — how was it for you?');
            const L=[['player',q,'unaffected'],...(st.war||[]).map(r=>[r[0],tr(r[1]),r[2]])];
            if(peers.length&&NPC_TOPIC_REPLIES[peers[0]]){
              const p0=peers[0],rep=NPC_TOPIC_REPLIES[p0].war;
              if(rep)L.push([p0,tr(rep).replace('{n}',agName(k)),'sad']);
            }
            caseRunLines(k,L,'st_war_1925',0);
          }
        });
        out.push({
          t:(c.asked[k+'_st_news']?'✓ ':'')+tr('What do you make of 1925 news — the Gold Standard, King Tut\'s curse & West End jazz?'),
          do:()=>{
            c.asked[k+'_st_news']=1;
            const q=tr('What do you make of 1925 news — the Gold Standard, King Tut\'s curse & West End jazz?');
            const L=[['player',q,'unaffected'],...(st.news1920s||[]).map(r=>[r[0],tr(r[1]),r[2]])];
            if(peers.length&&NPC_TOPIC_REPLIES[peers[0]]){
              const p0=peers[0],rep=NPC_TOPIC_REPLIES[p0].news1920s;
              if(rep)L.push([p0,tr(rep).replace('{n}',agName(k)),'positive']);
            }
            caseRunLines(k,L,'st_war_1925',0);
          }
        });
        out.push({t:tr('← Back to Small Talk & Estate Items'),do:()=>caseDialogOpen(k,'smalltalk_items',0)});
        return out;
      }
      const itemCat=ROLEPLAY_ITEM_CATEGORIES.find(cat=>cat.id===mode);
      if(itemCat){
        const perPage=5,start=page*perPage,slice=itemCat.items.slice(start,start+perPage),out=[];
        for(const ik of slice){
          const it=typeof ITEMS!=='undefined'&&ITEMS[ik];
          const iName=trn(it&&it.n||ik);
          const done=c.asked&&c.asked[k+'_item_'+ik];
          const carried=S.inv&&S.inv.includes(ik);
          out.push({
            t:(done?'✓ ':'')+(carried?'★ ':'')+tr('Ask about the {item}').replace('{item}',iName),
            do:()=>{
              c.asked[k+'_item_'+ik]=1;
              caseRunLines(k,caseItemLines(k,ik,carried),mode,page);
            }
          });
        }
        if(start+perPage<itemCat.items.length)out.push({t:tr('More items in this category →'),do:()=>caseDialogOpen(k,mode,page+1)});
        if(page>0)out.push({t:tr('← Earlier items...'),do:()=>caseDialogOpen(k,mode,page-1)});
        out.push({t:tr('← Back to Small Talk & Estate Items'),do:()=>caseDialogOpen(k,'smalltalk_items',0)});
        return out;
      }
      if(mode==='ask'){
        const perPage=5,start=page*perPage,slice=askList.slice(start,start+perPage),out=[];
        for(const o of slice){
          const asked=c.asked&&c.asked[k+'_'+o];
          const isDeadKnown=(o===c.v&&c.found&&c.found.body)||(typeof caseKills==='function'&&caseKills().some(m=>m.k===o&&m.found));
          const isPresumed=!isDeadKnown&&c.presumedDead&&c.presumedDead[o];
          const tag=isDeadKnown?' ('+tr('Deceased')+')':isPresumed?' ('+tr('Presumed Dead')+')':(c.mentioned&&c.mentioned[o])?' ('+tr('Mentioned')+')':allMet&&c.met&&c.met[o]?' ('+tr('Met')+')':'';
          out.push({t:(asked?'✓ ':'')+tr('Ask about {n}').replace('{n}',agName(o))+tag,do:()=>caseAskAbout(k,o,page)});
        }
        if(start+perPage<askList.length)out.push({t:tr('More names →'),do:()=>caseDialogOpen(k,'ask',page+1)});
        if(page>0)out.push({t:tr('← Earlier names...'),do:()=>caseDialogOpen(k,'ask',page-1)});
        out.push({t:tr('← Back to main questions'),do:()=>caseDialogOpen(k,'main',0)});
        return out;
      }
      const out=[];
      // 0. If this NPC is currently standing in an out-of-norm or forbidden room, let the detective immediately question why they are here!
      const curRoomSt=npcRoomStatus(k,S.scene);
      if(curRoomSt==='out_of_norm'||curRoomSt==='forbidden'){
        const rName=tr(GAME.case.sn[S.scene]||S.scene);
        out.push({
          t:(c.asked[k+'_oon_'+S.scene]?'✓ ':'⚠ ')+tr('What are you doing in the {s}, {n}?').replace('{s}',rName).replace('{n}',agName(k)),
          do:()=>{
            c.asked[k+'_oon_'+S.scene]=1;
            caseRunLines(k,caseOutOfNormLines(k,S.scene,null),'main',0);
          }
        });
      }
      // 1. Live NPC-to-NPC interaction when another character is in the same room!
      if(peers.length){
        const p0=peers[0];
        out.push({
          t:(c.asked[k+'_pair_'+p0]?'✓ ':'👁 ')+tr('Listen in on {k} & {o}...').replace('{k}',agName(k)).replace('{o}',agName(p0)),
          do:()=>{
            c.asked[k+'_pair_'+p0]=1;c.asked[p0+'_pair_'+k]=1;
            c.shuttle=c.shuttle||{};
            const pk=casePairKey(k,p0);
            if(!c.shuttle['eavesdrop_'+pk]){
              c.shuttle['eavesdrop_'+pk]=1;
              if(ROLEPLAY_SHUTTLE_DATA[k]&&ROLEPLAY_SHUTTLE_DATA[k].partner===p0){
                c.shuttle[ROLEPLAY_SHUTTLE_DATA[k].koId]=1;
                c.shuttle[ROLEPLAY_SHUTTLE_DATA[p0].koId]=1;
              }
              caseLog('eavesdrop_'+pk,k,tr('Overheard {a} & {b} whispering together.').replace('{a}',agName(k)).replace('{b}',agName(p0)));
              if(typeof toast==='function')toast('👁 '+tr('Overheard Testimony Logged in Notebook'));
            }
            S.peephole={a:k,b:p0};
            const L=[...caseGetPairScene(k,p0),['player',tr('Excuse me — I couldn\'t help overhearing the two of you.'),'unaffected']];
            caseRunLines(k,L,'main',0);
          }
        });
      }
      // 2. Alibi, Whereabouts & Cross-Examination branch
      const alDone=c.heard[k]&&c.asked[k+'_press']&&c.asked[k+'_obs'];
      out.push({
        t:(alDone?'✓ ':c.heard[k]?'• ':'')+tr('Whereabouts, Alibi & Cross-Examination...'),
        do:()=>caseDialogOpen(k,'alibi',0)
      });
      // 3. Personal Backstory & Class Dynamics branch
      const bsDone=c.asked[k+'_bs_who']&&c.asked[k+'_bs_ali']&&c.asked[k+'_bs_cls'];
      out.push({
        t:(bsDone?'✓ ':'')+tr('Personal Backstory & Life at Ashworth...'),
        do:()=>caseDialogOpen(k,'backstory',0)
      });
      // 4. Bedroom Doors, Secret Affairs & Staff Confidences branch
      const afDone=c.asked[k+'_af_rom']&&c.asked[k+'_af_stf']&&c.asked[k+'_af_bed'];
      out.push({
        t:(afDone?'✓ ':'')+tr('Bedroom Doors, Secret Affairs & Staff Whispers...'),
        do:()=>caseDialogOpen(k,'affairs',0)
      });
      // 5. Small Talk, Great War Stories, 1925 News & 60 Estate Items branch
      const stDone=c.asked[k+'_st_weather']&&c.asked[k+'_st_war']&&c.asked[k+'_st_news'];
      out.push({
        t:(stDone?'✓ ':'')+tr('Small Talk, War Stories, 1925 News & Estate Items...'),
        do:()=>caseDialogOpen(k,'smalltalk_items',0)
      });
      // 6. Rising Body Count & Detective Stress branch (includes Confront Secret inside too!)
      const kills=caseBodyCountKnown(),stg=Math.min(3,kills);
      const pnDone=c.asked[k+'_panic_'+stg]&&c.asked[k+'_det_stress'];
      out.push({
        t:(pnDone?'✓ ':sec?'! ':'')+tr(kills>=2?'Serial Murders, Panic & Detective Pressure...':'The Murder, Nerves & Detective Pressure...'),
        do:()=>caseDialogOpen(k,'panic',0)
      });
      // 7. Ask about specific household members (156 bespoke pair opinions)
      out.push({
        t:tr('Ask about another person ({c} in household)...').replace('{c}',String(askList.length)),
        do:()=>caseDialogOpen(k,'ask',0)
      });
      // 8. Butler option or Confront Secret on main if slot 7 is free (<=8 options total including Leave)
      if(k==='pendelton'&&out.length<7){
        const gLabel=c.gather&&c.gather.active
          ?tr('Move or dismiss the guest gathering ({s})...').replace('{s}',tr(GAME.case.sn[c.gather.scene]||c.gather.scene))
          :tr('Ask Mr. Pendelton to gather all guests in a social room...');
        out.push({t:gLabel,do:()=>caseDialogOpen(k,'gather',0)});
      }else if(sec&&out.length<7){
        out.push({
          t:tr(sec.byClue?'Press {n} about what you discovered':'Question {n} closely (keen eye / reads people)').replace('{n}',agName(k)),
          do:()=>caseConfrontSecret(k,sec,'main')
        });
      }
      if(out.length>=8)out.length=7;
      out.push({t:tr('That will be all for now.'),do:()=>caseEndTalk(k)});
      return out;
    }
  };
}

function caseTalk(k){const c=S.case;if(!c||!c.al[k])return false;
  if(typeof clearNpcBubbles==='function')clearNpcBubbles();
  c.met=c.met||{};c.mentioned=c.mentioned||{};c.asked=c.asked||{};
  c.met[k]=1;
  S.talkTo=k;
  const M=S.sim,a=M&&M.ag&&M.ag[k];
  if(a){
    a.moving=false;a.dir='side';
    if(Math.abs(S.p.x-a.x)>4)a.face=Math.sign(S.p.x-a.x);
    if(!a.gather&&a.st&&a.st.route)a.st=null;
  }
  if(typeof detRefused==='function'&&detRefused(k)){S.talkTo=null;return true}
  caseDialogOpen(k,'main',0);
  return true}
const caseTalkFn=k=>S.case&&S.case.al[k]?()=>caseTalk(k):undefined;

// ---------- body & clues (extra hotspots in the player's scene) ----------
const NPC_PLANT_TARGETS={
  alistair:{s:'master',x:185,y:385,prop:'Wardrobe',hn:'Master Suite Wardrobe'},
  beatrice:{s:'master',x:185,y:385,prop:'Wardrobe',hn:'Master Suite Wardrobe'},
  evelyn:{s:'guest1',x:875,y:435,prop:'Wardrobe',hn:'Blue Bedroom Wardrobe'},
  clara:{s:'guest2',x:190,y:385,prop:'Wardrobe',hn:'Green Bedroom Wardrobe'},
  henry:{s:'guest2',x:190,y:385,prop:'Wardrobe',hn:'Green Bedroom Wardrobe'},
  algernon:{s:'nursery',x:930,y:420,prop:'Wardrobe',hn:'Nursery Wardrobe'},
  sterling:{s:'trophy',x:252,y:368,prop:'Wardrobe',hn:'Trophy Room Press'},
  mercer:{s:'study',x:734,y:376,prop:'Wardrobe',hn:'Study Filing Wardrobe'},
  pendelton:{s:'servants',x:320,y:396,prop:'Sideboard',hn:'Servants\' Sideboard'},
  elisabeth:{s:'sewing',x:720,y:432,prop:"Servant's cot & pillow",hn:'Sewing Room Cot'},
  higgins:{s:'kitchen',x:690,y:395,prop:'Herb and preserve shelf',hn:'Kitchen Preserve Shelf'},
  thomas:{s:'jetty',x:818,y:395,prop:'Boathouse gear',hn:'Boathouse Gear Chest'},
  finch:{s:'stable',x:370,y:385,prop:'Stable crates',hn:'Stable Yard Crates'}
};

// Moved / Concealed Bodies:
const BODY_CONCEAL_SPOTS=[
  {s:'crypt',x:520,y:385,hn:'Stone Sarcophagus Vault'},
  {s:'cellar',x:280,y:395,hn:'Dark Wine Bin Alcove'},
  {s:'jetty',x:818,y:395,hn:'Boathouse Tarpaulin Corner'}
];

// Pre-Arrest Finale Countermeasures:
// Before making the final accusation, the detective can disarm the vault firearms,
// disable the escape motorcar/rowboat, or deputize Brigadier Sterling / George Finch.
const ARREST_COUNTERMEASURES=[
  {
    id:'prep_disarm_guns',
    s:'vault',x:480,y:428,
    n:'Countermeasure: Swap Live Cartridges for Blanks',
    log:'Replaced live cartridges in the vault firearms with blank rounds.',
    lines:[
      ['player','I will swap the live revolver cartridges in the gun cabinet for blank rounds.','unaffected'],
      ['player','If the cornered killer reaches for a firearm during the arrest, the trigger will click on a blank!','positive']
    ]
  },
  {
    id:'prep_disable_car',
    s:'stable',x:690,y:395,
    n:'Countermeasure: Pull Daimler Rotor Arm (Disable Escape)',
    log:'Removed the distributor rotor arm from the Daimler motorcar in the stable yard.',
    lines:[
      ['player','I have slipped the distributor rotor arm out of the Daimler motorcar engine.','unaffected'],
      ['player','No one is bolting through the estate gates in that motorcar tonight.','positive']
    ]
  },
  {
    id:'prep_padlock_boat',
    s:'jetty',x:790,y:410,
    n:'Countermeasure: Chain & Padlock the Lake Rowboat',
    log:'Chained the boathouse skiff to the jetty piling and hid the oars.',
    lines:[
      ['player','I have chained the rowboat fast to the jetty piling and hidden the oars.','unaffected'],
      ['player','If the murderer tries to flee across Blackwood Mere, they will find themselves stranded.','positive']
    ]
  }
];

function caseLog(id,who,text){const c=S.case;if(c.found[id])return;c.found[id]=S.sim?S.sim.clock:1;if(id!=='body'&&typeof pcPlay==='function')pcPlay('player','notebook');if(S.sim)wlog(who,S.scene,'clue',text,true)}
function caseClues(sc){const c=S.case,C=GAME.case,out=[];if(!c)return out;
  for(const[who,id]of[[c.k,c.m],...Object.entries(c.her)]){const m=caseMo(id);if(m&&m.s===sc)out.push({t:'m',o:m,who})}
  const w=caseMe(c.w);if(w&&w.s===sc&&!c.found['take_'+w.id])out.push({t:'w',o:w,who:''});
  return out}
function casePropMatch(sc,o){
  const s=SCENES[sc];if(!s||!s.hs||!o)return null;
  if(o.prop){
    const q=String(o.prop).toLowerCase();
    const byName=s.hs.find(h=>h.box&&h.box.on&&h.n&&h.n.toLowerCase()===q);
    if(byName)return byName;
  }
  return null;
}
function casePropClues(sc,h){
  if(!h||!S.case)return[];
  const out=[];
  for(const q of caseClues(sc)){
    const o=q.o;
    if(S.case.found[o.id])continue;
    if(casePropMatch(sc,o)===h){
      const mItem=q.t==='m'?MOTIVE_ITEM_MAP[o.who||q.who||o.id]:o.item;
      out.push({t:q.t,o,who:q.who,id:o.id,hn:o.hn||(q.t==='w'?o.n:'Clue'),look:o.look,item:mItem});
    }
  }
  return out;
}
function caseSeeClue(cl){
  if(!cl||!S.case)return;
  const o=cl.o||cl;
  me(o.look||'Hmm.');
  caseLog(o.id,cl.who||'',o.look||'');
  if(cl.t==='w'&&o.item&&typeof ITEMS!=='undefined'&&ITEMS[o.item]){
    add(o.item);S.case.found['take_'+o.id]=1;
  }else if(cl.item&&typeof ITEMS!=='undefined'&&ITEMS[cl.item]&&S.inv&&S.inv.length<7){
    add(cl.item);
  }
}
function caseHs(){const c=S.case;if(!c)return[];const s=SCN(),out=[],sc=(x,y)=>is2D(s)?scaleAt(s,x,y):s.psc||1;
  const body=(who,bx,by,kill)=>{const y=by??s.fy,k=sc(bx,y);
    out.push({n:agName(who),r:[bx-70*k,y-34*k,140*k,40*k],wx:bx+(S.p.x<bx?-1:1)*80*k,wy:y,
      look:()=>{if(typeof pcPlay==='function')pcPlay('player','kneel');if(kill)caseSee(kill);else{says([['player','It is {victim}.'],['player',CASE_CAUSE[(caseMe(c.w)||{}).c]||'Dead.'],
        ...(typeof detFx==='function'&&detFx('medic')?[['player','The wound would fit the {means}.']]:[])]);caseLog('body',c.v,tr('{victim} found dead in the {room}.'))}},
      take:()=>me("I shouldn't move the body."),talk:()=>me('Nobody will answer that question now.')})};
  if(c.s===S.scene)body(c.v,c.x,c.y,null);
  for(const o of caseKills())if(o.s===S.scene)body(o.k,o.x,o.y,o);
  for(const q of caseClues(S.scene)){const o=q.o;
    if(casePropMatch(S.scene,o))continue;
    const y=o.y??s.fy,k=sc(o.x,y),fn=()=>{me(o.look||'Hmm.');caseLog(o.id,q.who,o.look||'')};
    const mItem=q.t==='m'?MOTIVE_ITEM_MAP[o.who||q.who||o.id]:null;
    out.push({n:o.hn||(q.t==='w'?o.n:'Something'),r:[o.x-28*k,y-40*k,56*k,44*k],wy:y,look:fn,use:fn,
      take:q.t==='w'?()=>{fn();if(o.item&&typeof ITEMS!=='undefined'&&ITEMS[o.item]){add(o.item);c.found['take_'+o.id]=1}}
        :mItem&&typeof ITEMS!=='undefined'&&ITEMS[mItem]?()=>{fn();if(S.inv&&S.inv.length<7)add(mItem)}:fn})}
  // Missing Weapon Cabinet / Rack Inspection:
  // Inspecting the weapon rack in the murder weapon's origin room reveals an empty slot if the weapon was taken!
  const wActive=caseMe(c.w);
  if(wActive&&wActive.s===S.scene&&!c.found['missing_rack_'+wActive.id]){
    const y=(wActive.y??s.fy),k=sc(wActive.x,y);
    out.push({
      n:tr('Weapon Display Spot ({w})').replace('{w}',tr(wActive.n)),
      r:[wActive.x-44*k,y-64*k,88*k,24*k],
      wy:y,
      look:()=>{
        c.found['missing_rack_'+wActive.id]=1;
        caseLog('missing_rack_'+wActive.id,'player',tr('The {w} has been taken from its usual spot in the {s}.').replace('{w}',tr(wActive.n)).replace('{s}',tr(GAME.case.sn[S.scene]||S.scene)));
        says([
          ['player',tr('Look at the dust outline here — the {w} is missing from its usual place!').replace('{w}',tr(wActive.n)),'unaffected'],
          ['player',tr('Whoever committed the murder took the {w} from this room.').replace('{w}',tr(wActive.n)),'threatened']
        ]);
      }
    });
  }
  // Planted Evidence / Frame-Up Inspection:
  // When the killer plants the murder weapon in an innocent suspect's quarters after a secondary murder,
  // inspecting that spot uncovers the planted weapon and logs the frame-up!
  if(c.planted&&c.planted.done&&c.planted.s===S.scene&&!c.found['planted_frame_'+c.planted.target]){
    const pt=c.planted,y=(pt.y??s.fy),k=sc(pt.x,y),wName=tr(wActive&&wActive.n||'murder weapon');
    const inspectPlant=()=>{
      c.found['planted_frame_'+pt.target]=1;
      if(wActive){
        c.found[wActive.id]=S.sim?S.sim.clock:1;
        if(wActive.item&&typeof ITEMS!=='undefined'&&ITEMS[wActive.item]){
          add(wActive.item);c.found['take_'+wActive.id]=1;
        }
      }
      caseLog('planted_frame_'+pt.target,pt.target,tr('Found the {w} suspiciously hidden inside {n}\'s {p}.').replace('{w}',wName).replace('{n}',agName(pt.target)).replace('{p}',tr(pt.hn)));
      if(typeof toast==='function')toast('⚠ '+tr('Suspicious Evidence Found in {n}\'s Quarters!').replace('{n}',agName(pt.target)));
      says([
        ['player',tr('Wait — the {w} has been stuffed inside {n}\'s {p}!').replace('{w}',wName).replace('{n}',agName(pt.target)).replace('{p}',tr(pt.hn)),'unaffected'],
        ['player',tr('Either {n} hid it here recklessly, or the real killer planted it to frame them!').replace('{n}',agName(pt.target)),'threatened']
      ]);
    };
    out.push({
      n:tr('Suspicious Bundle ({p})').replace('{p}',tr(pt.hn)),
      r:[pt.x-34*k,y-48*k,68*k,44*k],
      wy:y,
      look:inspectPlant,
      use:inspectPlant,
      take:inspectPlant
    });
  }
  // Drag-Mark Trail & Concealed Body Inspection:
  for(const o of caseKills()){
    if(o.moved&&o.origS===S.scene){
      const y=(o.origY??s.fy),k=sc(o.origX,y),vName=agName(o.k),destName=tr(GAME.case.sn[o.s]||o.s);
      const inspectDrag=()=>{
        c.found['drag_trail_'+o.k]=1;
        c.shuttle=c.shuttle||{};
        c.shuttle['drag_trail_'+o.k]=1;
        if(typeof pcPlay==='function')pcPlay('player','kneel');
        caseLog('drag_trail_'+o.k,o.mover||c.k,tr('{n}\'s body vanished from the {s}; heavy drag marks lead toward the {d}.').replace('{n}',vName).replace('{s}',tr(GAME.case.sn[o.origS]||o.origS)).replace('{d}',destName));
        if(typeof toast==='function')toast('🩸 '+tr('Vanished Corpse & Drag Trail Logged!'));
        says([
          ['player',tr('Good Lord — {n}\'s body has vanished from the floor!').replace('{n}',vName),'frightened'],
          ['player',tr('Someone hauled the corpse away while my back was turned — heavy drag marks lead toward the {d}!').replace('{d}',destName),'threatened']
        ]);
      };
      out.push({
        n:'🩸 '+tr('Crimson Drag Marks ({n} Vanished)').replace('{n}',vName),
        r:[o.origX-58*k,y-26*k,116*k,32*k],
        wy:y,
        look:inspectDrag,
        use:inspectDrag
      });
    }
    if(o.moved&&o.s===S.scene&&!c.found['concealed_body_'+o.k]){
      const y=(o.y??s.fy),k=sc(o.x,y),vName=agName(o.k),moverName=agName(o.mover||c.k);
      const inspectConcealed=()=>{
        c.found['concealed_body_'+o.k]=1;
        c.shuttle=c.shuttle||{};
        c.shuttle['concealed_body_'+o.k]=1;
        if(typeof pcPlay==='function')pcPlay('player','kneel');
        caseLog('concealed_body_'+o.k,o.mover||c.k,tr('Discovered {n}\'s concealed corpse hidden in the {p} by {m}.').replace('{n}',vName).replace('{p}',tr(o.hideHn||'vault')).replace('{m}',moverName));
        if(typeof toast==='function')toast('🔦 '+tr('Concealed Body Discovered in {p}!').replace('{p}',tr(o.hideHn||'Vault')));
        says([
          ['player',tr('Here is {n}\'s body — stuffed out of sight inside the {p}!').replace('{n}',vName).replace('{p}',tr(o.hideHn||'vault')),'frightened'],
          ['player',tr('Look at the cuff fibres on the shroud — {m} helped drag the corpse down here!').replace('{m}',moverName),'threatened']
        ]);
      };
      out.push({
        n:'🔦 '+tr('Concealed Body of {n} ({p})').replace('{n}',vName).replace('{p}',tr(o.hideHn||'Hidden')),
        r:[o.x-64*k,y-42*k,128*k,44*k],
        wy:y,
        look:inspectConcealed,
        use:inspectConcealed
      });
    }
  }
  // Pre-Arrest Finale Countermeasures:
  if(c.found&&c.found.body){
    for(const cm of ARREST_COUNTERMEASURES){
      if(cm.s===S.scene&&!c.found[cm.id]){
        const y=(cm.y??s.fy),k=sc(cm.x,y);
        const doPrep=()=>{
          c.found[cm.id]=1;
          c.shuttle=c.shuttle||{};
          c.shuttle[cm.id]=1;
          if(typeof pcPlay==='function'){
            const pk=S.p&&S.p.c||'@nora';
            const hasDisarm=typeof CHARS!=='undefined'&&CHARS[pk]&&CHARS[pk].anim&&CHARS[pk].anim.st&&CHARS[pk].anim.st.disarm_hazard;
            pcPlay('player',hasDisarm?'disarm_hazard':'pickup_high');
          }
          caseLog(cm.id,'player',tr(cm.log));
          if(typeof toast==='function')toast('🛡 '+tr('Pre-Arrest Countermeasure Prepared!'));
          says(cm.lines.map(r=>[r[0],tr(r[1]),r[2]]));
        };
        out.push({
          n:'🛡 '+tr(cm.n),
          r:[cm.x-42*k,y-58*k,84*k,36*k],
          wy:y,
          look:doPrep,
          use:doPrep
        });
      }
    }
  }
  return out}
function caseDraw(sc){const c=S.case;if(!c)return;const s=SCENES[sc],z=(x,y)=>is2D(s)?scaleAt(s,x,y):s.psc||1;
  const body=(who,bx,by,kill)=>{const y=by??s.fy,k=z(bx,y),col=(SPK[who]||{}).c||'#888',C=typeof CHARS!=='undefined'&&CHARS[who],
    cause=kill&&kill.cause||(caseMe(c.w)||{}).c||'stab',
    dieKey=CAUSE_DEATH_ANIM[cause]||'dead',
    sts=C&&C.anim&&C.anim.st||{},
    stDie=sts[dieKey]||sts.dead,
    ADie=stDie&&typeof PCIMG!=='undefined'&&PCIMG[stDie.a],
    stIdle=sts.idle,AIdle=stIdle&&typeof PCIMG!=='undefined'&&PCIMG[stIdle.a];
    ctx.save();ctx.translate(bx,y);ctx.scale(k,k);
    ctx.fillStyle='rgba(80,0,8,.55)';ctx.beginPath();ctx.ellipse(-6,0,74,11,0,0,7);ctx.fill();
    if(ADie&&ADie.ready){
      const im=ADie.img,cw=stDie.cw||276,ch=stDie.ch||236,hh=(C.h||160),k2=hh/ch,
        rows=Math.max(1,Math.ceil((stDie.n||15)/(stDie.cols||stDie.n||15))),
        srY=im.naturalHeight?im.naturalHeight/(rows*ch):1,
        cols=rows===1&&im.naturalWidth&&cw&&srY?Math.max(1,Math.round(im.naturalWidth/(cw*srY))):(stDie.cols||stDie.n||15),
        N=rows===1?cols:(stDie.n||15),
        srX=im.naturalWidth?im.naturalWidth/(cols*cw):1,
        fr=kill&&kill.tAnim?Math.min(N-1,Math.floor(Math.max(0,T-kill.tAnim)*(stDie.fps||10)/60)):N-1;
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.scale(k2,k2);
      ctx.drawImage(im,(fr%cols)*cw*srX,Math.floor(fr/cols)*ch*srY,cw*srX,ch*srY,-(stDie.ax??cw/2),-(stDie.ay??ch),cw,ch);
      ctx.restore();
    }else if(AIdle&&AIdle.ready){const im=AIdle.img,cw=stIdle.cw||138,ch=stIdle.ch||236,hh=(C.h||160),k2=hh/ch,
      rows=Math.max(1,Math.ceil((stIdle.n||12)/(stIdle.cols||stIdle.n||12))),
      srY=im.naturalHeight?im.naturalHeight/(rows*ch):1,
      cols=rows===1&&im.naturalWidth&&cw&&srY?Math.max(1,Math.round(im.naturalWidth/(cw*srY))):(stIdle.cols||stIdle.n||12),
      srX=im.naturalWidth?im.naturalWidth/(cols*cw):1;
      ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.translate(-hh*.45,-12);ctx.rotate(Math.PI/2);ctx.scale(k2,k2);
      ctx.drawImage(im,0,0,cw*srX,ch*srY,-(stIdle.ax??cw/2),-(stIdle.ay??ch),cw,ch);ctx.restore()}
    else{ctx.fillStyle='#16131c';ctx.beginPath();ctx.roundRect(-58,-20,104,20,8);ctx.fill();ctx.fillStyle=col;ctx.fillRect(-30,-20,12,20);
      ctx.fillStyle='#c9a184';ctx.beginPath();ctx.ellipse(56,-11,12,10,0,0,7);ctx.fill()}
    ctx.restore()};
  if(c.s===sc)body(c.v,c.x,c.y,null);
  for(const o of caseKills()){
    if(o.s===sc)body(o.k,o.x,o.y,o);
    if(o.moved&&o.origS===sc){
      const y=o.origY??s.fy,k=z(o.origX,y);
      ctx.save();ctx.translate(o.origX,y);ctx.scale(k,k);
      ctx.fillStyle='rgba(95,6,14,.42)';
      ctx.beginPath();ctx.ellipse(0,-2,46,8,0,0,7);ctx.fill();
      ctx.strokeStyle='rgba(110,8,16,.38)';ctx.lineWidth=4;
      ctx.beginPath();ctx.moveTo(-36,-2);ctx.lineTo(58,4);ctx.moveTo(-28,3);ctx.lineTo(64,8);ctx.stroke();
      ctx.restore();
    }
  }
  // With a detective profile, only a keen eye spots the glint from across the room.
  const near=S.det&&!detFx('eye');
  for(const q of caseClues(sc)){if(c.found[q.o.id]||near&&(sc!==S.scene||Math.abs(S.p.x-q.o.x)>200))continue;const o=q.o,y=o.y??s.fy,k=z(o.x,y),a=.25+.25*Math.sin(T*.08+o.x);
    ctx.save();ctx.translate(o.x,y-14*k);ctx.globalAlpha=a;ctx.fillStyle='#fff6d0';ctx.beginPath();
    for(let i=0;i<8;i++){const r=i%2?2*k:7*k,an=i*Math.PI/4;ctx.lineTo(Math.cos(an)*r,Math.sin(an)*r)}ctx.closePath();ctx.fill();ctx.restore()}}

// ---------- NPC World Behavior, Container Search, Hiding/Sneaking, Social Rendezvous & Murderer Lifecycle ----------
const NPC_HOME_ROOM={
  alistair:{s:'master',x:625,y:390},
  beatrice:{s:'master',x:330,y:390},
  evelyn:{s:'guest1',x:590,y:398},
  clara:{s:'guest2',x:560,y:385},
  henry:{s:'guest2',x:360,y:385},
  algernon:{s:'nursery',x:550,y:385},
  sterling:{s:'parlor',x:650,y:440},
  mercer:{s:'study',x:570,y:422},
  pendelton:{s:'servants',x:330,y:396},
  elisabeth:{s:'sewing',x:250,y:432},
  higgins:{s:'kitchen',x:545,y:445},
  thomas:{s:'jetty',x:790,y:410},
  finch:{s:'stable',x:690,y:395}
};

const WEAPON_ATTACK_ANIM={
  dagger:'attack_dagger',
  shears:'attack_dagger',
  revolver:'attack_pistol',
  rifle:'attack_rifle',
  axe:'attack_axe',
  shovel:'attack_shovel',
  candelabra:'attack_candelabra',
  cue:'attack_candelabra',
  nightshade:'attack_poison',
  poison_bottle:'attack_poison',
  gasoline_can:'attack_fire',
  garrote_cord:'attack_strangle'
};

const CAUSE_DEATH_ANIM={
  blunt:'die_blunt',
  drown:'die_drown',
  poison:'die_poison',
  burn:'die_burn',
  stab:'dead',
  shot:'dead',
  strangle:'dead'
};

// Furniture activity spots & container/prop search spots per room
const NPC_SCENE_SPOTS={
  foyer:[
    {x:640,y:395,face:1,anim:'stand_drink',desc:'warming their hands with a glass in the foyer'},
    {x:480,y:365,face:1,dir:'up',anim:'idle_back',desc:'gazing up at the grand staircase landing in the foyer'},
    {x:300,y:405,face:-1,anim:'pickup_high',prop:'coat and umbrella stand',desc:'searching the coat and umbrella stand in the foyer'}
  ],
  foyer_ext:[
    {x:575,y:420,face:1,anim:'pickup_high',prop:'billiard cue & cane rack',desc:'inspecting the cue and cane rack in the social hall'},
    {x:175,y:420,face:-1,anim:'sit_read',desc:'leafing through notes by the console lamp'},
    {x:360,y:418,face:1,anim:'sit_side',desc:'resting quietly on the hall bench'}
  ],
  drawing:[
    {x:510,y:410,face:1,anim:'sit_drink',desc:'sipping a drink on the Chesterfield sofa in the drawing room'},
    {x:545,y:412,face:1,anim:'sit_front',desc:'sitting thoughtfully on the Chesterfield sofa in the drawing room'},
    {x:820,y:415,face:1,anim:'stand_drink',desc:'nursing a glass by the drawing-room fireplace'},
    {x:385,y:410,face:1,anim:'sit_read',desc:'reading quietly in the drawing-room wing chair'},
    {x:385,y:410,face:1,anim:'sit_side',desc:'resting in the drawing-room wing chair'},
    {x:500,y:430,face:-1,anim:'dance_1920s',who:['evelyn','henry','clara'],desc:'practising Charleston steps by the drawing-room rug'}
  ],
  dining:[
    {x:260,y:395,face:-1,anim:'stand_drink',desc:'pouring a dram from the tantalus decanters in the dining room'},
    {x:480,y:425,face:1,anim:'sit_eat',desc:'picking at the cold supper at the banquet table'},
    {x:440,y:422,face:1,anim:'sit_back',desc:'sitting at the mahogany banquet table'},
    {x:600,y:385,face:1,anim:'pickup_high',prop:'china cabinet',desc:'searching the china cabinet in the dining room'}
  ],
  library:[
    {x:570,y:395,face:1,anim:'sit_read',desc:'reading intently in the library armchair'},
    {x:570,y:395,face:-1,anim:'sit_side',desc:'sitting deep in thought in the library armchair'},
    {x:300,y:395,face:-1,anim:'pickup_high',prop:'library bookshelves',desc:'searching the high bookshelves in the library'},
    {x:830,y:415,face:1,anim:'stand_drink',desc:'drinking quietly by the library hearth'}
  ],
  parlor:[
    {x:650,y:445,face:-1,anim:'sit_drink',desc:'sitting over cards and tea in the morning parlor'},
    {x:615,y:442,face:1,anim:'sit_front',desc:'sitting at the card table in the morning parlor'},
    {x:170,y:435,face:-1,anim:'stand_drink',desc:'pouring warm tea from the parlor trolley'},
    {x:900,y:425,face:1,anim:'smoke',who:['sterling','henry','alistair','mercer'],desc:'smoking by the parlor mantelpiece'},
    {x:790,y:405,face:1,anim:'pickup_high',prop:'parlor cabinet',desc:'rummaging in the morning parlor cabinet'}
  ],
  billiard:[
    {x:480,y:405,face:1,anim:'play_pool',who:['henry','sterling','alistair','mercer','clara'],desc:'lining up a billiard shot under the green lamps'},
    {x:275,y:392,face:-1,anim:'smoke',who:['sterling','henry','alistair','mercer','finch'],desc:'smoking a cheroot by the billiard-room hearth'},
    {x:300,y:405,face:1,anim:'stand_drink',desc:'nursing a whisky in the billiard room'},
    {x:610,y:375,face:1,anim:'pickup_high',prop:'cigar humidor & cue rack',desc:'searching the cigar humidor and cue rack'}
  ],
  kitchen:[
    {x:545,y:445,face:1,anim:'sit_eat',desc:'sampling warm broth at the kitchen table'},
    {x:810,y:440,face:1,anim:'stand_drink',desc:'drinking hot comforting tea by the kitchen coal range'},
    {x:690,y:395,face:1,anim:'pickup_high',prop:'kitchen herb and preserve shelf',desc:'searching the herb and preserve shelves in the kitchen'}
  ],
  scullery:[
    {x:650,y:395,face:1,anim:'pickup_high',prop:'scullery pantry shelves',desc:'searching the scullery pantry shelves'},
    {x:810,y:395,face:1,anim:'pickup_high',prop:'glazed pantry cabinet',desc:'rummaging in the glazed scullery cabinet'}
  ],
  servants:[
    {x:480,y:415,face:1,anim:'sit_drink',desc:'having a comforting cup of tea in the servants\' hall'},
    {x:830,y:405,face:1,anim:'stand_drink',desc:'warming up by the servants\' hall brick fireplace'},
    {x:330,y:398,face:-1,anim:'ring_bell',who:['pendelton'],desc:'checking the house call-bell board'},
    {x:320,y:398,face:-1,anim:'pickup_high',prop:'servants\' sideboard',desc:'searching the servants\' hall sideboard'}
  ],
  cellar:[
    {x:280,y:395,face:-1,anim:'pickup_high',prop:'cellar wine bins',desc:'searching the vintage wine bins in the cellar'},
    {x:745,y:395,face:1,anim:'stand_drink',desc:'sampling a glass at the cellar tasting table'}
  ],
  boiler:[
    {x:395,y:395,face:-1,anim:'pickup_high',prop:'boiler furnace & gauges',desc:'checking the boiler furnace and steam gauges'},
    {x:220,y:385,face:-1,anim:'pickup_high',prop:'boiler workbench',desc:'searching the boiler-room workbench'}
  ],
  vault:[
    {x:480,y:428,face:1,anim:'pickup_high',prop:'locked gun cabinet',desc:'examining the locked gun cabinet in the vault'},
    {x:830,y:425,face:1,anim:'pickup_high',prop:'oak lockboxes',desc:'rummaging through the oak lockboxes in the vault'}
  ],
  crypt:[
    {x:520,y:385,face:1,anim:'pickup_high',prop:'stone sarcophagus',desc:'examining the stone sarcophagus in the crypt'}
  ],
  landing:[
    {x:665,y:395,face:1,anim:'pickup_high',prop:'glass curio cabinet',desc:'searching the glass curio cabinet on the landing'},
    {x:790,y:405,face:1,anim:'pickup_high',prop:'tall oak wardrobe',desc:'searching the tall oak wardrobe on the landing'}
  ],
  eastcorr:[
    {x:250,y:375,face:-1,anim:'pickup_high',prop:'telephone console table',desc:'checking the bakelite telephone table in the east corridor'},
    {x:890,y:375,face:1,anim:'pickup_high',prop:'east-corridor cabinet',desc:'searching the tall cabinet in the east corridor'}
  ],
  westcorr2:[
    {x:578,y:378,face:1,anim:'pickup_high',prop:'corridor linen press',desc:'rummaging through the corridor linen press'}
  ],
  master:[
    {x:625,y:385,face:1,anim:'sit_read',desc:'going through papers at the master suite correspondence desk'},
    {x:185,y:385,face:-1,anim:'pickup_high',prop:'master wardrobe',desc:'searching the master suite wardrobe'},
    {x:880,y:405,face:1,anim:'pickup_high',prop:'dressing table',desc:'rummaging in the master dressing-table drawers'}
  ],
  guest1:[
    {x:705,y:395,face:1,anim:'sit_read',desc:'looking through sketchbooks in the blue bedroom'},
    {x:875,y:435,face:1,anim:'pickup_high',prop:'blue bedroom wardrobe',desc:'searching the blue bedroom wardrobe'},
    {x:830,y:395,face:1,anim:'stand_drink',desc:'sipping a nightcap by the bedroom fire'}
  ],
  guest2:[
    {x:560,y:385,face:1,anim:'sit_read',desc:'reading typescript pages at the writing table'},
    {x:190,y:385,face:-1,anim:'pickup_high',prop:'green bedroom wardrobe',desc:'searching the green bedroom wardrobe'},
    {x:860,y:405,face:1,anim:'smoke',who:['clara','henry','mercer'],desc:'smoking thoughtfully by the bedroom hearth'}
  ],
  nursery:[
    {x:550,y:385,face:1,anim:'sit_read',desc:'poring over pressed-flower albums in the nursery'},
    {x:930,y:420,face:1,anim:'pickup_high',prop:'nursery wardrobe',desc:'searching the old nursery wardrobe'}
  ],
  attic:[
    {x:250,y:415,face:-1,anim:'pickup_high',prop:'attic steamer trunks',desc:'rummaging through the dusty steamer trunks in the attic'},
    {x:570,y:385,face:1,anim:'pickup_high',prop:'lantern crate',desc:'searching the attic lantern crate'}
  ],
  sewing:[
    {x:455,y:395,face:-1,anim:'pickup_high',prop:'sewing-room linen presses',desc:'searching the sewing-room linen presses'},
    {x:720,y:432,face:1,anim:'pickup',prop:'servant\'s cot & pillow',who:['elisabeth'],stashItem:'unsent_letter',stashProp:'Servant\'s cot & pillow',desc:'tucking a tear-stained love letter under the pillow in the sewing room'},
    {x:250,y:432,face:-1,anim:'sit_read',desc:'sorting patterns by the treadle sewing machine'}
  ],
  study:[
    {x:570,y:422,face:1,anim:'sit_read',desc:'poring over account ledgers at the study desk'},
    {x:130,y:435,face:-1,anim:'pickup_high',prop:'study filing cabinets',desc:'searching the study filing cabinets'},
    {x:700,y:455,face:1,anim:'pickup_high',prop:'study deed box',desc:'rummaging in the study deed box'}
  ],
  trophy:[
    {x:290,y:425,face:-1,anim:'pickup_high',prop:'entomology drawers',desc:'searching the entomology drawers in the trophy room'},
    {x:900,y:425,face:1,anim:'pickup_high',prop:'trophy-room gun rack',desc:'checking the trophy-room gun rack'},
    {x:880,y:440,face:1,anim:'sit_read',desc:'studying naturalist notes in the trophy room'}
  ],
  chapel:[
    {x:550,y:455,face:-1,anim:'sit_read',desc:'sitting quietly in the oak chapel pews'},
    {x:550,y:455,face:1,dir:'up',anim:'sit_back',desc:'sitting in silent prayer in the oak chapel pews'},
    {x:480,y:365,face:1,anim:'pickup_high',prop:'chapel altar',desc:'inspecting the chapel altar candles'}
  ],
  conservatory:[
    {x:260,y:420,face:-1,anim:'pickup_high',prop:'potting bench & orchid bell-jars',desc:'searching the potting bench and orchid bell-jars'},
    {x:680,y:395,face:1,anim:'sit_drink',desc:'resting in the conservatory wicker chair'},
    {x:680,y:395,face:-1,anim:'sit_front',desc:'sitting in the conservatory wicker chair'}
  ],
  jetty:[
    {x:441,y:410,face:-1,anim:'sit_boat_row',who:['thomas','finch'],desc:'tending the moored rowboat at the lake jetty'},
    {x:818,y:395,face:1,anim:'pickup_high',prop:'boathouse gear',desc:'checking the boathouse gear and lanterns'}
  ],
  stable:[
    {x:690,y:395,face:1,anim:'pickup_high',prop:'tourer motorcar',desc:'inspecting the tourer motorcar bonnet and toolkit'},
    {x:370,y:385,face:-1,anim:'pickup_high',prop:'stable crates',desc:'searching the stable crates and hayloft gear'},
    {x:520,y:395,face:1,anim:'smoke',who:['finch','thomas'],desc:'smoking under the stable-yard awning out of the rain'}
  ],
  gates:[
    {x:500,y:405,face:-1,anim:'pickup_high',prop:'wrought-iron gates padlock',desc:'checking the padlock on the wrought-iron gates'},
    {x:280,y:400,face:-1,anim:'pickup_high',prop:'gatehouse lanterns',desc:'tending the storm lanterns at the front gates'}
  ]
};

const NPC_HIDING_SPOTS={
  master:{x:185,y:385,n:'the master wardrobe'},
  guest1:{x:875,y:435,n:'the blue bedroom wardrobe'},
  guest2:{x:190,y:385,n:'the green bedroom wardrobe'},
  nursery:{x:930,y:420,n:'the nursery wardrobe'},
  landing:{x:790,y:405,n:'the tall oak wardrobe'},
  attic:{x:620,y:385,n:'the draped attic furniture'},
  study:{x:130,y:435,n:'behind the study bookcases'},
  trophy:{x:350,y:425,n:'behind the mounted trophy cases'},
  cellar:{x:470,y:385,n:'behind the great wine cask'},
  chapel:{x:650,y:460,n:'behind the back chapel pews'},
  conservatory:{x:770,y:395,n:'behind the dense potted palms'},
  sewing:{x:372,y:390,n:'behind the dressmaker\'s screen'}
};

// 1. Conspire Behaviors: pairs who sneak off to secluded rooms to whisper & conspire
const NPC_CONSPIRE_SCRIPTS=[
  {
    a:'beatrice',b:'algernon',scenes:['conservatory','nursery'],x:320,y:410,
    q:'I saw you and {o} sneaking off to conspire in whispers — what were you plotting?',
    lines:[
      ['beatrice','Keep your voice down, Algernon — did you hide the nightshade phial and the draft codicil?','lying'],
      ['algernon','Hush, Beatrice! Someone was listening near the doorway not two minutes ago.','frightened'],
      ['beatrice','If the detective connects that extract to us, we are both finished. Admit nothing!','threatened']
    ],
    reply:[
      ['beatrice','Plotting? Do not be absurd, {sir} — {o} and I were merely discussing botanical remedies for my nerves.','lying'],
      ['algernon','Quite so! Purely scientific classification of the conservatory specimens, I assure you!','frightened']
    ]
  },
  {
    a:'mercer',b:'finch',scenes:['study','westcorr'],x:540,y:425,
    q:'Why did you and {o} sneak off together to whisper about the motorcar?',
    lines:[
      ['mercer','Listen carefully, Finch — if the detective asks, the tourer never left the coach house tonight.','threatened'],
      ['finch','The radiator was still steaming when they arrived, Mr. Mercer! Half a crown won\'t cool a hot manifold.','frightened'],
      ['mercer','Keep your mouth shut and lock the mileage log away, or you\'ll never drive in Yorkshire again.','lying']
    ],
    reply:[
      ['mercer','I was merely instructing {o} on the morning departure schedule to York station, {sir}.','lying'],
      ['finch','Just taking orders about the tyres and oil lamps, {sir}, nothing more.','frightened']
    ]
  },
  {
    a:'pendelton',b:'higgins',scenes:['servants','cellar'],x:480,y:410,
    q:'I caught you and {o} whispering together over the household ledgers — what are you covering up?',
    lines:[
      ['pendelton','Mrs. Higgins, lock the pantry book away at once — the detective is searching every cupboard.','threatened'],
      ['higgins','Let them look, Arthur! I won\'t have them pinning this wickedness on you or little Elisabeth.','sad'],
      ['pendelton','Thirty years of service, Martha... we must stand together until the morning train.','unaffected']
    ],
    reply:[
      ['pendelton','{o} and I were merely reviewing the household inventory so the staff do not panic, {sir}.','unaffected'],
      ['higgins','Thirty years we\'ve kept this house running, {sir} — we look after our own below stairs.','threatened']
    ]
  },
  {
    a:'clara',b:'algernon',scenes:['library','trophy'],x:520,y:405,
    q:'What quiet bargain were you and {o} striking in the corner just now?',
    lines:[
      ['clara','Give me the dates on Alistair\'s altered codicil, Algernon, and I\'ll keep your name out of the Gazette.','lying'],
      ['algernon','My word, Clara, you drive a ruthless bargain — if Beatrice finds out I spoke to the press, she\'ll skin me!','frightened'],
      ['clara','Better Beatrice than Scotland Yard, old chap. Meet me by the bookshelves if you find the draft.','positive']
    ],
    reply:[
      ['clara','A journalist always cultivates her sources, {sir} — {o} was simply filling in family background.','lying'],
      ['algernon','Merely chatting about county natural history for Miss Whitmore\'s column, {sir}!','frightened']
    ]
  }
];

// 2. Sweet-Talk Behaviors: pairs who sneak off to bedrooms or quiet alcoves for affectionate/flirtatious trysts
const NPC_SWEETTALK_SCRIPTS=[
  {
    a:'evelyn',b:'henry',scenes:['guest1','billiard'],x:440,y:395,
    q:'I noticed you and {o} sneaking off to sweet-talk each other behind closed doors...',
    lines:[
      ['henry','Evelyn, darling... come closer by the fire. You\'re the only bright thing in this whole dreadful house.','happy'],
      ['evelyn','Oh, Harry, you wicked flatterer... if the detective catches you in my room, there will be a scandal!','positive'],
      ['henry','Hang the scandal, my sweet — give me one smile and say you haven\'t forgotten our Paris promise.','happy'],
      ['evelyn','Hush, darling, and pour me a tiny drop of sherry before someone hears us...','lying']
    ],
    reply:[
      ['evelyn','Good heavens, {sir}, can a girl not share a warm word with {o} when everyone\'s nerves are in tatters?','lying'],
      ['henry','Purely chivalrous comfort, {sir}! A fellow can\'t leave a lady to fret alone in a storm like this.','happy']
    ]
  },
  {
    a:'alistair',b:'evelyn',scenes:['master','drawing'],x:580,y:395,
    q:'You and {o} seemed remarkably affectionate in private just now...',
    lines:[
      ['alistair','My dear Evelyn, even in this wretched Yorkshire gale you outshine every painting in the gallery.','happy'],
      ['evelyn','You always know just how to charm a girl, Alistair darling... though your sister is glaring daggers at us.','positive'],
      ['alistair','Let Beatrice glare. When the Mayfair exhibition opens, half of London will be at your feet.','happy']
    ],
    reply:[
      ['alistair','Miss St. Clair is an honoured patroness of the estate, {sir}. My fondness for {o} is no crime.','positive'],
      ['evelyn','{o} has always been wonderfully generous to me, {sir} — that is why the rest of this family hates me so.','sad']
    ]
  },
  {
    a:'higgins',b:'thomas',scenes:['kitchen','servants'],x:540,y:440,
    q:'You and {o} were sharing a quiet, tender moment by the kitchen range...',
    lines:[
      ['higgins','Sit yourself by the range, Thomas love, before that moorland rain chills your old bones right through.','positive'],
      ['thomas','Bless your heart, Martha. Forty winters on this estate, and your kettle is still the only warm thing in it.','happy'],
      ['higgins','Go on with you, you old flatterer — drink your tea while it\'s hot.','happy']
    ],
    reply:[
      ['higgins','{o} and I have known each other forty years, {sir} — a kind word costs nothing on a dark night.','positive'],
      ['thomas','Martha\'s kept a warm mug by the hob for me since eighty-nine, {sir}. Best soul in this house.','positive']
    ]
  }
];

// 3. Argue & Storm Off to Room Behaviors: pairs who erupt in anger, then `loser` storms off (`run`) to their bedroom!
const NPC_ARGUE_SCRIPTS=[
  {
    a:'sterling',b:'mercer',loser:'sterling',scenes:['parlor','library','foyer_ext'],x:500,y:420,
    q:'You and {o} had a furious argument just now before you stormed off to your room — what happened?',
    lines:[
      ['sterling','Damn your eyes, Mercer! Ten thousand pounds of the regimental fund vanished under your signature!','threatened'],
      ['mercer','Lower your voice, Brigadier! You signed those speculative transfers yourself over brandy!','threatened'],
      ['sterling','You slimy ledger-rat! I cannot stomach another minute in the same room with you — I am going to my quarters!','threatened']
    ],
    reply:[
      ['sterling','That scoundrel {o} had the gall to blame me for his cooked balance sheets! I had to leave before I struck him!','threatened'],
      ['mercer','{o} lost his temper over an old financial disagreement and stormed out. Unfortunate, but hardly murder.','lying']
    ]
  },
  {
    a:'alistair',b:'beatrice',loser:'beatrice',scenes:['drawing','library','foyer'],x:520,y:410,
    q:'Everyone heard your bitter quarrel with {o} before you stormed off to your room...',
    lines:[
      ['beatrice','How dare you cut your own flesh and blood out of the codicil for that grasping showgirl, Alistair!','threatened'],
      ['alistair','This estate is mine to dispose of, Beatrice, and your shrill lecturing tires me beyond endurance!','threatened'],
      ['beatrice','You heartless monster! I am going to my room before I say something we shall both regret!','sad']
    ],
    reply:[
      ['beatrice','{o} humiliated me over our mother\'s inheritance! Any woman of breeding would retire to her room in anger!','threatened'],
      ['alistair','{o} cannot discuss the estate will without flying into hysterics and slamming bedroom doors.','threatened']
    ]
  },
  {
    a:'henry',b:'elisabeth',loser:'elisabeth',scenes:['eastcorr','landing','dining'],x:480,y:405,
    q:'You were arguing heatedly with {o} before running off in tears to your room — what was said?',
    lines:[
      ['elisabeth','My Lord, please — you swore in the lounge that you would speak to His Lordship on my behalf!','sad'],
      ['henry','For God\'s sake, Elisabeth, keep your voice down! Do you want the whole house and the detective to hear you?','threatened'],
      ['elisabeth','You coward! I can\'t bear to look at you another second.','frightened'],
      ['elisabeth','I\'m going back to the sewing room and hiding my letter under the pillow!','frightened']
    ],
    reply:[
      ['elisabeth','{o} broke every promise he made to me and told me to hold my tongue...','sad'],
      ['elisabeth','I ran to the sewing room and hid my letter under the pillow!','sad'],
      ['henry','The girl was overwrought about her reference, {sir}, and dashed off before I could calm her down.','lying']
    ]
  },
  {
    a:'clara',b:'evelyn',loser:'evelyn',scenes:['drawing','parlor','guest1'],x:500,y:410,
    q:'What sparked that explosive row between you and {o} before you stormed off to your bedroom?',
    lines:[
      ['clara','Drop the innocent ingénue act, Evelyn — I have the pawn tickets and the Mayfair letters right in my notebook.','threatened'],
      ['evelyn','You venomous little gutter-scribbler! How dare you pry into my private correspondence!','threatened'],
      ['evelyn','I refuse to breathe the same air as a tabloid blackmailer — I am going to my bedroom and locking the door!','threatened']
    ],
    reply:[
      ['evelyn','That dreadful reporter {o} threatened to print vicious lies about me! Of course I stormed off to my bedroom!','threatened'],
      ['clara','I merely asked {o} a pointed question about her Mayfair creditors, and she bolted to her bedroom in a fury.','unaffected']
    ]
  },
  {
    a:'alistair',b:'henry',loser:'henry',scenes:['billiard','study'],x:480,y:420,
    q:'I heard you and {o} shouting at each other before you stormed out to your room...',
    lines:[
      ['alistair','Not another penny for your Newmarket bookmakers, Henry! You are a disgrace to the Blackwood name!','threatened'],
      ['henry','You lecture me on honour when half the county knows your secrets? To hell with this — I\'m going to my room!','threatened']
    ],
    reply:[
      ['henry','{o} treated me like a schoolboy over a few racing debts!','threatened'],
      ['henry','I went to my room to cool my head with a brandy.','threatened'],
      ['alistair','{o} expects my chequebook to rescue his turf idiocy, and sulks in his bedroom when refused.','threatened']
    ]
  }
];

// 4. Personality & Bragging Behaviors: Algernon ("Agemont") and other guests boasting pompously about their achievements
const NPC_BRAG_SCRIPTS=[
  {
    a:'algernon',b:'sterling',scenes:['trophy','drawing','foyer'],x:500,y:410,
    q:'I overheard you and {o} trading grand boasts about your expeditions — how much of that was true?',
    lines:[
      ['algernon','Did I ever tell you, Brigadier, how I captured a royal Goliathus beetle single-handed in the fever-swamps of the Upper Limpopo?','happy'],
      ['sterling','Hmph! A beetle in a butterfly net, Fitzroy? Try facing a charging ten-foot man-eater in Rajputana with one cartridge left!','positive'],
      ['algernon','Ah, but my scarab had mandibles like Toledo steel, old chap! The Royal Entomological Society gave me a standing ovation!','lying']
    ],
    reply:[
      ['algernon','Every word of my Limpopo expedition is gospel, {sir}! {o} simply cannot appreciate the perils of tropical entomology!','lying'],
      ['sterling','{o} was bragging his head off about hunting bugs in Africa, {sir}.','positive'],
      ['sterling','I very much doubt the fellow has ever been south of Brighton pier!','positive']
    ]
  },
  {
    a:'algernon',b:'clara',scenes:['library','trophy','parlor'],x:510,y:405,
    q:'You were boasting rather grandly to {o} about your South Kensington monograph just now...',
    lines:[
      ['algernon','You may quote me in the Gazette, my dear Clara.','happy'],
      ['algernon','The Keeper at South Kensington called my scarab collection the finest private cabinet in Europe!','happy'],
      ['clara','Fascinating, Algernon — and did you trek up the Zambezi for them, or only as far as that curio shop off Soho Square?','positive'],
      ['algernon','Soho Square?! Preposterous slander! My pith helmet still bears the scars of the Matabeleland thorn-bush!','lying']
    ],
    reply:[
      ['algernon','I was merely giving {o} an exclusive interview on my scientific triumphs, {sir} — journalists always twist things!','lying'],
      ['clara','{o} loves bragging about his heroic jungle expeditions, {sir}, though his boots have never seen mud thicker than Hyde Park!','happy']
    ]
  },
  {
    a:'henry',b:'evelyn',scenes:['billiard','drawing','parlor'],x:480,y:415,
    q:'I heard you and {o} bragging about Brooklands racing and West End triumphs...',
    lines:[
      ['henry','Ninety-four miles an hour on the high banking at Brooklands, Evelyn darling.','happy'],
      ['henry','Not another chap in the club dared hold the throttle wide open!','happy'],
      ['evelyn','Very dashing, Harry darling, though on my opening night at the Gaiety we had queues round three corners of the Strand!','happy'],
      ['henry','By Jove, between my Bentley and your billing in lights, we\'re the only two people in Ashworth with any dash at all!','happy']
    ],
    reply:[
      ['henry','Just reminding {o} that I\'m still the fastest amateur driver at Brooklands, {sir}!','happy'],
      ['evelyn','{o} and I were cheering ourselves up with a little harmless boasting about Town, {sir} — better than sitting here shivering!','positive']
    ]
  },
  {
    a:'sterling',b:'alistair',scenes:['drawing','trophy','library'],x:520,y:415,
    q:'You and {o} were comparing old regimental and sporting triumphs just now...',
    lines:[
      ['sterling','Four chukkas in the Poona noon heat, Alistair, and I scored the winning goal for the Lancers with a cracked collarbone!','happy'],
      ['alistair','Commendable stamina, Reggie, though my colt Black Prince took the Ascot Gold Cup by four lengths the very same season.','positive'],
      ['sterling','Ha! Capital days, old boy — they don\'t breed horses or subalterns like that in nineteen-twenty-five!','happy']
    ],
    reply:[
      ['sterling','{o} and I were recalling the old days when a gentleman\'s word and a good horse meant something, {sir}.','positive'],
      ['alistair','{o} never tires of recounting his Poona polo trophies, {sir}, though my Ascot victories speak for themselves.','unaffected']
    ]
  }
];

function caseStartPairInteraction(kind,scr,sc){
  const c=S.case,M=S.sim;if(!c||!M)return false;
  const A=M.ag[scr.a],B=M.ag[scr.b];
  if(!A||!B||caseDead(scr.a)||caseDead(scr.b)||A.forced||B.forced||A.gather||B.gather)return false;
  c.lastSocialEvent=c.lastSocialEvent||{};
  c.lastSocialEvent[scr.a]={type:kind,with:scr.b,q:scr.q,reply:scr.reply};
  c.lastSocialEvent[scr.b]={type:kind,with:scr.a,q:scr.q,reply:scr.reply};
  const cx=scr.x||480,cy=scr.y||410;
  const isSneak=kind==='conspire'||kind==='sweettalk';
  const descMap={
    conspire:tr('sneaking off to conspire in hushed whispers with {o} in the {s}'),
    sweettalk:tr('sneaking off to sweet-talk {o} in the {s}'),
    argue:tr('locked in a furious argument with {o} in the {s}'),
    brag:tr('boasting and trading tall tales with {o} in the {s}')
  };
  const rName=tr(GAME.case.sn[sc]||sc);
  A.actDesc=descMap[kind].replace('{o}',agName(scr.b)).replace('{s}',rName);
  B.actDesc=descMap[kind].replace('{o}',agName(scr.a)).replace('{s}',rName);
  const state={step:0,nextLineAt:0,done:false};
  const runPairTick=()=>{
    if(!A.forced||!B.forced||!A.forced.arrived||!B.forced.arrived||state.done)return;
    A.face=1;B.face=-1;
    const now=performance.now();
    if(watching(sc)&&typeof playerInConvo==='function'&&playerInConvo()){
      state.nextLineAt=now+800;
      return;
    }
    if(state.step===0&&state.nextLineAt===0){
      if(isSneak){
        A.actAnim='eavesdrop_door';A.actStartT=T;A.actUntil=M.clock+0.8;
        B.actAnim='shut_lock_door';B.actStartT=T;B.actUntil=M.clock+0.8;
      }else if(kind==='sweettalk'||kind==='brag'){
        A.actAnim='stand_drink';B.actAnim='stand_drink';
      }
      state.nextLineAt=now+600;
      return;
    }
    if(now<state.nextLineAt)return;
    if(state.step<scr.lines.length){
      const [spk,lineTxt,emo]=scr.lines[state.step];
      const spkAg=M.ag[spk];
      if(spkAg){
        if(S.charMood)S.charMood[spk]=emo||'unaffected';
        if(kind==='sweettalk'&&spk==='evelyn'&&CHARS[spk]&&CHARS[spk].anim.st.dance_1920s)spkAg.actAnim='dance_1920s';
        else spkAg.actAnim=null;
        if(watching(sc)&&!(typeof playerInConvo==='function'&&playerInConvo())){
          spkAg.bub={text:tr(lineTxt),t:now,hearsay:false};
          logLine(spk,tr(lineTxt));
        }
        wlog(spk,sc,'said',tr(lineTxt),watching(sc));
      }
      state.step++;
      state.nextLineAt=now+3100;
      return;
    }
    state.done=true;
    if(kind==='argue'&&scr.loser&&M.ag[scr.loser]){
      const lKey=scr.loser,lAg=M.ag[lKey],home=NPC_HOME_ROOM[lKey]||{s:'guest1',x:500,y:400};
      const hName=tr(GAME.case.sn[home.s]||home.s);
      if(S.charMood)S.charMood[lKey]='threatened';
      lAg.actDesc=tr('storming off in anger to the {s} after arguing with {o}').replace('{s}',hName).replace('{o}',agName(lKey===scr.a?scr.b:scr.a));
      wlog(lKey,sc,'note',tr('Became angry after arguing and stormed off to the {s}.').replace('{s}',hName),watching(sc));
      lAg.forced={
        type:'storm_off',
        scene:home.s,
        x:home.x,
        y:home.y,
        face:-1,
        moveMode:'run',
        actAnim:'shut_lock_door',
        mood:'threatened',
        m:8,
        note:tr('Locked the door and paced angrily in the {s}.').replace('{s}',hName),
        onArrive:(k2,a2)=>{
          a2.actDesc=tr('fuming behind closed doors in the {s} after an argument').replace('{s}',hName);
          if(k2==='elisabeth'&&home.s==='sewing'&&typeof contPut==='function'&&!has('unsent_letter')){
            contPut("Servant's cot & pillow",'unsent_letter','sewing');
          }
        }
      };
    }
  };
  A.forced={
    type:kind,
    scene:sc,
    x:cx-34,
    y:cy,
    face:1,
    moveMode:isSneak?'sneak':'walk',
    m:7,
    mood:kind==='argue'?'threatened':kind==='sweettalk'?'happy':'lying',
    onTick:runPairTick
  };
  B.forced={
    type:kind,
    scene:sc,
    x:cx+34,
    y:cy,
    face:-1,
    moveMode:isSneak?'sneak':'walk',
    m:7,
    mood:kind==='argue'?'threatened':kind==='sweettalk'?'positive':'lying'
  };
  return true;
}

function caseKillerBehaviorTick(){
  const c=S.case,M=S.sim;if(!c||!M||!c.k||caseDead(c.k))return;
  const kAg=M.ag[c.k];if(!kAg||kAg.gather)return;
  const w=caseMe(c.w);
  // 1. Early in Act I, the murderer sneaks to stash the initial murder weapon at its hiding place (`w.s`, `w.x`, `w.y`)
  if(!c.initWeaponHidden&&M.clock>=1262&&!kAg.forced&&w&&w.s){
    c.initWeaponHidden=true;
    const rName=tr(GAME.case.sn[w.s]||w.s),propName=tr(w.hn||w.n||'hiding spot');
    kAg.actDesc=tr('sneaking toward the {s} with something concealed under their coat').replace('{s}',rName);
    kAg.forced={
      type:'hide_weapon',
      scene:w.s,
      x:w.x||480,
      y:w.y||410,
      face:1,
      moveMode:'sneak',
      allowOutdoor:true,
      actAnim:'pickup_high',
      mood:'lying',
      m:4,
      note:tr('Hid something furtively at the {p}.').replace('{p}',propName),
      bub:tr('Nobody will think to look behind here...'),
      private:true,
      onArrive:(k2,a2)=>{
        a2.actDesc=tr('hiding something inside the {p} in the {s}').replace('{p}',propName).replace('{s}',rName);
      },
      onDone:(k2,a2)=>{
        c.weaponStashed=true;
        if(typeof contPut==='function'&&w.prop&&w.item&&!has(w.item)){
          contPut(w.prop,w.item,w.s);
        }
        a2.actDesc=null;
      }
    };
    return;
  }
  // 2. Pre-murder poisoning / weapon preparation 8 minutes before `c.nx`
  if(c.nx!=null&&M.clock>=c.nx-8&&c.preppedForNx!==c.nx&&!kAg.forced){
    c.preppedForNx=c.nx;
    const isPoison=w&&w.c==='poison';
    const prepSc=isPoison?(kAg.scene==='conservatory'?'conservatory':'dining'):(w&&w.s||kAg.scene);
    const prepX=isPoison?260:(w&&w.x||480),prepY=isPoison?395:(w&&w.y||410);
    const rName=tr(GAME.case.sn[prepSc]||prepSc);
    kAg.actDesc=isPoison
      ?tr('sneaking to the {s} to tamper with the drinks').replace('{s}',rName)
      :tr('creeping stealthily through the {s}').replace('{s}',rName);
    kAg.forced={
      type:isPoison?'poison_prep':'weapon_prep',
      scene:prepSc,
      x:prepX,
      y:prepY,
      face:-1,
      moveMode:'sneak',
      allowOutdoor:true,
      actAnim:isPoison?'attack_poison':'pickup_high',
      mood:'threatened',
      m:3.5,
      note:isPoison?tr('Tampered furtively with a glass on the tray.'):tr('Retrieved something concealed from the shadows.'),
      onDone:(k2,a2)=>{a2.actDesc=null}
    };
  }
}

function caseSocialBehaviorTick(){
  const c=S.case,M=S.sim;if(!c||!M||c.gather&&c.gather.active)return;
  if(M.clock<(c.nextSocialAt||1264))return;
  c.nextSocialAt=M.clock+11+(Math.random()*6|0);
  c.socialCursor=(c.socialCursor||0)+1;
  // Rotate between Conspire, Sweet-Talk, Argue -> Storm Off, and Personality Bragging
  const bucket=c.socialCursor%4;
  const pool=bucket===0?NPC_CONSPIRE_SCRIPTS:bucket===1?NPC_SWEETTALK_SCRIPTS:bucket===2?NPC_ARGUE_SCRIPTS:NPC_BRAG_SCRIPTS;
  const kind=bucket===0?'conspire':bucket===1?'sweettalk':bucket===2?'argue':'brag';
  for(let i=0;i<pool.length;i++){
    const scr=pool[(c.socialCursor+i)%pool.length];
    if(caseDead(scr.a)||caseDead(scr.b))continue;
    const A=M.ag[scr.a],B=M.ag[scr.b];
    if(!A||!B||A.forced||B.forced)continue;
    // Prefer a scene where one of them already is, or their designated rendezvous room
    const sc=scr.scenes.includes(A.scene)?A.scene:scr.scenes.includes(B.scene)?B.scene:scr.scenes[0];
    if(caseStartPairInteraction(kind,scr,sc))return;
  }
}

function caseRoomSubTick(){
  const c=S.case,M=S.sim;if(!c||!M||S.cine&&S.cine.on||c.gather&&c.gather.active)return;
  const kills=caseBodyCountKnown();
  for(const k of Object.keys(M.ag)){
    if(caseDead(k))continue;
    const a=M.ag[k];
    if(!a||a.gone||a.forced||a.gather||a.sub||a.moving||agHeld(k,a))continue;
    const plan=(GAME.agents[k]||{}).plan||[],curStep=plan[a.i];
    if(curStep&&curStep.t!=='wait')continue;
    if(M.clock<(a.nextSubAt||0))continue;
    const sc=a.scene,spots=NPC_SCENE_SPOTS[sc]||[],hideSpot=NPC_HIDING_SPOTS[sc];
    const home=NPC_HOME_ROOM[k];
    const isBedroom=sc==='master'||sc==='guest1'||sc==='guest2'||sc==='nursery';
    const rSt=npcRoomStatus(k,sc);
    const isTrespassing=rSt==='out_of_norm'||rSt==='forbidden'||(isBedroom&&(!home||home.s!==sc))||(sc==='study'&&k!=='alistair'&&k!=='mercer')||(sc==='vault'&&k!=='alistair'&&k!=='pendelton');
    const hasSecretHere=(GAME.rel&&GAME.rel.sec||[]).some(s=>s.k===k&&caseMo(s.c)&&caseMo(s.c).s===sc);
    const roll=Math.random();
    // 1. Hiding behavior: when trespassing, or killer lurking, or high panic (2+ bodies) in a room with a hiding spot
    if(hideSpot&&(isTrespassing||c.k===k||kills>=2)&&roll<0.22){
      const rName=tr(GAME.case.sn[sc]||sc);
      a.actDesc=tr('hiding {h} in the {s}').replace('{h}',tr(hideSpot.n)).replace('{s}',rName);
      a.sub={
        x:hideSpot.x,
        y:hideSpot.y,
        face:-1,
        moveMode:'sneak',
        actAnim:'hide_seq',
        mood:c.k===k?'lying':'frightened',
        until:M.clock+4.5,
        note:tr('Slipped into hiding {h}.').replace('{h}',tr(hideSpot.n))
      };
      a.nextSubAt=M.clock+6;
      continue;
    }
    // 2. Door eavesdropping / locking behavior: curious/scheming NPCs or killer listening at interior doors
    const doors=SCENES[sc]&&SCENES[sc].doors||{};
    const doorKeys=Object.keys(doors).filter(d=>!isRainScene(d));
    if(doorKeys.length&&(isTrespassing||c.k===k||k==='clara'||k==='evelyn'||k==='beatrice'||k==='mercer'||k==='henry'||k==='elisabeth')&&roll<0.40){
      const dKey=doorKeys[(Math.random()*doorKeys.length)|0],dPos=doors[dKey];
      if(dPos){
        const eav=Math.random()<0.72;
        const dName=tr(GAME.case.sn[dKey]||dKey);
        a.actDesc=eav
          ?tr('eavesdropping at the door to the {s}').replace('{s}',dName)
          :tr('checking the lock on the door to the {s}').replace('{s}',dName);
        a.sub={
          x:dPos[0],
          y:dPos[1],
          face:dPos[0]<480?-1:1,
          moveMode:isTrespassing||c.k===k?'sneak':'walk',
          actAnim:eav?'eavesdrop_door':'shut_lock_door',
          mood:c.k===k?'lying':'unaffected',
          until:M.clock+3.5,
          note:eav?tr('Pressed an ear to the door toward the {s}.').replace('{s}',dName):tr('Checked the lock on the door to the {s}.').replace('{s}',dName)
        };
        a.nextSubAt=M.clock+5.5;
        continue;
      }
    }
    // 3. Searching containers / world props (`pickup_high`) or performing room furniture activities (`stand_drink`, `sit_read`, `play_pool`, `smoke`, `dance_1920s`, `sit_boat_row`)
    const validSpots=spots.filter(sp=>!sp.who||sp.who.includes(k));
    if(validSpots.length){
      const searchSpots=validSpots.filter(sp=>sp.anim==='pickup_high');
      const pick=(hasSecretHere||isTrespassing||c.k===k)&&searchSpots.length&&Math.random()<0.68
        ?searchSpots[(Math.random()*searchSpots.length)|0]
        :validSpots[(Math.random()*validSpots.length)|0];
      a.actDesc=tr(pick.desc);
      if(pick.stashItem&&pick.stashProp&&typeof contPut==='function'&&!has(pick.stashItem)){
        contPut(pick.stashProp,pick.stashItem,sc);
      }
      a.sub={
        x:pick.x,
        y:pick.y,
        face:pick.face||1,
        dir:pick.dir||'side',
        moveMode:isTrespassing||(pick.anim==='pickup_high'&&c.k===k)?'sneak':'walk',
        actAnim:pick.anim,
        until:M.clock+4.5,
        note:pick.prop?tr('Searched the {p}.').replace('{p}',tr(pick.prop)):null
      };
      a.nextSubAt=M.clock+6;
    }else{
      a.nextSubAt=M.clock+4;
    }
  }
}

function caseWorldBehaviorTick(){
  caseKillerBehaviorTick();
  caseSocialBehaviorTick();
  caseRoomSubTick();
}

// ---------- more murders (GAME.case.more = {on,after,every,max,tg:[keys]}) ----------
// The murderer strikes again: a target who is alone in a scene (nobody else but the murderer, and not where the player is looking)
// is killed some minutes into the evening, then every `every` minutes, up to `max` times. An empty tg means any innocent suspect.
// The body is found by the player or by any NPC who walks into the room; a scream and a notebook entry follow.
const caseTod=o=>fmtClock(Math.floor(o.t/15)*15);
const SCENE_WING_LABEL={
  foyer:'the Entrance Hall',foyer_ext:'the Social Hall',drawing:'the Drawing Room wing',dining:'the Dining Room wing',
  library:'the Library wing',parlor:'the Morning Parlor',billiard:'the Billiard Room',
  kitchen:'below stairs',scullery:'the Scullery wing',servants:'the Servants\' Quarters',cellar:'the Wine Cellar depths',
  boiler:'the Boiler Room below',vault:'the Underground Vault',crypt:'the Chapel Crypt',
  landing:'the Upper Landing',eastcorr:'the East Wing upstairs',westcorr:'the West Wing corridor',westcorr2:'the Upper West Wing',
  master:'the Master Suite upstairs',guest1:'the Upper Guest Wing',guest2:'the Upper Guest Wing',nursery:'the Old Nursery upstairs',
  attic:'the Attic rafters above',sewing:'the Upper Service Wing',study:'the West Wing Study',trophy:'the Trophy Room wing',
  chapel:'the Family Chapel',conservatory:'the Glasshouse wing',jetty:'the Lake Jetty outside',rosegarden:'the Rose Garden outside',
  terrace:'the South Terrace',stable:'the Coach House yard',woodland:'the Woodland Path',gates:'the Estate Gates'
};

function caseTriggerShock(sc,cause,isBodyFound,victimName){
  const wing=tr(SCENE_WING_LABEL[sc]||GAME.case.sn[sc]||'another wing');
  const dur=isBodyFound?56:48;
  S.shake={until:(T||0)+dur,dur,amp:isBodyFound?8:6.5};
  let banner='';
  if(isBodyFound){
    banner=tr('A BLOOD-CURDLING SCREAM ECHOES FROM {w}!').replace('{w}',wing.toUpperCase());
  }else if(cause==='shot'){
    banner=tr('A MUFFLED GUNSHOT RINGS OUT FROM {w}!').replace('{w}',wing.toUpperCase());
  }else if(cause==='blunt'){
    banner=tr('A HEAVY CRASH THUNDERS THROUGH THE FLOORBOARDS FROM {w}!').replace('{w}',wing.toUpperCase());
  }else if(cause==='poison'){
    banner=tr('SHATTERING CRYSTAL AND A CHOKED GASP ECHO FROM {w}!').replace('{w}',wing.toUpperCase());
  }else{
    banner=tr('A MUFFLED THUD AND SHARP CRY ECHO FROM {w}!').replace('{w}',wing.toUpperCase());
  }
  S.shockBanner={text:banner,sub:victimName?tr('{n} has been found dead in the {s}!').replace('{n}',victimName).replace('{s}',tr(GAME.case.sn[sc]||sc)):tr('Someone was just attacked in another part of the estate!'),until:(T||0)+210,dur:210};
  if(typeof setFrameEnv==='function')setFrameEnv({flash:true});
  sfx('low');
  setTimeout(()=>sfx(isBodyFound?'chime':'door'),180);
  if(typeof toast==='function')toast('⚡ '+banner);
  if(S.sim&&typeof wlog==='function'&&!isBodyFound){
    wlog('player',S.scene,'clue',tr('Heard a distant commotion echoing from {w}.').replace('{w}',wing),true);
  }
  // Trigger startled / frightened reaction states on NPCs across the estate when a shock echoes
  const M=S.sim,c=S.case;
  if(M&&M.ag){
    for(const ak of Object.keys(M.ag)){
      const ag=M.ag[ak];
      if(!ag||ag.gone||caseDead(ak)||ak===(c&&c.k))continue;
      if(S.charMood)S.charMood[ak]='frightened';
      if(!ag.moving&&!ag.forced){
        const cSt=typeof CHARS!=='undefined'&&CHARS[ak]&&CHARS[ak].anim&&CHARS[ak].anim.st||{};
        ag.actAnim=cSt.startle_shock?'startle_shock':'idle_frightened';
        ag.actStartT=T;
        ag.actUntil=M.clock+2.5;
      }
    }
  }
}

function caseLone(k){const M=S.sim,c=S.case,a=M&&M.ag[k];if(!a||a.gone||a.scene===S.scene)return 0;
  for(const o in M.ag){const b=M.ag[o];if(o!==k&&o!==c.k&&!b.gone&&b.scene===a.scene)return 0}
  const kb=M.ag[c.k];return kb&&!kb.gone&&kb.scene===a.scene?2:1}
function caseStrike(k){const c=S.case,M=S.sim,a=M&&M.ag[k];if(!c||!a||a.gone||k===c.k||caseDead(k))return false;
  const w=caseMe(c.w),cause=(w&&w.c)||'stab',atkAnim=WEAPON_ATTACK_ANIM[c.w]||(cause==='poison'?'attack_poison':cause==='blunt'?'attack_candelabra':cause==='shot'?'attack_pistol':'attack_dagger');
  const o={k,s:a.scene,x:Math.round(a.x),t:Math.floor(M.clock),found:0,tAnim:T,cause};if(a.y!=null)o.y=Math.round(a.y);
  (c.kills=c.kills||[]).push(o);a.gone=true;a.i=1e9;a.st=null;a.bub=null;a.moving=false;a.forced=null;a.sub=null;
  const kb=M.ag[c.k];
  if(kb){
    kb.scene=o.s;kb.x=Math.max(120,Math.min(840,o.x-54));kb.y=o.y??kb.y;kb.face=1;kb.moving=false;
    kb.actAnim=atkAnim;kb.actStartT=T;kb.actUntil=M.clock+2.5;
    if(S.charMood)S.charMood[c.k]='threatened';
    // Frame-Up: after a secondary murder, the killer selects an innocent suspect to frame
    // and sneaks to their bedroom/quarters to plant the murder weapon!
    const framePool=Object.keys(c.al).filter(x=>x!==c.k&&x!==k&&!caseDead(x)&&NPC_PLANT_TARGETS[x]);
    const killerPartner=ROLEPLAY_SHUTTLE_DATA[c.k]&&ROLEPLAY_SHUTTLE_DATA[c.k].partner;
    const frameTarget=(killerPartner&&framePool.includes(killerPartner))?killerPartner:(framePool[0]||null);
    const pt=frameTarget&&!c.planted?NPC_PLANT_TARGETS[frameTarget]:null;
    const hideSc=pt?pt.s:(w&&w.s||o.s),hideX=pt?pt.x:(w&&w.x||480),hideY=pt?pt.y:(w&&w.y||410);
    const propName=pt?tr(pt.hn):tr(w&&(w.hn||w.n)||'hiding spot');
    if(pt)c.planted={target:frameTarget,s:pt.s,x:pt.x,y:pt.y,prop:pt.prop,hn:pt.hn,done:false};
    kb.forced={
      type:'hide_weapon',
      scene:o.s,
      x:kb.x,
      y:kb.y,
      face:1,
      arrived:true,
      actAnim:atkAnim,
      until:M.clock+2.2,
      onDone:(k2,a2)=>{
        a2.actDesc=pt
          ?tr('sneaking toward {n}\'s quarters to plant evidence').replace('{n}',agName(frameTarget))
          :tr('sneaking away to hide the murder weapon at the {p}').replace('{p}',propName);
        a2.forced={
          type:'hide_weapon_stash',
          scene:hideSc,
          x:hideX,
          y:hideY,
          face:-1,
          moveMode:'sneak',
          allowOutdoor:true,
          actAnim:'pickup_high',
          mood:'lying',
          m:4,
          note:pt
            ?tr('Planted something furtively inside the {p} to frame {n}.').replace('{p}',propName).replace('{n}',agName(frameTarget))
            :tr('Hid something furtively at the {p}.').replace('{p}',propName),
          onDone:(k3,a3)=>{
            c.weaponStashed=true;
            if(c.planted){
              c.planted.done=true;
              if(typeof contPut==='function'&&w&&w.item&&!has(w.item)){
                contPut(c.planted.prop,w.item,c.planted.s);
              }
            }
            a3.actDesc=null;
          }
        };
      }
    };
  }
  wlog(c.k,o.s,'murder',k,watching(o.s));
  caseTriggerShock(o.s,cause,false,null);
  if(typeof GAME.onMurder==='function')GAME.onMurder(k,o.s);return true}
function caseFound(o,by){const c=S.case,M=S.sim;if(o.found)return;o.found=Math.floor(M?M.clock:1);c.found['body_'+o.k]=o.found;
  const sn=tr(GAME.case.sn[o.s]||o.s);
  if(M)wlog(by&&by!=='player'?by:o.k,o.s,'clue',tr('{n} found dead in the {s}.').replace('{n}',agName(o.k)).replace('{s}',sn),true);
  if(by&&by!=='player'){
    const finder=M&&M.ag&&M.ag[by];
    if(finder){
      const cSt=typeof CHARS!=='undefined'&&CHARS[by]&&CHARS[by].anim&&CHARS[by].anim.st||{};
      finder.moving=false;
      finder.actAnim=cSt.discover_scream?'discover_scream':cSt.startle_shock?'startle_shock':'idle_frightened';
      finder.actStartT=T;
      finder.actUntil=(M?M.clock:0)+4;
      finder.bub={text:tr('Good heavens — {n} has been murdered!').replace('{n}',agName(o.k)),until:(T||0)+240};
      if(S.charMood)S.charMood[by]='frightened';
    }
    caseTriggerShock(o.s,o.cause||'stab',true,agName(o.k));
  }
}
function caseSee(o){if(typeof pcPlay==='function')pcPlay('player','kneel');const c=S.case,L=[['player',tr('It is {n}.').split('{n}').join(agName(o.k))],['player',CASE_CAUSE[(caseMe(c.w)||{}).c]||'Dead.'],
    ['player',tr('Killed around {t}, I would say.').split('{t}').join(caseTod(o))]];
  if(typeof detFx==='function'&&detFx('medic'))L.push(['player','The wound would fit the {means}.']);says(L);caseFound(o,'player')}
function caseTick(){const c=S.case,M=S.sim,mo=GAME.case&&GAME.case.more;if(!c||!M||M.over)return;
  for(const o of caseKills()){
    if(!o.found){
      if(S.mode==='play'&&o.s===S.scene&&!S.dialog&&!S.input&&!S.speech.length&&!UI.menu&&S.p.mode!=='dead'){caseSee(o);break}
      const f=Object.keys(M.ag).find(k=>{const a=M.ag[k];return k!==c.k&&!a.gone&&a.scene===o.s});if(f){caseFound(o,f);break}
    }else if(!o.moved&&!o.moving&&S.scene!==o.s&&M.clock>=o.found+8){
      // Vanishing / Concealed Bodies:
      // When a discovered secondary victim is left unguarded in another room, the killer or their Blame Shuttle
      // accomplice sneaks in to drag and conceal the corpse in the Crypt, Wine Cellar, or Boathouse!
      const partner=ROLEPLAY_SHUTTLE_DATA[c.k]&&ROLEPLAY_SHUTTLE_DATA[c.k].partner;
      const moverKey=(partner&&!caseDead(partner)&&M.ag[partner]&&!M.ag[partner].gone)?partner:c.k;
      const mvAg=M.ag[moverKey];
      const spot=BODY_CONCEAL_SPOTS[caseKills().indexOf(o)%BODY_CONCEAL_SPOTS.length]||BODY_CONCEAL_SPOTS[0];
      if(mvAg&&spot&&o.s!==spot.s&&!mvAg.forced){
        o.moving=true;
        o.mover=moverKey;
        const cSt=typeof CHARS!=='undefined'&&CHARS[moverKey]&&CHARS[moverKey].anim&&CHARS[moverKey].anim.st||{};
        const dragMode=cSt.drag_body?'drag_body':'sneak';
        mvAg.forced={
          type:'conceal_body_fetch',
          scene:o.s,
          x:o.x,
          y:o.y,
          face:-1,
          moveMode:'sneak',
          allowOutdoor:true,
          actAnim:cSt.drag_body?'drag_body':'pickup_high',
          mood:'frightened',
          m:3,
          onDone:(k2,a2)=>{
            o.origS=o.s;o.origX=o.x;o.origY=o.y;
            o.s=spot.s;o.x=spot.x;o.y=spot.y;o.hideHn=spot.hn;
            o.moved=true;o.moving=false;
            a2.actDesc=tr('hauling a heavy burden toward the {s}').replace('{s}',tr(GAME.case.sn[spot.s]||spot.s));
            a2.forced={
              type:'conceal_body_haul',
              scene:spot.s,
              x:spot.x,
              y:spot.y,
              face:1,
              moveMode:dragMode,
              allowOutdoor:true,
              actAnim:'pickup_high',
              mood:'lying',
              m:4,
              note:tr('Hauled a heavy burden down into the {s} ({p}).').replace('{s}',tr(GAME.case.sn[spot.s]||spot.s)).replace('{p}',tr(spot.hn)),
              onDone:(k3,a3)=>{a3.actDesc=null}
            };
          }
        };
      }
    }
  }
  // Ambient personality remarks & hearsay gossip while detective is present in a room with NPCs
  caseChatterTick();
  // Active NPC world activities, container searching, sneaking/hiding, conspiring, sweet-talking, arguments & killer behaviors
  caseWorldBehaviorTick();
  // While NPCs are gathered (or gathering), no murders can be committed; check arrival & presume non-attending NPCs dead
  if(c.gather&&c.gather.active){
    const g=c.gather;
    // When the detective leaves the gathered room, the NPCs disperse and return to their own business
    if(g.playerInRoom&&S.scene!==g.scene){
      caseLeaveGatherRoom();
      return;
    }
    const liv=Object.keys(M.ag).filter(k=>!caseDead(k));
    const allHere=liv.every(k=>M.ag[k]&&M.ag[k].scene===g.scene&&(!M.ag[k].gather||M.ag[k].gather.arrived));
    if(allHere)g.arrivedAll=true;
    if(S.scene===g.scene){
      g.playerInRoom=true;
      for(const k of liv)if(M.ag[k]&&M.ag[k].scene===g.scene&&(!M.ag[k].gather||M.ag[k].gather.arrived)){
        c.met[k]=1;M.seen[k]={t:Math.floor(M.clock),scene:g.scene};
      }
      if(g.arrivedAll&&!g.reported&&S.mode==='play'&&!S.dialog&&!S.input&&!S.speech.length&&!UI.menu&&S.p.mode!=='dead'){
        g.reported=true;
        const rName=tr(GAME.case.sn[g.scene]||g.scene);
        if(g.missing&&g.missing.length){
          const mNames=g.missing.map(agName).join(' '+tr('and')+' ');
          const spk=M.ag.pendelton&&!caseDead('pendelton')?'pendelton':'player';
          says([[spk,tr('Everyone else has assembled in the {s}, {sir} — but {n} did not join us on request. We must presume {n} is dead.').replace('{s}',rName).split('{n}').join(mNames)]]);
        }else{
          const spk=M.ag.pendelton&&!caseDead('pendelton')?'pendelton':'player';
          says([[spk,tr('Everyone in the household has assembled in the {s}, {sir}.').replace('{s}',rName)]]);
        }
      }
    }
    if(c.nx!=null&&M.clock+15>c.nx)c.nx=M.clock+15;
    return;
  }
  if(mo&&mo.on&&caseKills().length<(mo.max==null?1:mo.max)){
    if(c.nx==null)c.nx=M.clock+(mo.after==null?30:mo.after);
    if(M.clock>=c.nx){const ok=Object.keys(c.al).filter(k=>k!==c.k&&!caseDead(k)&&(!(mo.tg||[]).length||mo.tg.includes(k))&&caseLone(k));
      if(ok.length){const best=ok.filter(k=>caseLone(k)===2),pool=best.length?best:ok;
        caseStrike(pool[caseRng(c.seed+'|k'+caseKills().length)()*pool.length|0]);c.nx=M.clock+(mo.every==null?60:mo.every)}}}}

// ---------- case / mission select menu (GAME.case.pick === 'menu') ----------
const CPP={x:90,y:16,w:780,h:542};
function casePickButtons(){const P=CPP,list=GAME.case.st.slice(0,6),rh=58,B=list.map((s,i)=>({
  x:P.x+32,y:P.y+82+i*(rh+6),w:P.w-64,h:rh,
  t:(i+1)+'.  '+tr(s.n||'Scenario '+(i+1)),
  sub:s.sub?tr(s.sub):'',
  tag:s.tag?tr(s.tag):'',
  act:()=>casePicked(i)
}));
  B.push({x:P.x+P.w/2-190,y:P.y+P.h-52,w:380,h:32,t:tr('Randomize Mystery — Any Victim, Culprit & Scenario'),rnd:true,act:()=>casePicked(null)});return B}
function drawCasePick(){
  const P=CPP,dc=typeof decoOn==='function'&&decoOn();
  panel(P,tr('SELECT MISSION / SCENARIO'));
  txt(tr('Choose the scenario and lighting conditions for tonight\'s investigation'),P.x+P.w/2,P.y+68,11.5,dc?DK.mute:'#9a82b8');
  for(const b of casePickButtons()){
    const hv=inside(b,mx,my);
    if(b.rnd){
      if(dc){decoPlate(b.x,b.y,b.w,b.h,hv?2:0,6);decoCorners(b.x+2,b.y+2,b.w-4,b.h-4,3,.14,'rgba(201,162,74,.55)');txt(b.t,b.x+b.w/2,b.y+b.h/2+1,12.5,hv?DK.gold2:DK.cream,'center','menu')}
      else btn(b);
      continue;
    }
    if(dc){
      decoPlate(b.x,b.y,b.w,b.h,hv?1:0,8);
      decoCorners(b.x+2,b.y+2,b.w-4,b.h-4,3,.18,hv?DK.gold2:'rgba(201,162,74,.55)');
      txt(b.t,b.x+18,b.y+20,14.5,hv?DK.gold2:DK.cream,'left','title');
      if(b.tag){
        ctx.font=fnt(10,'menu');const tw=ctx.measureText(b.tag).width+16;
        rrFill(b.x+b.w-tw-14,b.y+8,tw,20,4,'rgba(201,162,74,.16)','rgba(201,162,74,.06)');
        rrStroke(b.x+b.w-tw-13.5,b.y+8.5,tw-1,19,4,'rgba(201,162,74,.55)',1);
        txt(b.tag,b.x+b.w-tw/2-14,b.y+19,9.5,DK.gold2,'center','menu');
      }
      if(b.sub)txt(b.sub,b.x+18,b.y+42,11.5,hv?DK.cream:DK.mute,'left','dlg');
    }else{
      rrFill(b.x,b.y,b.w,b.h,8,hv?'#2a2042':'#161124','#0c0915');
      rrStroke(b.x+.5,b.y+.5,b.w-1,b.h-1,8,hv?'#fd3':'#3a2e56',1.2);
      txt(b.t,b.x+16,b.y+20,14,hv?'#fd3':'#e8dcf8','left');
      if(b.tag)txt(b.tag,b.x+b.w-16,b.y+20,10,'#6ff','right');
      if(b.sub)txt(b.sub,b.x+16,b.y+42,11,'#9d8cc0','left');
    }
  }
  txt(tr('1–6 = choose  ·  R = random'),P.x+P.w/2,P.y+P.h-10,9.5,dc?DK.dim:'#6a5a88')}
function casePickClick(x,y){for(const b of casePickButtons())if(inside(b,x,y)){b.act();break}return true}
function casePickKey(e){const d=/^(Digit|Numpad)([1-7])$/.exec(e.code);if(d&&GAME.case.st[+d[2]-1])casePicked(+d[2]-1);else if(e.code==='KeyR')casePicked(null);return true}

// ---------- scenario environmental lighting & storm effects ----------
const EXT_SCENES=new Set(['jetty','rosegarden','terrace','stable','woodland','gates','facade','greenhouse','fountain','gables','cemetery','driveway']);
function caseShockOverlayDraw(){
  const sb=S&&S.shockBanner;
  if(!sb||sb.until<=(T||0))return;
  const rem=sb.until-(T||0),dur=sb.dur||210,el=dur-rem;
  const a=el<14?el/14:rem<35?rem/35:1;
  ctx.save();
  // Crimson shock pulse on initial impact
  if(el<32){
    const p=(1-el/32)*.34;
    const vg=ctx.createRadialGradient(W/2,SH/2,110,W/2,SH/2,540);
    vg.addColorStop(0,'rgba(140,12,18,0)');
    vg.addColorStop(1,`rgba(165,14,22,${p})`);
    ctx.fillStyle=vg;ctx.fillRect(0,0,W,SH);
  }
  ctx.globalAlpha=a;
  const bw=680,bh=46,bx=(W-bw)/2,by=50;
  rrFill(bx,by,bw,bh,6,'rgba(24,8,12,.92)','rgba(12,4,6,.96)');
  rrStroke(bx+.5,by+.5,bw-1,bh-1,6,'rgba(225,85,75,.85)',1.5);
  txt('⚡ '+sb.text,W/2,by+17,12,'#ffcf70','center','title');
  if(sb.sub)txt(sb.sub,W/2,by+34,10.5,'#f2d6d0','center','dlg');
  ctx.restore();
}
function caseEnvDraw(){
  caseShockOverlayDraw();
  const sc=S.scene,fe=typeof FRAME_ENV!=='undefined'&&FRAME_ENV[sc];
  // When FRAME_ENV is present, bg(k) and envWorldDraw(k) handle lossless PNG variants, lights-out baking, directional lightning bolts/window shafts, and wind.
  if(fe)return;
  const c=S.case;if(!c||!c.env||c.env==='standard')return;
  const env=c.env,isExt=EXT_SCENES.has(sc),s=SCN(),lts=s&&s.lights||[];
  const cyc=(T||0)%320,fl=cyc===12||cyc===13?.72:cyc===17||cyc===18?.48:cyc>18&&cyc<30?(30-cyc)/30*.18:0;
  ctx.save();
  if(env==='power_out'||env==='dark_storm'){
    ctx.fillStyle=isExt?'rgba(4,6,14,.38)':'rgba(4,3,8,.56)';
    ctx.fillRect(0,0,W,SH);
    for(const l of lts){
      const lx=(+l.x||480)/1.43,ly=((+s.fy||620)-80)/1.6;
      const g=ctx.createRadialGradient(lx,ly,8,lx,ly,170);
      g.addColorStop(0,'rgba(255,175,85,.28)');g.addColorStop(.55,'rgba(220,120,45,.11)');g.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=g;ctx.fillRect(lx-170,ly-170,340,340);
    }
  }else if(env==='all_out'||env==='midnight_storm'){
    ctx.fillStyle=isExt?'rgba(2,4,12,.68)':'rgba(2,2,6,.72)';
    ctx.fillRect(0,0,W,SH);
    const p=toScreen(S.p.x,(S.p.y??(s&&s.fy||400))-60);
    const g=ctx.createRadialGradient(p.x,p.y,12,p.x,p.y,165);
    g.addColorStop(0,'rgba(255,205,130,.24)');g.addColorStop(.6,'rgba(180,125,65,.08)');g.addColorStop(1,'rgba(0,0,0,0)');
    ctx.fillStyle=g;ctx.fillRect(0,0,W,SH);
  }
  if((env==='storm'||env==='dark_storm'||env==='midnight_storm')&&fl>0){
    const lg=ctx.createLinearGradient(W,0,0,SH);
    lg.addColorStop(0,`rgba(185,215,255,${fl})`);
    lg.addColorStop(.55,`rgba(130,175,240,${fl*.55})`);
    lg.addColorStop(1,`rgba(40,65,110,${fl*.18})`);
    ctx.fillStyle=lg;ctx.fillRect(0,0,W,SH);
    if(cyc===12&&typeof sfx==='function')sfx('low');
  }
  ctx.restore();
}
