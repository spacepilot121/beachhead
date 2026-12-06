const assert=require('node:assert/strict');
const {harness}=require('./test-harness.cjs');
let h=harness();h.isolate();h.game.state.money=0;
for(const [type,x] of [['mine',240],['wall',480],['trap',720]]){
  assert.equal(h.game.state.emergencyDrops[type],1);h.game.state.tool=type;h.game.place(x,300);
  const d=h.game.state.structures.at(-1);assert.equal(d.type,type);assert.equal(d.constructing,false);assert.ok(d.emergency);assert.equal(d.invested,0);assert.equal(h.game.state.emergencyDrops[type],0);
  const count=h.game.state.structures.length;h.game.place(x,450);assert.equal(h.game.state.structures.length,count);
}
assert.equal(h.game.state.money,0);assert.equal(h.game.state.builders.length,0);h.run('draw()');
assert.equal(h.game.state.structures.filter(d=>d.type==='wall').length,5);
assert.equal(h.game.state.structures.filter(d=>d.type==='trap').length,5);
assert.equal(h.game.state.structures.find(d=>d.type==='mine').charges,15);
const wallXs=h.game.state.structures.filter(d=>d.type==='wall').map(d=>d.x).sort((a,b)=>a-b);for(let i=1;i<wallXs.length;i++)assert.equal(wallXs[i]-wallXs[i-1],48);
h.game.state.tool='mg';h.game.state.money=1000;h.game.place(880,690);assert.equal(h.game.state.structures.length,11,'Normal construction stays locked during a surge');
h.run('beginLull()');for(const type of ['mine','wall','trap'])assert.equal(h.game.state.emergencyDrops[type],1);
h.game.state.tool='mine';h.game.place(360,500);assert.equal(h.game.state.emergencyDrops.mine,0);
h.run('beginSurge()');assert.equal(h.game.state.emergencyDrops.mine,0,'Starting a surge must not refill drops a second time');
h.run('beginLull()');assert.equal(h.game.state.emergencyDrops.mine,1);assert.equal(h.game.state.emergencyDrops.wall,1,'Unused drops do not accumulate');
h.game.state.tool='wall';h.game.state.paused=true;h.game.place(500,450);assert.equal(h.game.state.emergencyDrops.wall,1);h.game.state.paused=false;
h.game.place(500,-100);assert.equal(h.game.state.emergencyDrops.wall,1,'Invalid placement never spends a drop');
h.game.state.phase='over';h.game.place(500,450);assert.equal(h.game.state.emergencyDrops.wall,1);
// Existing wall purchases keep their ranks and now supply extra emergency walls.
h=harness();h.run('profile.ranks={wall_cost:2,wall_hp:2,mine_stock:2,trap_stock:1,mine_charges:2,mine_damage:1,trap_hp:2}');h.game.reset();
assert.equal(h.game.state.emergencyDrops.wall,3);assert.equal(h.game.state.emergencyDrops.mine,3);assert.equal(h.game.state.emergencyDrops.trap,2);
const wall=h.ready('wall',240,300),mines=h.ready('mine',480,300),trap=h.ready('trap',720,300);assert.equal(wall.maxHp,Math.round(h.game.types.wall.hp*1.3));assert.equal(mines.charges,25);assert.equal(trap.maxHp,Math.round(h.game.types.trap.hp*1.4));
h.run('profile.ranks.mine_stock=3;refreshEmergencyDrops()');assert.equal(h.game.state.emergencyDrops.mine,2,'Research and refresh calls cannot refill the current wave');
assert.equal(h.run('researchPreview(researchById.get("wall_cost"),2)'), '3 drops per wave');h.run('openResearch()');assert.ok(h.element('researchBranches').innerHTML.includes('Mine reserves'));assert.ok(h.element('researchBranches').innerHTML.includes('Obstacle reserves'));
// Size research grows actual deployments, and the full footprint must fit before stock is spent.
h=harness();h.run('profile.ranks={wall_size:2,mine_size:2,trap_size:2}');h.game.reset();h.isolate();
h.game.state.tool='wall';h.game.place(h.game.state.bounds.left+30,300);assert.equal(h.game.state.structures.length,0);assert.equal(h.game.state.emergencyDrops.wall,1);
h.game.place(300,300);assert.equal(h.game.state.structures.filter(d=>d.type==='wall').length,7);
h.game.state.tool='trap';h.game.place(850,350);assert.equal(h.game.state.structures.filter(d=>d.type==='trap').length,7);
h.game.state.tool='mine';h.game.place(550,500);const field=h.game.state.structures.find(d=>d.type==='mine');assert.equal(field.fieldRadius,104);
h.game.state.enemies=[{id:9999,kind:'rifle',x:field.x+90,y:field.y,hp:28,maxHp:28,angle:0,weave:0,hit:0}];h.run('updateDefence(state.structures.find(d=>d.type==="mine"),.2)');assert.ok(h.game.state.enemies[0].hp<=0,'Mines must activate throughout the enlarged circle');h.run('draw()');
const html=require('fs').readFileSync(__dirname+'/index.html','utf8'),panel=html.match(/<div class="panel" id="emergencyPanel">([\s\S]*?)<div class="panel" id="detail">/)[1];for(const tool of ['mine','wall','trap'])assert.ok(panel.includes('data-tool="'+tool+'"'));
console.log('PASS: instant free emergency drops during surges, stock limits, safe placement, once per wave refill, no stacking, research upgrades and preserved wall purchases.');
