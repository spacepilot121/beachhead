const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const html=fs.readFileSync(__dirname + '/index.html','utf8');
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const noop=()=>{},drawCall=(...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a),'Canvas received a non finite coordinate')};
const context=new Proxy({}, {get:(o,k)=>o[k]??drawCall,set:(o,k,v)=>(o[k]=v,true)});
const elements=new Map(),events=new Map();
const buttons=['mg','wall','mine','arty','aa','trap','sniper','tent','select'].map(tool=>({dataset:{tool},classList:{toggle:noop},disabled:false}));
function element(id){if(!elements.has(id))elements.set(id,{style:{},classList:{add:noop,remove:noop,toggle:noop},addEventListener:(name,cb)=>events.set(id+':'+name,cb),getContext:()=>context,getBoundingClientRect:()=>({left:0,top:0,width:960,height:840})});return elements.get(id)}
let seed=41;const math=Object.create(Math);math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};
const sandbox={console,Math:math,window:{},document:{getElementById:element,querySelectorAll:()=>buttons,createElement:()=>element('canvas'+elements.size),addEventListener:noop},requestAnimationFrame:cb=>(sandbox.render=cb)};
vm.createContext(sandbox);vm.runInContext(source,sandbox);
const game=sandbox.window.Beachhead,run=code=>vm.runInContext(code,sandbox);
// Combat fixtures use completed defences; the full crew journey is tested separately below.
function readyBuild(x,y){const count=game.state.structures.length;game.place(x,y);if(game.state.structures.length>count){const site=game.state.structures.at(-1);site.buildProgress=1;run('finishConstruction(state.structures.at(-1))');game.state.builders=game.state.builders.filter(worker=>worker.siteId!==site.id)}}
function reset(){game.reset();seed=41}
function isolate(){game.state.phase='combat';game.state.intensity='surge';game.state.intensityLeft=1e6;game.state.surgeBudget=0;game.state.spawnClock=1e6;game.state.barrage=1e6}
function mapEvent(x,y){return {clientX:480+(x-480)*game.state.zoom,clientY:840+(y-840)*game.state.zoom}}
function soldier(x=480,y=350,kind='rifle'){return{id:++game.state.uid,x,y,kind,hp:10000,maxHp:10000,speed:18,cool:1,angle:Math.PI/2,hit:0,weave:1,think:0,mode:'advance',cover:null,advanceUntil:0,suppressedUntil:0,flank:1}}
readyBuild(160,690);readyBuild(160,690);assert.equal(game.state.structures.length,1);
readyBuild(360,690);readyBuild(580,690);readyBuild(800,690);assert.equal(game.state.money,600);for(const x of [-320,-120,1080,1280])readyBuild(x,690);assert.equal(game.state.money,0);
game.startWave();game.step(2);assert.ok(game.state.spawned>=1);
const firstBoat=game.state.boats[0];assert.ok(Math.abs(firstBoat.angle)>.01);
run('draw()');
for(let t=0;t<180&&game.state.phase==='combat'&&game.state.wave===1;t+=.2){for(const d of game.state.structures)if(d.maxAmmo&&d.ammo<d.maxAmmo*.2)game.resupply(d);game.step(.2)}
assert.equal(game.state.phase,'combat','Attack continues after the first surge');assert.equal(game.state.intensity,'lull');assert.equal(game.state.wave,2);assert.ok(game.state.kills>0);assert.ok(game.state.money>=185);
assert.ok(game.state.boats.includes(firstBoat),'Landed boats persist');assert.ok(game.state.bodies.length>0);
console.log('Opening wave:',JSON.stringify({kills:game.state.kills,integrity:game.state.hp,boats:game.state.boats.length,bodies:game.state.bodies.length}));
const d=game.state.structures[0];game.state.selected=d;game.state.money=1000;element('upgrade').onclick();assert.equal(d.level,2);d.hp=10;element('repair').onclick();assert.equal(d.hp,d.maxHp);

// Ammunition gates every shot and reloads only when requested.
reset();readyBuild(480,690);isolate();
const gun=game.state.structures[0],target=soldier(480,320);game.state.enemies.push(target);
for(let i=0;i<gun.maxAmmo;i++){gun.heat=0;gun.overheated=false;run('shoot(state.structures[0],state.enemies[0])')}
assert.equal(gun.ammo,0);const hp=target.hp;run('shoot(state.structures[0],state.enemies[0])');assert.equal(target.hp,hp);
game.state.enemies=[];game.step(4);assert.equal(gun.ammo,0,'No automatic reload');
events.get('game:pointerdown')(mapEvent(480,690));assert.ok(gun.reloadLeft>0,'Click starts resupply');
const countdown=gun.reloadLeft;game.resupply(gun);assert.equal(gun.reloadLeft,countdown);game.step(4);assert.equal(gun.ammo,gun.maxAmmo);

// Resupplying does not remove heat; damage slows firing and narrows coverage.
gun.heat=99;gun.overheated=false;gun.ammo=10;game.state.enemies=[target];run('shoot(state.structures[0],state.enemies[0])');assert.equal(gun.overheated,true);
const rounds=gun.ammo;run('shoot(state.structures[0],state.enemies[0])');assert.equal(gun.ammo,rounds);game.resupply(gun);assert.ok(gun.heat>=100);
game.state.enemies=[];game.step(6);assert.equal(gun.overheated,false);assert.ok(gun.heat<=35);
const normalInterval=run('fireInterval(state.structures[0])'),normalArc=run('effectiveArc(state.structures[0])');gun.hp=gun.maxHp*.2;
assert.ok(run('fireInterval(state.structures[0])')>normalInterval*1.5);assert.ok(run('effectiveArc(state.structures[0])')<normalArc);
gun.hp=gun.maxHp;gun.headAngle=-Math.PI/2;gun.angle=-Math.PI/2;game.state.enemies=[soldier(570,500)];game.step(.05);assert.ok(gun.headAngle>-Math.PI/2);run('draw()');

// Water blasts spray water, sink loaded craft and retain wrecks.
reset();isolate();run('spawnBoat()');const boat=game.state.boats[0];boat.y=run('shoreY(state.boats[0].x)-20');boat.hp=10;
run('explosion(state.boats[0].x,state.boats[0].y,60,150)');assert.equal(boat.sunk,true);assert.equal(boat.water,true);
assert.ok(game.state.particles.some(p=>p.kind==='water'));assert.ok(game.state.ripples.length);game.step(8);assert.ok(game.state.boats.includes(boat));run('draw()');

// Hulls absorb fire and infantry choose their sheltered side.
reset();readyBuild(480,690);isolate();
game.state.boats.push({id:900,kind:'boat',x:480,y:350,angle:0,hp:145,maxHp:145,unloaded:true,disembarked:true,damaged:true,water:false,sunk:false,men:10});
const covered=soldier(480,307);game.state.enemies=[covered];assert.ok(run('coverBetween(state.structures[0],state.enemies[0])'));
const coveredHP=covered.hp;run('shoot(state.structures[0],state.enemies[0])');assert.ok(coveredHP-covered.hp<game.state.structures[0].damage*.5);
game.state.enemies=[soldier(515,302)];game.step(.05);assert.ok(game.state.enemies[0].cover);

// Later landings deploy commandos and vehicles. Every craft has 5 to 20 men.
for(let w=1;w<=12;w++)for(let i=0;i<game.wavePlan(w).boats;i++){const m=game.boatManifest(w,i);assert.ok(m.men>=5&&m.men<=20)}
for(const[wave,index,kind]of[[4,2,'commando'],[6,1,'bike'],[8,3,'tank']]){
  reset();game.state.wave=wave;isolate();game.state.spawned=index;run('spawnBoat()');const b=game.state.boats[0];b.x=b.targetX;b.y=b.targetY;b.unloaded=true;game.step(5);
  assert.ok(game.state.enemies.some(e=>e.kind===kind),kind+' deploys');if(kind==='commando')assert.ok(game.state.enemies.find(e=>e.kind===kind).speed>30);run('draw()');
}

