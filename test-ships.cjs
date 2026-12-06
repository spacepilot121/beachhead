const assert=require('node:assert/strict');
const {harness}=require('./test-harness.cjs');

// Live smaller vessels give way, while wrecks remain physical navigation hazards.
{
  const h=harness();h.game.state.wave=13;h.game.expandWorld();h.run('spawnWarship()');
  h.run(`globalThis.flagship=state.boats[0];flagship.x=0;flagship.angle=-Math.PI/2;flagship.patrolDirection=1;
    globalThis.escort={id:flagship.id+1,naval:true,size:'frigate',x:1000,y:flagship.y,angle:-Math.PI/2,hp:900,sunk:false,unloaded:false,patrolDirection:1};state.boats.push(escort)`);
  assert.equal(h.run('yieldsCourseTo(flagship,escort)'),false);assert.equal(h.run('yieldsCourseTo(escort,flagship)'),true);
  assert.ok(h.run('hullWaypoint(flagship,{x:1500,y:flagship.y},1).y===flagship.y'));
  const lane=h.run('flagship.patrolY');h.run('moveWarshipHull(flagship,{x:1000,y:flagship.y},.1,35)');assert.equal(h.run('flagship.patrolY'),lane);
  h.run('escort.x=1000;escort.patrolDirection=-1;escort.routeWaypoint=null');assert.ok(h.run('hullWaypoint(escort,{x:-1200,y:flagship.y},1).y!==escort.y'),'The smaller vessel must choose a detour');
  h.run('escort.sunk=true');assert.equal(h.run('yieldsCourseTo(flagship,escort)'),true);
  h.run('escort.sunk=false;escort.x=flagship.x+790');assert.ok(h.run('blocksBoat(flagship,escort)'),'Priority must not remove collision protection');
}

// All warships arrive in the far rear band and follow camera expansion without teleporting.
for(const wave of [9,11,13]){
  const h=harness();h.game.state.wave=wave;h.game.expandWorld();h.run('spawnWarship()');const ship=h.game.state.boats[0],top=h.game.state.bounds.top;
  assert.ok(ship.y<=top+400,'Ships must arrive at the back of the sea');assert.ok(h.run('isWater(state.boats[0].x,state.boats[0].y)'));
  const y=ship.y,oldGoal=ship.patrolY;h.game.state.wave+=2;h.game.expandWorld();const delta=h.game.state.bounds.top-top;h.run('updateWarship(state.boats[0],.01)');assert.ok(Math.abs(ship.patrolY-(oldGoal+delta))<.01);assert.ok(Math.abs(ship.y-y)<2,'The formation moves gradually to its new rear lane');
}

// Turning is rate limited every step, with a pronounced speed reduction during a reversal.
const fiveSecondTurns=[];
for(const wave of [9,11,13]){
  const h=harness();h.game.state.wave=13;h.game.expandWorld();h.game.state.wave=wave;h.run('spawnWarship()');const ship=h.game.state.boats[0],angle=-Math.PI/2;Object.assign(ship,{x:480,y:h.game.state.bounds.top+250,angle,entering:false,patrolDirection:-1});
  const rate=wave===13?.045:wave===11?.09:.16;let previous=ship.angle;
  for(let i=0;i<20;i++){h.run('moveWarshipHull(state.boats[0],{x:-200,y:state.bounds.top+250},.25,state.boats[0].speed)');const change=h.run('Math.abs(angleDiff(state.boats[0].angle,'+previous+'))');assert.ok(change<=rate*.25+1e-7);previous=ship.angle;if(i===0){assert.ok(ship.manoeuvring);assert.ok(ship.currentSpeed<ship.speed*.2)}}
  fiveSecondTurns.push(Math.abs(h.run('angleDiff(state.boats[0].angle,-Math.PI/2)')));
  assert.ok(Math.abs(ship.x-480)<ship.speed*5*.25,'Ships should not rush backwards while turning');
}
assert.ok(fiveSecondTurns[2]<fiveSecondTurns[1]&&fiveSecondTurns[1]<fiveSecondTurns[0],'The largest ships turn slowest');

