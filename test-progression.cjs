const assert=require("node:assert/strict");
const {harness}=require("./test-harness.cjs");
let h=harness();
assert.equal(h.run('RESEARCH.length'),74);assert.ok(h.run('RESEARCH.reduce((sum,n)=>sum+n.max,0)')>250);
assert.equal(h.game.state.wave,1);assert.equal(h.game.state.money,1200);assert.equal(h.game.state.frontIndex,0);
h.ready();h.isolate();h.game.state.wave=3;h.game.state.kills=40;h.game.state.elapsed=100;h.game.state.hp=0;h.game.step(.02);
assert.equal(h.game.state.phase,'over');assert.equal(h.game.state.frontIndex,0);assert.ok(h.game.state.techOpen);assert.equal(h.run('profile.points'),15);assert.equal(h.run('profile.runs'),1);assert.equal(h.run('profile.bestWave'),3);assert.equal(h.element('techScreen').classList.contains('hidden'),false);
h.run('finishRun()');assert.equal(h.run('profile.points'),15,'Run rewards can only be claimed once');h.game.step(50);assert.equal(h.run('profile.points'),15);
assert.equal(h.run("buyResearch('mg_stars')"),false,'Star research requires earlier nodes');assert.equal(h.run("buyResearch('mg_damage')"),true);assert.equal(h.run('profile.points'),11);assert.equal(h.run("buyResearch('mg_damage')"),false,'Escalating ranks cannot overspend points');
assert.equal(h.run("buyResearch('mg_cost')"),true);assert.equal(h.run("buyResearch('mg_ammo')"),true);h.run('profile.points=200');assert.equal(h.run("buyResearch('mg_stars')"),true);
const savedProfile=h.saved.get('beachhead.research.v1'),reloaded=harness(savedProfile);assert.equal(reloaded.run('profile.ranks.mg_stars'),1);assert.equal(reloaded.run('profile.points'),194);
h.game.reset();assert.equal(h.game.state.wave,1);assert.equal(h.game.state.frontIndex,0);const veteran=h.ready();assert.equal(veteran.stars,1);assert.equal(veteran.combatKills,0);assert.equal(veteran.invested,143);assert.ok(veteran.damage>h.game.types.mg.damage*1.1);assert.ok(veteran.maxAmmo>h.game.types.mg.ammo);h.run('creditKills(state.structures[0],10)');assert.equal(veteran.stars,2,'Combat promotions still work after a starting star');
h.isolate();const oldPoints=h.run('profile.points');assert.equal(h.run("buyResearch('mg_damage')"),false);assert.equal(h.run('profile.points'),oldPoints);h.run('openResearch()');const oldTime=h.game.state.t;h.game.step(2);assert.equal(h.game.state.t,oldTime,'Research pauses the current fight');h.run('closeResearch()');h.game.step(.1);assert.ok(h.game.state.t>oldTime);

// Every magazine has one automatic reload roll; successful orders still need real crews.
h=harness();h.run('profile.ranks.mg_auto=1');h.game.reset();const autoGun=h.ready();h.isolate();autoGun.ammo=0;h.run('globalThis.rolls=0;Math.random=()=>{rolls++;return .99};automaticReload(state.structures[0])');assert.equal(h.run('rolls'),1);assert.equal(h.game.state.supportCrews.length,0);for(let i=0;i<100;i++)h.run('automaticReload(state.structures[0])');assert.equal(h.run('rolls'),1,'No repeated random rolls while a failed magazine stays empty');
assert.ok(h.game.resupply(autoGun));h.game.step(6);assert.equal(autoGun.ammo,autoGun.maxAmmo);assert.equal(autoGun.autoRollSpent,false);autoGun.ammo=0;h.run('Math.random=()=>0;automaticReload(state.structures[0])');assert.ok(autoGun.supplyJob);assert.equal(autoGun.ammo,0);h.game.step(6);assert.equal(autoGun.ammo,autoGun.maxAmmo);
h=harness();h.run('profile.ranks.arty_auto=5');h.game.reset();const automaticArtillery=h.ready('arty');h.isolate();automaticArtillery.ammo=0;h.run('Math.random=()=>0;automaticReload(state.structures[0])');assert.ok(automaticArtillery.supplyJob);assert.equal(h.game.state.supplyHold,null);h.game.step(8);assert.equal(automaticArtillery.ammo,automaticArtillery.maxAmmo);

// Discounts, stars, construction and crew perks are captured at deployment, not mutated mid run.
h=harness();h.run("profile.ranks={global_discount:5,mg_cost:5,mg_stars:5,veteran_corps:1,build_speed:5,crew_speed:5,mg_reload:5,starting_supplies:5,line_health:5}");h.game.reset();assert.equal(h.game.state.money,1700);assert.equal(h.game.state.maxLineHp,150);const elite=h.ready();assert.equal(elite.stars,5);assert.equal(elite.invested,98);assert.equal(h.run('loadingTime(state.structures[0])'),1.02);assert.ok(elite.buildTime<7);elite.ammo=0;h.game.resupply(elite);assert.ok(h.game.state.supportCrews[0].speed>155);
h.run("profile.ranks.mg_stars=0;profile.ranks.mg_cost=0");assert.equal(h.run("buildPrice('mg')"),98,'Purchased changes do not leak into an ongoing run');

// Start levels and optional areas require research and cannot bypass prerequisites.
h=harness();h.run('profile.points=1000');assert.equal(h.run("buyResearch('start_3')"),false);h.run('profile.bestWave=13');for(const id of ['start_3','start_5','wall_cost','wall_hp','moor','start_8','start_9','base','start_13'])assert.ok(h.run("buyResearch('"+id+"')"),id);
h.element('mission1').onclick();h.element('startIntensity').onchange({target:{value:'5'}});h.element('deployOperation').onclick();assert.equal(h.game.state.frontIndex,1);assert.equal(h.game.state.startWave,5);assert.equal(h.game.state.wave,5);assert.equal(h.game.state.money,1520);h.isolate();h.game.state.kills=80;h.game.state.wave=6;h.game.state.elapsed=90;h.run('finishRun()');assert.equal(h.game.state.frontIndex,1);assert.equal(h.game.state.phase,'over');assert.equal(h.game.state.runPoints,21);
const profile2=h.saved.get('beachhead.research.v1'),loaded2=harness(profile2);assert.equal(loaded2.game.state.frontIndex,1);assert.equal(loaded2.game.state.startWave,5);

// Save validation, blocked storage and backup import validation preserve playable state.
h=harness('{broken');assert.equal(h.run('profile.points'),0);assert.ok(h.run('storageWarning').length);assert.equal(h.game.state.phase,'build');assert.throws(()=>h.run('cleanProfile({version:9})'));
h=harness();h.run('profile.points=20');h.storage.setItem=()=>{throw Error('Storage disabled')};assert.ok(h.run("buyResearch('starting_supplies')"));assert.equal(h.run('profile.ranks.starting_supplies'),1);assert.ok(h.run('storageWarning').includes('Export'));h.game.reset();assert.equal(h.game.state.money,1300);
console.log('PASS: 74 node research map, permanent save reload, defeat rewards once, prerequisites and escalating costs, starting stars with combat promotions, class discounts, one auto reload roll per magazine, physical supply crews, deployment snapshots, level and mission unlocks, research pause and storage recovery.');