// Player placed tank traps force vehicle diversions and destroyed tanks leave cover.
reset();game.state.money=1000;game.state.tool='trap';readyBuild(480,400);assert.equal(game.state.structures[0].type,'trap');
const tank={id:88,kind:'tank',x:480,y:355,hp:420,maxHp:420,speed:14,cool:10,angle:Math.PI/2,headAngle:Math.PI/2,hit:0,flank:1,trackTimer:0};game.state.enemies=[tank];isolate();game.step(1);
assert.ok(tank.x>483);tank.hp=1;run('hurt(state.enemies[0],10)');assert.equal(tank.crashing,true);assert.ok(tank.crashSpeed>tank.speed);game.step(3);assert.ok(game.state.wrecks.some(w=>w.kind==='tank'));run('draw()');

// Widen the existing world after two waves without resetting its contents.
reset();readyBuild(480,690);const original=game.state.structures[0];game.state.wave=3;game.expandWorld();assert.equal(game.state.bounds.width,1920);assert.ok(game.state.bounds.left<0);
game.step(3);assert.ok(game.state.zoom<1);assert.equal(game.state.structures[0],original);const centre=game.worldPoint(480,840);assert.equal(centre.x,480);assert.equal(centre.y,840);
game.state.money=500;readyBuild(-440,690);assert.equal(game.state.structures.length,2);const newGun=game.state.structures[1];newGun.ammo=0;
events.get('game:pointerdown')({clientX:480+(newGun.x-480)*game.state.zoom,clientY:840+(newGun.y-840)*game.state.zoom});assert.ok(newGun.reloadLeft>0);run('draw()');

// Casualties crawl briefly then remain; surviving wounded soldiers crawl too.
reset();isolate();const casualty=soldier();casualty.id=3;casualty.hp=1;game.state.enemies=[casualty];run('hurt(state.enemies[0],20)');const body=game.state.bodies[0],by=body.y;assert.ok(body.crawlLeft>0);
game.step(1);assert.ok(body.y>by);game.step(10);assert.equal(body.crawlLeft,0);const finalY=body.y;game.step(3);assert.equal(body.y,finalY);assert.ok(game.state.bodies.includes(body));
const wounded=soldier();wounded.id=6;wounded.hp=100;wounded.maxHp=100;game.state.enemies=[wounded];run('hurt(state.enemies[0],75)');assert.equal(wounded.wounded,true);run('draw()');
reset();readyBuild(480,690);game.state.wave=15;game.state.frontIndex=2;game.startWave();game.step(600);assert.equal(game.state.phase,'over');assert.equal(game.state.hp,0);
// Exercise mixed late waves with a persistent battlefield and a wider camera.
reset();game.state.money=10000;game.state.wave=8;game.expandWorld();
for(let x=game.state.bounds.left+70;x<game.state.bounds.right-50;x+=140){game.state.tool='mg';readyBuild(x,690)}
game.state.tool='arty';readyBuild(480,750);game.state.tool='aa';readyBuild(700,750);
game.startWave();let seenVehicle=false,seenCommando=false;
for(let t=0;t<240&&game.state.phase==='combat';t+=.2){
  for(const defence of game.state.structures)if(defence.maxAmmo&&defence.ammo<defence.maxAmmo*.15)game.resupply(defence);
  game.step(.2);seenVehicle ||= game.state.enemies.some(e=>e.kind==='tank'||e.kind==='bike');seenCommando ||= game.state.enemies.some(e=>e.kind==='commando');
  if(Math.round(t*5)%20===0)run('draw()');
  for(const entity of game.state.enemies.concat(game.state.boats))assert.ok(Number.isFinite(entity.x)&&Number.isFinite(entity.y));
}
assert.ok(seenVehicle);assert.ok(seenCommando);assert.ok(game.state.phase!=='combat'||game.state.wave>8,'Late pressure cycles progress');
console.log('Mixed wave 8:',JSON.stringify({result:game.state.phase,kills:game.state.kills,boats:game.state.boats.length,bodies:game.state.bodies.length,wrecks:game.state.wrecks.length}));
// Regression: repeated cover selection must never pull soldiers into a permanent loop.
reset();readyBuild(480,690);isolate();game.state.structures[0].ammo=0;game.state.structures[0].hp=1e6;
game.state.boats.push({id:900,kind:'boat',x:480,y:350,angle:0,hp:145,maxHp:145,unloaded:true,disembarked:true,damaged:true,water:false,sunk:false,men:10});
const advancing=soldier(480,307);game.state.enemies=[advancing];
game.step(100);
assert.ok(!game.state.enemies.includes(advancing)||advancing.y>780,'Soldier must advance beyond cover and breach instead of revisiting the same hull forever');
// Cover, wounded movement and map edges cannot leave an otherwise finished wave waiting.
reset();readyBuild(480,690);isolate();game.state.structures[0].ammo=0;game.state.structures[0].hp=1e6;
game.state.spawned=game.wavePlan(1).boats;game.state.hp=1000;
for(const x of [430,475,510,550])game.state.boats.push({id:x,kind:'boat',x,y:350,angle:0,hp:145,maxHp:145,unloaded:true,disembarked:true,water:false,sunk:false,men:10});
game.state.enemies=[soldier(8,307),soldier(952,307),soldier(460,307),soldier(500,307)];
game.state.enemies[2].wounded=true;game.state.enemies[3].wounded=true;
game.step(220);assert.equal(game.state.enemies.length,0,'Wounded and edge troops must finish their advance');

// Three times speed is the default, with five times available in the cycle.
reset();assert.equal(game.state.speed,3);element('speed').onclick();assert.equal(game.state.speed,5);element('speed').onclick();assert.equal(game.state.speed,1);element('speed').onclick();assert.equal(game.state.speed,2);element('speed').onclick();assert.equal(game.state.speed,3);

// Artillery requires an uninterrupted hold measured in real time, independent of speed.
game.state.money=1000;game.state.tool='arty';readyBuild(480,690);const artillery=game.state.structures[0];artillery.ammo=0;game.state.speed=5;
assert.equal(game.resupply(artillery),false,'A single click cannot load artillery');
events.get('game:pointerdown')(mapEvent(480,690));assert.ok(game.state.supplyHold);
let clock=1000;sandbox.render(clock);
function realFrames(seconds){for(let i=0;i<Math.ceil(seconds*60);i++){clock+=1000/60;sandbox.render(clock)}}
realFrames(1);assert.equal(artillery.ammo,0,'Five times speed cannot shorten the hold');
events.get('game:pointerup')();assert.equal(game.state.supplyHold,null);assert.equal(artillery.ammo,0);
events.get('game:pointerdown')(mapEvent(480,690));realFrames(2.1);assert.ok(artillery.supplyJob);assert.equal(artillery.ammo,0);game.step(7);assert.equal(artillery.ammo,artillery.maxAmmo);
artillery.ammo=0;events.get('game:pointerdown')(mapEvent(480,690));element('pause').onclick();assert.equal(game.state.supplyHold,null,'Pausing cancels the hold');

// Visible cargo represents every remaining soldier, including a full twenty man craft.
assert.equal(run('boatCrewSlots({remaining:20}).length'),20);assert.equal(run('boatCrewSlots({remaining:7}).length'),7);

