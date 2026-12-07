// Product Hunt gallery, 1270x760 at 2x (2540x1520). node gallery.js <outdir>
// Phones are cropped from the final store screenshots (app-store/FINAL/screenshots/ios-6.9).
const { chromium } = require('playwright'); const fs=require('fs');
const OUT=process.argv[2]||'/mnt/project-files/product-hunt/gallery';
const REPO='/home/user/mixstro/';
const SS='/mnt/project-files/app-store/FINAL/screenshots/ios-6.9/';
const b64=(f,t='image/png')=>`data:${t};base64,`+fs.readFileSync(f).toString('base64');
const LOGO=b64('/mnt/project-files/brand/mixstro-logo/svg/mixstro-lockup-paper.svg','image/svg+xml');
const ICON=b64('/mnt/project-files/app-store/FINAL/app-icon/app-icon-1024.png');
const FONTS=`@font-face{font-family:"Inter Tight";font-weight:400 800;src:url(${b64(REPO+'public/site/v1/fonts/inter-tight.woff2','font/woff2')})}@font-face{font-family:"Geist";font-weight:400 600;src:url(${b64(REPO+'public/site/v1/fonts/geist.woff2','font/woff2')})}`;
const W=2540,H=1520;
const photos=['rock-red','eli-stage','gretsch','you-ibanez','bass-blue','acoustic-amber'];
const haze=`<div class="haze">${['eli-stage'].map(p=>`<i style="background-image:url(${b64(REPO+'public/photos/'+p+'.jpg','image/jpeg')})"></i>`).join('')}</div>`;
// phone crop: [file, cropTop] -> shown as a background image region
const phoneImg=(file,top,left,width,rot=0,z=1,y=null)=>{const scale=width/1240;const h=(2868-top)*scale;
 return `<div class="ph" style="left:${left}px;top:${y===null?H-h+30:y}px;width:${width}px;height:${h}px;transform:rotate(${rot}deg);z-index:${z};background-image:url(${b64(SS+file+'.png')});background-size:${1320*scale}px auto;background-position:-${40*scale}px -${top*scale}px"></div>`};
const base=(body)=>`<!doctype html><html><head><meta charset="utf-8"><style>${FONTS}
*{margin:0;box-sizing:border-box}html,body{width:${W}px;height:${H}px;overflow:hidden;background:#0F0D0B}
body{position:relative;color:#F5F1EC;font-family:Geist,sans-serif;-webkit-font-smoothing:antialiased}
.haze{position:absolute;inset:0;display:flex}.haze i{flex:1;background-size:cover;background-position:center 30%;filter:grayscale(1) contrast(1.2) brightness(.55) blur(24px)}
.wash{position:absolute;inset:0;background:linear-gradient(90deg,rgba(15,13,11,.96) 0%,rgba(15,13,11,.88) 45%,rgba(15,13,11,.7) 100%),linear-gradient(180deg,rgba(15,13,11,.2),rgba(15,13,11,.85))}
.beam{position:absolute;top:-80px;width:230px;height:1300px;background:linear-gradient(180deg,rgba(255,196,120,.30),rgba(255,178,69,.07) 60%,transparent 90%);filter:blur(30px);transform-origin:50% 0}
.ph{position:absolute;background-repeat:no-repeat;-webkit-mask-image:linear-gradient(90deg,transparent,#000 5%,#000 95%,transparent),linear-gradient(180deg,transparent,#000 8%);-webkit-mask-composite:source-in;mask-composite:intersect}
.glow{position:absolute;border-radius:50%;background:radial-gradient(closest-side,rgba(255,178,69,.20),transparent)}
.txt{position:absolute;left:170px;top:0;bottom:0;width:1180px;display:flex;flex-direction:column;justify-content:center;z-index:5}
h1{font-family:"Inter Tight";font-weight:700;line-height:.96;letter-spacing:-.045em;font-size:150px}
h1 em{font-style:normal;color:#FFB245}.sub{color:rgba(245,241,236,.74);font-weight:500;letter-spacing:-.01em;font-size:52px;line-height:1.28;margin-top:52px}
.logo{height:64px;align-self:flex-start;margin-bottom:64px}
.grain{position:absolute;inset:0;opacity:.07;mix-blend-mode:overlay;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
.pill{display:inline-flex;align-items:center;gap:18px;padding:22px 40px;border-radius:99px;background:rgba(245,241,236,.08);border:2px solid rgba(245,241,236,.16);font-size:40px;font-weight:600;color:#F5F1EC}
</style></head><body>${haze}<div class="wash"></div>${[0.55,0.72,0.9].map((p,k)=>`<div class="beam" style="left:${p*W}px;transform:rotate(${k%2?-16:16}deg)"></div>`).join('')}${body}<div class="grain"></div></body></html>`;
const slide=(h1,sub,file,top)=>base(`<div class="txt"><img class="logo" src="${LOGO}"><h1>${h1}</h1><div class="sub">${sub}</div></div>
 <div class="glow" style="left:1400px;top:150px;width:1100px;height:1400px"></div>${phoneImg(file,top,1560,780)}`);
