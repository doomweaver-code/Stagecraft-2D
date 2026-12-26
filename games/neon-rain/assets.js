// Neon Rain: painted backgrounds and rendered sprites. ASSET(path) calls are inlined as data URLs by build.ps1.
const BGSRC={
street:ASSET('bg/street.jpg'),
bar:ASSET('bg/bar.jpg'),
bar_on:ASSET('bg/bar_on.jpg'),
lab:ASSET('bg/lab.jpg'),
lab_off:ASSET('bg/lab_off.jpg'),
apartment:ASSET('bg/apartment.jpg'),
apartment_nocoat:ASSET('bg/apartment_nocoat.jpg'),
};

// ---------- painted backgrounds ----------
// Patches hide the detective baked into the art: [srcX,srcY,dstX,dstY,w,h,feather]
const BGPATCH={
};
// Rendered NPC sprites (Firefly/Midjourney green-screen clips), item renders.
const RAT=SPR(ASSET('sprites/rat.webp'),{cw:80,ch:98,cols:12,n:96,ax:40,ay:97,pp:1});
const SLOANE=SPR(ASSET('sprites/sloane.webp'),{cw:74,ch:120,cols:12,n:59,ax:37,ay:119});
const LENA=SPR(ASSET('sprites/lena.webp'),{cw:89,ch:172,cols:12,n:58,ax:44,ay:171});
const SLEEP=SPR(ASSET('sprites/sleep.webp'),{cw:126,ch:162,cols:12,n:12,ax:63,ay:161,pp:1,sp:10});
const MIRAF=SPR(ASSET('sprites/miraf.webp'),{});
const MIRA=SPR(ASSET('sprites/mira.webp'),{cw:70,ch:330,cols:1,n:1,ax:35,ay:329});
const ICONS={photo:SPR(ASSET('sprites/photo.webp'),{}),credchip:SPR(ASSET('sprites/credchip.webp'),{}),matchbook:SPR(ASSET('sprites/matchbook.webp'),{}),noodles:SPR(ASSET('sprites/noodles.webp'),{}),water:SPR(ASSET('sprites/water.webp'),{})};