// Return fire damages a real defence, creates tracers, muzzle flashes and impact dust.
reset();readyBuild(480,690);isolate();game.state.structures[0].ammo=0;
const shooter=soldier(480,575);shooter.speed=0;shooter.cool=0;game.state.enemies=[shooter];const fortHP=game.state.structures[0].hp;
game.step(.05);assert.ok(game.state.shots.some(s=>s.enemy));assert.ok(shooter.muzzleFlash>0);game.step(8);assert.ok(game.state.structures[0].hp<fortHP);
shooter.hp=1;run('hurt(state.enemies[0],10)');assert.ok(game.state.particles.some(p=>p.kind==='blood'));assert.ok(game.state.particles.some(p=>p.kind==='gloop'));
for(let i=0;i<4;i++)run('crater(400,400,20)');assert.ok(new Set(game.state.craters.map(c=>c.rx.toFixed(2))).size>1);
run('lingeringFire(400,400)');game.step(3);assert.ok(game.state.fires.length>0);assert.ok(game.state.particles.some(p=>p.kind==='smoke'));run('draw()');

// Destroyed vehicles accelerate, avoid other vehicles, then leave wrecks at the crash position.
reset();isolate();const crashing={id:100,kind:'tank',x:480,y:350,hp:1,maxHp:420,speed:14,angle:Math.PI/2,headAngle:Math.PI/2,hit:0,flank:1};
const parked={id:101,kind:'tank',x:490,y:415,hp:420,maxHp:420,speed:0,angle:Math.PI/2};game.state.enemies=[crashing,parked];
run('hurt(state.enemies[0],100)');assert.equal(crashing.crashing,true);assert.ok(crashing.crashSpeed>crashing.speed);
for(let t=0;t<3&&!crashing.crashFinished;t+=1/60){run('updateCrash(state.enemies[0],1/60)');assert.ok(Math.hypot(crashing.x-parked.x,crashing.y-parked.y)>=42-.01,'Crash run avoids another vehicle')}
assert.ok(crashing.crashFinished);assert.ok(Math.hypot(crashing.x-480,crashing.y-350)>30);assert.ok(game.state.wrecks.length);

// Enemy engineers build useful cover and resume their advance instead of camping indefinitely.
reset();readyBuild(480,690);isolate();game.state.structures[0].ammo=0;game.state.structures[0].hp=1e6;
const engineer=soldier(450,330,'engineer');game.state.enemies=[engineer];game.step(3);
assert.ok(game.state.fieldworks.some(w=>w.complete));const position=engineer.y;game.step(12);assert.ok(engineer.y>position+40);run('draw()');

// Wide opening view, deeper sand, and coast shape are generated per campaign.
reset();assert.equal(game.state.bounds.width,1760);assert.equal(game.state.zoom,960/1760);assert.equal(game.state.money,1200);
assert.ok(run('GRASS-SEA')>400);assert.ok(html.includes('height="840"'));
const coast1=game.state.coast.seed,heights=run('[shoreY(0),shoreY(240),shoreY(480),shoreY(720),shoreY(960)]');
assert.ok(Math.max(...heights)-Math.min(...heights)>15);game.reset();assert.notEqual(game.state.coast.seed,coast1);
const sy=run('shoreY(480)');assert.equal(run('isWater(480,shoreY(480)-10)'),true);assert.equal(run('isWater(480,shoreY(480)+10)'),false);

// Moving boats produce water wakes and scrape the sand as they beach.
isolate();run('spawnBoat()');const landing=game.state.boats[0];landing.offshoreDrop=false;landing.targetY=run('shoreY(state.boats[0].targetX)+65');landing.y=run('shoreY(state.boats[0].targetX)-70');landing.x=landing.targetX+Math.tan(landing.angle)*(landing.targetY-landing.y);
game.step(2);assert.ok(game.state.wakes.length>0);game.step(7);assert.equal(landing.unloaded,true);assert.ok(landing.scuffStamps>0);run('draw()');

// Blood remains across rounds, then gradually soaks away.
reset();run('bloodMark(480,400,2)');const stain=game.state.blood[0];game.step(30);assert.ok(game.state.blood.includes(stain));assert.ok(stain.age>=30);
run('draw()');game.step(500);assert.ok(!game.state.blood.includes(stain));

// Flight headings follow motion; transports hover above land and deploy parachutists.
reset();readyBuild(480,690);game.state.structures[0].ammo=0;game.state.structures[0].hp=1e6;game.state.wave=6;isolate();run('spawnHelicopter(1)');
const heli=game.state.enemies.find(e=>e.kind==='gunship');assert.equal(heli.transport,true);
let sawHover=false,sawOverland=false,sawAirborne=false;const dropped=[];
for(let t=0;t<60;t+=.1){
  const px=heli.x,py=heli.y;game.step(.1);
  sawHover ||= heli.flightMode==='landed';sawOverland ||= !run('isWater(state.enemies.find(e=>e.kind===\'gunship\')?.x||0,state.enemies.find(e=>e.kind===\'gunship\')?.y||-1000)');
  for(const para of game.state.enemies.filter(e=>e.kind==='paratrooper')){if(!dropped.includes(para))dropped.push(para);sawAirborne ||= para.airborne}
  if(heli.hp>0&&heli.flightMode!=='hover'&&Math.hypot(heli.x-px,heli.y-py)>1){const motion=Math.atan2(heli.y-py,heli.x-px);assert.ok(Math.abs(Math.atan2(Math.sin(motion-heli.heading),Math.cos(motion-heli.heading)))<.25)}
}
assert.ok(sawHover);assert.ok(sawOverland);assert.ok(sawAirborne);assert.ok(dropped.some(e=>!e.airborne));game.step(40);assert.ok(!game.state.enemies.includes(heli));run('draw()');

// Losing the beach ends the run and awards research, without an automatic retreat.
reset();readyBuild(480,690);isolate();const breaker=soldier(480,run('defenceY(480)+2'));breaker.hp=17;breaker.maxHp=40;game.state.enemies=[breaker];game.state.hp=1;game.step(.05);
assert.equal(game.state.frontIndex,0);assert.equal(game.state.phase,'over');assert.equal(game.state.hp,0);assert.equal(game.state.frontHistory.length,0);assert.ok(game.state.techOpen);assert.ok(game.state.runPoints>=3);run('draw()');
// Offshore bombardment aims at dry land and the defence approaches, never incoming craft.
reset();readyBuild(480,690);isolate();run('spawnBoat()');
run('bombard()');assert.equal(game.state.shells.length,0,'No offshore artillery before warships arrive');game.state.wave=9;run('spawnWarship()');
for(let i=0;i<120;i++)run('bombard()');
assert.equal(game.state.shells.length,120);
assert.ok(game.state.shells.every(q=>q.owner==='enemy'&&q.ty>=run(`shoreY(${q.tx})`)+99));
assert.ok(game.state.shells.filter(q=>q.ty>570&&Math.abs(q.tx-480)<50).length>60,'Most fire concentrates near the defence line');
game.state.structures=[];game.state.shells=[];for(let i=0;i<30;i++)run('bombard()');
assert.ok(game.state.shells.every(q=>q.ty>=run(`shoreY(${q.tx})`)+99),'Without defences, fire still lands on the beach');

// The build boundary is organic and the first beach has more usable building depth.
reset();const edges=run('[beachheadY(-300),beachheadY(0),beachheadY(300),beachheadY(600),beachheadY(900),beachheadY(1200)]');
assert.ok(Math.max(...edges)-Math.min(...edges)>20);assert.ok(run('SEA')<100);
assert.ok(run('defenceY(480)-beachheadY(480)-32')>200);
readyBuild(480,560);assert.equal(game.state.structures.length,1,'Expanded grass accepts forward positions');
readyBuild(600,run('beachheadY(600)-8'));assert.equal(game.state.structures.length,1,'Sand remains outside gun building area');
readyBuild(600,run('beachheadY(600)+24'));assert.equal(game.state.structures.length,2,'Placement follows the curved edge');

