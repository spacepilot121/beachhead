const assert=require('node:assert/strict');
const {harness}=require('./test-harness.cjs');
let h=harness();
// Every helicopter role has its own speed, silhouette and weapon behaviour.
h.game.state.wave=6;h.isolate();h.run("spawnHelicopter(1,'scout');spawnHelicopter(2,'missile');spawnHelicopter(3,'transport')");
const [scout,missile,transport]=h.game.state.enemies;assert.ok(scout.speed>transport.speed&&transport.speed>missile.speed);assert.ok(h.run('helicopterProfiles.scout.scale<helicopterProfiles.missile.scale'));
h=harness();const gun=h.ready();gun.ammo=0;h.isolate();h.game.state.wave=5;h.run("spawnHelicopter(1,'scout')");let heli=h.game.state.enemies[0];heli.x=480;heli.y=530;heli.heading=Math.PI/2;heli.destination={x:480,y:590};heli.cool=0;h.game.step(.05);assert.ok(h.game.state.shots.some(s=>s.enemy));assert.equal(h.game.state.shells.length,0);assert.ok(gun.hp<gun.maxHp);h.run('draw()');
h=harness();h.ready().ammo=0;h.isolate();h.game.state.wave=5;h.run("spawnHelicopter(2,'missile')");heli=h.game.state.enemies[0];heli.x=480;heli.y=200;heli.cool=0;h.game.step(.05);assert.equal(h.game.state.shells.filter(s=>s.rocket).length,2);assert.equal(h.game.state.shots.length,0);h.run('draw()');
h=harness();h.isolate();h.game.state.wave=6;h.run("spawnHelicopter(1,'transport')");heli=h.game.state.enemies[0];heli.x=480;heli.y=200;heli.destination={x:480,y:200};heli.heading=Math.PI/2;const cargo=heli.dropRemaining;let landed=false,grounded=false,fastDeparture=false;
for(let i=0;i<240;i++){h.game.step(.05);landed||=heli.flightMode==='landed';grounded||=heli.altitude===0;fastDeparture||=heli.flightMode==='exit'&&heli.currentSpeed>150}
assert.ok(landed&&grounded&&fastDeparture);assert.equal(heli.dropRemaining,0);assert.equal(h.game.state.enemies.filter(e=>e.kind==='shock').length,cargo);assert.ok(h.game.state.enemies.filter(e=>e.kind==='shock').every(e=>e.speed>=34&&!e.airborne));assert.equal(h.game.state.shells.length,0);h.run('draw()');h.game.step(80);assert.ok(!h.game.state.enemies.includes(heli));

// The enlarged ships have proportionate hulls, strength and independently rotating turrets.
h=harness();assert.equal(h.run('navalProfiles.carrier.halfLength'),145*5);assert.equal(h.run('navalProfiles.destroyer.halfLength'),102*3);assert.ok(h.run('navalProfiles.carrier.hp>=18000'));h.game.state.wave=13;h.run('spawnWarship()');const carrier=h.game.state.boats[0];assert.ok(carrier.y<h.run('shoreY(480)-350'));assert.equal(carrier.turrets.length,4);h.run('spawnWarship()');assert.equal(h.game.state.boats.length,1);h.run('draw()');
h=harness();h.ready();h.game.state.wave=11;h.run('spawnWarship()');let ship=h.game.state.boats[0];ship.x=480;ship.y=-260;ship.entering=false;ship.angle=-Math.PI/2;const oldHeading=ship.turrets[0].heading;h.game.state.structures[0].x=780;h.run('aimNavalTurrets(state.boats[0],1)');assert.notEqual(ship.turrets[0].heading,oldHeading);h.run('navalFire(state.boats[0])');assert.equal(h.game.state.shells.length,3);assert.ok(h.game.state.shells.some(q=>q.sx!==ship.x));h.game.state.daylight=[0,0,1];h.run('draw()');