// Detailed artwork is built once per style and reused; parked planes match the finite inventory.
{
  const h=harness();h.game.state.wave=13;h.game.expandWorld();h.run('spawnWarship()');const ship=h.game.state.boats[0];Object.assign(ship,{x:480,entering:false});
  h.run('globalThis.shipDrawOps=0;ctx.fillRect=(...args)=>{for(const value of args)if(typeof value===\'number\'&&!Number.isFinite(value))throw Error(\'Invalid pixel coordinate\');shipDrawOps++};drawWarship(state.boats[0])');const first=h.run('shipDrawOps');
  h.run('shipDrawOps=0;drawWarship(state.boats[0])');const cached=h.run('shipDrawOps');assert.ok(first>cached*3,'The detailed static deck should be cached');assert.equal(h.run('navalArtworkCache.size'),1);
  h.run('globalThis.parkedCount=0;globalThis.originalDeckJet=drawDeckJet;drawDeckJet=(...args)=>{parkedCount++;originalDeckJet(...args)};drawWarship(state.boats[0])');assert.equal(h.run('parkedCount'),5);
  assert.ok(h.run('launchJet(state.boats[0])'));h.run('parkedCount=0;drawWarship(state.boats[0])');assert.equal(h.run('parkedCount'),4);
  for(let i=0;i<4;i++)assert.ok(h.run('launchJet(state.boats[0])'));assert.equal(h.run('launchJet(state.boats[0])'),false);assert.equal(ship.planesRemaining,0);assert.equal(ship.planesLaunched,5);h.run('parkedCount=0;drawWarship(state.boats[0])');assert.equal(h.run('parkedCount'),0);
  ship.hp=ship.maxHp*.2;h.run('drawWarship(state.boats[0])');ship.sunk=true;ship.hp=0;for(const age of [0,1,2]){ship.roundsOld=age;h.run('drawWarship(state.boats[0])')}
}

// Every type and visual variant renders damaged and sunk without invalid coordinates or an unbounded cache.
{
  const h=harness();for(const wave of [9,11,13])for(let variant=0;variant<6;variant++){
    h.game.state.boats=[];h.game.state.wave=wave;h.run('spawnWarship()');const ship=h.game.state.boats[0];ship.id=variant+1;ship.x=480;h.run('drawWarship(state.boats[0])');ship.hp*=.4;h.run('drawWarship(state.boats[0])');ship.sunk=true;ship.roundsOld=2;h.run('drawWarship(state.boats[0])');
  }assert.equal(h.run('navalArtworkCache.size'),9);
}

// A real carrier launches exactly five aircraft, waits for the final takeoff, then leaves.
{
  const h=harness();h.game.state.wave=13;h.game.expandWorld();h.isolate();h.run('spawnWarship()');const ship=h.game.state.boats[0];Object.assign(ship,{x:480,entering:false,launchClock:0,fireClock:1e6});const planes=new Set();let sawFinalOnDeck=false,sawDeparture=false;
  for(let i=0;i<150;i++){h.game.step(.5);for(const plane of h.game.state.enemies)if(plane.kind==='plane'&&plane.launchFrom===ship.id)planes.add(plane.id);const onDeck=h.game.state.enemies.some(e=>e.hp>0&&e.onDeck&&e.launchFrom===ship.id);if(ship.planesRemaining===0&&onDeck){sawFinalOnDeck=true;assert.ok(!ship.withdrawing)}if(ship.withdrawing){sawDeparture=true;assert.equal(onDeck,false)}}
  assert.equal(planes.size,5);assert.equal(ship.planesLaunched,5);assert.equal(ship.planesRemaining,0);assert.ok(sawFinalOnDeck&&sawDeparture);assert.equal(h.run('launchJet(state.boats[0])'),false);h.game.step(90);assert.ok(!h.game.state.boats.includes(ship),'The empty carrier should sail off screen');
}

// A blocked launch slot does not consume one of the carrier's five planes.
{
  const h=harness();h.game.state.wave=13;h.run('spawnWarship()');h.game.state.enemies=Array.from({length:6},(_,i)=>({id:100+i,kind:'plane',hp:220}));assert.equal(h.run('launchJet(state.boats[0])'),false);assert.equal(h.game.state.boats[0].planesRemaining,5);assert.equal(h.game.state.boats[0].planesLaunched,0);
}
console.log('PASS: detailed cached naval artwork, damage and wreck variants, rear fleet lanes, gradual size dependent turns, five plane inventories, matching parked aircraft and carrier departure after the final takeoff.');