// A sniper knoll can be the only defence, and prioritises dangerous infantry at long range.
reset();game.state.tool='sniper';readyBuild(480,560);const sniper=game.state.structures[0];assert.equal(sniper.type,'sniper');assert.ok(sniper.range>game.types.mg.range);
game.startWave();assert.equal(game.state.phase,'combat');game.state.spawnClock=1e6;game.state.barrage=1e6;
const ordinary=soldier(480,300),specialist=soldier(480,330,'engineer');ordinary.hp=28;specialist.hp=48;game.state.enemies=[ordinary,specialist];game.step(.2);
assert.equal(specialist.hp,48,'Sniper must acquire its target before firing');assert.equal(sniper.ammo,16);game.step(1.2);
assert.ok(specialist.hp<=0);assert.equal(ordinary.hp,28);assert.equal(sniper.combatKills,1);assert.equal(sniper.ammo,15);run('draw()');

// Between waves one button refills all guns, including artillery, without clearing heat.
reset();readyBuild(480,560);game.state.tool='sniper';readyBuild(640,560);game.state.tool='arty';readyBuild(800,690);
for(const emplacement of game.state.structures){emplacement.ammo=0;emplacement.heat=80;emplacement.reloadLeft=1}
const suppliesBefore=game.state.money;element('reloadAll').onclick();
assert.ok(game.state.structures.every(d=>d.ammo===0&&d.supplyJob&&d.heat===80));assert.equal(game.state.supportCrews.length,6);assert.equal(game.state.money,suppliesBefore);game.step(10);assert.ok(game.state.structures.every(d=>d.ammo===d.maxAmmo&&d.reloadLeft===0));
game.state.phase='combat';game.state.structures[0].ammo=0;element('reloadAll').onclick();assert.equal(game.state.structures[0].ammo,0,'Mass resupply is unavailable during combat');

// Combat kills promote the firing turret at 10 kill intervals, capped at five stars.
reset();readyBuild(480,560);readyBuild(800,560);isolate();const veteranGun=game.state.structures[0],otherGun=game.state.structures[1],baseDamage=veteranGun.damage,baseRate=veteranGun.rate;
for(let kill=1;kill<=60;kill++){
  const victim=soldier(480,350);victim.hp=1;game.state.enemies=[victim];veteranGun.heat=0;veteranGun.overheated=false;
  run('shoot(state.structures[0],state.enemies[0])');
  assert.equal(veteranGun.stars,Math.min(5,Math.floor(kill/10)));assert.equal(veteranGun.combatKills,kill);
}
assert.equal(otherGun.combatKills,0);assert.equal(veteranGun.level,1,'Combat stars do not consume paid upgrade levels');assert.ok(veteranGun.damage>baseDamage);assert.ok(veteranGun.rate<baseRate);
assert.equal(game.state.shots.at(-1).rank,5);assert.notEqual(run('tracerColor(5)'),run('tracerColor(0)'));run('draw()');

// Artillery splash damage retains source attribution and cannot credit the same casualty twice.
reset();game.state.tool='arty';readyBuild(480,690);isolate();const artilleryVeteran=game.state.structures[0];
game.state.enemies=Array.from({length:10},()=>{const e=soldier(480,run('shoreY(480)-45'));e.hp=1;e.speed=0;return e});
run('shoot(state.structures[0],state.enemies[0])');assert.equal(game.state.shells[0].sourceId,artilleryVeteran.id);
game.step(2);assert.equal(artilleryVeteran.combatKills,10);assert.equal(artilleryVeteran.stars,1);run('draw()');

// Every gun has a distinct range, arc and valid target class.
function contact(d,range,bearing=0,kind='rifle'){const angle=d.angle+bearing*Math.PI/180;return{id:9999,kind,x:d.x+Math.cos(angle)*range,y:d.y+Math.sin(angle)*range,hp:100,maxHp:100,angle:Math.PI/2,hit:0,weave:0,mode:'advance'}}
function eligible(d,e){game.state.enemies=[e];return run('targetable(state.structures[0],state.enemies[0])')}
reset();readyBuild(480,690);let weapon=game.state.structures[0];
assert.ok(eligible(weapon,contact(weapon,180,70)));assert.ok(!eligible(weapon,contact(weapon,280,0)));assert.ok(!eligible(weapon,contact(weapon,180,85)));
reset();game.state.tool='arty';readyBuild(480,690);weapon=game.state.structures[0];
assert.ok(!eligible(weapon,contact(weapon,150)));assert.ok(eligible(weapon,contact(weapon,900,18)));assert.ok(!eligible(weapon,contact(weapon,900,30)));assert.ok(eligible(weapon,contact(weapon,1500)));assert.ok(!eligible(weapon,contact(weapon,1750)));
game.state.enemies=[contact(weapon,100)];const artilleryAmmo=weapon.ammo;assert.equal(run('shoot(state.structures[0],state.enemies[0])'),false);assert.equal(weapon.ammo,artilleryAmmo);assert.equal(game.state.shells.length,0);game.state.selected=weapon;run('draw()');
reset();game.state.wave=5;game.state.tool='aa';readyBuild(480,690);weapon=game.state.structures[0];
assert.ok(eligible(weapon,contact(weapon,750,100,'gunship')));assert.ok(eligible(weapon,contact(weapon,790,-100,'plane')));assert.ok(!eligible(weapon,contact(weapon,200,0,'rifle')));assert.ok(!eligible(weapon,contact(weapon,300,0,'boat')));
reset();game.state.tool='sniper';readyBuild(480,690);weapon=game.state.structures[0];assert.ok(eligible(weapon,contact(weapon,450,75)));assert.ok(!eligible(weapon,contact(weapon,750)));assert.ok(!eligible(weapon,contact(weapon,450,90)));

// Changing or losing a sniper target resets acquisition before it can fire.
isolate();const firstAim=soldier(480,400),secondAim=soldier(500,400);firstAim.speed=0;secondAim.speed=0;game.state.enemies=[firstAim];
game.step(.6);assert.equal(firstAim.hp,10000);assert.ok(weapon.aimTime>0);run('draw()');
game.state.enemies=[secondAim];game.step(.6);assert.equal(secondAim.hp,10000,'Acquisition cannot carry across targets');
game.step(.8);assert.ok(secondAim.hp<10000);secondAim.x=1200;game.step(.1);assert.equal(weapon.aimTargetId,null);assert.equal(weapon.aimTime,0);

// Artillery shells hurt a cluster rather than only their selected target.
reset();game.state.tool='arty';readyBuild(480,690);isolate();weapon=game.state.structures[0];weapon.cool=100;
const clusterY=run('shoreY(480)-60');const cluster=[soldier(480,clusterY),soldier(525,clusterY),soldier(620,clusterY)];for(const e of cluster){e.hp=30;e.maxHp=30;e.speed=0;e.cool=100}game.state.enemies=cluster;
run('shoot(state.structures[0],state.enemies[0])');assert.equal(game.state.shells[0].r,74);game.step(1);
assert.ok(cluster[0].hp<=0);assert.ok(cluster[1].hp<=0);assert.equal(cluster[2].hp,30);assert.equal(weapon.combatKills,2);

// Rear artillery can reach the visible sea while its narrow firing arc stays unchanged.
reset();game.state.tool='arty';readyBuild(480,750);isolate();weapon=game.state.structures[0];run('spawnBoat()');
const distantBoat=game.state.boats[0];distantBoat.x=480;distantBoat.y=game.state.bounds.top+80;distantBoat.targetX=480;distantBoat.angle=0;distantBoat.speed=0;
assert.ok(eligible(weapon,distantBoat));assert.ok(!eligible(weapon,contact(weapon,1000,30)));
game.state.enemies=[];game.step(.2);assert.ok(game.state.shells.some(q=>q.owner==='player'&&q.sourceId===weapon.id&&q.ty<run('shoreY(480)')));

