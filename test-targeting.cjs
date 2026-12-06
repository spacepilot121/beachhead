const assert=require('node:assert/strict');
const {harness}=require('./test-harness.cjs');
const h=harness();h.game.state.wave=5;const aa=h.ready('aa',480,690);h.isolate();
h.run(`globalThis.contact={id:999,kind:'gunship',x:480,y:350,hp:100,maxHp:100,altitude:1};globalThis.gun=state.structures[0]`);
for(const [kind,props,allowed] of [
  ['gunship',{altitude:1},true],['gunship',{altitude:0,flightMode:'landed'},false],
  ['plane',{onDeck:true,altitude:0},false],['plane',{onDeck:false,altitude:1},true],
  ['paratrooper',{airborne:true},true],['rifle',{},false],['boat',{},false],['tank',{},false]
]){h.run(`contact={id:999,x:480,y:350,hp:100,maxHp:100,kind:${JSON.stringify(kind)},...${JSON.stringify(props)}}`);assert.equal(h.run('targetable(gun,contact)'),allowed);}
h.game.state.structures[0].x=240;h.game.state.phase='build';h.ready('arty',480,690);h.run('gun=state.structures[1];contact={id:1000,kind:"rifle",x:480,y:shoreY(480)+25,hp:100,maxHp:100}');
const ammo=h.game.state.structures[1].ammo;assert.equal(h.run('shoot(gun,contact)'),false);assert.equal(h.game.state.structures[1].ammo,ammo);
h.run('contact.y=shoreY(480)-25');assert.ok(h.run('targetable(gun,contact)'));assert.ok(h.run('shoot(gun,contact)'));assert.ok(h.run('state.shells.at(-1).seaOnly&&isWater(state.shells.at(-1).tx,state.shells.at(-1).ty)'));
h.run(`globalThis.beachTroop={id:1001,kind:'rifle',x:480,y:shoreY(480)+5,hp:100,maxHp:100};
  globalThis.wader={id:1002,kind:'rifle',x:480,y:shoreY(480)-5,hp:100,maxHp:100};
  state.enemies=[beachTroop,wader];explosion(480,shoreY(480)-10,74,95,'player',gun.id,true)`);
assert.equal(h.run('beachTroop.hp'),100);assert.ok(h.run('wader.hp<100'));
h.game.state.phase='build';h.ready('sniper',480,560);h.run(`gun=state.structures[2];contact={id:1003,kind:'boat',x:480,y:shoreY(480)-35,hp:145,maxHp:145,unloaded:false}`);
assert.ok(h.run('targetable(gun,contact)'));assert.ok(h.run('shoot(gun,contact)'));assert.ok(h.run('contact.hp<145'));
h.run('contact.y=shoreY(480)-180');assert.equal(h.run('targetable(gun,contact)'),false);h.run('contact.y=shoreY(480)+30;contact.unloaded=true');assert.ok(h.run('targetable(gun,contact)'));
h.run('contact.kind="rifle"');assert.ok(h.run('targetable(gun,contact)'));h.run('contact.kind="tank"');assert.equal(h.run('targetable(gun,contact)'),false);
console.log('PASS: airborne only flak, sea only artillery and splash, sniper infantry and shoreline boat targets, rejected shots preserve ammunition.');