// Reciprocal navigation steers landing craft around both live warships and naval wrecks.
for(const sunk of [false,true]){
  h=harness();h.game.state.wave=1;h.run('spawnBoat()');const rib=h.game.state.boats[0];Object.assign(rib,{size:'rib',x:480,y:-480,targetX:480,targetY:120,angle:0,speed:72,remaining:0,disembarked:true});
  h.game.state.boats.push({id:900,kind:'boat',naval:true,size:'frigate',x:480,y:-220,angle:-Math.PI/2,sunk,unloaded:sunk,disembarked:true,water:true,hp:sunk?0:900,maxHp:900});let sideways=0;
  for(let i=0;i<700&&!rib.unloaded;i++){h.run('navigateBoat(state.boats[0],.05)');assert.equal(h.run('hullsOverlap(state.boats[0],state.boats[1],state.boats[0].x,state.boats[0].y,0)'),false);sideways=Math.max(sideways,Math.abs(rib.x-480))}
  assert.ok(sideways>50);assert.ok(rib.y>0,'Landing craft makes progress past the naval hull');h.run('draw()');
}
// A warship holds its course while a smaller live vessel clears its path.
h=harness();h.game.state.wave=9;h.run('spawnWarship()');ship=h.game.state.boats[0];Object.assign(ship,{x:150,y:-280,angle:-Math.PI/2,entering:false,patrolDirection:1,patrolY:-280});h.game.state.boats.push({id:901,kind:'boat',size:'landing',x:480,y:-280,angle:0,sunk:false,unloaded:false,hp:145,maxHp:145,targetX:480,targetY:120,speed:40,seed:1});
for(let i=0;i<700;i++){h.run('moveWarshipHull(state.boats[0],{x:900,y:-280},.05,45);navigateBoat(state.boats[1],.05)');assert.equal(h.run('hullsOverlap(state.boats[0],state.boats[1],state.boats[0].x,state.boats[0].y,0)'),false);assert.ok(Math.abs(ship.y+280)<.001)}
assert.ok(ship.x>700,'Warship proceeds after the smaller hull gives way');h.run('draw()');

// A giant carrier clears a wrecked destroyer and chooses a free offshore station.
h=harness();h.game.state.wave=13;h.game.expandWorld();h.run('spawnWarship()');ship=h.game.state.boats[0];Object.assign(ship,{x:-1000,y:-1200,angle:-Math.PI/2,entering:false,patrolDirection:1,patrolY:-1200});h.game.state.boats.push({id:902,kind:'boat',naval:true,size:'destroyer',x:400,y:-1200,angle:-Math.PI/2,sunk:true,unloaded:true,hp:0,maxHp:4800});
for(let i=0;i<3200;i++){h.run('moveWarshipHull(state.boats[0],{x:900,y:-1200},.05,35)');assert.equal(h.run('hullsOverlap(state.boats[0],state.boats[1],state.boats[0].x,state.boats[0].y,0)'),false)}
assert.ok(ship.x>700);assert.ok(Math.abs(ship.y+1200)>200);

// Artillery can hit the nearest part of a giant hull even when its centre is out of range.
h=harness();const coastalGun=h.ready('arty',480,560);h.isolate();h.game.state.wave=13;h.game.expandWorld();h.run('spawnWarship()');ship=h.game.state.boats[0];Object.assign(ship,{x:480,y:-1250,angle:-Math.PI/2,entering:false,patrolDirection:1,patrolY:-1250});assert.ok(Math.hypot(coastalGun.x-ship.x,coastalGun.y-ship.y)>coastalGun.range);assert.ok(h.run('targetable(state.structures[0],state.boats[0])'));h.run('shoot(state.structures[0],state.boats[0])');h.game.step(1);assert.ok(ship.hp<ship.maxHp);h.run('draw()');

// A real branching map uses connected, non overlapping positions and preserves old research.
h=harness();assert.equal(h.run('RESEARCH.length'),77);const positions=h.run('Array.from(researchMapLayout().values())');assert.equal(positions.length,77);for(const point of positions){assert.ok(point.x>100&&point.x<3100&&point.y>100&&point.y<3100)}
const oldRanks=h.run('Object.fromEntries(RESEARCH.filter(n=>!n.doctrine).map(n=>[n.id,Math.min(2,n.max)]))'),migration=harness(JSON.stringify({version:1,points:37,ranks:oldRanks}));assert.equal(migration.run('profile.points'),37);for(const [id,rank] of Object.entries(oldRanks))assert.equal(migration.run('profile.ranks['+JSON.stringify(id)+']'),rank);
for(let i=0;i<positions.length;i++)for(let j=i+1;j<positions.length;j++)assert.ok(Math.hypot(positions[i].x-positions[j].x,positions[i].y-positions[j].y)>125,'Map nodes must have room for their icons');
h.run('openResearch()');assert.ok(h.element('researchBranches').innerHTML.includes('research-wires'));assert.ok(h.element('researchBranches').innerHTML.includes('command-core'));assert.equal((h.element('researchBranches').innerHTML.match(/data-research=/g)||[]).length,77);h.element('researchZoomIn').onclick();assert.ok(h.run('researchZoom')>.75);h.element('researchOverview').onclick();assert.ok(h.run('researchZoom')<.45);h.element('researchFilter').onchange({target:{value:'arty'}});assert.ok(h.element('researchBranches').innerHTML.includes('dimmed'));assert.equal(h.run('researchZoom'),.8);