// Ordinary infantry must close inside pillbox range; advanced troops may outrange it.
reset();readyBuild(480,690);isolate();weapon=game.state.structures[0];weapon.ammo=0;
const distantRifle=soldier(480,weapon.y-200);distantRifle.speed=0;distantRifle.cool=0;game.state.enemies=[distantRifle];
const untouchedHP=weapon.hp;game.step(3);assert.equal(weapon.hp,untouchedHP);assert.ok(distantRifle.cool<0,'Ordinary riflemen cannot fire from outside their range');
distantRifle.y=weapon.y-130;distantRifle.cool=0;game.step(.05);assert.ok(game.state.shots.some(q=>q.enemy),'Ordinary troops still return fire once close enough');
const advanced=soldier(480,weapon.y-260,'commando');advanced.speed=0;advanced.cool=0;game.state.enemies=[advanced];game.state.shots=[];game.step(.05);
assert.ok(game.state.shots.some(q=>q.enemy),'Commandos can engage beyond pillbox range');
for(const kind of ['rifle','engineer','grenadier'])assert.ok(run(`infantryRange({kind:'${kind}'})`)<game.types.mg.range);
for(const kind of ['commando','heavy','paratrooper'])assert.ok(run(`infantryRange({kind:'${kind}'})`)>game.types.mg.range);

// Rotating one emplacement never changes the template for future placements.
reset();readyBuild(480,560);const aimed=game.state.structures[0],defaultAim=-Math.PI/2;
run('rotate(-Math.PI/2)');assert.equal(game.state.angle,defaultAim);assert.ok(Math.abs(aimed.angle+Math.PI)<1e-8);assert.equal(aimed.headAngle,aimed.angle);
game.state.selected=null;readyBuild(800,560);assert.equal(game.state.structures[1].angle,defaultAim);
aimed.angle=-1.05;aimed.headAngle=-Math.PI;game.state.angle=-Math.PI;game.state.phase='combat';game.state.intensity='surge';game.state.intensityLeft=.01;game.state.spawned=game.wavePlan(1).boats;game.state.spawnClock=1e6;game.state.barrage=1e6;
game.step(1);assert.equal(game.state.phase,'combat');assert.equal(game.state.intensity,'lull');assert.equal(game.state.angle,defaultAim);assert.equal(aimed.angle,-1.05);assert.ok(Math.abs(aimed.headAngle+1.05)<1e-8);assert.equal(game.state.selected,null);
readyBuild(1120,560);assert.equal(game.state.structures[2].angle,defaultAim,'New round placements face the sea');
game.state.selected=null;let consumedScroll=0;
events.get('game:wheel')({deltaY:-100,shiftKey:false,preventDefault:()=>consumedScroll++});assert.equal(game.state.angle,defaultAim);assert.equal(consumedScroll,0,'Page scrolling cannot turn the new placement template');
events.get('game:wheel')({deltaY:-100,shiftKey:true,preventDefault:()=>consumedScroll++});assert.ok(game.state.angle<defaultAim);assert.equal(consumedScroll,1);

// Three transport classes have different capacities, speeds and footprints.
const manifests=[game.boatManifest(1,0),game.boatManifest(1,1),game.boatManifest(8,3)];
assert.deepEqual(manifests.map(m=>m.size),['rib','landing','heavy']);assert.ok(manifests[0].men<=8);assert.ok(manifests[1].men>=9&&manifests[1].men<=15);assert.ok(manifests[2].men>=16&&manifests[2].men<=20);assert.equal(manifests[2].vehicle,'tank');
assert.ok(run('craftProfiles.rib.minSpeed>craftProfiles.landing.maxSpeed'));assert.ok(run('craftProfiles.heavy.halfLength>craftProfiles.landing.halfLength*1.5'));
reset();game.state.wave=8;game.state.spawned=3;isolate();run('spawnBoat()');const tankCarrier=game.state.boats[0];tankCarrier.x=tankCarrier.targetX;tankCarrier.y=tankCarrier.targetY;tankCarrier.unloaded=true;
run('while(state.boats[0].remaining>0)unloadTroop(state.boats[0])');game.step(.1);
assert.equal(tankCarrier.size,'heavy');assert.ok(tankCarrier.vehicleDeployed);assert.ok(game.state.enemies.some(e=>e.kind==='tank'));assert.ok(game.state.enemies.filter(e=>e.transportId===tankCarrier.id).length>=16);run('draw()');

// Incoming craft steer around old wrecks and do not pass through their hulls.
reset();isolate();run('spawnBoat()');const navigator=game.state.boats[0];navigator.x=480;navigator.y=-280;navigator.targetX=480;navigator.targetY=run('shoreY(480)+70');navigator.angle=0;navigator.speed=66;
const oldHull={id:999,kind:'boat',size:'heavy',x:480,y:-60,angle:0,hp:0,maxHp:360,sunk:true,unloaded:true,disembarked:true,water:true,roundsOld:1,men:20,remaining:0};game.state.boats.push(oldHull);
let lateral=0;
for(let t=0;t<10&&!navigator.unloaded;t+=1/30){run('state.t+=1/30;navigateBoat(state.boats[0],1/30)');lateral=Math.max(lateral,Math.abs(navigator.x-480));assert.ok(Math.hypot(navigator.x-oldHull.x,navigator.y-oldHull.y)>=63.9)}
assert.ok(navigator.avoidanceEvents>0);assert.ok(lateral>50);assert.ok(navigator.y>oldHull.y+60);assert.ok(navigator.unloaded);run('draw()');
game.state.boats=[oldHull];oldHull.roundsOld=0;run('ageBoats()');assert.equal(oldHull.roundsOld,1);assert.ok(game.state.boats.includes(oldHull));run('draw()');run('ageBoats()');assert.equal(oldHull.roundsOld,2);assert.ok(game.state.boats.includes(oldHull));run('ageBoats()');assert.equal(game.state.boats.length,0);

// Larger hulls may pass over smaller sunken craft, but not live or equal sized hulls.
assert.equal(run("blocksBoat({size:'heavy'},{size:'rib',sunk:true})"),false);
assert.equal(run("blocksBoat({size:'heavy'},{size:'landing',sunk:true})"),false);
assert.equal(run("blocksBoat({size:'landing'},{size:'rib',sunk:true})"),false);
assert.equal(run("blocksBoat({size:'landing'},{size:'landing',sunk:true})"),true);
assert.equal(run("blocksBoat({size:'rib'},{size:'heavy',sunk:true})"),true);
assert.equal(run("blocksBoat({size:'heavy'},{size:'rib',sunk:false,unloaded:true})"),true);
for(const[largeSize,smallSize]of[['landing','rib'],['heavy','landing']]){
  reset();isolate();run('spawnBoat()');const crossing=game.state.boats[0];crossing.size=largeSize;crossing.x=480;crossing.y=-280;crossing.targetX=480;crossing.targetY=run('shoreY(480)+70');crossing.angle=0;crossing.speed=60;
  const smallerWreck={id:999,kind:'boat',size:smallSize,x:480,y:-60,angle:0,hp:0,sunk:true,unloaded:true,disembarked:true,water:true,roundsOld:1,men:5,remaining:0};game.state.boats.push(smallerWreck);let closest=Infinity;
  for(let t=0;t<10&&!crossing.unloaded;t+=1/30){run('state.t+=1/30;navigateBoat(state.boats[0],1/30)');closest=Math.min(closest,Math.hypot(crossing.x-smallerWreck.x,crossing.y-smallerWreck.y))}
  assert.ok(closest<5);assert.ok(Math.abs(crossing.x-480)<.01);assert.equal(crossing.avoidanceEvents||0,0);assert.ok(crossing.unloaded);assert.ok(game.state.boats.includes(smallerWreck));run('draw()');
}

// Dunes are scattered, vary substantially in size, and use multiple orientations and forms.
reset();assert.ok(game.state.dunes.length>25);assert.ok(new Set(game.state.dunes.map(d=>d.style)).size>=3);
assert.ok(Math.max(...game.state.dunes.map(d=>d.width))/Math.min(...game.state.dunes.map(d=>d.width))>3);
assert.ok(Math.max(...game.state.dunes.map(d=>d.angle))-Math.min(...game.state.dunes.map(d=>d.angle))>4);
assert.ok(new Set(game.state.dunes.map(d=>Math.round(d.y))).size>25);