const slides=[
 ['1-where-musicians-meet', ()=>base(`<div class="glow" style="left:770px;top:200px;width:1000px;height:1100px"></div>
   ${phoneImg('2-profile',520,330,620,-7,1,560)}${phoneImg('1-hero',640,960,620,0,3,500)}${phoneImg('3-band',520,1590,620,7,1,560)}
   <div style="position:absolute;left:0;right:0;top:0;height:520px;background:linear-gradient(180deg,rgba(15,13,11,.9) 60%,rgba(15,13,11,0));z-index:4"></div>
   <div style="position:absolute;left:0;right:0;top:120px;text-align:center;z-index:5"><img src="${LOGO}" style="height:62px;margin-bottom:40px"><h1 style="font-size:150px">Where musicians <em>meet.</em></h1>
   <div class="sub" style="margin-top:30px;font-size:46px">Find bandmates. Show your whole music story. Free.</div></div>`)],
 ['2-find-your-bandmates', ()=>slide('Find your<br><em>bandmates.</em>','Start a band, fill an open spot,<br>or replace a member.','1-hero',640)],
 ['3-music-story', ()=>slide('Your whole<br>music <em>story.</em>','Every band you played in and every<br>song you put out, old demos too.','2-profile',520)],
 ['4-open-spots', ()=>slide('Find your<br>next <em>drummer.</em>','Bands post open spots.<br>Tap "I\'m a drummer" to ask in.','3-band',520)],
 ['5-first-jam', ()=>slide('Plan the<br>first <em>jam.</em>','Chat, voice notes and jam invites,<br>free for every musician.','4-jam',520)],
 ['6-run-your-band', ()=>slide('Run your band<br>in one <em>place.</em>','Lineup, shows, rehearsals<br>and a group chat for the band.','5-your-band',520)],
 ['7-gigs-sessions', ()=>slide('Post gigs and<br><em>sessions.</em>','Paid gigs, session work and<br>co-writes on one board.','6-gigs',520)],
 ['8-get-the-app', ()=>base(`<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;z-index:5">
   <img src="${ICON}" style="width:260px;height:260px;border-radius:58px;box-shadow:0 40px 120px -20px rgba(255,178,69,.35);margin-bottom:70px">
   <h1 style="font-size:140px">Free on iPhone,<br>Android and the <em>web.</em></h1>
   <div style="display:flex;gap:28px;margin-top:70px"><span class="pill">App Store</span><span class="pill">Google Play</span><span class="pill">app.mixstro.com</span></div>
   <div class="sub" style="font-size:40px;margin-top:56px">Built by a working guitarist.</div></div>`)],
];
(async()=>{const b=await chromium.launch(); fs.mkdirSync(OUT,{recursive:true});
 const only=process.argv[3];
 for(const [name,fn] of slides){ if(only&&!name.startsWith(only)) continue;
  const p=await b.newPage({viewport:{width:W,height:H}}); await p.setContent(fn(),{waitUntil:'load'}); await p.evaluate(()=>document.fonts.ready);
  await p.screenshot({path:`${OUT}/${name}.png`}); await p.close();}
 await b.close();})();