// Unique doctrines change combat instead of simply adding more stat ranks.
h=harness();h.run('profile.ranks={crossfire:1,cluster_shells:1,proximity_fuses:1,priority_intel:1,blast_shelters:1,rapid_replacements:1,emergency_reserves:1}');h.game.reset();h.game.state.money=10000;h.ready('mg',450,690);h.ready('mg',550,690);h.isolate();const victim={id:999,kind:'rifle',x:500,y:520,hp:1000,maxHp:1000,angle:1};h.game.state.enemies=[victim];h.run('shoot(state.structures[0],state.enemies[0])');assert.ok(Math.abs((1000-victim.hp)-h.game.types.mg.damage*1.2)<.01);
h.game.state.phase='build';const arty=h.ready('arty',800,690);victim.x=800;victim.y=h.run('shoreY(800)-60');h.run('shoot(state.structures.at(-1),state.enemies[0])');assert.ok(h.game.state.shells.at(-1).r>h.game.types.arty.splash);assert.equal(h.run("sniperLockTime({kind:'rocket'})"),.6);assert.equal(h.run("sniperLockTime({kind:'rifle'})"),1.2);
const wall=h.ready('wall',450,635);assert.equal(h.run('blastProtection(state.structures[0])'),.75);h.game.state.structures.filter(d=>d.type==='wall').forEach(d=>d.hp=0);assert.equal(h.run('blastProtection(state.structures[0])'),1);
h.isolate();h.game.state.structures[0].ammo=0;h.game.state.hp=20;const money=h.game.state.money;h.run('emergencyReserves()');assert.equal(h.game.state.money,money+200);assert.ok(h.game.state.structures[0].supplyJob);h.run('emergencyReserves()');assert.equal(h.game.state.money,money+200);
h.game.state.phase='build';h.game.state.wave=5;const flak=h.ready('aa',1100,690);const air1={id:1001,kind:'plane',x:1100,y:500,hp:300,maxHp:300},air2={id:1002,kind:'plane',x:1120,y:505,hp:300,maxHp:300};h.game.state.enemies=[air1,air2];h.run('shoot(state.structures.at(-1),state.enemies[0])');assert.ok(air2.hp<300);
h=harness();h.run('profile.ranks={rapid_replacements:1}');h.game.reset();h.ready('tent');h.isolate();h.game.step(1.3);assert.ok(h.game.state.structures[0].spawnTimer<=2);
h=harness();h.run('profile.ranks={field_intelligence:1};profile.bestWave=1');h.game.reset();h.game.state.wave=3;h.game.state.kills=40;h.run('finishRun()');assert.equal(h.game.state.runPoints,16);
// Chinook transports unload from the rear ramp at every heading and render through the landing cycle.
for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2,.65]){
  h=harness();h.game.state.wave=6;h.isolate();h.run("spawnHelicopter(1,'transport')");const chinook=h.game.state.enemies[0];Object.assign(chinook,{x:480,y:300,heading,angle:heading,flightMode:'landed',altitude:0,dropRemaining:6});h.run('unloadShockTroop(state.enemies[0]);unloadShockTroop(state.enemies[0])');const troops=h.game.state.enemies.filter(e=>e.kind==='shock');assert.equal(troops.length,2);assert.equal(chinook.dropRemaining,4);
  for(const troop of troops){const behind=(troop.x-chinook.x)*Math.cos(heading)+(troop.y-chinook.y)*Math.sin(heading);assert.ok(behind<-45,'Shock troops should emerge behind the transport');assert.ok(!troop.airborne)}
  for(const mode of ['descending','landed','ascending','exit']){chinook.flightMode=mode;h.run('draw()')}
  chinook.crashing=true;chinook.crashDuration=4;chinook.crashLeft=2;h.run('draw()');
}
console.log('PASS: three helicopter roles, tandem rotor transport rendering, rear ramp deployment at different headings, fast exits, giant rear carrier and larger destroyers, aiming naval turrets, reciprocal hull avoidance, branching research geometry, pan and zoom controls and eight distinct doctrines.');