// Squads spread out after landing and have different survival styles.
isolate();const landingSquads=[];
for(let i=0;i<3;i++){run('spawnBoat()');const b=game.state.boats.at(-1);b.x=b.targetX;b.y=b.targetY;b.unloaded=true;run('while(state.boats.at(-1).remaining>0)unloadTroop(state.boats.at(-1))');landingSquads.push(game.state.enemies.filter(e=>e.transportId===b.id))}
assert.equal(new Set(landingSquads.map(s=>s[0].survivalStyle)).size,3);
assert.ok(Math.max(...landingSquads[0].map(e=>e.rallyX))-Math.min(...landingSquads[0].map(e=>e.rallyX))>70);game.step(.5);assert.ok(game.state.enemies.some(e=>e.mode==='disperse'));run('draw()');

// Cautious troops dash through successive cover positions, then resume their push.
reset();readyBuild(480,690);isolate();game.state.structures[0].ammo=0;game.state.structures[0].hp=1e6;
for(const[x,y]of[[480,300],[500,390],[465,470]])game.state.boats.push({id:x+y,kind:'boat',x,y,angle:0,hp:145,maxHp:145,unloaded:true,disembarked:true,sunk:false,water:false,men:10});
const cautious=soldier(480,255);cautious.survivalStyle='cautious';cautious.usedCoverIds=[];game.state.enemies=[cautious];game.step(18);
assert.ok(cautious.coverRuns>=2);assert.equal(new Set(cautious.usedCoverIds).size,cautious.usedCoverIds.length);assert.ok(cautious.y>335);game.step(120);assert.ok(!game.state.enemies.includes(cautious),'Cover dashes must not stall the wave');

// Pressure cycles never clear the current attackers, and even lulls keep spawning reinforcements.
reset();readyBuild(480,560);const pressureGun=game.state.structures[0];pressureGun.ammo=0;pressureGun.hp=1e6;game.state.hp=1e6;game.startWave();game.state.barrage=1e6;
const survivor=soldier(480,450);survivor.speed=0;game.state.enemies.push(survivor);game.state.intensityLeft=2;game.step(2.1);
assert.equal(game.state.phase,'combat');assert.equal(game.state.intensity,'lull');assert.ok(game.state.enemies.includes(survivor));assert.ok(run('canBuild()'));
const constructionCount=game.state.structures.length;readyBuild(800,560);assert.equal(game.state.structures.length,constructionCount+1,'Build during lower pressure without stopping combat');
element('reloadAll').onclick();assert.ok(pressureGun.supplyJob);assert.ok(game.state.supportCrews.length>=2);
const craftCount=game.state.boats.length;game.state.spawnClock=.01;game.step(.05);assert.ok(game.state.boats.length>craftCount,'Reinforcements keep coming in the lull');const lullInterval=game.state.spawnClock;
game.state.intensityLeft=.01;game.step(.05);assert.equal(game.state.intensity,'surge');assert.equal(game.state.phase,'combat');assert.ok(!run('canBuild()'));game.step(.3);assert.ok(game.state.spawnClock<lullInterval,'Surge arrivals are more concentrated');
const highCount=game.state.structures.length;readyBuild(1120,560);assert.equal(game.state.structures.length,highCount);pressureGun.ammo=0;element('reloadAll').onclick();assert.equal(pressureGun.ammo,0,'Mass refill stays limited to lower pressure');
// Placement shows all existing coverage for the chosen gun class, including artillery blind zones.
reset();game.state.money=10000;readyBuild(480,560);readyBuild(640,560);game.state.tool='arty';readyBuild(800,690);readyBuild(1000,690);game.state.tool='sniper';readyBuild(1120,560);
run("mouse.inside=true;setTool('mg')");assert.equal(run('placementCoverage().length'),2);assert.ok(run("placementCoverage().every(d=>d.type==='mg')"));run('draw()');
run("setTool('arty')");assert.equal(run('placementCoverage().length'),2);assert.ok(run('placementCoverage().every(d=>d.minRange===160)'));run('draw()');
run("setTool('sniper')");assert.equal(run('placementCoverage().length'),1);run('draw()');
run("setTool('select')");assert.equal(run('placementCoverage().length'),0);
run("setTool('mg');state.phase='combat';state.intensity='surge'");assert.equal(run('placementCoverage().length'),0);
run("state.intensity='lull'");assert.equal(run('placementCoverage().length'),2);run('draw()');

// A prominent side notice accurately announces each construction window and its countdown.
reset();assert.ok(html.includes('id="buildNotice"'));assert.equal(element('buildNoticeTitle').textContent,'TIME TO BUILD');
game.state.phase='combat';game.state.intensity='surge';game.state.intensityLeft=30;run('ui()');assert.equal(element('buildNoticeTitle').textContent,'DEFEND THE LINE');assert.ok(element('buildNoticeDetail').textContent.includes('30s'));
game.state.intensity='lull';game.state.intensityLeft=15;run('ui()');assert.equal(element('buildNoticeTitle').textContent,'TIME TO BUILD');assert.ok(element('buildNoticeDetail').textContent.includes('15s'));assert.ok(parseFloat(element('buildNoticeFill').style.width)<100);
game.state.paused=true;run('ui()');assert.equal(element('buildNoticeTitle').textContent,'PAUSED');

// Real construction starts with crews below the screen and cannot operate before they build it.
reset();const constructionBudget=game.state.money;game.place(480,560);const job=game.state.structures[0];
assert.equal(game.state.money,constructionBudget-game.types.mg.cost);assert.equal(job.constructing,true);assert.equal(job.buildProgress,0);assert.equal(job.ammo,0);assert.equal(game.state.builders.length,3);assert.ok(game.state.builders.every(w=>w.y>840));
const firstWorker=game.state.builders[0],entryY=firstWorker.y;game.step(.5);assert.ok(firstWorker.y<entryY);assert.equal(job.buildProgress,0,'Work cannot begin before a crew arrives');run('draw()');
game.state.paused=true;const stoppedY=firstWorker.y;game.step(2);assert.equal(firstWorker.y,stoppedY);game.state.paused=false;
game.step(3);assert.ok(game.state.builders.some(w=>w.mode==='working'));assert.ok(job.buildProgress>0&&job.buildProgress<1);game.step(1.5);assert.ok(job.buildProgress>.16&&job.buildProgress<1);run('draw()');
const trainingTarget=soldier(480,420);game.state.enemies=[trainingTarget];assert.equal(run('shoot(state.structures[0],state.enemies[0])'),false);assert.equal(job.ammo,0);
game.state.selected=job;const levelBefore=job.level;element('upgrade').onclick();assert.equal(job.level,levelBefore);assert.equal(game.resupply(job),false);
game.startWave();game.state.spawnClock=1e6;game.state.barrage=1e6;game.state.intensityLeft=1e6;game.state.enemies=[];
while(job.constructing&&game.state.t<30)game.step(.05);
assert.equal(job.constructing,false);assert.equal(job.buildProgress,1);assert.equal(job.ammo,job.maxAmmo);assert.equal(game.state.builders.length,3);assert.ok(game.state.builders.every(w=>w.mode==='return'));run('draw()');
game.step(5);assert.equal(game.state.builders.length,0,'Crews leave the map after construction');
game.state.enemies=[trainingTarget];game.step(.2);assert.ok(job.ammo<job.maxAmmo,'Finished gun becomes operational');

// Emplacements need crews; emergency barriers and mines deploy immediately.
for(const type of ['sniper','arty','aa','wall','trap','mine']){
  reset();game.state.wave=5;game.state.tool=type;game.place(480,type==='mine'||type==='trap'?300:type==='wall'?400:560);const site=game.state.structures[0];
  if(['wall','trap','mine'].includes(type)){assert.equal(site.constructing,false);assert.equal(game.state.builders.length,0)}else{assert.ok(site.constructing);assert.ok(game.state.builders.length>=2);game.step(20);assert.equal(site.constructing,false,type+' completes construction')}run('draw()');
}

