const assert=require('node:assert/strict');
const {harness}=require('./test-harness.cjs');
const h=harness();h.isolate();
h.run(`globalThis.originalRandom=Math.random;Math.random=()=>.1;spawnBoat();Math.random=originalRandom;
  globalThis.landingBoat=state.boats[0];landingBoat.x=480;landingBoat.y=shoreY(480)-craftProfile(landingBoat).halfLength-50;landingBoat.targetX=landingBoat.x;landingBoat.targetY=landingBoat.y;landingBoat.angle=0;landingBoat.men=12;landingBoat.remaining=12`);
assert.ok(h.run('landingBoat.offshoreDrop'));h.run('navigateBoat(landingBoat,.05)');assert.ok(h.run('landingBoat.unloaded'));
for(let i=0;i<12;i++)h.run('unloadTroop(landingBoat)');
assert.equal(h.game.state.enemies.length,12);assert.ok(h.game.state.enemies.every(e=>e.wading));assert.ok(h.run('state.enemies.every(e=>isWater(e.x,e.y))'));
const xs=h.game.state.enemies.map(e=>e.wadeTargetX);assert.ok(Math.max(...xs)-Math.min(...xs)>200);assert.ok(h.run('landingBoat.departing&&landingBoat.disembarked&&landingBoat.remaining===0'));
const troops=[...h.game.state.enemies];h.run('draw()');for(let i=0;i<700;i++)h.game.step(.05);
assert.ok(troops.every(e=>!e.wading),'Every soldier must reach the beach');assert.ok(troops.every(e=>e.y>h.run('shoreY('+e.x+')')));
const spread=troops.map(e=>e.x);assert.ok(Math.max(...spread)-Math.min(...spread)>120,'Waders should fan out');
for(let i=0;i<1200&&!h.run('landingBoat.gone');i++)h.run('departLandingBoat(landingBoat,.05)');assert.ok(h.run('landingBoat.gone'));assert.equal(h.game.state.kills,0,'Departing transports must not award kills');
// Vehicle carriers still unload directly onto the beach.
h.run(`state.boats=[];state.wave=8;state.spawned=0;Math.random=()=>.1;for(let i=0;i<20;i++)spawnBoat();Math.random=originalRandom`);
assert.ok(h.game.state.boats.filter(b=>b.vehicle||b.size==='heavy').every(b=>!b.offshoreDrop));
console.log('PASS: random offshore drops, visible wading, wide dispersal, guaranteed shore progress, departing empty boats and normal vehicle landings.');