// Cancelling or losing a work site sends its crew home rather than leaving a stuck job.
reset();game.place(480,560);const cancelledSite=game.state.structures[0];game.step(1);element('sell').onclick();assert.ok(!game.state.structures.includes(cancelledSite));game.step(8);assert.equal(game.state.builders.length,0);
reset();game.place(480,560);const destroyedSite=game.state.structures[0];game.startWave();game.state.spawnClock=1e6;game.state.barrage=1e6;game.state.intensityLeft=1e6;destroyedSite.hp=0;game.step(1);assert.ok(!game.state.structures.includes(destroyedSite));assert.ok(game.state.builders.every(w=>w.mode==='return'));game.step(8);assert.equal(game.state.builders.length,0);

// Shot down helicopters spiral before impact, then damage ground units and defences.
reset();readyBuild(480,690);isolate();game.state.wave=6;run('spawnHelicopter(1)');const falling=game.state.enemies[0];falling.x=480;falling.y=680;falling.heading=.3;falling.hp=1;const crashGun=game.state.structures[0];crashGun.ammo=0;
run('hurt(state.enemies[0],100,state.structures[0])');assert.equal(falling.crashing,true);assert.equal(game.state.wrecks.length,0);assert.equal(crashGun.combatKills,1);const initialHeading=falling.heading,initialX=falling.x;
run('updateCrash(state.enemies[0],.4)');assert.notEqual(falling.heading,initialHeading);assert.notEqual(falling.x,initialX);assert.ok(game.state.particles.some(p=>p.kind==='smoke'));
const crashVictim=soldier(falling.x,falling.y);crashVictim.hp=50;game.state.enemies.push(crashVictim);falling.crashSpeed=0;falling.crashLeft=.01;run('updateCrash(state.enemies[0],.02)');assert.equal(falling.hp,0);assert.ok(crashVictim.hp<=0);assert.ok(crashGun.hp<crashGun.maxHp);assert.equal(crashGun.combatKills,2);assert.ok(game.state.wrecks.some(w=>w.kind==='gunship'));run('draw()');
reset();isolate();game.state.wave=5;run('spawnHelicopter(1)');const seaCrash=game.state.enemies[0];seaCrash.x=480;seaCrash.y=run('shoreY(480)-120');seaCrash.hp=1;run('hurt(state.enemies[0],500)');seaCrash.crashLeft=.01;seaCrash.crashSpeed=0;run('updateCrash(state.enemies[0],.02)');assert.ok(game.state.wrecks[0].water);assert.ok(game.state.particles.some(p=>p.kind==='water'));run('draw()');

// A supply order creates runners, waits for arrival and loading, and never duplicates crews.
reset();readyBuild(480,560);const supplied=game.state.structures[0];supplied.ammo=0;assert.ok(game.resupply(supplied));assert.equal(game.state.supportCrews.length,2);const supplyStart=game.state.supportCrews[0].y;game.step(.3);assert.ok(game.state.supportCrews[0].y<supplyStart);assert.equal(supplied.ammo,0);assert.equal(game.resupply(supplied),false);game.step(8);assert.equal(supplied.ammo,supplied.maxAmmo);assert.ok(game.state.supportCrews.every(w=>w.mode==='return'));game.step(8);assert.equal(game.state.supportCrews.length,0);
supplied.ammo=0;game.resupply(supplied);supplied.hp=0;game.step(12);assert.equal(supplied.ammo,0);assert.equal(game.state.supportCrews.length,0,'Destroyed guns cancel their delivery');

// Crews escape before a gun detonates, die nearby, and leave persistent ruined emplacements.
reset();readyBuild(480,690);isolate();const doomed=game.state.structures[0];doomed.hp=0;game.step(.1);assert.ok(doomed.destroying);assert.equal(game.state.supportCrews.filter(w=>w.purpose==='escape').length,3);assert.equal(game.state.wrecks.length,0);run('draw()');game.step(2);assert.ok(!game.state.structures.includes(doomed));assert.equal(game.state.bodies.filter(b=>b.kind==='defender').length,3);const ruin=game.state.wrecks.find(w=>w.kind==='defence');assert.ok(ruin&&ruin.type==='mg');game.step(10);assert.ok(game.state.wrecks.includes(ruin));run('draw()');

// Longer lulls, honest placement feedback and smooth cyclic lighting.
reset();run('beginLull()');assert.equal(game.state.intensityLeft,90);assert.equal(game.state.wave,2);assert.deepEqual(Array.from(game.state.daylight),[1,0,0]);game.state.phase='build';game.step(12);assert.ok(game.state.daylight[1]>.6&&game.state.daylight[1]<.7);game.state.wave=3;game.step(.05);assert.ok(game.state.daylight[2]<.01);game.step(60);assert.ok(game.state.daylight[2]>.99);run('draw()');game.state.wave=4;game.step(60);assert.ok(game.state.daylight[0]>.99);assert.ok(Math.abs(game.state.daylight.reduce((a,b)=>a+b,0)-1)<1e-8);
reset();assert.equal(run("placementError('mg',480,690)"),'');assert.ok(run("placementError('mg',480,-100)"));run('mouse.inside=true;mouse.x=480;mouse.y=-100;draw()');assert.equal(element('game').style.cursor,'not-allowed');run('mouse.y=690;draw()');assert.equal(element('game').style.cursor,'crosshair');game.state.money=0;assert.ok(run("placementError('mg',480,690)"));run('draw()');
// New infantry unlocks are delivered by real landing manifests.
assert.equal(game.wavePlan(2).rockets,false);assert.equal(game.wavePlan(3).rockets,true);assert.equal(game.wavePlan(3).flamers,false);assert.equal(game.wavePlan(4).flamers,true);assert.equal(game.wavePlan(3).engineers,false);assert.equal(game.wavePlan(4).engineers,true);
reset();isolate();game.state.wave=4;const newKinds=new Set();for(let i=0;i<20;i++){run('unloadTroop({men:20,remaining:20-'+i+',x:480,y:100,angle:0,size:"heavy",id:800,seed:1})');newKinds.add(game.state.enemies.at(-1).kind)}assert.ok(newKinds.has('rocket')&&newKinds.has('flamer')&&newKinds.has('engineer'));

// Rocket troops stop to aim, fire after the delay, and misfire if killed while aiming.
reset();readyBuild(480,690);isolate();game.state.structures[0].ammo=0;const rocketeer=soldier(480,430,'rocket');rocketeer.cool=0;rocketeer.hp=50;game.state.enemies=[rocketeer];game.step(1);assert.equal(rocketeer.y,430);assert.ok(rocketeer.rocketAim>.9);assert.equal(game.state.shells.length,0);run('hurt(state.enemies[0],100)');assert.equal(game.state.shells.length,1);const stray=game.state.shells[0];assert.ok(stray.rocket&&stray.owner==='crash');assert.ok(stray.tx!==480||stray.ty!==690);run('draw()');
reset();readyBuild(480,690);isolate();const rocketGun=game.state.structures[0];rocketGun.ammo=0;const aimedRocket=soldier(480,430,'rocket');aimedRocket.cool=0;game.state.enemies=[aimedRocket];game.step(1.7);assert.equal(game.state.shells.length,0);game.step(.3);assert.ok(game.state.shells.some(q=>q.rocket&&q.owner==='enemy'));game.step(1.2);assert.ok(rocketGun.hp<rocketGun.maxHp);

// Flamethrowers destroy a pillbox quickly, and their fuel ignites nearby infantry.
reset();readyBuild(480,690);isolate();const flameGun=game.state.structures[0];flameGun.ammo=0;const flamethrower=soldier(480,625,'flamer');flamethrower.cool=0;game.state.enemies=[flamethrower];game.step(2.4);assert.ok(flameGun.hp<=0,'Close flamethrower burns out a pillbox');run('draw()');
reset();isolate();const fuel=soldier(480,400,'flamer'),burning=soldier(560,400);fuel.hp=1;burning.speed=0;burning.hp=1000;game.state.enemies=[fuel,burning];run('hurt(state.enemies[0],10)');assert.equal(burning.burnLeft,5);const burnHP=burning.hp;game.step(2);assert.ok(burning.hp<burnHP-20);assert.ok(game.state.particles.some(p=>p.kind==='fire'));run('draw()');

// Offshore artillery is tied to visible ships, followed by destroyers and carrier aircraft.
reset();isolate();for(let w=1;w<=8;w++){game.state.wave=w;run('spawnWarship();bombard()')}assert.equal(game.state.boats.length,0);assert.equal(game.state.shells.length,0);
game.state.wave=9;run('spawnWarship()');assert.equal(game.state.boats[0].size,'frigate');run('navalFire(state.boats[0])');assert.ok(game.state.shells.every(q=>q.ty>=run(`shoreY(${q.tx})`)+99));game.state.wave=11;run('spawnWarship()');assert.equal(game.state.boats.at(-1).size,'destroyer');game.state.shells=[];run('navalFire(state.boats.at(-1))');assert.equal(game.state.shells.length,3);run('draw()');
reset();readyBuild(480,690);isolate();game.state.structures[0].ammo=0;game.state.wave=13;run('spawnWarship()');const carrier=game.state.boats[0];assert.equal(carrier.size,'carrier');carrier.entering=false;carrier.x=480;carrier.y=-380;carrier.angle=-Math.PI/2;carrier.patrolDirection=1;carrier.launchClock=.01;game.step(.1);const jet=game.state.enemies.find(e=>e.kind==='plane');assert.ok(jet&&jet.launchFrom===carrier.id);assert.ok(Math.hypot(jet.x-carrier.x,jet.y-carrier.y)<760);const jetX=jet.x;game.step(2);assert.ok(jet.speed>150);assert.ok(Math.abs(jet.x-jetX)>100);run('draw()');game.step(11);assert.ok(jet.bombed);assert.ok(game.state.structures[0].hp<game.state.structures[0].maxHp);
game.state.phase="build";game.state.wave=13;game.state.tool='aa';readyBuild(800,690);const jetTarget={id:999,kind:'plane',x:800,y:400,hp:110,maxHp:110,heading:1,flightAge:1,speed:180};game.state.enemies=[jetTarget];assert.ok(run('targetable(state.structures.at(-1),state.enemies[0])'));run('shoot(state.structures.at(-1),state.enemies[0])');assert.ok(jetTarget.hp<110);run('draw()');

reset();for(let w=9;w<=13;w++){game.state.wave=w;run('spawnWarship()')}assert.ok(game.state.boats.some(b=>b.size==='carrier'));assert.ok(game.state.boats.filter(b=>!b.withdrawing&&!b.sunk).length<=4,'Fleet limit cannot prevent a newly unlocked ship');run('draw()');

// Every warship class can sail in from either side without turning back off screen.
for(const wave of [9,11,13])for(const side of [0,1]){
  reset();game.state.wave=wave;game.state.navalArrivals=side;isolate();run('spawnWarship()');
  const ship=game.state.boats[0],bounds=game.state.bounds,x=ship.x;
  assert.equal(ship.entrySide,side?'right':'left');assert.ok(side?x>bounds.right:x<bounds.left);
  run('updateWarship(state.boats[0],.5)');assert.ok(side?ship.x<x:ship.x>x);assert.equal(game.state.shells.length,0);assert.equal(game.state.enemies.length,0);
  for(let i=0;i<140;i++)run('updateWarship(state.boats[0],.5)');
  assert.ok(!ship.entering);assert.ok(ship.x>bounds.left&&ship.x<bounds.right);assert.ok(run('isWater(state.boats[0].x,state.boats[0].y)'));run('draw()');
  assert.ok(wave===13?game.state.enemies.some(e=>e.kind==='plane'):game.state.shells.length>0);
}

// A tent works as the opening defence and maintains a finite, replenishing front line.
reset();game.state.tool='tent';game.place(480,690);assert.equal(game.state.structures[0].type,'tent');game.step(15);assert.equal(game.state.structures[0].constructing,false);game.startWave();assert.equal(game.state.phase,'combat');isolate();game.step(1.3);assert.equal(game.state.defenders.length,1);const friendly=game.state.defenders[0],grassY=friendly.stationY;game.step(4);assert.ok(Math.abs(friendly.y-grassY)<4);const infantryTarget=soldier(friendly.x,grassY-90);infantryTarget.cool=1e6;infantryTarget.speed=0;game.state.enemies=[infantryTarget];const friendlyTargetHP=infantryTarget.hp;game.step(3);assert.ok(infantryTarget.hp<friendlyTargetHP);run('draw()');game.state.enemies=[];game.step(30);assert.equal(game.state.defenders.length,6);friendly.hp=0;game.step(5);assert.equal(game.state.defenders.length,6);assert.ok(game.state.bodies.some(b=>b.kind==='defender'));run('draw()');

// All star fortification silhouettes, night glows and irregular water render safely.
reset();readyBuild(480,690);const visualGun=game.state.structures[0];game.state.daylight=[0,0,1];visualGun.flash=1;run('lingeringFire(500,500);particle(500,500,"fire",30)');for(let stars=0;stars<=5;stars++){visualGun.stars=stars;game.state.t=stars*4.3;run('draw()')}assert.ok(game.state.oceanSwells.length>50);assert.ok(new Set(game.state.oceanSwells.map(w=>Math.round(w.length))).size>25);assert.ok(new Set(game.state.oceanSwells.map(w=>Math.round(w.y))).size>40);
console.log('PASS: rocket aiming and death misfires, flamethrower damage and burning casualties, earlier engineers, naval progression and artillery gating, carrier jet takeoffs and flak, troop tents and replenishing defenders, fortified star ranks, natural swells, surf and night glows.');
console.log('PASS: spinning helicopter impacts, water crashes, physical resupply crews, evacuation casualties, persistent gun ruins, placement feedback, extended build windows, lighting cycle and animated water rendering.');
console.log('PASS: combat, economy, resupply clicks, ammo, heat, damage penalties, tracking, boats, water spray, cover AI, commandos, vehicles, traps, casualties, expanding world and defeat.');
console.log('PASS: stalled cover regression, wounded and edge advances, speed controls, artillery holds, crew visibility, return fire, blood, crater variation, lingering smoke, crash avoidance and enemy engineers.');
console.log('PASS: wide opening, deeper curved coast, boat wakes and beaching scrapes, soaking blood, helicopter headings, hovering, parachute drops, research on defeat and selectable operations.');
console.log('PASS: curved build edge, expanded deployment area, sniper targeting, mass resupply, five star promotions, tracer ranks and artillery kill attribution.');
console.log('PASS: distinct gun ranges and arcs, artillery blind zone and splash, air only flak, and sniper acquisition resets.');
console.log('PASS: rear artillery reaches the sea with a narrow arc; ordinary infantry close before firing while advanced troops retain longer range.');
console.log('PASS: round placement orientation, scroll isolation, three carrier classes, tank deployment, wreck avoidance and settling, scattered dunes, squad dispersal and cover dashes.');
console.log('PASS: continuous pressure, overlapping attackers, lull construction and resupply, persistent light reinforcements and concentrated surges.');
console.log('PASS: larger hulls cross smaller sunken craft and class matched coverage is visible during placement.');
console.log('PASS: build window side notice, countdown and pause state.');
console.log('PASS: crews arrive from the bottom, staged construction, inactive unfinished guns, building through surges, all structure types, cancellation and crew cleanup.');
