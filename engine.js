'use strict';
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const W=960,H=840,SEA=20,LINE=782,GRASS=630,TAU=Math.PI*2;
const BUILD_WINDOW=90;
const $=id=>document.getElementById(id);
const rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const types={
  mg:{name:'Machine gun pillbox',cost:150,hp:240,range:230,rate:.105,damage:12,arc:Math.PI*150/180,ammo:96,reload:1.7,heat:2.4,cooling:9,traverse:3},
  sniper:{name:'Sniper nest',cost:180,hp:110,range:700,rate:1.65,damage:70,arc:Math.PI*160/180,ammo:16,reload:1.4,heat:8,cooling:8,traverse:2.8,acquireTime:1.2},
  wall:{name:'Concrete wall',cost:40,hp:360,range:0},
  tent:{name:'Troop tent',cost:200,hp:200,range:0},
  mine:{name:'Minefield',cost:55,hp:1,range:36},
  trap:{name:'Steel tank traps',cost:35,hp:650,range:0},
  arty:{name:'Field artillery',cost:260,hp:150,range:1600,minRange:160,rate:3.5,damage:95,arc:Math.PI*40/180,ammo:12,reload:2.5,heat:28,cooling:5,traverse:1.5,splash:74},
  aa:{name:'Flak emplacement',cost:220,hp:180,range:800,rate:.32,damage:30,arc:Math.PI*220/180,ammo:60,reload:2,heat:7,cooling:9,traverse:4}
};
const craftProfiles={
  rib:{name:'RIB',halfWidth:12,halfLength:23,radius:18,hp:85,minSpeed:67,maxSpeed:88,minMen:5,maxMen:8},
  landing:{name:'Landing craft',halfWidth:18,halfLength:32,radius:25,hp:145,minSpeed:34,maxSpeed:48,minMen:9,maxMen:15},
  heavy:{name:'Tank carrier',halfWidth:29,halfLength:57,radius:39,hp:360,minSpeed:24,maxSpeed:33,minMen:16,maxMen:20}
};
const navalProfiles={frigate:{halfWidth:23,halfLength:72,radius:55,hp:900,scale:1},destroyer:{halfWidth:87,halfLength:306,radius:240,hp:4800,scale:3},carrier:{halfWidth:240,halfLength:725,radius:550,hp:18000,scale:5}};
function craftProfile(b){return navalProfiles[b.size]||craftProfiles[b.size]||craftProfiles.landing}
function troopKind(w,i,commandos=false){return commandos?'commando':w>=4&&i%9===3?'engineer':w>=4&&i%9===5?'flamer':w>=3&&i%8===6?'rocket':w>=3&&i%5===0?'heavy':w>=2&&i%4===0?'grenadier':'rifle'}
function defenceTargets(){return state.structures.concat(state.defenders).filter(d=>d.hp>0&&d.type!=='mine')}
function blocksBoat(moving,other){return other!==moving&&!other.gone&&(other.naval||moving.naval||other.sunk||other.unloaded)&&!(other.sunk&&!other.naval&&craftProfile(moving).radius>craftProfile(other).radius)}
function yieldsCourseTo(moving,other){
  if(!blocksBoat(moving,other))return false;
  if(other.sunk||other.unloaded)return true;
  const rank=b=>({carrier:6,destroyer:5,frigate:4,heavy:3,landing:2,rib:1}[b.size]||2);
  return rank(moving)<rank(other)||rank(moving)===rank(other)&&(moving.id||0)>(other.id||0);
}
function hullAxes(b){const a=b.angle||0;return [{x:Math.cos(a),y:Math.sin(a)},{x:-Math.sin(a),y:Math.cos(a)}]}
function hullExtent(b,axis){const p=craftProfile(b),axes=hullAxes(b);return p.halfWidth*Math.abs(axes[0].x*axis.x+axes[0].y*axis.y)+p.halfLength*Math.abs(axes[1].x*axis.x+axes[1].y*axis.y)}
function closestHullPoint(boat,point){const p=craftProfile(boat),axes=hullAxes(boat),dx=point.x-boat.x,dy=point.y-boat.y,x=clamp(dx*axes[0].x+dy*axes[0].y,-p.halfWidth,p.halfWidth),y=clamp(dx*axes[1].x+dy*axes[1].y,-p.halfLength,p.halfLength);return {x:boat.x+axes[0].x*x+axes[1].x*y,y:boat.y+axes[0].y*x+axes[1].y*y}}
function targetPoint(from,target){return target.naval?closestHullPoint(target,from):target}
function hullsOverlap(a,b,x=a.x,y=a.y,margin=8){return [...hullAxes(a),...hullAxes(b)].every(axis=>Math.abs((b.x-x)*axis.x+(b.y-y)*axis.y)<hullExtent(a,axis)+hullExtent(b,axis)+margin)}
function navalPoseWater(b,x,y,angle){const p=craftProfile(b),c=Math.cos(angle),s=Math.sin(angle);return [-1,1].every(u=>[-1,1].every(v=>{const px=x+p.halfWidth*u*c-p.halfLength*v*s,py=y+p.halfWidth*u*s+p.halfLength*v*c;return py<shoreY(px)-18}))}
function hullRouteIntersection(moving,target,obstacle){
  const axes=hullAxes(obstacle),p=craftProfile(obstacle),local=point=>({x:(point.x-obstacle.x)*axes[0].x+(point.y-obstacle.y)*axes[0].y,y:(point.x-obstacle.x)*axes[1].x+(point.y-obstacle.y)*axes[1].y}),start=local(moving),end=local(target),width=p.halfWidth+hullExtent(moving,axes[0])+24,length=p.halfLength+hullExtent(moving,axes[1])+24;
  let low=0,high=1;for(const [key,limit] of [['x',width],['y',length]]){const delta=end[key]-start[key];if(Math.abs(delta)<.00001){if(Math.abs(start[key])>limit)return null}else{let a=(-limit-start[key])/delta,b=(limit-start[key])/delta;if(a>b)[a,b]=[b,a];low=Math.max(low,a);high=Math.min(high,b);if(low>high)return null}}
  return {fraction:low,width,length,axes};
}
function hullWaypoint(b,target,dt){
  b.routeAge=(b.routeAge||0)+dt;if(b.routeWaypoint&&b.routeAge<.8&&dist(b,b.routeWaypoint)>5)return b.routeWaypoint;
  b.routeWaypoint=null;b.routeAge=0;const look=Math.min(1,(craftProfile(b).halfLength+500)/Math.max(1,dist(b,target))),ahead={x:b.x+(target.x-b.x)*look,y:b.y+(target.y-b.y)*look};let nearest=null;
  for(const other of state.boats)if(yieldsCourseTo(b,other)){const hit=hullRouteIntersection(b,ahead,other);if(hit&&(!nearest||hit.fraction<nearest.hit.fraction))nearest={other,hit}}
  if(!nearest)return target;
  const {other,hit}=nearest,p=craftProfile(b),candidates=[];
  for(const sx of [-1,1])for(const sy of [-1,1]){
    const waypoint={x:other.x+hit.axes[0].x*(hit.width+15)*sx+hit.axes[1].x*(hit.length+15)*sy,y:other.y+hit.axes[0].y*(hit.width+15)*sx+hit.axes[1].y*(hit.length+15)*sy};
    const minX=b.naval?state.bounds.left-p.halfLength-90:state.bounds.left+p.halfWidth+9,maxX=b.naval?state.bounds.right+p.halfLength+90:state.bounds.right-p.halfWidth-9;
    if(waypoint.x<minX||waypoint.x>maxX||dist(b,waypoint)<8||b.naval&&waypoint.y+hullExtent(b,{x:0,y:1})>shoreY(waypoint.x)-30||waypoint.y<state.bounds.top-300)continue;
    if(hullsOverlap(b,other,waypoint.x,waypoint.y,12))continue;
    if(b.naval&&(waypoint.x-b.x)*b.patrolDirection<-20)continue;
    const crossing=hullRouteIntersection(b,waypoint,other);if(crossing&&crossing.fraction<.97&&!(crossing.fraction===0&&(b.x-other.x)*(waypoint.x-b.x)+(b.y-other.y)*(waypoint.y-b.y)>0))continue;
    candidates.push({point:waypoint,score:dist(b,waypoint)+dist(waypoint,target)+(b.routeSide&&sx!==b.routeSide?70:0),side:sx});
  }
  candidates.sort((a,c)=>a.score-c.score);if(!candidates.length)return {x:b.x,y:b.y};b.routeSide=candidates[0].side;b.routeWaypoint=candidates[0].point;b.avoidanceEvents=(b.avoidanceEvents||0)+1;return b.routeWaypoint;
}
function safeHullMove(b,x,y,angle=b.angle){
  const oldX=b.x,oldY=b.y,oldAngle=b.angle||0,turn=angleDiff(angle,oldAngle),obstacles=state.boats.filter(other=>blocksBoat(b,other)&&(b.naval||other.naval));
  const collision=f=>{b.angle=oldAngle+turn*f;return obstacles.some(other=>{if(!hullsOverlap(b,other,oldX+(x-oldX)*f,oldY+(y-oldY)*f,5))return false;b.angle=oldAngle;const already=hullsOverlap(b,other,oldX,oldY,4);b.angle=oldAngle+turn*f;return !already||Math.hypot(x-other.x,y-other.y)<Math.hypot(oldX-other.x,oldY-other.y)})};
  let fraction=1;if(collision(1)){let low=0,high=1;for(let i=0;i<8;i++){const middle=(low+high)/2;if(collision(middle))high=middle;else low=middle}fraction=low;b.yielding=true}else b.yielding=false;
  b.angle=oldAngle+turn*fraction;b.x=oldX+(x-oldX)*fraction;b.y=oldY+(y-oldY)*fraction;return fraction;
}
function moveWarshipHull(ship,target,dt,speed){
  const obstructions=state.boats.filter(other=>yieldsCourseTo(ship,other));
  if(obstructions.some(other=>hullsOverlap(ship,other,target.x,target.y,25))){
    const options=[];for(const other of obstructions){const clearance=hullExtent(ship,{x:0,y:1})+hullExtent(other,{x:0,y:1})+65;for(const side of [-1,1]){const point={x:target.x,y:other.y+side*clearance};if(point.y<state.bounds.top-300||!navalPoseWater(ship,point.x,point.y,ship.angle)||obstructions.some(o=>hullsOverlap(ship,o,point.x,point.y,20)))continue;options.push(point)}}
    options.sort((a,b)=>dist(ship,a)-dist(ship,b));if(options.length){target=options[0];ship.patrolY=target.y}
  }
  const next=hullWaypoint(ship,target,dt),dx=next.x-ship.x,dy=next.y-ship.y,distance=Math.hypot(dx,dy);if(distance<1)return;
  const base=ship.patrolDirection>0?0:Math.PI,limit=ship.size==='carrier'?.24:ship.size==='destroyer'?.65:1.2,desired=angleDiff(Math.atan2(dy,dx),base),sideways=Math.abs(desired)>limit,goalAngle=base+(sideways?0:desired)-Math.PI/2,turn=angleDiff(goalAngle,ship.angle||0),turnRate=ship.size==='carrier'?.045:ship.size==='destroyer'?.09:.16;
  let angle=(ship.angle||0)+clamp(turn,-turnRate*dt,turnRate*dt);const throttle=clamp(Math.cos(turn),.12,1),step=Math.min(speed*dt*(sideways?.5:1)*throttle,distance),nx=ship.x+dx/distance*step,ny=ship.y+dy/distance*step;
  ship.manoeuvring=Math.abs(turn)>.12;
  if(!navalPoseWater(ship,nx,ny,angle))angle=ship.angle||0;
  if(!navalPoseWater(ship,nx,ny,angle)){ship.yielding=true;ship.currentSpeed=0;return}
  const fraction=safeHullMove(ship,nx,ny,angle);ship.currentSpeed=dt>0?step*fraction/dt:0;emitWake(ship,dt);
}
let state,terrain,scars,sc,audioCtx,noiseBuf,sound=false,last=0;
let mouse={x:480,y:700,sx:480,sy:700,inside:false};
function seeded(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296}}
function angleDiff(a,b){return Math.atan2(Math.sin(a-b),Math.cos(a-b))}
function healthFactor(d){return clamp(d.hp/d.maxHp,0,1)}
function effectiveArc(d){return d.arc*(.65+.35*healthFactor(d))}
function fireInterval(d){return d.rate/(.35+.65*healthFactor(d))}
function worldPoint(x,y){return {x:480+(x-480)/state.zoom,y:H+(y-H)/state.zoom}}
function canBuild(){return state.phase==='build'||state.phase==='combat'&&state.intensity==='lull'}
function emergencyTool(type){return ['mine','wall','trap'].includes(type)}
function emergencyPlan(type,x,y){
  if(type==='mine')return {radius:80+researchRank('mine_size')*12,points:[{x,y}]};
  const count=5+researchRank(type+'_size'),points=[];
  if(type==='wall'){for(let i=0;i<count;i++)points.push({x:x+(i-(count-1)/2)*48,y});return {radius:count*24+8,points}}
  const r=65+(count-5)*7;points.push({x,y});for(let i=0;i<count-1;i++){const a=i*TAU/(count-1)+Math.PI/4;points.push({x:x+Math.cos(a)*r,y:y+Math.sin(a)*r})}return {radius:r+30,points};
}
function canDeploy(type){return canBuild()||emergencyTool(type)&&state.phase==='combat'}
function refreshEmergencyDrops(){
  if(state.dropWave===state.wave)return;
  state.dropWave=state.wave;state.emergencyDrops={mine:1+researchRank('mine_stock'),wall:1+researchRank('wall_cost'),trap:1+researchRank('trap_stock')};
}
function placementError(type,x,y){
  const s=state,t=types[type];if(!t||!canDeploy(type)||s.paused)return 'Building unavailable';
  if(emergencyTool(type)&&!(s.emergencyDrops[type]>0))return 'No drops left. Resupplied next wave';
  if(type==='aa'&&s.wave<4)return 'Available from intensity 4';
  if(s.money<buildPrice(type))return 'Insufficient supplies';
  const plan=emergencyTool(type)?emergencyPlan(type,x,y):{points:[{x,y}]},radius=type==='mine'?plan.radius:type==='wall'||type==='trap'?24:18;
  for(const p of plan.points){const min=emergencyTool(type)?Math.max(shoreY(p.x)+20,80):beachheadY(p.x)+12;
    if(p.x<s.bounds.left+radius+4||p.x>s.bounds.right-radius-4||p.y<min+(type==='mine'?radius:0)||p.y>defenceY(p.x)-20-(type==='mine'?radius:0))return 'Outside the deployment area';
    if(s.structures.some(d=>dist(d,p)<radius+(d.fieldRadius||18)+4)||s.wrecks.some(w=>w.kind==='defence'&&dist(w,p)<radius+20))return 'Leave more space';
  }
  return '';
}
function newCoast(){return {seed:Math.floor(rand(1,1e8)),phase:rand(0,TAU),phase2:rand(0,TAU),amplitude:rand(35,55),frequency:rand(.0045,.007)}}
function shoreY(x){const s=state.coast;return SEA+Math.sin(x*s.frequency+s.phase)*s.amplitude+Math.sin(x*.018+s.phase2)*11}
function beachheadY(x){if(state.frontIndex===2)return GRASS;const s=state.coast,base=state.frontIndex===0?510:GRASS;return base+Math.sin(x*.0055+s.phase2)*26+Math.sin(x*.017+s.phase)*8}
function defenceY(x){if(state.frontIndex===2)return LINE;const s=state.coast;return LINE+Math.sin(x*.004+s.phase)*7+Math.sin(x*.015+s.phase2)*3}
function isWater(x,y,margin=0){return state.frontIndex===0&&y<shoreY(x)+margin}
function frontName(index=state.frontIndex){return ['THE BEACH','MOOR & CLIFFS','MILITARY BASE'][index]}
function waterPath(c){const b=state.bounds;c.beginPath();c.moveTo(b.left-100,b.top-200);c.lineTo(b.right+100,b.top-200);c.lineTo(b.right+100,shoreY(b.right+100));for(let x=b.right+100;x>=b.left-100;x-=12)c.lineTo(x,shoreY(x));c.closePath()}
function boatManifest(w,i){
  const r=seeded(w*1997+i*539+13),size=w>=8&&i%4===3?'heavy':i%3===0?'rib':'landing',profile=craftProfiles[size];
  return {size,men:profile.minMen+Math.floor(r()*(profile.maxMen-profile.minMen+1)),commandos:w>=4&&(i%4===2||w>=8&&i%4===0),vehicle:size==='heavy'?'tank':w>=6&&size!=='rib'&&i%4===1?'bike':null};
}
function wavePlan(w){const boats=3+w*2;let troops=0;for(let i=0;i<boats;i++)troops+=boatManifest(w,i).men;return {boats,troops,grenadiers:w>=2,heavy:w>=3,commandos:w>=4,gunships:w>=5,bikes:w>=6,engineers:w>=4,rockets:w>=3,flamers:w>=4,tanks:w>=8,frigates:w>=9,destroyers:w>=11,carriers:w>=13,interval:Math.max(1.4,4.7-w*.28)}}
function init(){
  ctx.imageSmoothingEnabled=false;
  state={money:1200,frontIndex:0,frontHistory:[],breached:[],pendingPursuers:[],blood:[],hp:100,wave:1,kills:0,phase:'build',intensity:'setup',intensityLeft:0,surgeBudget:0,structures:[],builders:[],enemies:[],bodies:[],boats:[],wrecks:[],shots:[],particles:[],wakes:[],shells:[],ripples:[],craters:[],fires:[],fieldworks:[],supplyHold:null,selected:null,tool:'mg',angle:-Math.PI/2,t:0,elapsed:0,spawned:0,spawnClock:0,speed:3,paused:false,flash:0,shake:0,uid:0,barrage:3,coast:newCoast(),zoom:W/1760,targetZoom:W/1760,bounds:{left:0,right:W,top:0,width:W,height:H}};
  state.supportCrews=[];state.defenders=[];state.daylight=[1,0,0];
  state.tech={...profile.ranks};state.runNumber=profile.runs+1;state.startWave=state.wave=profile.startWave;state.frontIndex=profile.mission;state.money=1200+researchRank('starting_supplies')*100+researchRank('operation_supplies')*150+(state.wave-1)*80;state.maxLineHp=100+researchRank('line_health')*10;state.hp=state.maxLineHp;state.techOpen=false;state.rewardClaimed=false;
  refreshEmergencyDrops();
  $('techScreen').classList.add('hidden');$('techTree').textContent='TECH TREE / '+profile.points+' RP';
  terrain=null;scars=null;last=0;expandWorld();state.zoom=state.targetZoom;
  $('end').classList.add('hidden');$('pause').textContent='PAUSE';
  $('banner').textContent='THE FIRST LANDING';$('subbanner').textContent='Build your line. Click guns to resupply during combat.';
  setTool('mg');ui();
}
function expandWorld(){
  const width=1760+Math.floor((state.wave-1)/2)*160,zoom=W/width;
  const left=480-width/2,top=H-H/zoom,old=state.bounds;
  if(terrain&&old.width===width)return;
  const oldScars=scars;
  state.bounds={left,right:left+width,top,width,height:Math.ceil(H/zoom)};state.targetZoom=zoom;
  terrain=document.createElement('canvas');terrain.width=width;terrain.height=state.bounds.height;
  scars=document.createElement('canvas');scars.width=width;scars.height=state.bounds.height;
  sc=scars.getContext('2d');
  if(oldScars)sc.drawImage(oldScars,old.left-left,old.top-top);
  sc.translate(-left,-top);makeTerrain();
}
function makeTerrain(){
  if(state.frontIndex>0){makeInlandTerrain();return}
  const c=terrain.getContext('2d'),b=state.bounds;
  c.translate(-b.left,-b.top);c.fillStyle='#285360';c.fillRect(b.left,b.top,b.width,b.height);
  for(let x=b.left;x<b.right;x+=4){const sy=shoreY(x),gy=beachheadY(x);c.fillStyle='#336875';c.fillRect(x,sy-54,4,60);c.fillStyle='#a8b49b';c.fillRect(x,sy+1,4,21);c.fillStyle='#c9bd8f';c.fillRect(x,sy+22,4,gy-sy+4);c.fillStyle='#91916b';c.fillRect(x,gy,4,H-gy);c.fillStyle='#748566';c.fillRect(x,gy+24,4,H-gy-24)}
  for(let x=Math.floor(b.left/6)*6;x<b.right;x+=6)for(let y=Math.floor(b.top/6)*6;y<H;y+=6){
    const r=seeded((x*73856093)^(y*19349663));const k=Math.floor(r()*3);
    c.fillStyle=isWater(x,y)?['#336775','#2e5e6b','#3a6e78'][k]:y<beachheadY(x)+12?['#b8aa7e','#d1c69b','#bfb186'][k]:['#7c8968','#84916e','#6b7c60'][k];
    c.globalAlpha=.35+r()*.4;c.fillRect(x+r()*5,y+r()*5,2+Math.floor(r()*4),1+Math.floor(r()*3));
  }
  c.globalAlpha=1;
  drawDunes(c,b);
  for(let x=b.left;x<b.right;x+=11){const r=seeded(x*837+state.coast.seed),gy=beachheadY(x);c.fillStyle='#6b805c88';c.fillRect(x,gy-3-r()*7,3,7+r()*8);c.fillStyle='#a2aa7c77';c.fillRect(x+4,gy+3+r()*8,2,6)}
  for(let x=Math.floor(b.left/42)*42+14;x<b.right;x+=42){const y=defenceY(x);c.fillStyle='#353e32';c.fillRect(x,y-4,25,5);c.fillStyle='#b8bd90';c.fillRect(x,y-5,25,2)}
  c.fillStyle='#344a39';c.fillRect(b.left,H-25,b.width,25);
  c.fillStyle='#d5d9bb';c.font='9px monospace';c.fillText('DEFENCE LINE',17,LINE+26);
  for(let x=-160;x>=b.left;x-=160){c.fillStyle='#b8cba0';c.fillText('SECTOR '+Math.abs(x/160),x+18,LINE+26)}
  for(let x=960;x<b.right;x+=160){c.fillStyle='#b8cba0';c.fillText('SECTOR '+(x/160-4),x+18,LINE+26)}
}
function makeInlandTerrain(){
  const c=terrain.getContext('2d'),b=state.bounds,base=state.frontIndex===2;
  c.translate(-b.left,-b.top);c.fillStyle=base?'#687463':'#657559';c.fillRect(b.left,b.top,b.width,b.height);
  for(let x=Math.floor(b.left/12)*12;x<b.right;x+=12)for(let y=Math.floor(b.top/12)*12;y<H;y+=12){const r=seeded((x*73856)^(y*19349)^state.coast.seed);c.fillStyle=base?['#8b927850','#3c58484a','#9a9c7d40'][Math.floor(r()*3)]:['#94977450','#405d4c50','#a3978240'][Math.floor(r()*3)];c.fillRect(x+r()*8,y+r()*8,3+r()*8,2+r()*5)}
  if(!base){
    for(let side of [-1,1]){const edge=side<0?b.left+90:b.right-90;c.fillStyle='#414e40';c.beginPath();c.moveTo(edge+side*90,b.top);for(let y=b.top;y<H;y+=30)c.lineTo(edge+Math.sin(y*.009+side)*55,y);c.lineTo(edge+side*140,H);c.closePath();c.fill();c.strokeStyle='#b0ad8877';c.lineWidth=7;c.beginPath();for(let y=b.top;y<H;y+=25){const x=edge+Math.sin(y*.009+side)*55;if(y===b.top)c.moveTo(x,y);else c.lineTo(x,y)}c.stroke();for(let y=b.top;y<H;y+=45){c.fillStyle='#252f2d66';c.fillRect(edge+Math.sin(y*.009+side)*55-side*20,y,25,5)}}
    c.fillStyle='#9b957243';c.beginPath();c.moveTo(420,b.top);c.lineTo(500,b.top);c.lineTo(580,H);c.lineTo(480,H);c.closePath();c.fill();
    c.fillStyle='#8c79934d';for(let i=0;i<100;i++){const r=seeded(i*9981+state.coast.seed);c.fillRect(b.left+r()*b.width,b.top+r()*b.height,5+r()*13,2+r()*4)}
  }else{
    c.fillStyle='#3e5149';c.fillRect(b.left,185,b.width,125);c.fillRect(400,b.top,130,b.height);c.fillStyle='#aaa98a';for(let y=b.top;y<H;y+=38)c.fillRect(461,y,5,20);for(let x=b.left;x<b.right;x+=42)c.fillRect(x,245,21,4);
    for(let x=b.left+90;x<b.right-90;x+=240)for(const y of [20,380]){c.fillStyle='#253e354d';c.fillRect(x+8,y+8,130,90);c.fillStyle='#7b876e';c.fillRect(x,y,130,90);c.fillStyle='#a5aa88';c.fillRect(x,y,130,8);c.fillStyle='#526b56';for(let roof=12;roof<120;roof+=14)c.fillRect(x+roof,y+10,3,69);c.fillStyle='#314b3e';c.fillRect(x+50,y+72,31,18)}
    c.strokeStyle='#c2c39b';c.lineWidth=3;c.beginPath();c.arc(685,450,43,0,TAU);c.stroke();c.font='38px monospace';c.fillStyle='#d2d1a7';c.fillText('H',674,464);
    c.strokeStyle='#c6c7a355';c.lineWidth=1;for(let x=b.left+20;x<b.right;x+=45){c.beginPath();c.moveTo(x,570);c.lineTo(x+45,558);c.moveTo(x,558);c.lineTo(x+45,570);c.stroke()}
  }
  for(let x=b.left;x<b.right;x+=4){const gy=beachheadY(x);c.fillStyle='#48604780';c.fillRect(x,gy,4,H-gy)}
  for(let x=b.left+14;x<b.right;x+=42){c.fillStyle='#c2c59b';c.fillRect(x,defenceY(x)-5,25,3)}
  c.fillStyle='#2e4436';c.fillRect(b.left,H-25,b.width,25);c.fillStyle='#c9d2ac';c.font='10px monospace';c.fillText(base?'LAST DEFENCE / BASE PERIMETER':'FALLBACK LINE / THE MOOR',b.left+30,LINE+26);
}
function drawDunes(c,b){
  const placed=[];state.dunes=[];
  for(let sector=Math.floor(b.left/256);sector<=Math.floor(b.right/256);sector++){
    const r=seeded((sector*93829)^state.coast.seed),count=10+Math.floor(r()*7);
    for(let i=0;i<count;i++){
      const x=sector*256+r()*256;if(x<b.left-80||x>b.right+80)continue;
      const start=shoreY(x)+60,end=beachheadY(x)-35,y=start+r()*Math.max(1,end-start);
      if(placed.some(p=>Math.hypot(p.x-x,p.y-y)<32))continue;
      const width=22+Math.pow(r(),1.7)*112,rise=6+r()*31,angle=r()*TAU,style=Math.floor(r()*4);placed.push({x,y});state.dunes.push({x,y,width,rise,angle,style});
      c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha=.1+r()*.13;c.fillStyle='#786a4e';
      if(style===0){c.beginPath();c.moveTo(-width/2,0);c.quadraticCurveTo(0,-rise,width/2,0);c.quadraticCurveTo(width*.1,rise*1.6,-width/2,0);c.fill()}
      else if(style===1){c.beginPath();c.ellipse(3,5,width*.47,rise,0,0,TAU);c.fill()}
      else if(style===2){c.beginPath();c.moveTo(-width/2,0);c.bezierCurveTo(-width*.2,-rise,width*.05,rise*.9,width/2,-rise*.3);c.lineTo(width/2,rise*.6);c.bezierCurveTo(width*.05,rise*1.6,-width*.2,1,-width/2,rise*.5);c.closePath();c.fill()}
      else{c.beginPath();for(let point=0;point<9;point++){const a=point/9*TAU,px=Math.cos(a)*width*(.32+r()*.2),py=Math.sin(a)*rise*(.6+r()*.5);if(!point)c.moveTo(px,py);else c.lineTo(px,py)}c.closePath();c.fill()}
      c.globalAlpha=.13+r()*.14;c.fillStyle='#f2e1ab';c.beginPath();c.ellipse(-width*.08,-rise*.25,width*.35,rise*.47,0,0,TAU);c.fill();
      if(style!==3){c.globalAlpha=.2;c.strokeStyle='#e5d6a1';c.lineWidth=1;c.beginPath();c.moveTo(-width*.45,0);c.quadraticCurveTo(-width*.1,-rise*.8,width*.42,-rise*.13);c.stroke()}
      c.restore();
    }
  }
}
function randDune(r,a,b){return a+r()*(b-a)}
function drawObstacle(c,x,y){c.strokeStyle='#777b68';c.lineWidth=3;c.beginPath();c.moveTo(x-7,y-5);c.lineTo(x+7,y+5);c.moveTo(x+6,y-6);c.lineTo(x-6,y+6);c.stroke();c.fillStyle='#555d50';c.fillRect(x-2,y-2,4,4)}
function message(text){$('status').textContent=text.split('. ')[0].replace(/\.$/,'');$('status').title=text}
const upgradeCost=d=>Math.round(buildPrice(d.type)*(.65+d.level*.35));
const repairCost=d=>Math.max(1,Math.ceil((d.maxHp-d.hp)*.16));
function ui(){
  const s=state,p=wavePlan(s.wave),d=s.selected;
  const building=canBuild()&&!s.paused;
  $('buildNotice').classList.toggle('locked',!building);$('buildNotice').classList.toggle('urgent',building&&s.phase==='combat'&&s.intensityLeft<=5);
  $('buildNoticeTitle').textContent=s.paused?'PAUSED':s.phase==='over'?'LINE LOST':building?'TIME TO BUILD':'DEFEND THE LINE';
  $('buildNoticeDetail').textContent=s.phase==='combat'?(building?'Next surge in ':'Build in ')+Math.ceil(s.intensityLeft)+'s':'';
  $('buildNoticeFill').style.width=(s.phase==='combat'?clamp(s.intensityLeft/(s.intensity==='lull'?BUILD_WINDOW:40),0,1)*100:100)+'%';
  $('sectorlabel').textContent=frontName()+' / RUN '+s.runNumber;$('legendzone').textContent=s.frontIndex===0?'SEA':s.frontIndex===1?'MOOR':'BASE';
  $('money').textContent=Math.floor(s.money);$('wave').textContent=String(s.wave).padStart(2,'0');$('hp').textContent=Math.ceil(s.hp/(s.maxLineHp||100)*100)+'%';$('kills').textContent=s.kills;$('healthbar').style.width=clamp(s.hp/(s.maxLineHp||100)*100,0,100)+'%';
  $('phase').textContent=s.paused?'PAUSED':s.phase==='build'?'FORTIFICATION PHASE':s.phase==='over'?'SECTOR LOST':s.intensity==='lull'?'LOW INTENSITY / BUILD AVAILABLE':'HIGH INTENSITY / ASSAULT SURGE';
  $('start').disabled=s.phase==='over'||s.phase==='combat'&&s.intensity!=='lull';$('start').textContent=s.phase==='combat'?(s.intensity==='lull'?'CALL NEXT SURGE':'SURGE / '+Math.ceil(s.intensityLeft)+'s'):'BEGIN ASSAULT';
  $('nextlabel').textContent=(s.intensity==='lull'?'NEXT SURGE IN '+Math.ceil(s.intensityLeft)+'s / ':'PRESSURE / ')+'INTENSITY '+String(s.wave).padStart(2,'0');
  $('brief').textContent=(s.pendingPursuers.length?s.pendingPursuers.length+' breakthrough survivors pursuing. ':'')+p.boats+(s.frontIndex===0?' landing craft':' assault groups')+' in a surge, with lighter reinforcements between surges. '+(p.grenadiers?'Grenadiers. ':'Riflemen. ')+(p.heavy?'Armoured troops. ':'')+(p.commandos?'Commandos. ':'')+(p.gunships?'Helicopters. ':'')+(s.wave>=6?'Paratroop transports. ':'')+(p.bikes?'Motorbikes. ':'')+(p.engineers?'Enemy engineers. ':'')+(p.tanks?'Tanks. ':'');
  $('speed').textContent='SPEED x'+s.speed;
  const unloaded=s.structures.filter(d=>!d.constructing&&!d.supplyJob&&d.maxAmmo&&d.hp>0&&d.ammo<d.maxAmmo).length,loading=s.structures.filter(d=>d.supplyJob&&d.hp>0).length;
  $('reloadAll').disabled=!canBuild()||s.paused||unloaded===0;$('reloadAll').textContent=unloaded?'RELOAD ALL / '+unloaded:loading?'CREWS LOADING / '+loading:'ALL GUNS LOADED';
  $('detail').classList.toggle('hidden',!d||!s.structures.includes(d));
  if(d&&s.structures.includes(d)){
    const t=types[d.type];$('selname').textContent=t.name+' / L'+d.level+(d.stars?' / '+'\u2605'.repeat(d.stars):'');
    $('seldesc').textContent=d.type==='mine'?d.charges+' explosive charges remaining.':Math.ceil(d.hp)+' / '+d.maxHp+' integrity. '+(t.ammo?'Ammo '+d.ammo+'/'+d.maxAmmo+'. Heat '+Math.round(d.heat)+'%. Fire rate '+Math.round((.35+.65*healthFactor(d))*100)+'%. '+(d.overheated?'OVERHEATED. Cooling. ':d.reloadLeft>0?'RESUPPLYING. ':''):d.type==='trap'?'Forces vehicles to divert or destroy the barrier.':'Blocks troops and absorbs fire.');
    if(t.ammo)$('seldesc').textContent+=' '+(d.combatKills||0)+' kills. '+(d.stars>=5?'Maximum veterancy.':'Next star at '+((Math.floor((d.combatKills||0)/10)+1)*10)+' kills.');
    if(t.ammo)$('seldesc').textContent+=' Range '+(d.minRange?d.minRange+' to ':'')+Math.round(d.range)+'. Arc '+Math.round(effectiveArc(d)*180/Math.PI)+' degrees.'+(d.type==='aa'?' Air targets only.':d.type==='sniper'?' Infantry and shoreline boats. Acquiring '+Math.round(d.aimTime/types.sniper.acquireTime*100)+'%.':d.type==='arty'?' Sea targets only. Explosive splash.':'');
    if(d.constructing){const arrived=s.builders.filter(worker=>worker.siteId===d.id&&worker.mode==='working').length;$('selname').textContent=t.name+' / UNDER CONSTRUCTION';$('seldesc').textContent=Math.round(d.buildProgress*100)+'% complete. '+arrived+' of '+d.crewCount+' crew on site. '+(arrived?'Building in progress.':'Crew running from the rear line.')}
    $('upgrade').textContent=emergencyTool(d.type)?'UPGRADE IN TECH TREE':d.level>=4?'MAXIMUM LEVEL':'UPGRADE / '+upgradeCost(d);$('upgrade').disabled=emergencyTool(d.type)||d.constructing||!canBuild()||d.level>=4||s.money<upgradeCost(d);
    $('repair').textContent='REPAIR / '+repairCost(d);$('repair').disabled=d.constructing||!canBuild()||d.hp>=d.maxHp||s.money<repairCost(d)||d.type==='mine';
    $('sell').textContent=(d.constructing?'CANCEL BUILD / ':'RECOVER / ')+Math.floor(d.invested*.6);$('sell').disabled=!canBuild();
    const hold=s.supplyHold?.defence===d?s.supplyHold:null;
    $('resupply').textContent=hold?'KEEP HOLDING / '+Math.round(hold.elapsed/hold.duration*100)+'%':d.type==='arty'?'HOLD 2s TO RESUPPLY':d.reloadLeft>0?'RESUPPLYING / '+d.reloadLeft.toFixed(1)+'s':t.ammo?'RESUPPLY / '+d.ammo+' OF '+d.maxAmmo:'NO AMMUNITION REQUIRED';
    $('resupply').disabled=d.constructing||!t.ammo||d.ammo===d.maxAmmo||d.reloadLeft>0||s.phase==='over'||s.paused;
    $('selname').textContent=({mg:'Pillbox',arty:'Artillery',aa:'Flak gun',sniper:'Sniper nest',trap:'Tank traps',tent:'Troop tent',mine:'Mines',wall:'Wall'}[d.type])+' L'+d.level+(d.stars?' '+'\u2605'.repeat(d.stars):'');
    $('seldesc').title=$('seldesc').textContent;
    $('seldesc').textContent=d.constructing?'Building '+Math.round(d.buildProgress*100)+'%':d.type==='mine'?d.charges+' charges':'HP '+Math.ceil(d.hp)+'/'+d.maxHp+(t.ammo?'\nAmmo '+d.ammo+'/'+d.maxAmmo+'   Heat '+Math.round(d.heat)+'%'+(d.overheated?'\nCooling':''):'');
    if(d.type==='tent'&&!d.constructing)$('seldesc').textContent+='\nTroops '+s.defenders.filter(e=>e.tentId===d.id&&e.hp>0).length+'/'+troopLimit();
    if(t.ammo&&!d.constructing)$('resupply').textContent=hold?'HOLD '+Math.round(hold.elapsed/hold.duration*100)+'%':d.reloadLeft>0?'RELOADING':d.type==='arty'?'HOLD 2s TO RELOAD':'RELOAD';
  }else{
    $('selname').textContent='No defence selected';$('seldesc').textContent='Click a gun to resupply. Blue bars show ammo. Orange bars show heat. Damaged guns fire and traverse more slowly.';
    for(const id of ['upgrade','repair','sell','resupply'])$(id).disabled=true;
  }
  document.querySelectorAll('[data-tool]').forEach(b=>{const type=b.dataset.tool,t=types[type],drop=emergencyTool(type),left=s.emergencyDrops[type]||0,available=canDeploy(type);b.disabled=type!=='select'&&(!available||drop&&!left);if(type==='aa'&&s.wave<4)b.disabled=true;const invalid=t&&(!available||s.paused||drop&&!left||s.money<buildPrice(type)||type==='aa'&&s.wave<4||type===s.tool&&mouse.inside&&placementError(type,Math.round(mouse.x/4)*4,Math.round(mouse.y/4)*4));b.classList.toggle('unavailable',!!invalid);if(t&&b.querySelector)b.querySelector('small').textContent=drop?left+' DROP'+(left===1?'':'S'):buildPrice(type)+(type==='aa'&&s.wave<4?' / intensity 4':'');b.title=t?(invalid?'Cannot place here. ':'')+t.name+(drop?' / '+left+' emergency drops. Resupplied each wave.':' ('+buildPrice(type)+')'): 'Select a defence'});
}
function startWave(){
  if(state.paused||state.phase==='over')return;
  if(state.phase==='combat'){if(state.intensity==='lull')beginSurge();return}
  if(!state.structures.some(d=>d.hp>0&&(types[d.type].ammo||d.type==='tent'))){message('Place a gun or troop tent before starting');return}
  state.phase='combat';state.elapsed=0;state.spawned=0;state.spawnClock=1;state.barrage=2.5;state.selected=null;
  deployPursuers();
  beginSurge();
  message('Click guns to resupply. Wreckage gives troops cover. Keep the line supplied.');ui();
}
function beginSurge(){
  state.phase='combat';state.intensity='surge';state.intensityLeft=40;state.spawned=0;state.surgeBudget=wavePlan(state.wave).boats+Math.floor(state.wave/3);state.spawnClock=.25;
  if(state.frontIndex===0&&state.wave>=9)spawnWarship();
  $('banner').textContent='INTENSITY '+String(state.wave).padStart(2,'0')+' / ASSAULT SURGE';$('subbanner').textContent='Heavy pressure. Keep your guns supplied. The attack continues between surges.';ui();
}
function beginLull(){
  const bonus=150+state.wave*35+researchRank('wave_supplies')*15;state.money+=bonus;state.wave++;state.intensity='lull';state.intensityLeft=BUILD_WINDOW;state.spawnClock=Math.min(state.spawnClock,5);state.angle=-Math.PI/2;state.selected=null;
  refreshEmergencyDrops();
  state.hp=Math.min(state.maxLineHp||100,state.hp+researchRank('line_repair')*2);
  ageBoats();for(const d of state.structures)if(d.type!=='mine'&&d.hp>0)d.hp=Math.min(d.maxHp,d.hp+d.maxHp*(.12+researchRank('field_repair')*.03));
  expandWorld();$('banner').textContent='PRESSURE EASES / FORTIFY UNDER FIRE';$('subbanner').textContent='+'+bonus+' supplies. Build, upgrade and reload. Reinforcements are still coming.';
  message('Low intensity. Construction and Reload All are available while the attack continues.');tone(440,.2,.08,'triangle');ui();
}
function beginBuildPhase(){
  state.phase='build';state.intensity='setup';state.intensityLeft=0;state.angle=-Math.PI/2;state.selected=null;state.supplyHold=null;
  for(const d of state.structures){d.headAngle=d.angle;d.aimTargetId=null;d.aimTime=0}
}
function breachLine(e,damage){
  if(e.hp<=0)return;
  state.breached.push({kind:e.kind,hp:e.hp,maxHp:e.maxHp,wounded:!!e.wounded,x:e.x,speed:e.speed});e.hp=0;state.hp-=damage;particle(e.x,e.y,'dust',5);
}
function deployPursuers(){
  const pending=state.pendingPursuers.splice(0);
  for(let i=0;i<pending.length;i++){
    const saved=pending[i],x=clamp(saved.x+rand(-30,30),state.bounds.left+30,state.bounds.right-30),y=-70-Math.floor(i/14)*16;
    const e={id:++state.uid,kind:saved.kind,x,y,hp:saved.hp,maxHp:saved.maxHp,speed:saved.speed||18,wounded:saved.wounded,cool:rand(.8,2),angle:Math.PI/2,headAngle:Math.PI/2,hit:0,weave:rand(0,TAU),think:0,mode:'advance',cover:null,coverUntil:0,advanceUntil:0,suppressedUntil:0,flank:i%2?1:-1,trackTimer:0,veteran:true};state.enemies.push(e);
  }
}
function spawnLandGroup(){
  const i=state.spawned++,m=boatManifest(state.wave,i),r=seeded(204+i*899);
  const group={x:state.bounds.left+60+r()*(state.bounds.width-120),y:rand(-115,-45),angle:0,size:m.size,men:m.men,remaining:m.men,commandos:m.commandos,vehicle:m.vehicle,seed:i};
  while(group.remaining>0)unloadTroop(group);if(m.vehicle)unloadVehicle(group);
  const p=wavePlan(state.wave);if(p.gunships&&(i===1||i===Math.floor(p.boats/2)))spawnHelicopter(i);
}
function setTool(tool){
  state.tool=tool;state.selected=null;
  if(types[tool]?.ammo)state.angle=-Math.PI/2;
  document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('active',b.dataset.tool===tool));
  message({mg:'Click the grass to place a pillbox.',sniper:'Place a sniper knoll on the grass. Infantry and shoreline boats. Wide arc and deliberate aim.',wall:'Emergency wall. Deploy instantly during any attack. Restocked each wave.',mine:'Emergency minefield. Deploy instantly during any attack. Restocked each wave.',trap:'Emergency tank traps. Deploy instantly during any attack. Restocked each wave.',arty:'Long range coastal bombardment. Sea targets only. Narrow arc, explosive splash and a close range blind zone.',aa:'Long range air defence. Wide arc; aircraft and descending parachutists only.',tent:'Place a troop tent on the grass.',select:'Click a gun to select and resupply it.'}[tool]);
}
function place(x,y){
  const s=state,type=s.tool,t=types[type];if(!canDeploy(type)||s.paused||!t)return;
  x=Math.round(x/4)*4;y=Math.round(y/4)*4;
  const error=placementError(type,x,y);if(error){message(error);return}
  if(type==='aa'&&s.wave<4){message('Flak guns become available in wave 4.');return}
  const cost=buildPrice(type);if(s.money<cost){message('Insufficient supplies.');return}
  const d={id:++s.uid,type,x:Math.round(x/4)*4,y:Math.round(y/4)*4,angle:s.angle,headAngle:s.angle,level:1,stars:0,combatKills:0,hp:t.hp,maxHp:t.hp,range:t.range||0,minRange:t.minRange||0,aimTargetId:null,aimTime:0,rate:t.rate||0,damage:t.damage||0,arc:t.arc||0,cool:.1,flash:0,charges:3,invested:t.cost,ammo:t.ammo||0,maxAmmo:t.ammo||0,reloadLeft:0,heat:0,overheated:false};
  d.constructing=true;d.buildProgress=0;d.buildTime={mg:7,arty:9,aa:8,sniper:5.5,wall:4,mine:4,trap:3.5,tent:6}[type];d.crewCount=['mg','arty','aa'].includes(type)?3:2;d.ammo=0;d.spawnTimer=1;
  d.invested=cost;applyResearch(d);s.structures.push(d);s.money-=cost;s.selected=d;
  if(emergencyTool(type)){
    s.emergencyDrops[type]--;d.emergency=true;d.constructing=false;d.buildProgress=1;d.buildTime=0;d.crewCount=0;
    const plan=emergencyPlan(type,x,y);d.dropId=d.id;
    if(type==='mine'){d.fieldRadius=plan.radius;d.charges*=5}
    else{d.x=plan.points[0].x;d.y=plan.points[0].y;for(const p of plan.points.slice(1))s.structures.push({...d,id:++s.uid,x:p.x,y:p.y})}
    particle(d.x,d.y,'dust',5);tone(440,.08,.04,'triangle');message(t.name+' deployed. '+s.emergencyDrops[type]+' drops left this wave.');ui();return;
  }
  for(let i=0;i<d.crewCount;i++){const side=i-(d.crewCount-1)/2;s.builders.push({id:++s.uid,siteId:d.id,x:clamp(d.x+side*22,state.bounds.left+12,state.bounds.right-12),y:H+20+i*9,workX:d.x+side*22,workY:d.y+24+(i%2)*5,homeX:d.x+side*22,speed:(105+i*7)*(1+researchRank('crew_speed')*.1),mode:'inbound',angle:-Math.PI/2,dustClock:0,workClock:0})}
  tone(220,.05,.05,'triangle');message('Construction crew dispatched for '+t.name.toLowerCase()+'.');ui();
}
function finishConstruction(d){
  if(!d.constructing||d.hp<=0)return;d.constructing=false;d.buildProgress=1;d.ammo=d.maxAmmo;d.autoRollSpent=false;d.cool=.1;
  for(const worker of state.builders)if(worker.siteId===d.id)worker.mode='return';
  particle(d.x,d.y,'supply',12);particle(d.x,d.y,'dust',8);tone(720,.1,.05,'triangle');
  message(types[d.type].name+' construction complete.');ui();
}
function updateConstruction(dt){
  for(const worker of state.builders){
    const site=state.structures.find(d=>d.id===worker.siteId&&d.hp>0);
    if(!site||!site.constructing||state.phase==='over')worker.mode='return';
    const tx=worker.mode==='return'?worker.homeX:worker.workX,ty=worker.mode==='return'?H+50:worker.workY;
    if(worker.mode!=='working'){
      const dx=tx-worker.x,dy=ty-worker.y,distance=Math.hypot(dx,dy),step=Math.min(worker.speed*dt,distance);worker.angle=Math.atan2(dy,dx);
      if(distance>0){worker.x+=dx/distance*step;worker.y+=dy/distance*step}
      worker.dustClock-=dt;if(worker.dustClock<=0&&worker.y<H){particle(worker.x,worker.y,'dust',1);worker.dustClock=.22}
      if(distance<4){if(worker.mode==='return')worker.gone=true;else worker.mode='working'}
    }else{
      worker.workClock-=dt;if(worker.workClock<=0){particle(worker.x,worker.y-5,site&&['trap','arty','aa'].includes(site.type)?'spark':'dust',2);worker.workClock=.3}
      if(site)worker.angle=Math.atan2(site.y-worker.y,site.x-worker.x);
    }
  }
  for(const d of state.structures)if(d.constructing&&d.hp>0&&state.phase!=='over'){
    const working=state.builders.filter(worker=>worker.siteId===d.id&&worker.mode==='working').length;
    d.buildProgress=Math.min(1,d.buildProgress+dt/d.buildTime*working/d.crewCount);
    if(d.buildProgress>=1)finishConstruction(d);
  }
  state.builders=state.builders.filter(worker=>!worker.gone);
}
function dispatchSupply(d){
  if(d.supplyJob||d.hp<=0||d.constructing)return false;
  d.supplyJob=++state.uid;d.reloadLeft=Math.max(0,(H+20-d.y-24)/(155*(1+researchRank('crew_speed')*.1)))+loadingTime(d);d.supplyWork=0;
  for(let i=0;i<2;i++)state.supportCrews.push({id:++state.uid,jobId:d.supplyJob,siteId:d.id,purpose:'reload',x:d.x+(i?12:-12),y:H+20+i*9,workX:d.x+(i?16:-16),workY:d.y+24,homeX:d.x+(i?12:-12),speed:(155+i*8)*(1+researchRank('crew_speed')*.1),mode:'inbound',angle:-Math.PI/2});
  return true;
}
function fallenCrew(worker){
  if(worker.gone)return;worker.gone=true;bloodMark(worker.x,worker.y,1);particle(worker.x,worker.y,'blood',7);
  fallenSoldier({...worker,kind:'defender',id:worker.id||1});
}
function updateSupportCrews(dt){
  for(const worker of state.supportCrews){
    if(worker.gone)continue;
    if(worker.purpose==='escape'){worker.life-=dt;worker.x+=Math.cos(worker.angle)*worker.speed*dt;worker.y+=Math.sin(worker.angle)*worker.speed*dt;if(worker.life<=0)fallenCrew(worker);continue}
    const d=state.structures.find(d=>d.id===worker.siteId&&d.hp>0);
    if(!d||state.phase==='over')worker.mode='return';
    const tx=worker.mode==='return'?worker.homeX:worker.workX,ty=worker.mode==='return'?H+50:worker.workY;
    if(worker.mode!=='working'){const dx=tx-worker.x,dy=ty-worker.y,length=Math.hypot(dx,dy),step=Math.min(length,worker.speed*dt);worker.angle=Math.atan2(dy,dx);if(length){worker.x+=dx/length*step;worker.y+=dy/length*step}if(length<3){if(worker.mode==='return')worker.gone=true;else worker.mode='working'}}
    else if(d)worker.angle=Math.atan2(d.y-worker.y,d.x-worker.x);
    if(worker.y<H&&Math.random()<dt*5)particle(worker.x,worker.y,'dust',1);
  }
  for(const d of state.structures)if(d.supplyJob&&d.hp>0){
    const crew=state.supportCrews.filter(w=>w.jobId===d.supplyJob&&!w.gone);
    if(crew.length===2&&crew.every(w=>w.mode==='working'))d.supplyWork+=dt;
    d.reloadLeft=Math.max(.01,d.reloadLeft-dt);
    if(d.supplyWork>=loadingTime(d)){d.ammo=d.maxAmmo;d.autoRollSpent=false;d.reloadLeft=0;d.supplyJob=null;for(const w of crew)w.mode='return';particle(d.x,d.y,'supply',12);tone(760,.08,.04,'triangle')}
  }
  state.supportCrews=state.supportCrews.filter(w=>!w.gone);
}
function startDefenceDestruction(d){
  if(d.destroying)return;d.destroying=true;d.detonateLeft=d.constructing?0:1.15;d.supplyJob=null;d.reloadLeft=0;
  if(d.maxAmmo&&!d.constructing)for(let i=0;i<3;i++){const angle=d.angle+Math.PI+(i-1)*.8;state.supportCrews.push({id:++state.uid,purpose:'escape',x:d.x,y:d.y,angle,speed:70+i*11,life:.65+i*.15,mode:'running'})}
  particle(d.x,d.y,'smoke',10);if(state.selected===d)state.selected=null;
}
function finishDefenceDestruction(d){
  if(d.rubble)return;d.rubble=true;
  state.wrecks.push({id:++state.uid,kind:'defence',type:d.type,x:d.x,y:d.y,angle:d.angle,headAngle:d.headAngle,water:false,radius:25,smokeUntil:state.t+35});
  crater(d.x,d.y,24);particle(d.x,d.y,'fire',24);particle(d.x,d.y,'smoke',22);particle(d.x,d.y,'spark',24);lingeringFire(d.x,d.y,1.3);bang(true);state.shake=Math.max(state.shake,5);
}
function resupply(d,held=false){
  if(!d||d.constructing||!d.maxAmmo||d.hp<=0||d.ammo>=d.maxAmmo||d.reloadLeft>0||state.phase==='over'||state.paused)return false;
  if(d.type==='arty'&&!held){message('Hold the artillery or its Resupply button for two seconds to load it.');return false}
  if(!dispatchSupply(d))return false;tone(660,.06,.05,'triangle');message('Resupply crew dispatched');ui();return true;
}
function creditKills(d,count=1){
  if(!d||d.hp<=0||!d.maxAmmo||count<=0)return;d.combatKills=(d.combatKills||0)+count;
  const earned=Math.min(5,(d.startingStars||0)+Math.floor(d.combatKills/10));
  while((d.stars||0)<earned){
    d.stars=(d.stars||0)+1;d.damage*=1.1;d.rate*=.94;d.range+=10;
    const hpGain=Math.max(1,Math.round(d.maxHp*.08)),ammoGain=Math.max(1,Math.round(d.maxAmmo*.08));
    d.maxHp+=hpGain;d.hp=Math.min(d.maxHp,d.hp+hpGain);d.maxAmmo+=ammoGain;d.ammo=Math.min(d.maxAmmo,d.ammo+ammoGain);
    particle(d.x,d.y,'supply',14);tone(550+d.stars*90,.12,.06,'triangle');
    message(types[d.type].name+' promoted to '+d.stars+' star'+(d.stars===1?'':'s')+'. '+d.combatKills+' kills.');
  }
}
function tracerColor(rank=0,sniper=false){return ['#fff3b9','#ffe3a0','#ffc18a','#ffaf9e','#b6efc5','#86f5ed'][clamp(rank,0,5)]||(sniper?'#d8edc1':'#fff3b9')}
function beginSupplyHold(d,fromButton=false){
  if(!d||d.constructing||d.type!=='arty'||d.hp<=0||d.ammo>=d.maxAmmo||d.reloadLeft>0||state.paused||state.phase==='over')return false;
  state.supplyHold={defence:d,elapsed:0,duration:2,fromButton};message('Keep holding to load the artillery. Release to cancel.');return true;
}
function cancelSupplyHold(){if(state.supplyHold){state.supplyHold=null;message('Artillery resupply cancelled. Hold for two seconds to complete it.');ui()}}
function advanceSupplyHold(realDt){
  const hold=state.supplyHold;if(!hold)return;
  if(state.paused||state.phase==='over'||!state.structures.includes(hold.defence)||hold.defence.hp<=0){cancelSupplyHold();return}
  hold.elapsed+=realDt;
  if(hold.elapsed>=hold.duration){const d=hold.defence;state.supplyHold=null;resupply(d,true);ui()}
}
function pointer(e){const r=canvas.getBoundingClientRect();mouse.sx=(e.clientX-r.left)*W/r.width;mouse.sy=(e.clientY-r.top)*H/r.height;Object.assign(mouse,worldPoint(mouse.sx,mouse.sy));mouse.inside=true}
canvas.addEventListener('pointermove',e=>{pointer(e);const hold=state.supplyHold;if(hold&&!hold.fromButton&&dist(hold.defence,mouse)>Math.max(28,18/state.zoom))cancelSupplyHold()});
canvas.addEventListener('pointerleave',()=>{mouse.inside=false;if(state.supplyHold&&!state.supplyHold.fromButton)cancelSupplyHold()});
canvas.addEventListener('pointerdown',e=>{pointer(e);if(e.button>0||state.paused||state.phase==='over')return;const found=state.structures.find(d=>d.hp>0&&dist(d,mouse)<Math.max(24,16/state.zoom));if(found){state.selected=found;if(found.type==='arty')beginSupplyHold(found);else resupply(found);ui();return}if(state.tool==='select'){state.selected=null;ui();return}place(mouse.x,mouse.y)});
canvas.addEventListener('pointerup',cancelSupplyHold);canvas.addEventListener('pointercancel',cancelSupplyHold);
document.addEventListener('pointerup',cancelSupplyHold);document.addEventListener('pointercancel',cancelSupplyHold);
canvas.addEventListener('wheel',e=>{const selected=state.selected&&state.structures.includes(state.selected)&&types[state.selected.type].ammo;if(!canBuild()||state.paused||!e.deltaY||!(selected||e.shiftKey&&types[state.tool]?.ammo))return;e.preventDefault();rotate(Math.sign(e.deltaY)*.10)},{passive:false});canvas.addEventListener('contextmenu',e=>e.preventDefault());
function rotate(v){
  if(!canBuild()||state.paused)return;
  if(state.selected&&state.structures.includes(state.selected)){if(!types[state.selected.type].ammo)return;state.selected.angle=angleDiff(state.selected.angle+v,0);state.selected.headAngle=state.selected.angle}
  else if(types[state.tool]?.ammo)state.angle=angleDiff(state.angle+v,0);
}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{setTool(b.dataset.tool);ui()});
$('upgrade').onclick=()=>{
  const d=state.selected;if(!d||emergencyTool(d.type)||d.hp<=0||d.constructing||!canBuild()||d.level>=4||state.paused)return;
  const cost=upgradeCost(d);if(state.money<cost)return;state.money-=cost;d.invested+=cost;d.level++;
  d.maxHp=Math.round(d.maxHp*1.35);d.hp=d.maxHp;d.damage*=1.45;d.rate*=.85;d.range+=24;d.charges+=2;
  if(d.maxAmmo){d.maxAmmo=Math.round(d.maxAmmo*1.2);d.ammo=d.maxAmmo;d.reloadLeft=0}
  message('Defence upgraded to level '+d.level+'.');tone(490,.12,.08,'triangle');ui();
};
$('repair').onclick=()=>{const d=state.selected;if(!d||d.hp<=0||d.constructing||!canBuild()||state.paused||d.type==='mine'||state.money<repairCost(d))return;state.money-=repairCost(d);d.hp=d.maxHp;ui()};
$('sell').onclick=()=>{const d=state.selected;if(!d||d.hp<=0||!canBuild()||state.paused)return;state.money+=Math.floor(d.invested*.6);state.structures=state.structures.filter(a=>a!==d);state.selected=null;ui()};
$('resupply').onclick=()=>resupply(state.selected);
$('reloadAll').onclick=()=>{
  if(!canBuild()||state.paused)return;
  state.supplyHold=null;let count=0;
  for(const d of state.structures)if(!d.constructing&&d.hp>0&&d.maxAmmo&&d.ammo<d.maxAmmo&&dispatchSupply(d))count++;
  if(count){message('Crews dispatched to '+count+' guns');tone(760,.12,.05,'triangle')}ui();
};
$('resupply').addEventListener('pointerdown',()=>beginSupplyHold(state.selected,true));
$('resupply').addEventListener('pointerup',cancelSupplyHold);
$('resupply').addEventListener('pointerleave',()=>{if(state.supplyHold&&state.supplyHold.fromButton)cancelSupplyHold()});
$('start').onclick=startWave;$('speed').onclick=()=>{state.speed=state.speed===1?2:state.speed===2?3:state.speed===3?5:1;ui()};$('pause').onclick=togglePause;$('restart').onclick=init;
function togglePause(){if(state.phase==='over')return;cancelSupplyHold();state.paused=!state.paused;$('pause').textContent=state.paused?'RESUME':'PAUSE';ui()}
document.addEventListener('keydown',e=>{
  if(state.techOpen){if(e.code==='Escape'){e.preventDefault();closeResearch()}return}
  if(['Space','KeyQ','KeyE','KeyR','Escape','Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8'].includes(e.code))e.preventDefault();
  if(e.code==='KeyQ')rotate(-.12);if(e.code==='KeyE')rotate(.12);if(e.code==='KeyR')resupply(state.selected);if(e.code==='Space')togglePause();if(e.code==='Enter')startWave();
  if(e.code==='Escape'){cancelSupplyHold();setTool('select');ui()}
  if(/^Digit[1-8]$/.test(e.code)){const b=document.querySelectorAll('[data-tool]')[+e.code.slice(-1)-1];if(!b.disabled)b.click()}
});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&!state.paused&&state.phase!=='over')togglePause()});
function unlockAudio(){if(!audioCtx){audioCtx=new (window.AudioContext||window.webkitAudioContext)();noiseBuf=audioCtx.createBuffer(1,audioCtx.sampleRate*.5,audioCtx.sampleRate);const a=noiseBuf.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}audioCtx.resume()}
$('sound').onclick=()=>{sound=!sound;if(sound)unlockAudio();$('sound').textContent=sound?'SOUND ON':'SOUND OFF'};
function tone(freq,duration,vol,type='square'){if(!sound||!audioCtx)return;const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(vol,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration)}
function bang(big=false,water=false){if(!sound||!audioCtx||state.speed>1&&Math.random()<.7)return;const o=audioCtx.createBufferSource(),g=audioCtx.createGain(),f=audioCtx.createBiquadFilter();o.buffer=noiseBuf;f.type='lowpass';f.frequency.value=water?850:big?500:1600;const dur=water?.5:big?.35:.055;g.gain.setValueAtTime(big?.20:.045,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+dur);o.connect(f);f.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+dur)}
function particle(x,y,kind,n=1){
  for(let i=0;i<n;i++){
    if(state.particles.length>=2200)break;
    const smoke=kind==='smoke',water=kind==='water'||kind==='foam',fire=kind==='fire';
    state.particles.push({x,y,vx:rand(-1,1)*(water?105:smoke?12:fire?65:95),vy:water?rand(-160,30):rand(-1,1)*(smoke?12:fire?65:95)-(smoke?12:0),life:rand(smoke?1.2:water?.45:.15,smoke?3:water?1.2:.6),size:rand(smoke?5:1,smoke?15:water?5:4),kind});
  }
}
function crater(x,y,r){
  if(isWater(x,y))return;
  const rx=r*rand(.75,1.65),ry=r*rand(.45,1.1),angle=rand(0,TAU),points=Array.from({length:8+Math.floor(rand(0,7))},()=>rand(.68,1.15));
  state.craters.push({x,y,rx,ry,angle,edges:points.length});
  sc.save();sc.translate(x,y);sc.rotate(angle);
  const shape=(scale,color)=>{sc.fillStyle=color;sc.beginPath();for(let i=0;i<points.length;i++){const a=i/points.length*TAU,px=Math.cos(a)*rx*points[i]*scale,py=Math.sin(a)*ry*points[i]*scale;if(i===0)sc.moveTo(px,py);else sc.lineTo(px,py)}sc.closePath();sc.fill()};
  shape(1.45,'#77705a88');shape(1.12,'#575543cf');shape(.82,'#3b4438d9');shape(.43,'#28372fc9');
  for(let i=0;i<18;i++){sc.fillStyle=i%3?'#73674faa':'#a08b61aa';sc.fillRect(rand(-rx*1.7,rx*1.7)|0,rand(-ry*1.6,ry*1.6)|0,rand(1,5)|0,rand(1,4)|0)}
  sc.restore();
}
function bloodMark(x,y,amount=1){
  if(isWater(x,y))return;
  const spots=[];for(let i=0;i<amount*4;i++)spots.push({x:Math.round(rand(-8,8)),y:Math.round(rand(-7,7)),w:rand(1,5)|0,h:rand(1,4)|0});
  if(state.blood.length>=2200)state.blood.shift();state.blood.push({x,y,age:0,life:rand(300,480),spots});particle(x,y,'blood',amount*5);
}
function drawBlood(){const c=ctx;for(const stain of state.blood){const soak=clamp(stain.age/100,0,1);c.globalAlpha=.72*(1-stain.age/stain.life);c.fillStyle=soak<.25?'#924b43':soak<.7?'#805046':'#745746';for(const p of stain.spots)c.fillRect(stain.x+p.x,stain.y+p.y,p.w+soak,p.h+soak)}c.globalAlpha=1}
function fallenSoldier(e){
  const injured=Math.random()<.24,limb=injured?Math.floor(rand(0,4)):-1;
  const body={x:e.x,y:e.y,angle:e.angle||0,kind:e.kind,crawlLeft:injured?0:e.id%3===0?rand(3,8):0,speed:rand(2,5),phase:rand(0,TAU),bleedTimer:0,missingLimb:limb,writheLeft:injured?rand(2.5,6):0,bloodSeed:e.id||1};
  if(injured){body.severed={x:e.x+rand(-20,20),y:e.y+rand(-17,17),angle:rand(0,TAU)};bloodMark(e.x,e.y,rand(2,4))}
  state.bodies.push(body);return body;
}
function boatScuff(b,dt){
  if(isWater(b.x,b.y+12))return;b.scuffTimer=(b.scuffTimer||0)-dt;if(b.scuffTimer>0)return;b.scuffTimer=.16;b.scuffStamps=(b.scuffStamps||0)+1;
  sc.save();sc.beginPath();sc.moveTo(state.bounds.left,H);sc.lineTo(state.bounds.right,H);for(let x=state.bounds.right;x>=state.bounds.left;x-=8)sc.lineTo(x,shoreY(x)+2);sc.closePath();sc.clip();sc.translate(b.x,b.y);sc.rotate(b.angle);
  const p=craftProfile(b),w=p.halfWidth,l=p.halfLength;
  sc.fillStyle='#7e76554d';sc.fillRect(-w,-l,5,l*2);sc.fillRect(w-5,-l,5,l*2);sc.fillStyle='#a4936360';sc.fillRect(-w+5,-l,w*2-10,l*2-2);sc.fillStyle='#dfce9b66';sc.fillRect(-w-4,-l+2,3,l*2-4);sc.fillRect(w+2,-l+2,3,l*2-4);sc.fillStyle='#a28c5d70';sc.fillRect(-w+1,l-1,w*2-2,4);sc.restore();
}
function lingeringFire(x,y,intensity=1){state.fires.push({x,y,life:rand(16,45)*intensity,intensity})}
function splash(x,y,r){particle(x,y,'water',45);particle(x,y,'foam',23);state.ripples.push({x,y,r:5,max:r*1.8,life:2});bang(true,true)}
function sinkBoat(b,source=null){
  if(b.sunk)return;b.sunk=true;b.hp=0;b.water=isWater(b.x,b.y,8);b.unloaded=true;b.smokeUntil=state.t+12;
  if(b.water)splash(b.x,b.y,42);else{crater(b.x,b.y,25);particle(b.x,b.y,'fire',30);particle(b.x,b.y,'smoke',18);bang(true)}
  if(!b.disembarked){state.money+=12;state.kills+=b.remaining;creditKills(source,b.remaining);b.remaining=0;b.disembarked=true}
}
function damageBoat(b,amount,source=null){if(b.sunk)return;b.hp-=amount;b.damaged=true;if(b.naval&&amount>0)b.smokeUntil=Math.max(b.smokeUntil||0,state.t+4);if(b.hp<=0)sinkBoat(b,source)}
function explosion(x,y,r,damage,owner='player',sourceId=null,seaOnly=false){
  const source=sourceId===null?null:state.structures.find(d=>d.id===sourceId);
  state.shake=Math.min(9,state.shake+r*.08);state.flash=.06;
  if(isWater(x,y))splash(x,y,r);else{const size=rand(.65,1.6);particle(x,y,'fire',Math.round(28*size));particle(x,y,'spark',Math.round(24*size));particle(x,y,'smoke',Math.round(16*size));crater(x,y,r*.35*size);if(Math.random()<.48)lingeringFire(x,y,size);bang(true)}
  if(owner!=='enemy')for(const e of state.enemies){const d=dist(e,{x,y});if(d<r&&(!seaOnly||isWater(e.x,e.y)&&!airTarget(e))&&(owner!=='crash'||!airTarget(e)))hurt(e,damage*(1-d/r*.55),source)}
  if(owner==='enemy'||owner==='crash')for(const d of defenceTargets())if(d.type!=='mine'&&dist(d,{x,y})<r+15)d.hp-=damage*(1-dist(d,{x,y})/(r+30)*.5)*(owner==='enemy'?blastProtection(d):1);
  if(owner==='crash')for(const crew of state.supportCrews)if(dist(crew,{x,y})<r)fallenCrew(crew);
  for(const b of state.boats){const point=b.naval?closestHullPoint(b,{x,y}):b,distance=dist(point,{x,y});if(!b.sunk&&(!seaOnly||isWater(point.x,point.y))&&distance<r+24)damageBoat(b,damage*(1-clamp(distance/(r+24),0,.8)),source)}
  if(!seaOnly)for(const cover of state.fieldworks)if(cover.hp>0&&dist(cover,{x,y})<r+20)damageCover(cover,damage*.85);
  for(const e of state.enemies)if(e.kind!=='gunship'&&(!seaOnly||isWater(e.x,e.y)&&!airTarget(e))&&dist(e,{x,y})<r+75)e.suppressedUntil=state.t+2;
}
function hurt(e,amount,source=null){
  if(e.kind==='boat'){damageBoat(e,amount,source);return}if(e.hp<=0||e.crashing)return;
  e.hp-=amount;e.hit=.09;e.suppressedUntil=state.t+1.6;
  if(!['tank','bike','gunship','plane'].includes(e.kind)){e.bloodiness=clamp((e.bloodiness||0)+rand(.2,.55),0,1);bloodMark(e.x+rand(-3,3),e.y+rand(-3,3),e.hp<=0?rand(2,4):rand(.7,2))}
  if(e.hp>0){if(!['tank','bike','gunship','plane'].includes(e.kind)&&e.hp<e.maxHp*.32&&e.id%3===0)e.wounded=true;return}
  state.kills++;state.money+=e.kind==='tank'?25:e.kind==='bike'?10:e.kind==='gunship'?40:e.kind==='heavy'||e.kind==='commando'?6:3;
  creditKills(source);
  if(e.kind==='rocket'&&e.rocketAim>0)launchRocket(e,null,true);
  if(e.kind==='flamer'){
    explosion(e.x,e.y,66,48,'fuel',source?.id??null);lingeringFire(e.x,e.y,1.2);
    for(const nearby of state.enemies)if(nearby.hp>0&&!airTarget(nearby)&&!['tank','bike'].includes(nearby.kind)&&dist(e,nearby)<95){nearby.burnLeft=5;nearby.burnSourceId=source?.id??null}
  }
  if(e.kind==='gunship'||e.kind==='plane'){
    e.hp=1;e.crashing=true;e.crashLeft=rand(3.5,5);e.crashDuration=e.crashLeft;e.crashHeading=e.heading;e.spin=(e.id%2?1:-1)*rand(3.5,5);e.crashSpeed=e.speed||65;e.crashSourceId=source?.id??null;e.dropRemaining=0;particle(e.x,e.y,'fire',16);bang(true);
  }else if(e.kind==='tank'||e.kind==='bike'){
    e.hp=1;e.crashing=true;e.crashLeft=rand(1.6,2.4);e.crashSpeed=e.kind==='tank'?62:96;e.crashAngle=e.angle;e.cover=null;particle(e.x,e.y,'fire',12);bang(true);
  }else{
    particle(e.x,e.y,'dust',8);particle(e.x,e.y,'gloop',7);fallenSoldier(e);
  }
}
function spawnBoat(){
  const s=state,p=wavePlan(s.wave),i=s.spawned++,r=seeded(204+i*899),manifest=boatManifest(s.wave,i),profile=craftProfiles[manifest.size],turn=manifest.size==='heavy'?.18:manifest.size==='rib'?.34:.28;
  let tx=s.bounds.left+70+r()*(s.bounds.width-140),ty=shoreY(tx)+rand(24,103),angle=rand(-turn,turn);
  for(let n=0;n<12&&s.boats.some(b=>blocksBoat(manifest,b)&&Math.hypot(b.x-tx,b.y-ty)<profile.radius+craftProfile(b).radius+8);n++){tx=clamp(tx+rand(-120,120),s.bounds.left+50,s.bounds.right-50);ty=shoreY(tx)+rand(24,122)}
  const sy=s.bounds.top-60;
  const offshoreDrop=!manifest.vehicle&&manifest.size!=='heavy'&&Math.random()<.28;
  if(offshoreDrop)ty=shoreY(tx)-profile.halfLength-rand(40,65);
  s.boats.push({id:++s.uid,kind:'boat',size:manifest.size,radius:profile.radius,x:tx+Math.tan(angle)*(ty-sy),y:sy,targetX:tx,targetY:ty,angle,hp:profile.hp,maxHp:profile.hp,unloaded:false,disembarked:false,men:manifest.men,commandos:manifest.commandos,vehicle:manifest.vehicle,vehicleDeployed:false,speed:rand(profile.minSpeed,profile.maxSpeed),seed:i,damaged:false,sunk:false,water:false,smokeUntil:0,unloadTimer:0,remaining:manifest.men});
  s.boats[s.boats.length-1].offshoreDrop=offshoreDrop;
  if(p.gunships&&(i===1||i===Math.floor(p.boats/2)))spawnHelicopter(i);
}
function navigateBoat(b,dt){
  if(b.offshoreDrop&&dist(b,{x:b.targetX,y:b.targetY})<15){b.unloaded=true;b.unloadTimer=0;emitWake(b,dt);return}
  const p=craftProfile(b),obstacles=state.boats.filter(other=>blocksBoat(b,other));
  b.navigationAge=(b.navigationAge||0)+dt;
  const navigatingNaval=obstacles.some(other=>other.naval),detour=navigatingNaval?hullWaypoint(b,{x:b.targetX,y:b.targetY},dt):{x:b.targetX,y:b.targetY};
  let dx=detour.x-b.x,dy=detour.y-b.y;if(Math.abs(dx)+Math.abs(dy)<1&&dist(b,{x:b.targetX,y:b.targetY})>2){emitWake(b,dt);return}dy=Math.max(navigatingNaval?4:28,dy);let length=Math.hypot(dx,dy),vx=dx/length,vy=dy/length;
  for(const other of obstacles){
    if(other.naval)continue;
    const ox=other.x-b.x,oy=other.y-b.y,d=Math.hypot(ox,oy),safe=p.radius+craftProfile(other).radius+12;
    const ahead=ox*vx+oy*vy,across=Math.abs(ox*vy-oy*vx);
    if(ahead>-safe*.2&&ahead<safe+160&&across<safe+30){
      let side=Math.abs(b.x-other.x)>6?Math.sign(b.x-other.x):b.seed%2?1:-1;
      if(b.x<state.bounds.left+safe+35)side=1;if(b.x>state.bounds.right-safe-35)side=-1;
      vx+=side*(1-clamp(d/(safe+180),0,1))*3.5;b.avoidanceEvents=(b.avoidanceEvents||0)+1;
    }
  }
  vx=clamp(vx,-2,2);vy=Math.max(.35,vy);const desired=Math.atan2(-vx,vy),turn=b.size==='rib'?1.5:b.size==='heavy'?.65:1;
  b.angle+=clamp(angleDiff(desired,b.angle),-turn*dt,turn*dt);
  let nx=clamp(b.x-Math.sin(b.angle)*b.speed*dt,state.bounds.left+p.halfWidth+8,state.bounds.right-p.halfWidth-8),ny=b.y+Math.max(.18,Math.cos(b.angle))*b.speed*dt;
  for(const other of obstacles){if(other.naval)continue;const safe=p.radius+craftProfile(other).radius+7,ox=nx-other.x,oy=ny-other.y,d=Math.hypot(ox,oy);if(d<safe){const side=ox===0?(b.seed%2?1:-1):Math.sign(ox);nx=clamp(other.x+side*Math.sqrt(Math.max(0,safe*safe-oy*oy)),state.bounds.left+p.halfWidth+8,state.bounds.right-p.halfWidth-8)}}
  safeHullMove(b,nx,ny);emitWake(b,dt);boatScuff(b,dt);
  const clear=obstacles.every(other=>other.naval?!hullsOverlap(b,other,b.x,b.y,10):dist(b,other)>p.radius+craftProfile(other).radius+8),shore=shoreY(b.x);
  if(b.y>=Math.max(b.targetY,shore+22)&&(Math.abs(b.x-b.targetX)<p.radius+16||b.y>b.targetY+65)&&clear||b.navigationAge>75&&b.y>shore+22){b.unloaded=true;b.targetX=b.x;b.targetY=b.y;b.damaged=true;particle(b.x,b.y,'foam',12)}
}
function ageBoats(){
  for(const b of state.boats)if(b.unloaded||b.sunk)b.roundsOld=(b.roundsOld||0)+1;
  state.boats=state.boats.filter(b=>(b.roundsOld||0)<3);
}
const helicopterProfiles={
  scout:{name:'Scout helicopter',speed:118,hp:110,hpPerWave:15,scale:.66,turn:3.1},
  missile:{name:'Missile gunship',speed:58,hp:220,hpPerWave:25,scale:1.04,turn:1.6},
  transport:{name:'Assault transport',speed:82,hp:260,hpPerWave:20,scale:1.13,turn:2.1}
};
function spawnHelicopter(index,forcedClass=null){
  const b=state.bounds,entry=Math.floor(rand(0,3)),x=entry===0?b.left-60:entry===1?b.right+60:rand(b.left+80,b.right-80),y=entry===2?b.top-80:rand(40,150);
  const heliClass=forcedClass||(state.wave>=6&&index===1?'transport':index%2?'scout':'missile'),p=helicopterProfiles[heliClass],transport=heliClass==='transport';
  let tx=rand(b.left+140,b.right-140),ty=heliClass==='scout'?beachheadY(tx)+40:state.frontIndex?rand(220,450):shoreY(tx)+rand(170,280);
  if(transport)for(let attempt=0;attempt<14;attempt++){ty=clamp(ty,(state.frontIndex?b.top+180:shoreY(tx)+100),beachheadY(tx)-45);if(!covers().some(w=>dist(w,{x:tx,y:ty})<75)&&!state.structures.some(d=>dist(d,{x:tx,y:ty})<75))break;tx=rand(b.left+100,b.right-100);ty=state.frontIndex?rand(240,430):shoreY(tx)+rand(170,280)}
  const heading=Math.atan2(ty-y,tx-x),hp=p.hp+state.wave*p.hpPerWave;
  state.enemies.push({id:++state.uid,kind:'gunship',heliClass,x,y,hp,maxHp:hp,heading,angle:heading,flightMode:'approach',destination:{x:tx,y:ty},speed:p.speed,cool:rand(.4,1.5),hit:0,hoverLeft:0,flightAge:0,transport,altitude:1,dropRemaining:transport?Math.floor(rand(6,10)):0,paraRemaining:transport?2:0,dropClock:.4,passes:0});
}
function spawnWarship(){
  if(state.frontIndex||state.wave<9)return;
  const size=state.wave>=13?'carrier':state.wave>=11?'destroyer':'frigate',p=navalProfiles[size];
  const active=state.boats.filter(b=>b.naval&&!b.sunk&&!b.withdrawing);
  if(size==='carrier'&&active.some(b=>b.size==='carrier'))return;
  if(active.length>=4){if(active.some(b=>b.size===size))return;active[0].withdrawing=true}
  const entrySide=(state.navalArrivals||0)%2===0?'left':'right';state.navalArrivals=(state.navalArrivals||0)+1;
  const direction=entrySide==='left'?1:-1,margin=p.halfLength+55,x=direction>0?state.bounds.left-p.halfLength-24:state.bounds.right+p.halfLength+24,approachX=clamp(direction>0?state.bounds.left+margin+rand(25,100):state.bounds.right-margin-rand(25,100),state.bounds.left+p.halfLength+25,state.bounds.right-p.halfLength-25),lane=active.filter(b=>b.size===size).length,rearOffset=p.halfWidth+(size==='carrier'?-36:size==='destroyer'?160:320)+lane*75,y=state.bounds.top+rearOffset;
  const turrets=(size==='carrier'?[[-34,-100],[34,-100],[-34,100],[34,100]]:size==='destroyer'?[[0,-65],[0,53],[0,78]]:[[0,-43],[0,43]]).map(([u,v])=>({u,v,heading:Math.PI/2,flashUntil:0}));
  state.boats.push({id:++state.uid,kind:'boat',naval:true,size,x,y,angle:direction>0?-Math.PI/2:Math.PI/2,hp:p.hp,maxHp:p.hp,turrets,unloaded:false,disembarked:true,remaining:0,men:0,speed:size==='carrier'?7:9,patrolDirection:direction,entering:true,entrySide,approachX,patrolY:y,rearOffset,formationTop:state.bounds.top,planesRemaining:size==='carrier'?5:0,planesLaunched:0,entrySpeed:size==='carrier'?35:size==='destroyer'?45:55,fireClock:rand(2,5),launchClock:2,water:true,sunk:false,smokeUntil:0,roundsOld:0});
}
function navalTurretPoint(ship,turret){const scale=craftProfile(ship).scale||1,a=ship.angle;return {x:ship.x+(turret.u*Math.cos(a)-turret.v*Math.sin(a))*scale,y:ship.y+(turret.u*Math.sin(a)+turret.v*Math.cos(a))*scale}}
function aimNavalTurrets(ship,dt){
  const targets=defenceTargets(),target=targets.find(d=>d.id===ship.aimTargetId)||targets.find(d=>d.maxAmmo)||targets[0];ship.aimTargetId=target?.id??null;
  for(const turret of ship.turrets||[]){const point=navalTurretPoint(ship,turret),tx=target?.x??clamp(ship.x,state.bounds.left+70,state.bounds.right-70),ty=target?.y??beachheadY(tx)-50,desired=Math.atan2(ty-point.y,tx-point.x);turret.heading+=clamp(angleDiff(desired,turret.heading),-dt*.8,dt*.8)}
}
function navalFire(ship){
  const targets=defenceTargets(),target=targets.find(d=>d.id===ship.aimTargetId)||targets[0];let x=target?.x??clamp(ship.x,state.bounds.left+70,state.bounds.right-70),y=target?.y??beachheadY(x)-60;
  y=Math.max(shoreY(x)+100,y);const salvos=ship.size==='destroyer'?3:1;
  for(let i=0;i<salvos;i++){const turret=ship.turrets?.[i%(ship.turrets.length)]||{u:0,v:0,heading:Math.PI/2},point=navalTurretPoint(ship,turret),reach=(ship.size==='carrier'?15:24)*(craftProfile(ship).scale||1),sx=point.x+Math.cos(turret.heading)*reach,sy=point.y+Math.sin(turret.heading)*reach;turret.flashUntil=state.t+.22;state.shells.push({x:sx,y:sy,sx,sy,tx:x+rand(-22,22),ty:y+rand(-22,22),t:0,duration:2+i*.2,r:ship.size==='destroyer'?62:ship.size==='carrier'?36:50,damage:ship.size==='destroyer'?46:ship.size==='carrier'?22:34,owner:'enemy'})}
  ship.muzzleUntil=state.t+.2;particle(ship.x,ship.y,'smoke',8);bang(true);
}
function launchJet(ship){
  if(!ship||ship.sunk||ship.withdrawing||ship.planesRemaining===0||state.enemies.filter(e=>e.kind==='plane'&&e.hp>0).length>=6)return false;
  const heading=ship.angle+Math.PI/2,deckOffset=-craftProfile(ship).halfLength+60,x=ship.x+Math.cos(heading)*deckOffset,y=ship.y+Math.sin(heading)*deckOffset;
  state.enemies.push({id:++state.uid,kind:'plane',x,y,hp:220,maxHp:220,heading,angle:heading,flightAge:0,speed:35,hit:0,cool:0,launchFrom:ship.id,deckOffset,onDeck:true,altitude:0,visualScale:2.6,bombed:false});
  ship.planesRemaining=Math.max(0,(ship.planesRemaining??5)-1);ship.planesLaunched=(ship.planesLaunched||0)+1;
  particle(x,y,'smoke',8);
  return true;
}
function updateWarship(ship,dt){
  if(Number.isFinite(ship.formationTop)&&ship.formationTop!==state.bounds.top){ship.patrolY+=state.bounds.top-ship.formationTop;ship.formationTop=state.bounds.top}
  ship.exhaustClock=(ship.exhaustClock||0)-dt;if(ship.exhaustClock<=0){ship.exhaustClock=.9+(ship.id%3)*.2;const u=ship.size==='carrier'?153:0,v=ship.size==='carrier'?-85:ship.size==='destroyer'?-130:-43;particle(ship.x+u*Math.cos(ship.angle)-v*Math.sin(ship.angle),ship.y+u*Math.sin(ship.angle)+v*Math.cos(ship.angle),'smoke',2)}
  if(ship.withdrawing){const side=ship.withdrawSide??(ship.withdrawSide=ship.patrolDirection||1);ship.patrolDirection=side;moveWarshipHull(ship,{x:side<0?state.bounds.left-craftProfile(ship).halfLength-100:state.bounds.right+craftProfile(ship).halfLength+100,y:ship.y},dt,35);if(ship.x<state.bounds.left-craftProfile(ship).halfLength-80||ship.x>state.bounds.right+craftProfile(ship).halfLength+80)ship.gone=true;return}
  aimNavalTurrets(ship,dt);
  if(ship.entering){
    moveWarshipHull(ship,{x:ship.approachX,y:ship.patrolY??ship.y},dt,ship.entrySpeed);
    if(dist(ship,{x:ship.approachX,y:ship.patrolY??ship.y})<25)ship.entering=false;
    return;
  }
  ship.fireClock-=dt;ship.launchClock-=dt;
  const margin=Math.max(140,craftProfile(ship).halfLength+30);
  const targetX=ship.patrolDirection>0?state.bounds.right-margin:state.bounds.left+margin;
  if(Math.abs(ship.x-targetX)<25)ship.patrolDirection*=-1;
  moveWarshipHull(ship,{x:ship.patrolDirection>0?state.bounds.right-margin:state.bounds.left+margin,y:ship.patrolY??ship.y},dt,ship.speed);
  if(ship.fireClock<=0){navalFire(ship);ship.fireClock=ship.size==='destroyer'?8:ship.size==='carrier'?14:11}
  if(ship.size==='carrier'){
    if(ship.planesRemaining>0&&ship.launchClock<=0&&launchJet(ship))ship.launchClock=10;
    if(ship.planesRemaining===0&&!state.enemies.some(e=>e.hp>0&&e.onDeck&&e.launchFrom===ship.id)){ship.withdrawing=true;ship.withdrawSide=ship.patrolDirection}
  }
}
function updateJet(e,dt){
  e.flightAge+=dt;e.speed=Math.min(340,e.speed+dt*100);
  if(e.onDeck){const carrier=state.boats.find(b=>b.id===e.launchFrom&&!b.sunk);if(!carrier){hurt(e,e.maxHp+1);return}e.deckOffset+=(e.speed-carrier.speed)*dt;e.heading=carrier.angle+Math.PI/2;e.angle=e.heading;e.x=carrier.x+Math.cos(e.heading)*e.deckOffset;e.y=carrier.y+Math.sin(e.heading)*e.deckOffset;if(e.deckOffset<craftProfile(carrier).halfLength-90)return;e.onDeck=false;e.takeoffAge=0}
  e.takeoffAge=(e.takeoffAge||0)+dt;e.altitude=Math.min(1,e.takeoffAge/1.3);
  const targets=defenceTargets(),target=targets.find(d=>d.maxAmmo)||targets[0];
  if(target&&!e.bombed){const desired=Math.atan2(target.y-e.y,target.x-e.x);e.heading+=clamp(angleDiff(desired,e.heading),-dt*1.8,dt*1.8)}
  e.x+=Math.cos(e.heading)*e.speed*dt;e.y+=Math.sin(e.heading)*e.speed*dt;e.angle=e.heading;
  if(e.altitude>.6&&!e.bombed&&e.y>shoreY(e.x)+70){e.bombed=true;if(target)state.shells.push({x:e.x,y:e.y,sx:e.x,sy:e.y,tx:target.x,ty:target.y,t:0,duration:.85,r:55,damage:55,owner:'enemy',rocket:true});bang(true)}
  if(e.flightAge>24||e.y>H+300||e.x<state.bounds.left-900||e.x>state.bounds.right+900)e.hp=0;
}
function launchRocket(e,target=null,stray=false){
  const angle=stray?rand(0,TAU):Math.atan2(target.y-e.y,target.x-e.x),range=stray?rand(180,420):dist(e,target),tx=e.x+Math.cos(angle)*range,ty=e.y+Math.sin(angle)*range;
  state.shells.push({x:e.x,y:e.y,sx:e.x,sy:e.y,tx,ty,t:0,duration:range/290,r:58,damage:75,owner:stray?'crash':'enemy',rocket:true});particle(e.x,e.y,'smoke',9);bang(true);e.rocketAim=0;e.rocketTargetId=null;e.cool=4.5;
}
function rocketAI(e,target,nd,dt){
  if(!target||nd>300||nd<75||e.cool>0){e.rocketAim=0;e.rocketTargetId=null;return false}
  if(e.rocketTargetId!==target.id){e.rocketTargetId=target.id;e.rocketAim=0}
  e.mode='aim';e.aimAngle=Math.atan2(target.y-e.y,target.x-e.x);e.angle=e.aimAngle;e.rocketAim+=dt;
  if(e.rocketAim>=1.8)launchRocket(e,target);
  return true;
}
function updateDefenders(dt){
  if(state.phase==='combat')for(const tent of state.structures)if(tent.type==='tent'&&!tent.constructing&&tent.hp>0){
    tent.spawnTimer-=dt;const living=state.defenders.filter(e=>e.tentId===tent.id&&e.hp>0);
    if(tent.spawnTimer<=0&&living.length<troopLimit()){const slot=Array.from({length:troopLimit()},(_,i)=>i).find(i=>!living.some(e=>e.slot===i)),x=clamp(tent.x+(slot-(troopLimit()-1)/2)*25,state.bounds.left+24,state.bounds.right-24);state.defenders.push({id:++state.uid,kind:'defender',tentId:tent.id,slot,x:tent.x,y:tent.y+12,hp:65*(1+researchRank('troop_hp')*.1),maxHp:65*(1+researchRank('troop_hp')*.1),speed:70*(1+researchRank('troop_speed')*.1),cool:.1,aimAngle:-Math.PI/2,angle:-Math.PI/2,stationX:x,stationY:beachheadY(x)+16});tent.spawnTimer=researchRank('rapid_replacements')&&living.length+1<troopLimit()/2?2:4}
  }
  for(const e of state.defenders){if(e.hp<=0){if(!e.dead){e.dead=true;fallenSoldier(e);bloodMark(e.x,e.y)}continue}
    if(e.burnLeft>0){e.burnLeft-=dt;e.hp-=dt*12;if(Math.random()<dt*12)particle(e.x,e.y,'fire',2)}
    e.cool-=dt;e.muzzleFlash=Math.max(0,(e.muzzleFlash||0)-dt);const dx=e.stationX-e.x,dy=e.stationY-e.y,distance=Math.hypot(dx,dy);if(distance>3){const step=Math.min(distance,e.speed*dt);e.x+=dx/distance*step;e.y+=dy/distance*step;e.angle=Math.atan2(dy,dx)}
    const target=state.enemies.filter(a=>a.hp>0&&!a.crashing&&!airTarget(a)&&dist(e,a)<230+researchRank('troop_range')*10).sort((a,b)=>dist(e,a)-dist(e,b))[0];
    if(target){e.aimAngle=Math.atan2(target.y-e.y,target.x-e.x);if(e.cool<=0){const obstruction=coverBetween(e,target);state.shots.push({x:e.x,y:e.y,tx:obstruction?obstruction.x:target.x,ty:obstruction?obstruction.y:target.y,life:.12,rank:4});if(obstruction)damageCover(obstruction,8);else hurt(target,9*(1+researchRank('troop_damage')*.1));e.muzzleFlash=.1;e.cool=.55*(1-researchRank('troop_fire')*.07);bang()}}
  }
  state.defenders=state.defenders.filter(e=>!e.dead);
}
function dropParatrooper(heli,consume=true){
  const x=clamp(heli.x+rand(-30,30),state.bounds.left+18,state.bounds.right-18),y=clamp(heli.y+rand(25,65),state.frontIndex?state.bounds.top+80:shoreY(x)+45,GRASS-30),hp=38*(1+(state.wave-1)*.075);
  state.enemies.push({id:++state.uid,kind:'paratrooper',x:heli.x,y:heli.y,hp,maxHp:hp,speed:25,cool:1,angle:Math.PI/2,hit:0,weave:rand(0,TAU),think:0,mode:'advance',cover:null,coverUntil:0,advanceUntil:0,suppressedUntil:0,flank:rand(-1,1)>0?1:-1,airborne:true,airTime:0,airDuration:rand(2.8,3.8),dropX:heli.x,dropY:heli.y,landX:x,landY:y});
  if(consume)heli.dropRemaining--;heli.dropClock=.65;
}
function unloadShockTroop(heli){
  const side=heli.dropRemaining%2?1:-1,x=clamp(heli.x-Math.cos(heli.heading)*60+Math.sin(heli.heading)*side*7,state.bounds.left+18,state.bounds.right-18),y=heli.y-Math.sin(heli.heading)*60-Math.cos(heli.heading)*side*7,hp=65*(1+(state.wave-1)*.055);
  state.enemies.push({id:++state.uid,kind:'shock',x,y,hp,maxHp:hp,speed:34,cool:.35,angle:Math.PI/2,hit:0,weave:rand(0,TAU),think:0,mode:'advance',cover:null,coverUntil:0,advanceUntil:state.t+2,suppressedUntil:0,flank:side,survivalStyle:'flanker',disperseUntil:state.t+1.5,rallyX:clamp(x+side*rand(35,90),state.bounds.left+20,state.bounds.right-20),rallyY:y+60,usedCoverIds:[]});
  heli.dropRemaining--;heli.dropClock=.34;particle(x,y,'dust',6);
}
function helicopterExit(e){e.flightMode='exit';e.destination={x:e.x<480?state.bounds.right+180:state.bounds.left-180,y:state.bounds.top-160};e.passes=2}
function updateHelicopter(e,dt){
  const p=helicopterProfiles[e.heliClass]||helicopterProfiles.missile;e.flightAge+=dt;
  if(e.flightAge>75){e.hp=0;return}
  if(e.flightAge>45&&e.flightMode!=='exit')helicopterExit(e);
  e.hoverBob=(e.altitude??1)*Math.sin(state.t*3+e.id)*1.5;
  if(e.flightMode==='descending'){
    e.altitude=Math.max(0,e.altitude-dt/1.6);if(e.altitude===0){e.flightMode='landed';e.dropClock=.15;particle(e.x,e.y,'dust',24)}
  }else if(e.flightMode==='landed'){
    e.dropClock-=dt;if(e.dropRemaining>0&&e.dropClock<=0)unloadShockTroop(e);if(e.dropRemaining===0)e.flightMode='ascending';
  }else if(e.flightMode==='ascending'){
    e.altitude=Math.min(1,e.altitude+dt/1.3);if(e.altitude===1)helicopterExit(e);
  }else if(e.flightMode==='hover'){
    e.hoverLeft-=dt;if(e.hoverLeft<=0){e.passes++;if(e.passes>=2)helicopterExit(e);else{e.flightMode='approach';e.destination={x:clamp(e.x+(e.x<480?200:-200),state.bounds.left+100,state.bounds.right-100),y:beachheadY(e.x)-180}}}
  }else{
    const dx=e.destination.x-e.x,dy=e.destination.y-e.y,d=Math.hypot(dx,dy),desired=Math.atan2(dy,dx),turn=angleDiff(desired,e.heading);e.heading+=clamp(turn,-dt*p.turn,dt*p.turn);e.angle=e.heading;
    const fastExit=e.heliClass==='transport'&&e.flightMode==='exit',speed=(fastExit?185:e.speed)*(e.flightMode==='exit'?1:clamp(d/90,e.heliClass==='scout'?.65:.12,1))*clamp(Math.cos(turn),.15,1),step=Math.min(speed*dt,d);e.currentSpeed=speed;e.x+=Math.cos(e.heading)*step;e.y+=Math.sin(e.heading)*step;
    if(e.transport&&e.flightMode==='approach'&&e.paraRemaining>0&&d<180&&d>45){e.dropClock-=dt;if(e.dropClock<=0){dropParatrooper(e,false);e.paraRemaining--}}
    if(d<15){if(e.flightMode==='exit'){e.hp=0;return}if(e.transport)e.flightMode='descending';else if(e.heliClass==='scout'){e.passes++;if(e.passes>=3)helicopterExit(e);else e.destination={x:clamp(e.x+(e.x<480?260:-260),state.bounds.left+100,state.bounds.right-100),y:beachheadY(e.x)+rand(0,65)}}else{e.flightMode='hover';e.hoverLeft=rand(2,4)}}
  }
  if(e.transport&&e.altitude<.8&&Math.random()<dt*18){const a=rand(0,TAU);particle(e.x+Math.cos(a)*rand(20,45),e.y+Math.sin(a)*rand(15,35),'dust',2)}
  if(!e.transport&&e.flightMode!=='exit'&&e.cool<=0){const target=defenceTargets().filter(d=>dist(e,d)<(e.heliClass==='scout'?340:900)).sort((a,b)=>dist(e,a)-dist(e,b))[0];if(target){
    e.muzzleFlash=e.heliClass==='scout'?.1:.22;
    if(e.heliClass==='scout'){target.hp-=3.5;state.shots.push({x:e.x,y:e.y,tx:target.x+rand(-6,6),ty:target.y+rand(-6,6),life:.12,enemy:true});e.cool=.18;bang()}
    else{for(const side of [-1,1])state.shells.push({x:e.x,y:e.y+side*14,sx:e.x,sy:e.y+side*14,tx:target.x+rand(-18,18),ty:target.y+rand(-18,18),t:0,duration:Math.max(.5,dist(e,target)/260),damage:42,r:44,owner:'enemy',rocket:true});e.cool=5.5;particle(e.x,e.y,'smoke',8);bang(true)}
  }}
  if(e.flightMode==='exit'&&(e.y<state.bounds.top-100||e.x<state.bounds.left-150||e.x>state.bounds.right+150))e.hp=0;
}
function unloadTroop(b){
  const i=b.men-b.remaining;
  const kind=troopKind(state.wave,i,b.commandos);
  let hp=({heavy:85,commando:45,engineer:48,grenadier:42,rocket:50,flamer:60}[kind]||28)*(1+(state.wave-1)*.075);
  const profile=craftProfile(b),side=rand(-profile.halfWidth*.65,profile.halfWidth*.65),forward=profile.halfLength+7+rand(0,8);
  state.enemies.push({id:++state.uid,x:b.x+side*Math.cos(b.angle)-forward*Math.sin(b.angle),y:b.y+side*Math.sin(b.angle)+forward*Math.cos(b.angle),hp,maxHp:hp,kind,speed:kind==='heavy'?11:kind==='commando'?rand(34,43):rand(15,21),cool:rand(.3,2),angle:Math.PI/2,hit:0,weave:rand(0,TAU),think:rand(0,.3),mode:'advance',cover:null,coverUntil:0,advanceUntil:0,suppressedUntil:0,flank:rand(-1,1)>0?1:-1});
  const e=state.enemies[state.enemies.length-1],squad=(b.seed||0)%3,spread=b.size==='heavy'?220:b.size==='rib'?150:180;
  e.survivalStyle=kind==='commando'?'flanker':squad===0?'spread':squad===1?'cautious':'direct';
  e.transportId=b.id;
  e.disperseUntil=state.t+(e.survivalStyle==='direct'?.5:rand(1.2,2.4));
  e.rallyX=clamp(b.x+(i/Math.max(1,b.men-1)-.5)*spread+rand(-18,18),state.bounds.left+18,state.bounds.right-18);e.rallyY=e.y+rand(35,85);e.usedCoverIds=[];
  if(b.offshoreDrop){e.y=Math.min(e.y,shoreY(e.x)-rand(26,52));e.wading=true;e.wadeTargetX=clamp(b.x+(i/Math.max(1,b.men-1)-.5)*rand(280,440)+rand(-25,25),state.bounds.left+20,state.bounds.right-20);e.disperseUntil=state.t+8}
  b.remaining--;if(b.remaining<=0){b.disembarked=true;if(b.offshoreDrop){b.departing=true;b.routeWaypoint=null}}if(!b.offshoreDrop)particle(e.x,e.y,'dust',3);
}
function departLandingBoat(b,dt){
  b.departureAge=(b.departureAge||0)+dt;
  if(!b.exitTarget)b.exitTarget={x:clamp(b.x+(b.id%2?180:-180),state.bounds.left+60,state.bounds.right-60),y:state.bounds.top-140};
  const target=hullWaypoint(b,b.exitTarget,dt),dx=target.x-b.x,dy=target.y-b.y,d=Math.hypot(dx,dy),desired=Math.atan2(-dx,dy);
  b.angle+=clamp(angleDiff(desired,b.angle),-dt*.85,dt*.85);
  const step=Math.min(b.speed*.9*dt,d);safeHullMove(b,b.x-Math.sin(b.angle)*step,b.y+Math.cos(b.angle)*step);emitWake(b,dt);
  if(b.y<state.bounds.top-85||b.departureAge>90)b.gone=true;
}
function unloadVehicle(b){
  const tank=b.vehicle==='tank',exit=craftProfile(b).halfLength+32;
  state.enemies.push({id:++state.uid,kind:b.vehicle,x:b.x-Math.sin(b.angle)*exit,y:b.y+Math.cos(b.angle)*exit,hp:tank?420:85,maxHp:tank?420:85,speed:tank?14:57,cool:rand(.8,2),angle:Math.PI/2,headAngle:Math.PI/2,hit:0,flank:b.seed%2?1:-1,trackTimer:0});
  b.vehicleDeployed=true;particle(b.x,b.y+48,'dust',16);
}
function covers(){return state.boats.filter(b=>b.unloaded&&!isWater(b.x,b.y,8)).concat(state.wrecks.filter(w=>!w.water),state.fieldworks.filter(w=>w.complete&&w.hp>0))}
function damageCover(cover,amount,source=null){if(cover.kind==='boat'){damageBoat(cover,amount,source);return}if(cover.kind==='sandbags'&&cover.hp>0){cover.hp=Math.max(0,cover.hp-amount);particle(cover.x,cover.y,'dust',4);if(!cover.hp){sc.fillStyle='#9f997660';sc.fillRect(cover.x-24,cover.y-8,48,16)}}}
function coverRadius(b){return b.kind==='boat'?craftProfile(b).radius:b.radius||22}
function coverBetween(from,to){
  const dx=to.x-from.x,dy=to.y-from.y,len=dx*dx+dy*dy;if(!len)return null;
  for(const b of covers()){const t=((b.x-from.x)*dx+(b.y-from.y)*dy)/len;if(t<=0||t>=.99)continue;if(Math.hypot(from.x+dx*t-b.x,from.y+dy*t-b.y)<coverRadius(b))return b}
  return null;
}
function coverSpot(b,threat,e){const a=Math.atan2(b.y-threat.y,b.x-threat.x),side=((e.id%3)-1)*13,offset=coverRadius(b)+18;return {x:b.x+Math.cos(a)*offset-Math.sin(a)*side,y:b.y+Math.sin(a)*offset+Math.cos(a)*side}}
function moveTroop(e,tx,ty,dt,speed,pushForward=false){
  let dx=tx-e.x,dy=ty-e.y,d=Math.hypot(dx,dy);if(d<2)return;
  let vx=dx/d,vy=dy/d;
  for(const b of covers()){
    const bx=e.x-b.x,by=e.y-b.y,bd=Math.hypot(bx,by);
    const clearance=coverRadius(b)+18;
    if(bd<clearance&&bd>0&&vx*bx+vy*by<0){const sign=bx===0?e.flank:Math.sign(bx);vx+=sign*(1-bd/(clearance+4))*2.5;vy+=by/bd*(1-bd/(clearance+4))*1.3}
  }
  vx+=(e.separationX||0)*.35;vy+=(e.separationY||0)*.2;
  if(pushForward){vx=clamp(vx,-1.6,1.6);vy=Math.max(.5,vy)}
  const n=Math.hypot(vx,vy)||1,oldX=e.x,oldY=e.y;
  e.x=clamp(e.x+vx/n*speed*dt,state.bounds.left+8,state.bounds.right-8);e.y+=vy/n*speed*dt;e.angle=Math.atan2(vy,vx);
  const moved=Math.hypot(e.x-oldX,e.y-oldY);e.dustDistance=(e.dustDistance||0)+moved;
  if(!e.wading&&e.dustDistance>(e.wounded?12:e.kind==='tank'?12:7)){e.dustDistance=0;particle(e.x,e.y+3,'dust',e.kind==='tank'||e.kind==='bike'?5:2)}
}
function requireProgress(e){
  if(!Number.isFinite(e.progressY)){e.progressY=e.y;e.progressAt=state.t;e.forceAdvanceUntil=0;e.lastCoverId=null}
  if(e.y>=e.progressY+8){e.progressY=e.y;e.progressAt=state.t}
  if(state.t-e.progressAt>4){e.cover=null;e.mode='advance';e.panicUntil=0;e.advanceUntil=state.t+6;e.forceAdvanceUntil=state.t+6;e.progressAt=state.t;e.flank=e.x>state.bounds.right-65?-1:e.x<state.bounds.left+65?1:e.flank||1}
  return e.forceAdvanceUntil>state.t;
}
function infantryAI(e,nearest,nd,dt){
  const force=requireProgress(e);
  if(e.suppressedUntil>state.t)e.disperseUntil=0;
  if(!force&&e.disperseUntil>state.t&&!e.cover){e.mode='disperse';moveTroop(e,e.rallyX,Math.max(e.y+15,e.rallyY),dt,e.speed*(e.wounded?.32:1.15),true);return}
  if(e.panicUntil>state.t&&!e.wounded&&!force){moveTroop(e,e.panicX,Math.max(e.y+20,e.panicY),dt,e.speed*1.5,true);return}
  e.think-=dt;
  if(e.think<=0){
    e.think=rand(.35,.8);
    e.separationX=0;e.separationY=0;for(const other of state.enemies){if(other===e||other.hp<=0||other.airborne)continue;const dx=e.x-other.x,dy=e.y-other.y,d=Math.hypot(dx,dy);if(d>0&&d<13){e.separationX+=dx/d*(1-d/13);e.separationY+=dy/d*(1-d/13)}}
    if(!force&&e.suppressedUntil>state.t&&e.kind!=='commando'&&Math.random()<.14){e.panicUntil=state.t+rand(.5,1.2);e.panicX=clamp(e.x+rand(-80,80),state.bounds.left+15,state.bounds.right-15);e.panicY=e.y+rand(20,60);e.cover=null;e.mode='scatter'}
    if(e.cover&&!covers().includes(e.cover))e.cover=null;
    if(e.cover&&(state.t>e.coverUntil||state.t>e.coverDeadline)){e.mode='advance';e.cover=null;e.advanceUntil=state.t+(e.survivalStyle==='cautious'?2.6:5)}
    if(!force&&!e.cover&&nearest&&state.t>e.advanceUntil&&(nd<450||e.suppressedUntil>state.t)){
      let best=null,score=145;
      for(const b of covers()){
        const spot=coverSpot(b,nearest,e),d=dist(e,spot),retreat=e.survivalStyle==='cautious'?(e.suppressedUntil>state.t?35:18):6;if(b.id===e.lastCoverId||(e.usedCoverIds||[]).includes(b.id)||d>(e.survivalStyle==='cautious'?130:95)||spot.y<e.y-retreat||b.y<e.progressY-5)continue;
        const occupied=state.enemies.filter(a=>a.hp>0&&a.cover===b).length;
        const value=d+occupied*32+(e.kind==='commando'?Math.abs(spot.x-e.x)*-.15:0);
        if(value<score&&occupied<4){score=value;best=b}
      }
      if(best){e.cover=best;e.lastCoverId=best.id;e.usedCoverIds=(e.usedCoverIds||[]).concat(best.id).slice(-6);e.coverRuns=(e.coverRuns||0)+1;e.mode='seek';e.coverDeadline=state.t+2.6;e.coverUntil=e.coverDeadline}
    }
  }
  if(e.cover&&nearest){
    const spot=coverSpot(e.cover,nearest,e);
    if(dist(e,spot)>7){e.mode='seek';moveTroop(e,spot.x,spot.y,dt,e.speed*(e.wounded?.32:e.kind==='commando'?1.65:1.45))}
    else if(e.mode!=='hide'){e.mode='hide';e.coverUntil=Math.min(e.coverDeadline,state.t+rand(.45,e.kind==='commando'?.8:e.survivalStyle==='cautious'?1.8:1.25))}
  }else{
    const blocked=nearest&&nd<(nearest.type==='wall'?30:24);
    if(!blocked){
      const sharp=e.kind==='commando'?e.flank*(Math.floor((state.t+e.weave)*1.4)%2?36:-24):Math.sin(e.weave+state.t*.7)*9;
      moveTroop(e,e.x+sharp,e.y+65,dt,e.speed*(e.wounded?.32:e.id%7===0?1.18:1),true);
    }else{
      const side=e.x>state.bounds.right-65?-1:e.x<state.bounds.left+65?1:e.flank;
      moveTroop(e,nearest.x+side*48,e.y+24,dt,e.speed*(e.wounded?.32:.8),true);
    }
  }
}
function updateVehicle(e,dt){
  const force=requireProgress(e);
  let nearest=null,nd=Infinity;for(const d of defenceTargets()){const ds=dist(e,d);if(ds<nd){nd=ds;nearest=d}}
  let barrier=null,bd=Infinity;
  for(const d of state.structures)if((d.type==='trap'||d.type==='wall')&&d.hp>0&&d.y>e.y-24&&d.y<e.y+85&&Math.abs(d.x-e.x)<51){const dd=dist(e,d);if(dd<bd){barrier=d;bd=dd}}
  if(barrier){const side=e.x>state.bounds.right-65?-1:e.x<state.bounds.left+65?1:e.flank;const tx=clamp(barrier.x+side*66,state.bounds.left+24,state.bounds.right-24);moveTroop(e,tx,e.y+(bd<47?12:24),dt,e.speed*.85,true)}
  else{const blocked=nearest&&nd<40,side=e.x>state.bounds.right-65?-1:e.x<state.bounds.left+65?1:e.flank;moveTroop(e,blocked?nearest.x+side*56:e.x+(e.kind==='bike'?Math.sin(state.t*3+e.id)*24:0),e.y+75,dt,e.speed,true)}
  e.trackTimer-=dt;
  if(e.trackTimer<=0){e.trackTimer=.23;e.trackStamps=(e.trackStamps||0)+1;sc.save();sc.translate(e.x,e.y);sc.rotate(e.angle-Math.PI/2);sc.fillStyle='#5e61415d';sc.fillRect(e.kind==='tank'?-16:-2,-13,e.kind==='tank'?7:2,20);if(e.kind==='tank'){sc.fillRect(9,-13,7,20);sc.fillStyle='#b9ac7e66';for(let tread=-12;tread<8;tread+=5){sc.fillRect(-16,tread,7,2);sc.fillRect(9,tread,7,2)}}sc.restore();if(Math.random()<.5)particle(e.x,e.y,'dust',3)}
  if(nearest){const a=Math.atan2(nearest.y-e.y,nearest.x-e.x);e.headAngle+=clamp(angleDiff(a,e.headAngle),-dt*1.8,dt*1.8)}
  const target=barrier&&bd<90?barrier:nearest,range=e.kind==='tank'?240:125;
  if(target&&dist(e,target)<range&&e.cool<=0){
    if(e.kind==='tank'){state.shells.push({x:e.x,y:e.y,sx:e.x,sy:e.y,tx:target.x+rand(-9,9),ty:target.y+rand(-9,9),t:0,duration:.65,damage:37,r:38,owner:'enemy'});e.cool=3.1;e.muzzleFlash=.2;bang(true)}
    else{state.shots.push({x:e.x,y:e.y,tx:target.x,ty:target.y,life:.09,enemy:true});target.hp-=5;e.cool=.55;particle(e.x,e.y,'spark',2)}
  }
  if(e.y>defenceY(e.x))breachLine(e,e.kind==='tank'?16:6);
}
function finishCrash(e){
  if(e.crashFinished)return;e.crashFinished=true;e.hp=0;
  state.wrecks.push({id:++state.uid,x:e.x,y:e.y,angle:e.angle,water:false,radius:e.kind==='tank'?26:16,kind:e.kind,smokeUntil:state.t+22});
  crater(e.x,e.y,e.kind==='tank'?24:13);lingeringFire(e.x,e.y,1.3);particle(e.x,e.y,'fire',32);particle(e.x,e.y,'smoke',20);particle(e.x,e.y,'gloop',10);
  sc.fillStyle='#263a2dc0';sc.beginPath();sc.ellipse(e.x,e.y,rand(10,20),rand(7,12),e.angle,0,TAU);sc.fill();state.shake=6;bang(true);
}
function updateCrash(e,dt){
  if(e.kind==='gunship'||e.kind==='plane'){
    e.crashLeft-=dt;const fall=clamp(1-e.crashLeft/e.crashDuration,0,1);e.heading+=e.spin*dt*(1+fall*1.5);e.angle=e.heading;e.crashHeading+=e.spin*dt*.16;
    e.x=clamp(e.x+Math.cos(e.crashHeading)*e.crashSpeed*dt*(1-fall*.55),state.bounds.left+30,state.bounds.right-30);e.y=clamp(e.y+Math.sin(e.crashHeading)*e.crashSpeed*dt*(1-fall*.55),state.bounds.top+30,H-35);e.hoverBob=0;
    if(Math.random()<dt*40){particle(e.x,e.y,'smoke',3);particle(e.x,e.y,'fire',2)}
    if(e.crashLeft<=0){e.hp=0;e.crashFinished=true;state.wrecks.push({id:++state.uid,x:e.x,y:e.y,angle:e.heading,water:isWater(e.x,e.y),radius:30,kind:'gunship',smokeUntil:state.t+40});explosion(e.x,e.y,90,160,'crash',e.crashSourceId);if(!isWater(e.x,e.y))lingeringFire(e.x,e.y,1.8)}
    return;
  }
  e.crashLeft-=dt;let vx=Math.cos(e.crashAngle),vy=Math.sin(e.crashAngle);
  const radius=e.kind==='tank'?21:11;
  const obstacles=state.enemies.filter(a=>a!==e&&a.hp>0&&(a.kind==='tank'||a.kind==='bike')).concat(covers());
  for(const other of obstacles){
    const dx=e.x-other.x,dy=e.y-other.y,d=Math.hypot(dx,dy),safe=radius+(other.kind==='bike'?13:other.radius||25);
    if(d<safe+65&&dx*vx+dy*vy<10){const side=dx===0?(e.id%2?1:-1):Math.sign(dx);vx+=side*(safe+65-d)/(safe+35)*2.8}
  }
  vx=clamp(vx,-2,2);vy=Math.max(.35,vy);const n=Math.hypot(vx,vy);
  let nx=clamp(e.x+vx/n*e.crashSpeed*dt,state.bounds.left+radius,state.bounds.right-radius),ny=e.y+vy/n*e.crashSpeed*dt;
  for(const other of obstacles){const safe=radius+(other.kind==='bike'?13:other.radius||25),dx=nx-other.x,dy=ny-other.y,d=Math.hypot(dx,dy);if(d<safe){const side=dx===0?(e.id%2?1:-1):Math.sign(dx);nx=other.x+side*Math.sqrt(Math.max(0,safe*safe-dy*dy));nx=clamp(nx,state.bounds.left+radius,state.bounds.right-radius)}}
  e.angle=Math.atan2(ny-e.y,nx-e.x);e.x=nx;e.y=ny;e.headAngle=e.angle;
  if(Math.random()<dt*32){particle(e.x,e.y,'dust',5);particle(e.x,e.y,'smoke',2);particle(e.x,e.y,'spark',2)}
  if(e.crashLeft<=0||e.y>=defenceY(e.x)-10){e.y=Math.min(e.y,defenceY(e.x)-10);finishCrash(e)}
}
function engineerAI(e,nearest,dt){
  if(e.buildSite){
    const site=e.buildSite;
    if(site.hp<=0||state.t-site.created>5){e.buildSite=null;e.advanceUntil=state.t+6;return false}
    site.progress=Math.min(1,site.progress+dt/1.8);e.mode='build';
    if(site.progress>=1){site.complete=true;e.buildSite=null;e.lastBuildY=e.y;e.engineerJobs=(e.engineerJobs||0)+1;e.advanceUntil=state.t+6;e.mode='advance';particle(site.x,site.y,'dust',10)}
    return true;
  }
  if(nearest&&e.y>=315&&e.y<535&&e.y-(e.lastBuildY||200)>100&&(e.engineerJobs||0)<2&&state.t>(e.forceAdvanceUntil||0)&&!state.fieldworks.some(w=>w.hp>0&&dist(w,e)<68)){
    const site={id:++state.uid,kind:'sandbags',x:e.x,y:e.y+23,hp:135,maxHp:135,radius:23,water:false,progress:0,complete:false,created:state.t};
    state.fieldworks.push(site);e.buildSite=site;e.cover=null;e.panicUntil=0;e.mode='build';return true;
  }
  return false;
}
function infantryRange(e){return {rifle:145,engineer:115,grenadier:165,commando:270,heavy:300,paratrooper:250,shock:250,rocket:300,flamer:85}[e.kind]||145}
function infantryFire(e,target){
  if(e.kind==='rocket')return;
  if(e.kind==='flamer'){
    e.aimAngle=Math.atan2(target.y-e.y,target.x-e.x);e.muzzleFlash=.18;target.hp-=target.type==='mg'?28:15;e.cool=.18;
    for(let i=0;i<12;i++){const fraction=rand(.05,1),x=e.x+(target.x-e.x)*fraction+rand(-7,7),y=e.y+(target.y-e.y)*fraction+rand(-7,7);particle(x,y,'fire',1)}
    if(target.kind==='defender')target.burnLeft=2;return;
  }
  if(e.kind==='grenadier'){
    state.shells.push({x:e.x,y:e.y,sx:e.x,sy:e.y,tx:target.x+rand(-9,9),ty:target.y+rand(-9,9),t:0,duration:1,damage:44,r:42,owner:'enemy'});e.cool=4.5;return;
  }
  e.aimAngle=Math.atan2(target.y-e.y,target.x-e.x);e.muzzleFlash=.12*state.speed;
  const x=e.x+Math.cos(e.aimAngle)*8,y=e.y+Math.sin(e.aimAngle)*8,tx=target.x+rand(-15,15),ty=target.y+rand(-12,12);
  const life=.22*state.speed;state.shots.push({x,y,tx,ty,life,maxLife:life,enemy:true});
  if(Math.random()<.72)target.hp-=e.kind==='heavy'?7:e.kind==='shock'?6:e.kind==='commando'?4:3;
  particle(x,y,'spark',3);particle(tx,ty,'dust',3);particle(tx,ty,'spark',2);bang();
  e.cool=(e.kind==='commando'?.46:e.kind==='shock'?.5:e.kind==='heavy'?.6:1.25)*(e.wounded?1.7:1);
}
function airTarget(e){return !!e.airborne||e.kind==='gunship'&&(e.altitude??1)>0&&e.flightMode!=='landed'||e.kind==='plane'&&!e.onDeck&&(e.altitude??1)>0}
function weaponTargetAllowed(d,e){
  const air=airTarget(e),point=targetPoint(d,e);
  if(d.type==='aa')return air;
  if(air)return false;
  if(d.type==='arty')return isWater(point.x,point.y);
  if(d.type==='sniper')return e.kind==='boat'?Math.abs(point.y-shoreY(point.x))<=140:!['tank','bike','gunship','plane'].includes(e.kind);
  return true;
}
function targetable(d,e){
  const point=targetPoint(d,e),range=dist(d,point);
  return !d.constructing&&e.hp>0&&!e.sunk&&!e.crashing&&!(e.kind==='boat'&&e.unloaded&&d.type!=='sniper')&&range>=(d.minRange||0)&&range<=d.range&&Math.abs(angleDiff(Math.atan2(point.y-d.y,point.x-d.x),d.angle))<=effectiveArc(d)/2&&weaponTargetAllowed(d,e);
}
function shoot(d,e){
  const aim=targetPoint(d,e);
  if(!weaponTargetAllowed(d,e))return false;
  if(d.constructing||d.ammo<=0||d.reloadLeft>0||d.overheated||state.supplyHold?.defence===d||dist(d,aim)<(d.minRange||0))return false;
  d.ammo--;d.heat=Math.min(105,d.heat+types[d.type].heat);if(d.heat>=100){d.overheated=true;message('Gun overheated. It will resume after cooling. Resupply does not remove heat.')}
  const muzzle=gunMuzzle(d),x=muzzle.x,y=muzzle.y;d.flash=.09*state.speed;particle(x,y,'spark',4);
  const shotDamage=d.damage*(d.type==='mg'&&researchRank('crossfire')&&state.structures.some(other=>other!==d&&other.hp>0&&other.ammo>0&&!other.overheated&&other.reloadLeft<=0&&other.type==='mg'&&!other.constructing&&targetable(other,e))?1.2:1);
  if(d.type==='arty'){
    const trackingLag=e.kind==='boat'&&e.size==='rib'&&!e.unloaded&&e.speed>0?1.6:0;
    const tx=aim.x+Math.sin(e.angle||0)*(e.speed||0)*trackingLag+rand(-20,20),ty=Math.min(aim.y-Math.cos(e.angle||0)*(e.speed||0)*trackingLag+rand(-12,20),shoreY(tx)-8);
    state.shells.push({x,y,sx:x,sy:y,tx,ty,t:0,duration:.85,damage:d.damage,r:types.arty.splash*(researchRank('cluster_shells')?1.35:1),owner:'player',sourceId:d.id,rank:d.stars||0,seaOnly:true});bang(true);
  }else{
    const cover=e.kind==='boat'||airTarget(e)?null:coverBetween(d,e);
    const tx=cover?cover.x:aim.x,ty=cover?cover.y:aim.y;
    state.shots.push({x,y,tx:tx+rand(-3,3),ty:ty+rand(-3,3),life:(d.stars>=5?.1:.07)*Math.sqrt(state.speed),enemy:false,aa:d.type==='aa',rank:d.stars||0,sniper:d.type==='sniper'});
    if(cover){damageCover(cover,shotDamage*.7,d);hurt(e,shotDamage*(cover.sunk?.38:.18),d);particle(tx,ty,'spark',5)}
    else{hurt(e,shotDamage*(e.kind==='boat'&&d.type==='mg'?.55:1),d);particle(e.x,e.y,isWater(e.x,e.y)?'foam':'dust',3)}
    if(d.type==='aa'&&researchRank('proximity_fuses'))for(const nearby of state.enemies)if(nearby!==e&&nearby.hp>0&&!nearby.crashing&&airTarget(nearby)&&dist(nearby,e)<65){hurt(nearby,d.damage*.3,d);particle(nearby.x,nearby.y,'spark',5)}
    bang();
  }
  return true;
}
function updateDefence(d,dt){
  if(d.constructing||d.hp<=0)return;
  if(types[d.type].ammo&&state.phase==='combat')automaticReload(d);
  const t=types[d.type];d.flash=Math.max(0,d.flash-dt);d.cool-=dt;
  if(t.ammo){
    d.heat=Math.max(0,d.heat-dt*t.cooling*(1+researchRank(d.type+'_cooling')*.12)*(d.overheated?1.5:1));
    if(d.overheated&&d.heat<=35)d.overheated=false;
    if(d.heat>72&&Math.random()<dt*7)particle(d.x,d.y,'smoke',1);
    if(d.reloadLeft>0&&!d.supplyJob){d.reloadLeft=Math.max(0,d.reloadLeft-dt);if(d.reloadLeft===0){d.ammo=d.maxAmmo;tone(760,.08,.04,'triangle')}}
  }
  if(state.phase!=='combat'||d.hp<=0)return;
  if(d.type==='mine'){
    const e=state.enemies.find(e=>e.hp>0&&!airTarget(e)&&dist(d,e)<(d.fieldRadius||30));
    if(e&&d.cool<=0){explosion(e.x+rand(-8,8),e.y+rand(-8,8),58,105*(1+researchRank('mine_damage')*.12));d.charges--;d.cool=.8;if(d.charges<=0)d.hp=0}
    return;
  }
  if(!t.ammo)return;
  const candidates=state.enemies.concat(state.boats.filter(b=>!b.sunk)).filter(e=>targetable(d,e));
  const priority=e=>e.kind==='engineer'?4:e.kind==='grenadier'?3:e.kind==='commando'||e.kind==='paratrooper'?2:e.kind==='rifle'?1:0;
  candidates.sort((a,b)=>d.type==='aa'?((b.kind==='gunship')-(a.kind==='gunship'))||b.y-a.y:d.type==='sniper'?priority(b)-priority(a)||b.y-a.y:b.y-a.y);
  let target=candidates[0];
  if(d.type==='sniper')target=candidates.find(e=>e.id===d.aimTargetId)||target;
  const point=target?targetPoint(d,target):null,desired=point?Math.atan2(point.y-d.y,point.x-d.x):d.angle;
  const turn=angleDiff(desired,d.headAngle),maxTurn=t.traverse*(.25+.75*healthFactor(d))*dt;
  d.headAngle+=clamp(turn,-maxTurn,maxTurn);
  const aligned=target&&Math.abs(angleDiff(desired,d.headAngle))<.13;
  let ready=true;
  if(d.type==='sniper'){
    if(!target||target.id!==d.aimTargetId){d.aimTargetId=target?.id??null;d.aimTime=0}
    if(target&&aligned&&d.ammo>0&&d.reloadLeft<=0&&!d.overheated)d.aimTime=Math.min(sniperLockTime(target),d.aimTime+dt);else d.aimTime=0;
    ready=d.aimTime>=sniperLockTime(target);
  }
  if(aligned&&ready&&d.cool<=0&&shoot(d,target)){d.cool=fireInterval(d);if(d.type==='sniper')d.aimTime=0}
}
function bombard(){
  if(state.wave<9||!state.boats.some(b=>b.naval&&!b.sunk))return;
  const targets=state.structures.filter(d=>d.hp>0&&d.maxAmmo);
  let tx=rand(state.bounds.left+80,state.bounds.right-80),ty;
  if(targets.length&&Math.random()<.7){const d=targets[Math.floor(rand(0,targets.length))];tx=clamp(d.x+rand(-45,45),state.bounds.left+60,state.bounds.right-60);ty=d.y-rand(35,85)}
  const landward=state.frontIndex===0?shoreY(tx)+100:120;
  ty=clamp(ty??rand(landward,beachheadY(tx)+30),landward,defenceY(tx)-70);
  state.shells.push({x:tx-180,y:state.bounds.top-30,sx:tx-180,sy:state.bounds.top-30,tx,ty,t:0,duration:1.4,damage:32,r:50,owner:'enemy'});
}
function update(dt){
  const s=state;if(s.paused||s.techOpen)return;s.t+=dt;s.flash=Math.max(0,s.flash-dt);s.shake=Math.max(0,s.shake-dt*18);
  emergencyReserves();
  const day=(s.wave-1)%3;for(let i=0;i<3;i++)s.daylight[i]+=((i===day?1:0)-s.daylight[i])*Math.min(1,dt/12);
  updateConstruction(dt);
  updateSupportCrews(dt);
  for(const d of s.structures)if(d.hp<=0&&d.type!=='mine'){startDefenceDestruction(d);d.detonateLeft-=dt;if(d.detonateLeft<=0)finishDefenceDestruction(d)}
  s.structures=s.structures.filter(d=>d.hp>0||d.destroying&&!d.rubble);
  s.zoom+=(s.targetZoom-s.zoom)*Math.min(1,dt*3);if(Math.abs(s.zoom-s.targetZoom)<.0001)s.zoom=s.targetZoom;
  Object.assign(mouse,worldPoint(mouse.sx,mouse.sy));
  for(const p of s.particles){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;if(p.kind!=='smoke'){p.vx*=Math.pow(p.kind==='water'||p.kind==='foam'?.6:.1,dt);p.vy+=(p.kind==='water'||p.kind==='foam'?240:35)*dt}else{p.size+=dt*3;p.vx+=dt*2}}
  for(const stain of s.blood)stain.age+=dt;s.blood=s.blood.filter(stain=>stain.age<stain.life);
  for(const body of s.bodies){
    if(body.crawlLeft>0){body.crawlLeft=Math.max(0,body.crawlLeft-dt);body.x+=Math.cos(body.angle)*body.speed*dt;body.y+=Math.sin(body.angle)*body.speed*dt;body.bleedTimer-=dt;if(body.bleedTimer<=0){bloodMark(body.x,body.y,1);body.bleedTimer=.9}}
    if(body.writheLeft>0){body.writheLeft=Math.max(0,body.writheLeft-dt);body.sprayTimer=(body.sprayTimer||0)-dt;if(body.sprayTimer<=0){body.sprayTimer=rand(.22,.45);const a=body.angle+(body.missingLimb%2?1:-1)*Math.PI/2;particle(body.x+Math.cos(a)*4,body.y+Math.sin(a)*4,'blood',rand(3,7));bloodMark(body.x+Math.cos(a)*rand(4,16),body.y+Math.sin(a)*rand(4,16),.5)}}
  }
  for(const fire of s.fires){fire.life-=dt;if(Math.random()<dt*7*fire.intensity)particle(fire.x+rand(-7,7),fire.y+rand(-5,5),'smoke',2);if(fire.life>6&&Math.random()<dt*3)particle(fire.x+rand(-5,5),fire.y,'fire',1)}
  s.fires=s.fires.filter(f=>f.life>0);s.fieldworks=s.fieldworks.filter(w=>w.hp>0&&(w.complete||s.t-w.created<8));
  s.particles=s.particles.filter(p=>p.life>0);for(const q of s.shots)q.life-=dt;s.shots=s.shots.filter(q=>q.life>0);
  for(const r of s.ripples){r.life-=dt;r.r+=dt*r.max*.6}s.ripples=s.ripples.filter(r=>r.life>0);
  for(const w of s.wakes){w.age+=dt;w.x+=Math.sin(w.angle)*dt*5;w.y-=Math.cos(w.angle)*dt*5}s.wakes=s.wakes.filter(w=>w.age<w.life);
  for(const d of s.structures)updateDefence(d,dt);
  for(const b of s.boats)if(b.smokeUntil>s.t&&Math.random()<dt*3)particle(b.x,b.y,'smoke',1);
  for(const w of s.wrecks)if(w.smokeUntil>s.t&&Math.random()<dt*3)particle(w.x,w.y,'smoke',1);
  if(s.phase!=='combat')return;
  s.intensityLeft-=dt;if(s.intensityLeft<=0){if(s.intensity==='lull')beginSurge();else beginLull()}
  s.elapsed+=dt;s.spawnClock-=dt;const plan=wavePlan(s.wave);
  if(s.spawnClock<=0){
    const strong=s.intensity==='surge'&&s.spawned<s.surgeBudget,burst=strong&&s.wave>=4&&Math.random()<.35?Math.min(2,s.surgeBudget-s.spawned):1;
    for(let i=0;i<burst;i++){if(s.frontIndex===0)spawnBoat();else spawnLandGroup()}
    s.spawnClock=strong?plan.interval*rand(.32,.55):s.intensity==='lull'?rand(12,17):rand(8,12);
  }
  // Offshore bombardment comes from the visible warships themselves.
  for(const b of s.boats){
    if(b.sunk)continue;
    if(b.naval){updateWarship(b,dt);continue}
    if(b.departing){departLandingBoat(b,dt);continue}
    if(!b.unloaded){
      navigateBoat(b,dt);
    }else if(!b.disembarked){b.unloadTimer-=dt;if(b.unloadTimer<=0){unloadTroop(b);b.unloadTimer=b.commandos?.09:rand(.12,.25)}}
    if(b.unloaded&&b.disembarked&&b.vehicle&&!b.vehicleDeployed)unloadVehicle(b);
  }
  s.boats=s.boats.filter(b=>!b.gone);
  for(const e of s.enemies){
    if(e.hp<=0)continue;e.hit=Math.max(0,e.hit-dt);e.muzzleFlash=Math.max(0,(e.muzzleFlash||0)-dt);e.cool-=dt;
    if(e.crashing){updateCrash(e,dt);continue}
    if(e.burnLeft>0){e.burnLeft-=dt;hurt(e,dt*12,state.structures.find(d=>d.id===e.burnSourceId));if(Math.random()<dt*22)particle(e.x,e.y,'fire',2);if(e.hp<=0)continue;e.panicUntil=state.t+.5;e.panicX=clamp(e.x+Math.sin(state.t*6+e.id)*75,s.bounds.left+20,s.bounds.right-20);e.panicY=e.y+45}
    if(e.kind==='plane'){updateJet(e,dt);continue}
    if(e.kind==='gunship'){
      updateHelicopter(e,dt);continue;
    }
    if(e.airborne){e.airTime+=dt;const f=clamp(e.airTime/e.airDuration,0,1);e.x=e.dropX+(e.landX-e.dropX)*f;e.y=e.dropY+(e.landY-e.dropY)*f;if(f>=1){e.airborne=false;particle(e.x,e.y,'dust',7)}continue}
    if(e.kind==='tank'||e.kind==='bike'){updateVehicle(e,dt);continue}
    if(e.wading){
      const tx=e.wadeTargetX??e.x;moveTroop(e,tx,Math.max(e.y+20,shoreY(tx)+30),dt,e.speed*.55,true);
      emitInfantryWake(e,dt);
      if(e.y>shoreY(e.x)+12){e.wading=false;e.rallyX=tx;e.rallyY=e.y+rand(45,90);e.disperseUntil=s.t+rand(2,4);e.progressY=e.y;e.progressAt=s.t}
      continue;
    }
    let nearest=null,nd=Infinity;for(const d of defenceTargets()){const ds=dist(e,d);if(ds<nd){nd=ds;nearest=d}}
    const building=e.kind==='rocket'?rocketAI(e,nearest,nd,dt):e.kind==='engineer'&&engineerAI(e,nearest,dt);
    if(!building)infantryAI(e,nearest,nd,dt);
    const range=infantryRange(e);
    if(nearest&&nd<range){e.aimAngle=Math.atan2(nearest.y-e.y,nearest.x-e.x);const peeking=e.mode!=='hide'||Math.sin(state.t*6+e.weave)>.35;if(!building&&peeking&&e.cool<=0)infantryFire(e,nearest)}
    if(e.y>defenceY(e.x))breachLine(e,e.kind==='heavy'?5:e.kind==='commando'?3:2);
  }
  for(const q of s.shells){q.t+=dt;const f=Math.min(1,q.t/q.duration);q.x=q.sx+(q.tx-q.sx)*f;q.y=q.sy+(q.ty-q.sy)*f;if(Math.random()<dt*12)particle(q.x,q.y-(q.rocket?0:Math.sin(f*Math.PI)*65),'smoke',1);if(q.t>=q.duration){explosion(q.tx,q.ty,q.r,q.damage,q.owner,q.sourceId??null,!!q.seaOnly);q.done=true}}
  s.shells=s.shells.filter(q=>!q.done);
  updateDefenders(dt);
  for(const d of s.structures)if(d.hp<=0&&d.type!=='mine')startDefenceDestruction(d);
  s.structures=s.structures.filter(d=>d.hp>0||d.destroying&&!d.rubble);s.enemies=s.enemies.filter(e=>e.hp>0);
  if(s.hp<=0){finishRun();return}
}
function arc(x,y,a,r,spread,alpha,minRange=0,invalid=false){
  const c=ctx,start=a-spread/2,end=a+spread/2;c.save();c.globalAlpha=alpha;c.fillStyle=invalid?'#ef655e':'#dcec9c';c.beginPath();
  if(minRange){c.moveTo(x+Math.cos(start)*minRange,y+Math.sin(start)*minRange);c.lineTo(x+Math.cos(start)*r,y+Math.sin(start)*r);c.arc(x,y,r,start,end);c.lineTo(x+Math.cos(end)*minRange,y+Math.sin(end)*minRange);c.arc(x,y,minRange,end,start,true)}
  else{c.moveTo(x,y);c.arc(x,y,r,start,end)}
  c.closePath();c.fill();c.strokeStyle=invalid?'#ff665e':'#e2edaf';c.lineWidth=1;c.stroke();c.restore();
}
function weaponCoverage(d,alpha,invalid=false){
  const t=types[d.type];ctx.save();
  if(d.type==='arty'){if(state.frontIndex!==0){ctx.restore();return}waterPath(ctx);ctx.clip()}
  arc(d.x,d.y,d.angle,d.range??t.range,d.maxHp?effectiveArc(d):t.arc,alpha,d.minRange??t.minRange??0,invalid);ctx.restore();
}
function drawOcean(){
  if(state.frontIndex)return;const c=ctx,b=state.bounds,t=state.t;
  if(state.oceanWidth!==b.width||!state.oceanSwells){state.oceanWidth=b.width;state.oceanSwells=[];const r=seeded(state.coast.seed^73571),count=Math.ceil(b.width*(100-b.top)/6500);for(let i=0;i<count;i++)state.oceanSwells.push({x:b.left+r()*b.width,y:b.top+r()*(100-b.top),length:18+Math.pow(r(),1.7)*130,rise:3+r()*12,angle:(r()-.5)*1.3,phase:r()*TAU,speed:.2+r()*.65,driftX:8+r()*24,driftY:3+r()*13,foam:r()<.3,breaks:Array.from({length:8},()=>r()>.22)})}
  c.save();waterPath(c);c.clip();
  for(const w of state.oceanSwells){const phase=t*w.speed+w.phase,fade=.25+.75*Math.pow((Math.sin(phase)+1)/2,2),x=w.x+Math.sin(phase*.6)*w.driftX,y=w.y+Math.cos(phase*.47)*w.driftY;c.save();c.translate(x,y);c.rotate(w.angle+Math.sin(phase*.3)*.08);
    for(let i=0;i<8;i++){if(!w.breaks[i])continue;const px=(i/8-.5)*w.length,py=Math.sin(i*.48+w.phase)*w.rise+Math.sin(phase+i*.3)*2;c.globalAlpha=fade*.23;c.fillStyle='#102f39';c.fillRect(px,py+4,w.length/9+2,3+w.rise*.35);c.fillStyle='#8cbdc0';c.globalAlpha=fade*.28;c.fillRect(px,py,w.length/10,2);const crest=Math.max(0,Math.sin(phase*1.3+i*.55));if(w.foam&&crest>.65){c.globalAlpha=fade*(crest-.65);c.fillStyle='#d2e7db';c.fillRect(px+2,py-1,w.length/12,2)}}
    c.restore();
  }c.restore();
}
function drawSurf(){
  if(state.frontIndex)return;const c=ctx,b=state.bounds,t=state.t,edge=x=>shoreY(x)+6+Math.sin(t*.62+x*.002)*12+Math.sin(x*.027+t*.37)*3;
  c.save();c.fillStyle='#748e8366';c.beginPath();for(let x=b.left;x<=b.right+12;x+=12){const y=shoreY(x)+23;if(x===b.left)c.moveTo(x,y);else c.lineTo(x,y)}for(let x=b.right+12;x>=b.left;x-=12)c.lineTo(x,shoreY(x)-18);c.closePath();c.fill();
  c.fillStyle='#52888caa';c.beginPath();for(let x=b.left;x<=b.right+12;x+=12){if(x===b.left)c.moveTo(x,edge(x));else c.lineTo(x,edge(x))}for(let x=b.right+12;x>=b.left;x-=12)c.lineTo(x,shoreY(x)-22);c.closePath();c.fill();
  for(let x=b.left;x<b.right;x+=8){const foam=.35+Math.sin(x*.063+t*.4)*.3+Math.sin(x*.017-t*.6)*.2;if(foam>.25){c.globalAlpha=clamp(foam,0,.8);c.fillStyle='#e2e8cc';c.fillRect(x,edge(x)-1,7,2+Math.max(0,Math.sin(t*.62+x*.002))*2);if(foam>.65)c.fillRect(x+2,edge(x)-7,3,2)}}c.restore();
}
function drawVeterancyFortifications(d){
  const stars=d.stars||0;if(!stars)return;const c=ctx;c.save();c.rotate(d.angle);
  const bag=(x,y)=>{c.fillStyle='#5e6145';c.fillRect(x-1,y+1,12,7);c.fillStyle=stars>=4?'#b1aa7a':'#9e986d';c.fillRect(x,y,10,6);c.fillStyle='#d2c393';c.fillRect(x+1,y,8,2)};
  for(let i=0;i<stars+1;i++)bag(-27+(i%3)*12,24+Math.floor(i/3)*7);
  if(stars>=2)for(let i=0;i<3;i++){bag(-34,-20+i*13);bag(24,-20+i*13)}
  if(stars>=3){for(let i=0;i<4;i++)bag(-25+i*12,-31);c.fillStyle='#6b745b';c.fillRect(-33,-23,6,40);c.fillRect(27,-23,6,40)}
  if(stars>=4){c.fillStyle='#b2b596';c.fillRect(-30,-25,8,8);c.fillRect(23,-25,8,8);c.fillStyle='#525e4c';c.fillRect(-28,-22,4,3);c.fillRect(25,-22,4,3)}
  if(stars>=5){c.fillStyle='#c9c5a1';c.fillRect(-32,-32,7,7);c.fillRect(25,-32,7,7);c.strokeStyle='#c1c9a8';c.lineWidth=1;c.beginPath();c.moveTo(-29,12);c.lineTo(-29,-40);c.stroke();c.fillStyle='#8cbbad';c.fillRect(-29,-40,10,5)}
  c.restore();
}
const navalArtworkCache=new Map();
function navalHullPath(c,w,l){c.beginPath();c.moveTo(-w+10,-l);c.lineTo(w-10,-l);c.lineTo(w,-l+16);c.lineTo(w,l*.62);c.lineTo(w*.82,l*.83);c.lineTo(w*.42,l*.96);c.lineTo(0,l+8);c.lineTo(-w*.42,l*.96);c.lineTo(-w*.82,l*.83);c.lineTo(-w,l*.62);c.lineTo(-w,-l+16);c.closePath()}
function shipDeckBox(c,x,y,w,h,colour='#788c80'){
  c.fillStyle='#172f2c88';c.fillRect(x+4,y+5,w,h);c.fillStyle='#314b44';c.fillRect(x,y,w,h);c.fillStyle=colour;c.fillRect(x+2,y+2,w-5,h-6);c.fillStyle='#b0ba9b';c.fillRect(x+3,y+2,w-7,2);c.fillStyle='#2c453f';c.fillRect(x+w-5,y+3,3,h-6);
}
function shipVent(c,x,y,w,h){shipDeckBox(c,x,y,w,h,'#536f65');c.fillStyle='#263f3a';for(let yy=y+5;yy<y+h-4;yy+=5)c.fillRect(x+4,yy,w-9,2)}
function drawDeckJet(c,x,y,scale=1.5){
  c.save();c.translate(x,y);c.rotate(Math.PI/2);c.scale(scale,scale);c.fillStyle='#172d2c99';c.fillRect(-19,1,38,5);c.fillRect(-7,-16,9,34);c.fillStyle='#a6b9b2';c.beginPath();c.moveTo(23,0);c.lineTo(7,-4);c.lineTo(-8,-21);c.lineTo(-13,-21);c.lineTo(-7,-4);c.lineTo(-18,-3);c.lineTo(-21,-10);c.lineTo(-25,-10);c.lineTo(-23,0);c.lineTo(-25,10);c.lineTo(-21,10);c.lineTo(-18,3);c.lineTo(-7,4);c.lineTo(-13,21);c.lineTo(-8,21);c.lineTo(7,4);c.closePath();c.fill();c.fillStyle='#d4d6bd';c.fillRect(-17,-1,28,2);c.fillStyle='#345b59';c.fillRect(8,-2,7,4);c.fillStyle='#455f58';c.fillRect(-23,-2,5,4);c.fillStyle='#b56e55';c.fillRect(-12,-17,4,2);c.fillRect(-12,15,4,2);c.restore();
}
function navalArtwork(ship){
  const key=ship.size+':'+((ship.id||0)%3);if(navalArtworkCache.has(key))return navalArtworkCache.get(key);
  const p=craftProfile(ship),w=p.halfWidth,l=p.halfLength,carrier=ship.size==='carrier',destroyer=ship.size==='destroyer',art=document.createElement('canvas');art.width=Math.ceil(w*2+96);art.height=Math.ceil(l*2+112);const c=art.getContext('2d');c.imageSmoothingEnabled=false;c.translate(w+48,l+52);
  c.fillStyle='#102e32';navalHullPath(c,w+4,l+4);c.fill();c.fillStyle='#405b56';navalHullPath(c,w,l);c.fill();c.save();navalHullPath(c,w-5,l-5);c.clip();c.fillStyle=['#71867b','#748a80','#697f77'][(ship.id||0)%3];c.fillRect(-w,-l,w*2,l*2);
  const r=seeded(37519+(ship.id||0)%3),cell=carrier?28:destroyer?18:10;
  for(let yy=-l;yy<l;yy+=cell*1.6)for(let xx=-w;xx<w;xx+=cell){c.fillStyle=r()>.5?'#a7b59b1d':'#193d3626';c.fillRect(xx+1,yy+1,cell-2,cell*1.6-2);c.fillStyle='#233f373b';c.fillRect(xx+2,yy,cell-4,1);if(r()>.45){c.fillStyle='#bac6a355';c.fillRect(xx+3,yy+3,2,2)}}
  c.fillStyle='#2d4940';c.fillRect(-w,-l,6,l*2);c.fillRect(w-7,-l,7,l*2);c.fillStyle='#b8c0a0';c.fillRect(-w+7,-l+14,2,l*1.6);c.fillRect(w-10,-l+14,2,l*1.6);
  for(let yy=-l+14;yy<l*.72;yy+=carrier?24:16)for(const side of [-1,1]){const xx=side*(w-6);c.fillStyle='#213e36';c.fillRect(xx-3,yy,6,8);c.fillStyle='#a6b597';c.fillRect(xx-2,yy,2,5)}
  if(carrier){
    c.fillStyle='#354e49';c.fillRect(-w+18,-l+22,w*2-36,l*2-72);c.fillStyle='#55716a';for(let yy=-l+40;yy<l-50;yy+=45)c.fillRect(-w+26,yy,w*2-52,1);
    c.strokeStyle='#b9bca1';c.lineWidth=3;c.beginPath();c.moveTo(-73,-l+85);c.lineTo(-73,l-85);c.moveTo(73,-l+85);c.lineTo(73,l-85);c.stroke();
    c.fillStyle='#d4cfad';for(let yy=-l+115;yy<l-100;yy+=64)c.fillRect(-2,yy,4,25);
    for(const yy of [-l+50,l-100])for(let xx=-58;xx<60;xx+=18){c.fillStyle='#d8d2b2';c.fillRect(xx,yy,9,28)}
    c.strokeStyle='#c2b486';c.lineWidth=3;c.beginPath();c.moveTo(-190,-l+80);c.lineTo(-90,l-75);c.moveTo(-122,-l+80);c.lineTo(-22,l-75);c.stroke();
    c.fillStyle='#b7beaa';for(let yy=-l+85;yy<-l+260;yy+=35)c.fillRect(-47,yy,2,22);c.fillRect(43,-l+80,2,210);
    for(const [xx,yy] of [[-w+18,-l*.6],[-w+18,l*.32],[w-91,l*.47]]){
      shipDeckBox(c,xx,yy,73,102,'#4b665e');c.strokeStyle='#d7b76c';c.lineWidth=2;c.strokeRect(xx+5,yy+5,62,90);c.fillStyle='#b6ad72';for(let k=0;k<7;k++)c.fillRect(xx+6+k*9,yy+8,4,4);c.fillStyle='#203c36';c.fillRect(xx+9,yy+49,54,3);
    }
    shipDeckBox(c,107,-210,92,340,'#7d9286');shipDeckBox(c,119,-192,69,112,'#91a195');shipDeckBox(c,125,-196,58,32,'#b1b6a1');shipDeckBox(c,129,-35,52,87,'#819686');
    c.fillStyle='#284d4c';for(let xx=133;xx<180;xx+=8){c.fillRect(xx,-191,5,7);c.fillRect(xx,-169,5,6)}
    for(const yy of [-135,-98,67,98])shipVent(c,125,yy,58,23);
    c.strokeStyle='#c5c9a6';c.lineWidth=2;for(const yy of [-218,139]){c.beginPath();c.moveTo(105,yy);c.lineTo(199,yy);c.stroke()}
    for(const yy of [-105,18]){shipDeckBox(c,143,yy,31,38,'#394f49');c.fillStyle='#152d2c';c.fillRect(149,yy+4,18,27)}
    c.strokeStyle='#a9bca6';c.lineWidth=3;c.beginPath();c.moveTo(153,-171);c.lineTo(153,-230);c.moveTo(132,-217);c.lineTo(174,-217);c.moveTo(132,-218);c.lineTo(153,-230);c.lineTo(174,-218);c.stroke();
    for(let i=0;i<5;i++){const xx=105+(i%2)*35,yy=185+Math.floor(i/2)*35;shipDeckBox(c,xx,yy,27,24,i%2?'#9c986b':'#697e68');c.fillStyle='#c4b98b';c.fillRect(xx+4,yy+4,18,2)}
    for(const [xx,yy] of [[-202,-610],[109,310],[-200,570]]){shipDeckBox(c,xx,yy,25,17,'#c4aa61');c.fillStyle='#294841';c.fillRect(xx+4,yy-2,17,7);c.fillStyle='#142e2c';c.fillRect(xx-3,yy+1,4,6);c.fillRect(xx+24,yy+1,4,6)}
    c.strokeStyle='#bdc7a7';c.lineWidth=2;c.beginPath();c.arc(140,443,33,0,TAU);c.stroke();c.fillStyle='#c3c7a4';c.fillRect(127,425,4,36);c.fillRect(149,425,4,36);c.fillRect(127,441,26,4);
  }else{
    const scale=destroyer?2.15:.72;
    c.save();c.scale(scale,scale);shipDeckBox(c,-23,-39,46,82,'#879b8b');shipDeckBox(c,-19,-42,38,24,'#b0bba3');c.fillStyle='#284a47';for(let xx=-15;xx<17;xx+=7)c.fillRect(xx,-39,4,5);shipVent(c,-17,-12,34,20);shipVent(c,-17,15,34,20);
    shipDeckBox(c,-13,-73,26,25,'#526b5d');c.fillStyle='#193b35';c.fillRect(-8,-69,16,14);shipDeckBox(c,-13,48,26,23,'#4b6459');
    c.strokeStyle='#b9c4a4';c.lineWidth=2;c.beginPath();c.moveTo(0,-24);c.lineTo(0,-72);c.moveTo(-18,-60);c.lineTo(18,-60);c.moveTo(-11,-44);c.lineTo(11,-44);c.stroke();c.restore();
    if(destroyer){
      c.fillStyle='#344f47';c.fillRect(-65,-l+20,130,104);c.strokeStyle='#c5c9a9';c.lineWidth=2;c.strokeRect(-61,-l+24,122,96);c.beginPath();c.arc(0,-l+72,36,0,TAU);c.stroke();c.fillStyle='#bec5a3';c.fillRect(-15,-l+49,4,44);c.fillRect(11,-l+49,4,44);c.fillRect(-15,-l+69,30,4);
      for(const side of [-1,1])for(let yy=-90;yy<70;yy+=52){const xx=side<0?-75:49;shipDeckBox(c,xx,yy,25,38,'#a3a98b');c.fillStyle='#324e43';for(let k=0;k<3;k++)c.fillRect(xx+4,yy+5+k*9,17,4)}
      for(let xx=-43;xx<42;xx+=21)for(let yy=81;yy<122;yy+=20){shipDeckBox(c,xx,yy,17,16,'#728876');c.fillStyle='#233f37';c.fillRect(xx+4,yy+4,8,6)}
      for(const side of [-1,1]){const xx=side*31;c.strokeStyle='#263f37';c.lineWidth=3;c.beginPath();c.moveTo(xx,250);c.lineTo(xx*.5,293);c.stroke();c.fillStyle='#a9b295';c.fillRect(xx-4,251,8,14);c.fillRect(xx-8,259,16,3)}
      // Stepped bridge wings, armoured citadel, service boats and exposed machinery.
      for(const side of [-1,1]){
        shipDeckBox(c,side<0?-72:43,-77,29,38,'#83988d');
        c.fillStyle='#203f40';for(let k=0;k<4;k++)c.fillRect((side<0?-68:47)+k*5,-73,3,7);
        shipDeckBox(c,side<0?-72:50,4,22,61,'#536b62');
        c.fillStyle='#b5b69a';c.beginPath();c.ellipse(side*61,31,7,23,0,0,TAU);c.fill();c.fillStyle='#304e48';c.fillRect(side*61-3,13,6,35);
        c.strokeStyle='#b4bea4';c.lineWidth=2;c.beginPath();c.moveTo(side*46,9);c.lineTo(side*75,36);c.lineTo(side*46,61);c.stroke();
        for(const yy of [-155,143]){shipDeckBox(c,side*57-9,yy,18,20,'#70877b');c.fillStyle='#273f39';c.fillRect(side*57-5,yy+4,10,12)}
        for(let yy=-170;yy<165;yy+=15){c.fillStyle='#c2c5a7';c.fillRect(side*80,yy,2,5)}
      }
      shipDeckBox(c,-35,-63,70,29,'#a0afa0');shipDeckBox(c,-26,-58,52,18,'#bdc2aa');
      c.fillStyle='#27494a';for(let xx=-22;xx<24;xx+=8)c.fillRect(xx,-56,5,6);
      for(const yy of [-14,37]){shipDeckBox(c,-22,yy,44,32,'#5c7469');shipDeckBox(c,-17,yy+3,34,23,'#a3ab94');c.fillStyle='#203631';c.fillRect(-12,yy+7,24,14);c.fillStyle='#4d5b4c';for(let xx=-10;xx<12;xx+=5)c.fillRect(xx,yy+8,2,12)}
      for(let yy=-193;yy<240;yy+=37){c.fillStyle='#b7b89a';c.fillRect(-40,yy,5,8);c.fillStyle='#3b5548';c.fillRect(-39,yy+2,3,4)}
      c.strokeStyle='#b2bea9';c.lineWidth=2;c.beginPath();c.moveTo(0,-150);c.lineTo(-33,-112);c.lineTo(33,-112);c.closePath();c.moveTo(0,-150);c.lineTo(0,-94);c.moveTo(-29,-126);c.lineTo(29,-126);c.stroke();
      for(const yy of [155,178]){shipDeckBox(c,-32,yy,64,15,'#8d9c87');c.fillStyle='#304d43';for(let xx=-27;xx<28;xx+=10)c.fillRect(xx,yy+4,6,7)}
    }else{shipDeckBox(c,-12,-20,24,29,'#899b89');c.fillStyle='#234944';c.fillRect(-8,-17,5,5);c.fillRect(3,-17,5,5)}
  }
  for(const side of [-1,1])for(let yy=-l+30;yy<l*.56;yy+=carrier?110:destroyer?78:34){const xx=side*(w-(carrier?14:8));c.fillStyle='#c5baa0';c.fillRect(xx-3,yy,6,15);c.fillStyle='#526959';c.fillRect(xx-2,yy+4,4,5)}
  c.restore();navalArtworkCache.set(key,art);return art;
}
function drawNavalGun(c,b,turret){
  const firing=turret.flashUntil>state.t&&!b.sunk,recoil=firing?3:0;
  c.fillStyle='#172c2b99';c.beginPath();c.ellipse(3,4,16,15,0,0,TAU);c.fill();
  c.fillStyle='#364e47';c.beginPath();c.arc(0,0,14,0,TAU);c.fill();c.strokeStyle='#a4b09b';c.lineWidth=1;c.stroke();
  for(let i=0;i<10;i++){const a=i*TAU/10;c.fillStyle='#b2b69b';c.fillRect(Math.cos(a)*12-1,Math.sin(a)*12-1,2,2)}
  c.fillStyle='#263e38';c.beginPath();c.moveTo(-12,-9);c.lineTo(-6,-13);c.lineTo(8,-11);c.lineTo(13,-7);c.lineTo(13,7);c.lineTo(8,11);c.lineTo(-6,13);c.lineTo(-12,9);c.closePath();c.fill();
  c.fillStyle='#899d91';c.fillRect(-9,-8,18,16);c.fillStyle='#bac4aa';c.fillRect(-8,-9,15,3);c.fillStyle='#546e62';c.fillRect(-9,6,18,3);c.fillStyle='#c1c5a7';c.fillRect(-5,-4,6,7);c.fillStyle='#3b5549';c.fillRect(-4,-3,4,5);
  c.fillStyle='#334b42';for(let i=0;i<3;i++)c.fillRect(-8,-5+i*4,2,2);
  for(const y of b.size==='destroyer'?[-7,0,7]:[-5,5]){c.fillStyle='#30473e';c.fillRect(5-recoil,y-3,9,6);c.fillStyle='#738b7e';c.fillRect(11-recoil,y-2,18,4);c.fillStyle='#cad0b5';c.fillRect(13-recoil,y-2,15,1);c.fillStyle='#354c43';c.fillRect(27-recoil,y-2,3,4);if(firing){c.fillStyle='#ffc075';c.fillRect(30-recoil,y-4,12,8);c.fillStyle='#fff0bf';c.fillRect(31-recoil,y-1,18,2)}}
}
function drawWarship(b){
  const c=ctx,p=craftProfile(b),scale=p.scale||1,w=p.halfWidth,l=p.halfLength,health=clamp((b.hp??p.hp)/(b.maxHp||p.hp),0,1),settled=clamp((b.roundsOld||0)/3,0,1);c.save();c.translate(b.x,b.y);c.rotate(b.angle);c.globalAlpha=b.sunk?.7-settled*.3:1;c.drawImage(navalArtwork(b),-w-48,-l-52);c.save();navalHullPath(c,w-5,l-5);c.clip();
  if(b.size==='carrier'&&!b.sunk){const parked=Math.min(5,b.planesRemaining??5);for(let i=0;i<parked;i++)drawDeckJet(c,-w+90,[-l+105,-l+365,-70,220,l-125][i],1.7)}
  const scarCount=b.sunk?16:Math.ceil((1-health)*16),damageSeed=seeded((b.id||1)*3187);
  for(let i=0;i<scarCount;i++){const x=(damageSeed()-.5)*w*1.55,y=(damageSeed()-.5)*l*1.55,r=(b.size==='carrier'?12:b.size==='destroyer'?7:3)+damageSeed()*(b.size==='carrier'?24:10);c.fillStyle='#152f2cdc';c.beginPath();c.ellipse(x,y,r*1.5,r,damageSeed()*TAU,0,TAU);c.fill();c.fillStyle='#263d32';c.fillRect(x-r*.55,y-r*.4,r,r*.7);c.fillStyle='#9c8b66';c.fillRect(x-r,y-r,Math.max(2,r*.4),3);if(health<.4&&!b.sunk){c.fillStyle=Math.sin(state.t*9+i)>0?'#e2a76a':'#a96e4c';c.fillRect(x,y,3,4)}}
  if(b.sunk){c.fillStyle='#204c5488';c.fillRect(-w,-l,w*2,l*2);c.fillStyle='#28536088';c.fillRect(-w,-l,w*2,l*2*settled)}else{
    const radar=b.size==='carrier'?{x:153,y:-230,r:25}:b.size==='destroyer'?{x:0,y:-131,r:16}:{x:0,y:-30,r:7};c.save();c.translate(radar.x,radar.y);c.rotate(state.t*.65+(b.id||0));c.fillStyle='#c1c9a7';c.fillRect(-radar.r,-2,radar.r*2,4);c.fillStyle='#3c5c4b';c.fillRect(-radar.r+3,-1,radar.r*2-6,2);c.restore();c.fillStyle='#c5cbb1';c.fillRect(radar.x-3,radar.y-3,6,6);
    const blink=.55+Math.sin(state.t*2+(b.id||0))*.2;c.globalAlpha=blink;c.fillStyle='#da8770';c.fillRect(-w+9,-l*.2,5,7);c.fillStyle='#a2d3ac';c.fillRect(w-14,-l*.2,5,7);c.globalAlpha=1;
  }c.restore();c.restore();
  for(const turret of b.turrets||[]){const point=navalTurretPoint(b,turret),gunScale=b.size==='carrier'?scale*.65:scale;c.save();c.translate(point.x,point.y);c.rotate(turret.heading);c.scale(gunScale,gunScale);c.globalAlpha=b.sunk?.45:1;drawNavalGun(c,b,turret);c.restore()}
  if(!b.sunk&&b.hp<b.maxHp){const width=100/state.zoom;c.fillStyle='#172c23';c.fillRect(b.x-width/2,b.y+p.halfWidth+20,width,4/state.zoom);c.fillStyle='#d6ba88';c.fillRect(b.x-width/2,b.y+p.halfWidth+20,width*Math.max(0,b.hp/b.maxHp),4/state.zoom)}
}
function drawLighting(){
  const c=ctx,b=state.bounds,afternoon=state.daylight[1],night=state.daylight[2];c.save();
  c.fillStyle='#e5a060';c.globalAlpha=afternoon*.13+state.daylight[0]*.025;c.fillRect(b.left,b.top,b.width,b.height);
  c.fillStyle='#06132b';c.globalAlpha=night*.64;c.fillRect(b.left,b.top,b.width,b.height);
  if(night>.05){c.globalCompositeOperation='lighter';const glow=(x,y,r,power)=>{for(let ring=5;ring>0;ring--){c.globalAlpha=night*power/(ring*1.6);c.fillStyle=ring===1?'#ffe6a1':'#ff9645';c.beginPath();c.arc(x,y,r*ring*.65,0,TAU);c.fill()}};
    for(const d of state.structures)if(d.flash>0){const muzzle=gunMuzzle(d);glow(muzzle.x,muzzle.y,d.type==='arty'?28:14,d.type==='arty'?.4:.32)}
    for(const fire of state.fires)glow(fire.x,fire.y,16+Math.sin(state.t*12+fire.x)*2,.22*clamp(fire.life/3,0,1));
    for(const e of state.enemies.concat(state.defenders))if(e.muzzleFlash>0||e.burnLeft>0)glow(e.x,e.y,e.kind==='flamer'?22:10,.28);
    for(const boat of state.boats)if(boat.muzzleUntil>state.t)for(const turret of boat.turrets||[]){const point=navalTurretPoint(boat,turret);glow(point.x,point.y,boat.size==='destroyer'?65:45,.4)}
    for(let i=0;i<state.particles.length;i+=3){const p=state.particles[i];if(p.kind==='fire')glow(p.x,p.y,7+p.size,.11)}
    for(const q of state.shots){c.globalAlpha=night*.7;c.strokeStyle=q.enemy?'#ffb867':tracerColor(q.rank);c.lineWidth=2/state.zoom;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.tx,q.ty);c.stroke()}
  }
  c.restore();
}
function drawDefenceRuin(d){
  const c=ctx;c.save();c.translate(d.x,d.y);c.rotate(d.angle);c.fillStyle='#202b26aa';c.beginPath();c.ellipse(0,0,36,29,0,0,TAU);c.fill();
  if(d.type==='mg'){c.fillStyle='#686a58';c.fillRect(-21,-22,35,44);c.fillStyle='#8c8a6e';c.fillRect(-21,-22,35,5);c.fillStyle='#202821';c.fillRect(-10,-13,28,26);c.fillStyle='#353f34';c.fillRect(6,-4,25,7);c.fillStyle='#a49c79';c.fillRect(-22,8,7,11)}
  else{c.strokeStyle='#565e4d';c.lineWidth=5;c.beginPath();c.moveTo(-23,-19);c.lineTo(22,17);c.moveTo(-21,17);c.lineTo(17,-17);c.stroke();c.fillStyle='#303c31';c.fillRect(-12,-10,23,20);c.rotate(.4);c.fillStyle='#69715a';c.fillRect(0,-4,36,7)}
  for(let i=0;i<12;i++){const r=seeded(d.id*59+i*137);c.fillStyle=i%2?'#8f8b70':'#424e40';c.fillRect((r()-.5)*68,(r()-.5)*58,3+r()*8,3+r()*5)}c.restore();
}
function drawSniperAim(d){
  const target=state.enemies.find(e=>e.id===d.aimTargetId&&e.hp>0);if(!target)return;
  const progress=clamp(d.aimTime/sniperLockTime(target),0,1),c=ctx,size=(6+(1-progress)*11)/state.zoom,corner=4/state.zoom;
  c.save();c.globalAlpha=.35+progress*.5;c.strokeStyle=progress>=.95?'#f2e3a9':'#d7e5b4';c.lineWidth=1/state.zoom;
  c.beginPath();for(const sx of [-1,1])for(const sy of [-1,1]){const x=target.x+sx*size,y=target.y+sy*size;c.moveTo(x-sx*corner,y);c.lineTo(x,y);c.lineTo(x,y-sy*corner)}c.stroke();c.restore();
}
function placementCoverage(){
  if(!canBuild()||!mouse.inside||!types[state.tool]?.ammo)return [];
  return state.structures.filter(d=>d.hp>0&&d.type===state.tool);
}
function gunMuzzle(d){const a=d.headAngle??d.angle;if(d.type==='mg')return {x:d.x+Math.cos(d.angle)*23+Math.cos(a)*20,y:d.y+Math.sin(d.angle)*23+Math.sin(a)*20};const reach=d.type==='arty'?49:d.type==='sniper'?32:33;return {x:d.x+Math.cos(a)*reach,y:d.y+Math.sin(a)*reach}}
function drawPillbox(d){
  const c=ctx;c.save();c.rotate(d.angle);
  c.fillStyle='#26382e77';c.fillRect(-24,-20,53,49);c.fillStyle='#596454';c.fillRect(-25,-24,50,48);
  c.fillStyle=d.hp<d.maxHp*.35?'#999b86':'#b8baa0';c.fillRect(-25,-25,45,46);c.fillStyle='#d2cfb4';c.fillRect(-23,-24,41,4);c.fillRect(-25,-24,3,44);
  c.fillStyle='#9a9f85';c.fillRect(-19,-18,33,33);c.fillStyle='#afb194';c.fillRect(-15,-15,26,25);
  c.fillStyle='#6b7561';c.fillRect(19,-23,8,46);c.fillStyle='#c2bfa0';c.fillRect(19,-23,7,5);
  c.fillStyle='#182a25';c.fillRect(19,-12,9,24);c.fillStyle='#071d19';c.fillRect(18,-7,11,14);
  c.fillStyle='#344838';c.fillRect(-28,-7,5,14);c.fillStyle='#727d66';c.fillRect(-17,-10,5,20);c.fillStyle='#3d5140';for(let i=0;i<4;i++)c.fillRect(-16,-8+i*5,3,2);
  if(d.hp<d.maxHp*.7){c.fillStyle='#56634f';c.fillRect(0,-17,3,13);c.fillRect(2,-7,10,3);c.fillRect(-13,10,12,3)}
  c.translate(23,0);c.rotate((d.headAngle??d.angle)-d.angle);c.fillStyle='#243b2e';c.fillRect(-4,-4,20,8);c.fillStyle=d.overheated?'#df9161':d.heat>70?'#ad8b60':'#667b61';c.fillRect(2,-3,19,4);c.fillStyle='#182d24';c.fillRect(18,-4,5,7);c.restore();
}
function drawArtillery(d){
  const c=ctx;c.save();c.rotate(d.headAngle??d.angle);
  c.fillStyle='#24392b66';c.fillRect(-35,-23,76,48);
  c.strokeStyle='#344b36';c.lineWidth=5;c.beginPath();c.moveTo(-2,-6);c.lineTo(-34,-24);c.moveTo(-2,6);c.lineTo(-34,24);c.stroke();
  c.fillStyle='#acb08b';c.fillRect(-38,-27,9,5);c.fillRect(-38,22,9,5);
  c.fillStyle='#172c25';c.fillRect(-15,-24,16,10);c.fillRect(-15,14,16,10);c.fillStyle='#798767';c.fillRect(-12,-22,10,6);c.fillRect(-12,16,10,6);c.fillStyle='#bec199';c.fillRect(-8,-21,3,5);c.fillRect(-8,17,3,5);
  c.fillStyle='#5e7653';c.fillRect(-11,-13,23,26);c.fillStyle='#abb389';c.beginPath();c.moveTo(4,-22);c.lineTo(13,-16);c.lineTo(13,16);c.lineTo(4,22);c.closePath();c.fill();
  c.fillStyle='#526e4e';c.fillRect(7,-15,3,30);c.fillStyle='#304d37';c.fillRect(-8,-8,20,16);c.fillStyle='#b8c197';c.fillRect(-6,-7,14,4);
  const recoil=d.flash>0?3:0;c.fillStyle='#253e2e';c.fillRect(4-recoil,-5,25,10);c.fillStyle=d.overheated?'#c58a60':'#778e65';c.fillRect(17-recoil,-3,32,6);c.fillStyle='#263e2f';c.fillRect(45-recoil,-5,6,10);c.fillStyle='#b5bd91';c.fillRect(22-recoil,-3,18,2);
  c.fillStyle='#a1a478';c.fillRect(-26,8,10,9);c.fillStyle='#303f2c';c.fillRect(-25,10,8,2);c.restore();
}
function drawFlak(d){const c=ctx;c.save();c.rotate(d.headAngle??d.angle);c.strokeStyle='#334a35';c.lineWidth=5;c.beginPath();c.moveTo(-20,-20);c.lineTo(16,18);c.moveTo(-20,20);c.lineTo(16,-18);c.stroke();c.fillStyle='#829370';c.fillRect(-13,-12,26,24);c.fillStyle='#b1b898';c.fillRect(-10,-11,20,4);c.fillStyle='#2e4938';c.fillRect(-8,-8,24,16);c.fillStyle=d.overheated?'#cf885c':'#566e4f';c.fillRect(3,-9,30,4);c.fillRect(3,5,30,4);c.restore()}
function drawSniperNest(d){
  const c=ctx,r=seeded(Math.round(d.x)*937+Math.round(d.y)*71);c.save();c.rotate(d.angle);
  c.fillStyle='#263e2b55';c.beginPath();c.ellipse(3,5,32,25,.15,0,TAU);c.fill();
  c.fillStyle='#4b6845';c.beginPath();c.moveTo(-30,-6);c.quadraticCurveTo(-24,-26,-4,-25);c.quadraticCurveTo(22,-28,28,-6);c.quadraticCurveTo(33,16,5,24);c.quadraticCurveTo(-23,28,-30,-6);c.fill();
  c.fillStyle='#7e965b';c.beginPath();c.ellipse(-4,-5,24,17,-.2,0,TAU);c.fill();c.fillStyle='#a1ad70';c.beginPath();c.ellipse(-9,-9,16,10,-.3,0,TAU);c.fill();
  c.fillStyle='#354e32';c.fillRect(7,-7,15,14);c.fillStyle='#172c23';c.fillRect(8,-4,15,8);
  for(let i=0;i<24;i++){const a=r()*TAU,rad=18+r()*10,x=Math.cos(a)*rad,y=Math.sin(a)*rad*.78;c.fillStyle=i%3?'#718b4f':'#a3af6d';c.fillRect(x|0,y|0,2+(r()*3|0),3+(r()*5|0));c.fillStyle='#4d6c3e';c.fillRect((x+3)|0,(y+2)|0,2,4)}
  c.rotate((d.headAngle??d.angle)-d.angle);c.fillStyle='#647d49';c.fillRect(3,-4,7,8);c.fillStyle='#1b3325';c.fillRect(8,-1,25,3);c.fillStyle='#9daa78';c.fillRect(12,-2,7,2);c.strokeStyle='#3d5736';c.lineWidth=1;c.beginPath();c.moveTo(23,1);c.lineTo(27,6);c.moveTo(23,1);c.lineTo(27,-5);c.stroke();c.restore();
}
function drawBoat(b){
  if(b.naval){drawWarship(b);return}
  const c=ctx,p=craftProfile(b),w=p.halfWidth,l=p.halfLength,settled=clamp((b.roundsOld||0)/3,0,1);c.save();c.translate(b.x|0,b.y|0);c.rotate(b.angle);c.globalAlpha=1-settled*.45;
  if(!b.unloaded&&!b.sunk&&isWater(b.x,b.y+l)){c.strokeStyle='#c6e5d7b0';c.lineWidth=2;c.beginPath();c.moveTo(-w-5,l-20);c.lineTo(-w+4,l-4);c.lineTo(0,l+4);c.lineTo(w-4,l-4);c.lineTo(w+5,l-20);c.stroke()}
  if(b.sunk&&b.water){
    c.globalAlpha*=.75;c.fillStyle='#153d46';c.fillRect(-w-1,-l,w*2+2,l*2);c.fillStyle='#42676a';c.fillRect(-w+4,-l+5,w*2-8,l*2-10);c.fillStyle='#254b53';c.fillRect(-w+8,-l+10,w*2-16,l*2-22);c.fillStyle='#69847c';c.fillRect(-w+4,-l+1,Math.max(6,w*.6),5);c.fillStyle='#102c33';c.fillRect(-5,-11,15,12);c.fillStyle='#285360';c.globalAlpha=settled*.55;c.fillRect(-w,-l,w*2,l*2*settled);c.restore();return;
  }
  if(b.size==='rib'){
    c.fillStyle=b.sunk?'#37473b':'#283f35';c.beginPath();c.moveTo(-w,-l+7);c.quadraticCurveTo(-w-2,-l,0,-l);c.quadraticCurveTo(w+2,-l,w,-l+7);c.lineTo(w,l-7);c.quadraticCurveTo(0,l+10,-w,l-7);c.closePath();c.fill();
    c.strokeStyle='#78856b';c.lineWidth=4;c.beginPath();c.moveTo(-w+2,-l+5);c.lineTo(-w+2,l-8);c.quadraticCurveTo(0,l+3,w-2,l-8);c.lineTo(w-2,-l+5);c.stroke();c.fillStyle='#172c26';c.fillRect(-5,-l-4,10,9);c.fillStyle='#9ea180';c.fillRect(-7,-l+6,14,3);
  }else{
    c.fillStyle='#162e33';c.fillRect(-w,-l,w*2,l*2+1);c.fillStyle=b.sunk?'#4c5449':b.commandos?'#465852':b.size==='heavy'?'#74806b':'#6c837d';c.fillRect(-w+2,-l,w*2-4,l*2-4);
    c.fillStyle=b.sunk?'#73745b':'#91a69a';c.fillRect(-w+2,-l,w*2-4,5);c.fillStyle='#344d4c';c.fillRect(-w+6,-l+13,w*2-12,l*2-25);c.fillStyle='#506b64';c.fillRect(-w+6,-l+15,w*2-12,4);
    c.fillStyle=b.sunk?'#82765b':'#b0b79b';c.fillRect(-w+3,l-8,w*2-6,b.unloaded?21:5);
    if(b.size==='heavy'){c.fillStyle='#9ca38a';for(let y=-l+10;y<l-4;y+=17){c.fillRect(-w+1,y,4,10);c.fillRect(w-5,y,4,10)}c.fillStyle='#53624f';c.fillRect(-w+5,l+4,w*2-10,3);c.fillRect(-w+5,l+10,w*2-10,3)}
  }
  if(b.commandos){c.fillStyle='#b16d56';c.fillRect(-w+1,-l+14,3,24);c.fillRect(w-4,-l+14,3,24)}
  if(b.vehicle&&!b.vehicleDeployed&&!b.sunk){
    if(b.vehicle==='tank'){c.fillStyle='#1f352b';c.fillRect(-12,-17,5,46);c.fillRect(7,-17,5,46);c.fillStyle='#87916c';c.fillRect(-8,-18,16,45);c.fillStyle='#b3b58a';c.fillRect(-7,-17,14,4);c.fillStyle='#4d674a';c.fillRect(-7,-4,14,17);c.fillStyle='#203b2c';c.fillRect(-2,8,4,32);c.fillStyle='#a7b087';c.fillRect(-4,37,8,5)}
    else{c.fillStyle='#233e30';c.fillRect(-3,-12,6,26);c.fillStyle='#849573';c.fillRect(-7,-3,14,7)}
  }
  if(b.damaged||b.sunk){c.fillStyle='#293932';c.fillRect(-14,4,6,3);c.fillRect(6,-25,9,4);c.fillRect(-8,12,17,3);c.fillStyle='#b29c71';c.fillRect(-17,-6,5,2)}
  if(b.sunk){c.fillStyle='#1f2c27';c.fillRect(-9,-10,18,14);c.fillRect(-13,10,13,7)}
  if(!b.disembarked&&!b.sunk){
    const crew=boatCrewSlots(b);
    for(const slot of crew){
      c.fillStyle='#182c28';c.fillRect(slot.x-2,slot.y-2,5,6);c.fillStyle=b.commandos?'#718e78':'#c3c28d';c.fillRect(slot.x-2,slot.y-1,4,4);
      c.fillStyle='#d3bb90';c.fillRect(slot.x-1,slot.y+3,3,2);c.fillStyle=b.commandos?'#ce8b71':'#92a17b';c.fillRect(slot.x-2,slot.y+4,4,2);c.fillStyle='#294338';c.fillRect(slot.x+2,slot.y+1,1,7);
    }
  }
  if(settled){c.fillStyle=b.water?'#285360':'#b4a57b';c.globalAlpha=settled*.65;c.fillRect(-w-1,-l,w*2+2,l*2*settled)}
  c.restore();
}
function emitInfantryWake(e,dt){
  e.wakeTimer=(e.wakeTimer||0)-dt;
  if(e.wakeX===undefined){e.wakeX=e.x;e.wakeY=e.y;return}
  if(e.wakeTimer>0||Math.hypot(e.x-e.wakeX,e.y-e.wakeY)<3||!isWater(e.x,e.y))return;
  e.wakeTimer=.55;e.wakeX=e.x;e.wakeY=e.y;
  if(state.wakes.length<1800)state.wakes.push({x:e.x-Math.cos(e.angle)*4,y:e.y-Math.sin(e.angle)*4,angle:e.angle-Math.PI/2,age:0,life:1.1,infantry:true});
}
function emitWake(b,dt){
  const p=craftProfile(b),stern=p.halfLength;
  b.wakeTimer=(b.wakeTimer||0)-dt;
  if(b.wakeTimer>0||!isWater(b.x+Math.sin(b.angle)*stern,b.y-Math.cos(b.angle)*stern))return;
  b.wakeTimer=.1;
  if(state.wakes.length<1800)state.wakes.push({x:b.x+Math.sin(b.angle)*stern,y:b.y-Math.cos(b.angle)*stern,angle:b.angle,age:0,life:5,seed:b.id,width:p.halfWidth});
}
function drawWakes(){
  if(state.frontIndex>0)return;
  const c=ctx;c.save();waterPath(c);c.clip();
  for(const w of state.wakes){
    if(w.infantry){
      c.save();c.translate(w.x,w.y);c.rotate(w.angle);const spread=2+w.age*2;
      c.globalAlpha=.2*Math.max(0,1-w.age/w.life);c.strokeStyle='#93bab9';c.lineWidth=1;
      c.beginPath();c.moveTo(-spread-2,-5);c.lineTo(-spread,0);c.moveTo(spread+2,-5);c.lineTo(spread,0);c.stroke();c.restore();continue;
    }
    c.save();c.translate(w.x,w.y);c.rotate(w.angle);const spread=(w.width||18)+w.age*7;
    c.globalAlpha=Math.max(0,1-w.age/w.life)*.6;c.fillStyle='#a1cfcb';c.fillRect(-spread,-5,spread*2,8);
    c.fillStyle='#e3f0d7';const jitter=Math.sin(w.seed+w.age*3)*2;c.fillRect(-spread+jitter,-5,4,9);c.fillRect(spread-4-jitter,-5,4,9);
    c.globalAlpha*=.5;c.fillRect(-10-w.age*2,-2,20+w.age*4,3);c.restore();
  }
  c.restore();
}
function boatCrewSlots(b){const slots=[];for(let i=0;i<(b.remaining||0);i++){if(b.size==='rib')slots.push({x:-4+(i%2)*8,y:-14+Math.floor(i/2)*8});else if(b.size==='heavy')slots.push({x:[-21,-13,13,21][i%4],y:-37+Math.floor(i/4)*13});else slots.push({x:-10+(i%4)*7,y:-22+Math.floor(i/4)*9})}return slots}
function drawFieldwork(w){
  const c=ctx;c.save();c.translate(w.x,w.y);c.fillStyle='#263b2b66';c.fillRect(-25,-8,50,18);
  const count=Math.ceil(w.progress*8);
  for(let i=0;i<count;i++){const x=-23+(i%4)*12,y=-6+Math.floor(i/4)*7;c.fillStyle=i%2?'#b8aa7b':'#9e9b70';c.fillRect(x,y,11,6);c.fillStyle='#d0c493';c.fillRect(x+1,y,9,2)}
  if(!w.complete){c.fillStyle='#d5dfaa';c.fillRect(-23,15,46*w.progress,2)}c.restore();
}
function drawWreck(w){if(w.kind==='defence'){drawDefenceRuin(w);return}const c=ctx;c.save();c.translate(w.x,w.y);c.rotate(w.angle);c.globalAlpha=w.water?.65:1;c.fillStyle=w.water?'#20454b':'#344238';if(w.kind==='tank'){c.fillRect(-23,-17,46,34);c.fillStyle='#747761';c.fillRect(-17,-12,32,24);c.fillStyle='#24342b';c.fillRect(-10,-7,19,14);c.fillRect(7,-2,25,4)}else if(w.kind==='bike'){c.fillRect(-14,-4,28,8);c.fillStyle='#879175';c.fillRect(-6,-7,13,12)}else{c.fillRect(-25,-8,50,16);c.fillRect(-10,-14,19,28);c.fillStyle=w.water?'#5c7972':'#737561';c.fillRect(-16,-7,14,4);c.fillRect(8,-5,9,6);c.fillStyle='#1e3434';c.fillRect(-6,-8,12,14);c.fillRect(-28,-1,18,2);c.fillRect(2,-21,2,35)}c.restore()}
function drawConstruction(d){
  const c=ctx,p=d.buildProgress||0,scale=1/state.zoom;c.save();
  c.fillStyle='#665f4055';c.beginPath();c.ellipse(d.x,d.y,32,25,0,0,TAU);c.fill();
  c.strokeStyle='#c2d7a299';c.lineWidth=1;c.setLineDash([4,4]);c.strokeRect(d.x-28,d.y-24,56,48);c.setLineDash([]);
  for(const x of [-27,27])for(const y of [-23,23]){c.fillStyle='#c3b381';c.fillRect(d.x+x-1,d.y+y-2,3,7)}
  c.fillStyle='#b7ad83';c.fillRect(d.x-38,d.y+3,8,7);c.fillRect(d.x+30,d.y+8,9,7);c.fillStyle='#6b704a';c.fillRect(d.x-37,d.y+4,6,2);
  if(p>.04){c.fillStyle='#9c9b7888';c.fillRect(d.x-24,d.y-18,48,36)}
  if(p>.16){c.save();const height=68*clamp((p-.16)/.84,0,1);c.beginPath();c.rect(d.x-55,d.y+34-height,110,height);c.clip();drawStructure({...d,constructing:false,flash:0},true);c.restore()}
  if(p>.3&&p<.9){c.strokeStyle='#847753';c.lineWidth=2;c.beginPath();c.moveTo(d.x-29,d.y+20);c.lineTo(d.x-29,d.y-22);c.moveTo(d.x+29,d.y+20);c.lineTo(d.x+29,d.y-22);c.moveTo(d.x-31,d.y-8);c.lineTo(d.x+31,d.y-8);c.stroke()}
  const width=56*scale;c.fillStyle='#17372ce6';c.fillRect(d.x-width/2-3,d.y-41*scale,width+6,17*scale);c.fillStyle='#a8d1b3';c.fillRect(d.x-width/2,d.y-29*scale,width*p,3*scale);
  c.fillStyle='#e2e8bc';c.textAlign='center';c.font=8*scale+'px monospace';c.fillText(p>0?'BUILDING '+Math.round(p*100)+'%':'CREW INBOUND',d.x,d.y-32*scale);c.textAlign='left';c.restore();
}
function drawBuilder(worker){
  const c=ctx,scale=Math.min(1.7,1/state.zoom),working=worker.mode==='working',stride=working?0:Math.sin(state.t*24+worker.id)*2;
  c.save();c.translate(worker.x,worker.y);c.scale(scale,scale);c.fillStyle='#203c3155';c.fillRect(-6,4,13,4);c.rotate(worker.angle);
  c.fillStyle='#345c55';c.fillRect(-7,-3+stride,6,2);c.fillRect(-7,1-stride,6,2);c.fillStyle='#8ba79b';c.fillRect(-3,-4,7,8);c.fillStyle='#cee0bd';c.fillRect(-1,-4,2,2);
  c.fillStyle='#d3b68c';c.fillRect(3,-2,4,4);c.fillStyle='#e0d5aa';c.fillRect(3,-3,5,4);c.fillStyle='#4e7667';c.fillRect(-2,3,6,2);
  if(working){const swing=Math.sin(state.t*15+worker.id)*3;c.strokeStyle='#a0916b';c.lineWidth=1;c.beginPath();c.moveTo(2,-4);c.lineTo(8+swing,-7);c.stroke();c.fillStyle='#d3d9b7';c.fillRect(7+swing,-9,4,3)}
  else if(worker.purpose!=='escape'){c.fillStyle=worker.purpose==='reload'?'#63816a':'#9d9167';c.fillRect(-2,4,6,5);c.fillStyle='#d6c79c';c.fillRect(-1,4,4,1)}c.restore();
}
function drawStructure(d,ghost=false){
  if(d.destroying){drawDefenceRuin(d);return}
  if(d.constructing&&!ghost){drawConstruction(d);return}
  const c=ctx;c.save();c.translate(d.x|0,d.y|0);if(ghost)c.globalAlpha=.55;
  if(!ghost)drawVeterancyFortifications(d);
  if(d.type!=='sniper'){c.fillStyle='#18261e70';c.fillRect(-18,-10,40,30)}
  if(d.type==='tent'){
    c.fillStyle='#273c2c';c.fillRect(-30,-22,60,44);c.fillStyle='#647d58';c.fillRect(-26,-19,52,38);c.fillStyle='#87916a';c.beginPath();c.moveTo(-26,-19);c.lineTo(0,-24);c.lineTo(0,22);c.lineTo(-26,19);c.closePath();c.fill();c.fillStyle='#acb394';c.fillRect(-1,-23,2,46);c.fillStyle='#233a2a';c.fillRect(-10,7,20,15);c.fillStyle='#c7d7b1';c.fillRect(12,-10,10,3);c.fillRect(15,-13,3,9);
  }else if(d.type==='mine'){
    const radius=d.fieldRadius||80,count=Math.min(45,d.charges||15),r=seeded(d.id||7);c.fillStyle='#777b4930';c.beginPath();c.arc(0,0,radius,0,TAU);c.fill();c.strokeStyle='#d4c18455';c.setLineDash([4,7]);c.stroke();c.setLineDash([]);
    for(let i=0;i<count;i++){const a=r()*TAU,rr=Math.sqrt(r())*(radius-7),x=Math.cos(a)*rr,y=Math.sin(a)*rr;c.fillStyle='#4b4d38';c.fillRect(x-3,y-2,6,4);c.fillStyle='#ceb475';c.fillRect(x-1,y-2,2,2)}
  }else if(d.type==='trap'){
    drawObstacle(c,-12,0);drawObstacle(c,12,2);c.fillStyle='#b4b99a';c.fillRect(-14,-2,3,3);c.fillRect(10,0,3,3);
  }else if(d.type==='wall'){
    c.fillStyle='#515b4e';c.fillRect(-24,-11,48,22);c.fillStyle='#a5a58b';c.fillRect(-24,-14,48,11);c.fillStyle='#7d846f';c.fillRect(-21,-11,42,3);c.fillStyle='#3e4a3e';for(let i=-16;i<24;i+=16)c.fillRect(i,-13,2,19);
  }else{
    if(d.type==='mg')drawPillbox(d);else if(d.type==='arty')drawArtillery(d);else if(d.type==='sniper')drawSniperNest(d);else drawFlak(d);
    if(d.flash>0){const muzzle=gunMuzzle(d);c.save();c.translate(muzzle.x-d.x,muzzle.y-d.y);c.rotate(d.headAngle??d.angle);c.fillStyle='#f9aa58';c.fillRect(-1,-6,7,12);c.fillStyle='#f9edac';c.fillRect(0,-4,12,8);c.fillStyle='#fff9d1';c.fillRect(2,-1,15,3);c.restore()}
  }
  c.restore();if(ghost)return;
  if(d.hp<d.maxHp){c.fillStyle='#1e2d25';c.fillRect(d.x-20,d.y+23,40,3);c.fillStyle=d.hp<d.maxHp*.35?'#d48868':'#c3d498';c.fillRect(d.x-20,d.y+23,40*d.hp/d.maxHp,3)}
  for(let i=0;i<d.level;i++){c.fillStyle='#dce7ae';c.fillRect(d.x-6+i*5,d.y+15,3,2)}
  if(d.stars){const scale=1/state.zoom;c.textAlign='center';c.font=(10*scale)+'px monospace';c.fillStyle=d.stars>=5?'#86f5ed':'#ebd28a';c.fillText('\u2605'.repeat(d.stars),d.x,d.y-32);c.textAlign='left'}
  if(d.maxAmmo){
    const scale=1/state.zoom,barW=44*scale,x=d.x-barW/2,y=d.y+29;
    c.fillStyle='#142820';c.fillRect(x-2,y-2,barW+4,15*scale);
    const hold=state.supplyHold?.defence===d?state.supplyHold:null;
    const fraction=hold?hold.elapsed/hold.duration:d.reloadLeft>0?1-d.reloadLeft/(Math.max(loadingTime(d),d.reloadLeft)):d.ammo/d.maxAmmo;
    c.fillStyle=hold||d.reloadLeft>0?'#dce4ad':d.ammo===0?'#e9a079':d.ammo<d.maxAmmo*.25?'#d4b578':'#85b9c3';
    c.fillRect(x,y,barW*clamp(fraction,0,1),3*scale);
    c.fillStyle=d.overheated?'#f09966':'#bc8657';c.fillRect(x,y+5*scale,barW*d.heat/100,2*scale);
    c.font=8*scale+'px monospace';c.textAlign='center';c.fillStyle=d.ammo===0?'#ffcf98':'#dce6c6';
    c.fillText(hold?'HOLD '+Math.round(hold.elapsed/hold.duration*100)+'%':d.reloadLeft>0?'RESUPPLY':d.overheated?'COOLING':d.ammo===0?d.type==='arty'?'HOLD TO LOAD':'CLICK TO LOAD':d.ammo+'/'+d.maxAmmo,d.x,y+15*scale);c.textAlign='left';
    if(hold){c.strokeStyle='#c9e6d3';c.lineWidth=3*scale;c.beginPath();c.arc(d.x,d.y,31*scale,-Math.PI/2,-Math.PI/2+TAU*clamp(hold.elapsed/hold.duration,0,1));c.stroke()}
  }
}
function drawChinook(e,altitude,scale){
  const c=ctx,landed=e.flightMode==='landed';
  c.save();c.translate(9*altitude,22*altitude);c.rotate(e.heading);c.scale(scale,scale);c.fillStyle='#15372e66';c.fillRect(-43,-12,77,24);for(const x of [-29,29]){c.beginPath();c.ellipse(x,0,31,13,0,0,TAU);c.fill()}c.restore();
  c.translate(0,e.hoverBob||0);c.rotate(e.heading);c.scale(scale,scale*(e.crashing?.65+altitude*.35:1));
  c.fillStyle='#263e35';c.fillRect(-42,-13,73,26);c.fillRect(-31,-17,42,34);c.fillStyle=e.hit?'#e7d8a5':'#7c8b64';c.fillRect(-40,-12,70,24);c.fillRect(-29,-16,43,32);c.fillStyle='#a9ae83';c.fillRect(-35,-11,56,3);c.fillRect(-28,-15,37,3);
  c.fillStyle='#536b50';c.fillRect(-25,-8,45,16);c.fillRect(-27,9,33,5);c.fillStyle='#b4b58c';c.fillRect(-25,-2,44,3);c.fillStyle='#2b4a40';for(let x=-24;x<17;x+=11){c.fillRect(x,-15,5,4);c.fillRect(x,11,5,4)}
  c.fillStyle=e.hit?'#ede1b6':'#92a382';c.fillRect(19,-11,15,22);c.fillRect(30,-7,8,14);c.fillStyle='#284c48';c.fillRect(27,-9,7,7);c.fillRect(27,2,7,7);c.fillRect(34,-4,4,8);c.fillStyle='#bfccb0';c.fillRect(28,-8,2,4);
  c.fillStyle='#243e34';c.fillRect(-38,-10,8,20);if(landed){c.fillStyle='#b4ab7f';c.fillRect(-56,-10,23,20);c.fillStyle='#52644c';c.fillRect(-54,-8,18,16);c.fillStyle='#9d9a72';for(let x=-52;x<-36;x+=5)c.fillRect(x,-8,2,16);c.fillStyle='#192f28';c.fillRect(-40,-9,13,18);c.fillStyle='#c4b38a';for(let i=0;i<Math.min(3,e.dropRemaining);i++)c.fillRect(-38+i*4,-3,3,6)}
  c.fillStyle='#1b352d';for(const x of [-30,22])for(const y of [-18,14])c.fillRect(x,y,8,4);c.fillStyle='#c1c49b';c.fillRect(-36,-10,7,2);
  for(const [x,direction,phase] of [[-29,1,0],[29,-1,Math.PI/3]]){
    c.fillStyle='#445c43';c.fillRect(x-7,-9,14,18);c.fillStyle='#a6ae87';c.fillRect(x-5,-8,10,3);c.fillStyle='#2a4436';c.fillRect(x-4,6,8,7);
    c.save();c.translate(x,0);c.fillStyle='#d4ddbb16';c.beginPath();c.arc(0,0,37,0,TAU);c.fill();c.rotate(state.t*46*direction+phase);for(let blade=0;blade<3;blade++){c.save();c.rotate(blade*TAU/3);c.fillStyle='#ced5b9ad';c.fillRect(4,-2,32,4);c.fillStyle='#465b49';c.fillRect(5,-1,25,2);c.fillStyle='#e1dcae';c.fillRect(32,-2,4,4);c.restore()}c.restore();c.fillStyle='#2b4434';c.fillRect(x-4,-4,8,8);c.fillStyle='#d0d1aa';c.fillRect(x-2,-2,4,4);
  }
  if(Math.sin(state.t*3+e.id)>.2){c.fillStyle='#d28b72';c.fillRect(-41,-10,3,3);c.fillStyle='#b8d8b4';c.fillRect(22,12,3,3)}
}
function drawHelicopter(e){
  const c=ctx,p=helicopterProfiles[e.heliClass]||helicopterProfiles.missile,altitude=e.crashing?clamp(e.crashLeft/e.crashDuration,0,1):(e.altitude??1),scout=e.heliClass==='scout';
  if(e.transport||e.heliClass==='transport'){drawChinook(e,altitude,p.scale);return}
  c.save();c.translate(9*altitude,22*altitude);c.rotate(e.heading);c.scale(p.scale,p.scale);c.fillStyle='#15372e77';c.fillRect(-42,-9,65,18);c.restore();c.translate(0,e.hoverBob||0);c.rotate(e.heading);c.scale(p.scale,p.scale*(e.crashing?.65+altitude*.35:1));
  c.fillStyle='#263e36';c.fillRect(-44,-3,31,6);c.fillRect(-43,-9,5,18);c.fillStyle=e.hit?'#e7d8a5':scout?'#7c9783':e.transport?'#879573':'#68776b';c.fillRect(-21,-10,42,20);c.fillRect(-12,-14,24,28);c.fillStyle='#a5b18a';c.fillRect(-14,-12,18,4);
  c.fillStyle='#233e39';c.fillRect(11,-8,10,16);c.fillStyle='#a6c1ad';c.fillRect(13,-6,5,5);c.fillRect(13,1,5,5);
  if(scout){c.fillStyle='#253d32';c.fillRect(13,-2,19,4);if(e.muzzleFlash>0){c.fillStyle='#fff0b0';c.fillRect(29,-4,12,8)}}
  else{c.fillStyle='#2d4538';c.fillRect(-22,-19,35,5);c.fillRect(-22,14,35,5);c.fillStyle='#c7c8a4';for(const side of [-1,1]){c.fillRect(-9,side<0?-22:18,22,4);c.fillStyle='#7d9c8b';c.fillRect(9,side<0?-22:18,6,4);c.fillStyle='#c7c8a4'}if(e.muzzleFlash>0){c.fillStyle='#ffd38b';c.fillRect(12,-23,14,6);c.fillRect(12,17,14,6)}}
  c.save();c.rotate(state.t*(scout?60:43));c.fillStyle='#d4d7bda0';c.fillRect(-42,-1,84,3);c.fillRect(-1,-39,3,78);c.restore();c.fillStyle='#d4d3ad';c.fillRect(-3,-3,6,6);
}
function drawEnemy(e){
  const c=ctx;c.save();c.translate(e.x|0,e.y|0);
  if(e.airborne){
    const height=1-clamp(e.airTime/e.airDuration,0,1);c.fillStyle='#213b3166';c.beginPath();c.ellipse(13+height*12,18,11,6,0,0,TAU);c.fill();
    c.translate(0,-height*20);c.strokeStyle='#d2d3ab';c.lineWidth=1;c.beginPath();c.moveTo(-12,-7);c.lineTo(0,12);c.lineTo(12,-7);c.stroke();
    c.fillStyle='#b8bc8d';c.beginPath();c.arc(0,-8,14,Math.PI,TAU);c.lineTo(14,-5);c.lineTo(-14,-5);c.closePath();c.fill();c.fillStyle='#748b65';c.fillRect(-3,-21,6,16);c.fillRect(-11,-15,4,10);c.fillRect(7,-15,4,10);c.fillStyle='#354f3e';c.fillRect(-3,9,6,8);c.fillStyle='#cbb68b';c.fillRect(-2,7,4,3);c.restore();return;
  }else if(e.kind==='plane'){
    c.scale(e.visualScale||2.6,e.visualScale||2.6);c.save();c.translate(10*(e.altitude??1),14*(e.altitude??1));c.rotate(e.heading);c.fillStyle='#152e3555';c.fillRect(-18,-3,36,6);c.fillRect(-5,-20,9,40);c.restore();c.rotate(e.heading);c.fillStyle=e.hit?'#f2dfb6':'#b0c1b6';c.fillRect(-20,-3,43,6);c.fillRect(-7,-22,11,44);c.fillRect(-19,-11,5,22);c.fillStyle='#4b6863';c.fillRect(6,-2,7,4);c.fillStyle='#efb471';c.fillRect(-26,-2,7,4);
  }else if(e.kind==='tank'||e.kind==='bike'){
    c.rotate(e.angle-Math.PI/2);
    if(e.kind==='tank'){c.fillStyle='#1b302c';c.fillRect(-19,-24,8,48);c.fillRect(11,-24,8,48);c.fillStyle=e.hit?'#d8c697':'#7e8968';c.fillRect(-13,-22,26,44);c.fillStyle='#a1a781';c.fillRect(-10,-20,20,5);c.fillStyle='#5e7057';c.fillRect(-9,10,18,7);c.rotate(e.headAngle-e.angle);c.fillStyle='#455a48';c.fillRect(-10,-9,20,19);c.fillStyle='#a6ae87';c.fillRect(-7,-8,14,4);c.fillStyle='#263f35';c.fillRect(-3,-35,6,30)}
    else{c.fillStyle='#1e312e';c.fillRect(-3,-16,6,32);c.fillStyle='#b0b99a';c.fillRect(-7,-6,14,3);c.fillStyle='#6f8267';c.fillRect(-4,-10,8,21);c.fillStyle=e.hit?'#e7d6a5':'#3e5750';c.fillRect(-6,-4,12,9);c.fillStyle='#c2ab7e';c.fillRect(-2,-9,5,5);c.fillStyle='#b8795e';c.fillRect(-3,-10,7,3)}
  }else if(e.kind==='gunship'){
    drawHelicopter(e);
  }else{
    const hiding=e.mode==='hide';c.fillStyle='#474c3b66';c.fillRect(-2,3,9,7);c.rotate(e.angle-Math.PI/2);if(e.wounded)c.scale(1.2,.56);else if(hiding)c.scale(.9,.72);
    const step=hiding?0:Math.sin(state.t*(e.kind==='commando'?22:e.mode==='seek'||e.mode==='disperse'||e.mode==='scatter'?19:12)+e.weave)*2;
    c.fillStyle=e.kind==='commando'?'#253f3e':'#3e4b3b';c.fillRect(-3,1+step,2,6);c.fillRect(2,1-step,2,6);
    c.fillStyle=e.hit?'#fff1c8':e.kind==='engineer'?'#b49d6e':e.kind==='commando'?'#304d48':e.kind==='heavy'?'#566c61':e.kind==='grenadier'?'#9c8b58':'#7b8160';c.fillRect(-4,-4,8,7);
    c.fillStyle='#c1ab80';c.fillRect(-2,-8,5,5);c.fillStyle=e.kind==='engineer'?'#dbc28e':e.kind==='commando'?'#c27960':e.kind==='heavy'?'#8a9b86':'#64755c';c.fillRect(-3,-9,6,3);
    c.fillStyle='#263d33';c.fillRect(3,-1,2,10);if(e.kind==='grenadier'){c.fillStyle='#d2b579';c.fillRect(-5,-1,2,3)}if(e.kind==='commando'){c.fillStyle='#a9c5b0';c.fillRect(-4,-3,2,4)}
    if(e.kind==='defender'){c.fillStyle='#52897e';c.fillRect(-4,-4,8,7);c.fillStyle='#d4dfb2';c.fillRect(-3,-9,6,3)}
    if(e.kind==='rocket'){c.fillStyle='#a7b3a5';c.fillRect(-3,-9,6,3)}
    if(e.kind==='shock'){c.fillStyle='#34495a';c.fillRect(-4,-4,8,7);c.fillStyle='#c2cec1';c.fillRect(-3,-9,6,3);c.fillStyle='#bd7555';c.fillRect(-4,-2,2,3)}
  }
  if(e.bloodiness){const r=seeded((e.id||1)*831);for(let i=0;i<Math.ceil(e.bloodiness*7);i++){c.fillStyle=i%2?'#a04a3e':'#623b35';c.fillRect(Math.floor(r()*7)-3,Math.floor(r()*11)-5,1+Math.floor(r()*2),2)}}
  if(e.wading){c.fillStyle='#3c737b';c.globalAlpha=.9;c.fillRect(-7,3,14,7);c.globalAlpha=1}
  c.restore();
  if(!['tank','bike','gunship','plane'].includes(e.kind)){
    c.save();c.translate(e.x,e.y);c.rotate(e.aimAngle??e.angle);c.fillStyle='#283e32';c.fillRect(4,-1,9,2);
    if(e.muzzleFlash>0){c.fillStyle='#f8b96d';c.fillRect(11,-3,8,6);c.fillStyle='#fff0ba';c.fillRect(13,-1,9,2)}c.restore();
    if(e.buildSite){c.strokeStyle='#d5c493';c.lineWidth=2;c.beginPath();c.moveTo(e.x-5,e.y);c.lineTo(e.x-10+Math.sin(state.t*13)*4,e.y+11);c.stroke()}
    if(e.kind==='rocket'){c.save();c.translate(e.x,e.y);c.rotate(e.aimAngle??e.angle);c.fillStyle='#486051';c.fillRect(-5,-7,22,5);c.fillStyle='#b8c2a0';c.fillRect(13,-8,6,7);c.restore();if(e.rocketAim>0){c.strokeStyle='#f0bd83';c.lineWidth=1;c.beginPath();c.arc(e.x,e.y,13,-Math.PI/2,-Math.PI/2+TAU*e.rocketAim/1.8);c.stroke()}}
    if(e.kind==='flamer'){c.fillStyle='#763f32';c.fillRect(e.x-7,e.y-2,5,10);c.fillStyle='#c38658';c.fillRect(e.x-7,e.y-2,5,2)}
  }
}
function drawBody(body){
  const c=ctx;if(body.severed){c.save();c.translate(body.severed.x,body.severed.y);c.rotate(body.severed.angle);c.fillStyle='#694036';c.fillRect(-3,-4,6,9);c.fillStyle='#4c5a44';c.fillRect(-2,-3,4,7);c.fillStyle='#aa5444';c.fillRect(-2,-4,4,2);c.restore()}
  c.save();c.translate(body.x,body.y);const writhing=body.writheLeft>0;c.rotate(body.angle-Math.PI/2+(writhing?Math.sin(state.t*13+body.phase)*.12:0));
  const alive=body.crawlLeft>0,step=writhing?Math.sin(state.t*17+body.phase)*2.5:alive?Math.sin(state.t*8+body.phase)*2:0;
  c.fillStyle='#394c3b55';c.fillRect(-5,-5,11,14);c.fillStyle=body.kind==='commando'?'#334c45':body.kind==='grenadier'?'#7c7350':'#666e50';c.fillRect(-3,-4,7,8);
  c.fillStyle='#354a3c';const limbs=[[-5,3+step,3,6],[3,3-step,3,6],[-6,-5-step,3,5],[5,-5+step,3,5]];for(let i=0;i<4;i++)if(body.missingLimb!==i)c.fillRect(...limbs[i]);else{c.fillStyle='#a44e40';c.fillRect(limbs[i][0],i<2?3:-3,3,3);c.fillStyle='#354a3c'}
  const r=seeded(body.bloodSeed||17);for(let i=0;i<5;i++){c.fillStyle=i%2?'#984a3f':'#633a31';c.fillRect(r()*7-3,r()*7-4,2,2)}
  c.fillStyle='#a89d76';c.fillRect(-1,-8,4,4);c.fillStyle=body.kind==='commando'?'#a16a55':'#5c6e54';c.fillRect(-2,-9,6,3);c.restore();
}
function draw(){
  const s=state,c=ctx,b=s.bounds;
  c.fillStyle='#244e59';c.fillRect(0,0,W,H);c.save();
  c.translate(W/2,H);c.scale(s.zoom,s.zoom);c.translate(-W/2,-H);
  if(s.shake>0)c.translate(Math.round(rand(-s.shake,s.shake)),Math.round(rand(-s.shake,s.shake)));
  c.drawImage(terrain,b.left,b.top);c.drawImage(scars,b.left,b.top);
  drawOcean();
  drawSurf();
  drawBlood();
  drawWakes();
  for(const boat of s.boats)if(boat.sunk)drawBoat(boat);for(const boat of s.boats)if(!boat.sunk)drawBoat(boat);for(const wreck of s.wrecks)drawWreck(wreck);for(const body of s.bodies)drawBody(body);for(const work of s.fieldworks)drawFieldwork(work);
  for(const boat of s.boats)if(boat.sunk&&boat.water){const p=craftProfile(boat);c.globalAlpha=1-(boat.roundsOld||0)/3;c.strokeStyle='#95bbb06b';c.lineWidth=1;c.beginPath();c.ellipse(boat.x,boat.y,p.halfWidth+7+Math.sin(s.t)*2,p.halfLength+7,boat.angle,0,TAU);c.stroke();c.globalAlpha=1}
  for(const r of s.ripples){c.globalAlpha=r.life*.35;c.strokeStyle='#c3e3dc';c.lineWidth=2;c.beginPath();c.ellipse(r.x,r.y,r.r,r.r*.53,0,0,TAU);c.stroke();c.globalAlpha=1}
  if(canBuild()){c.strokeStyle='#c6d3a52a';c.setLineDash([5,8]);c.beginPath();for(let x=b.left;x<=b.right;x+=8){if(x===b.left)c.moveTo(x,beachheadY(x));else c.lineTo(x,beachheadY(x))}c.stroke();c.setLineDash([]);c.fillStyle='#ebedd093';c.font='9px monospace';c.fillText('EMPLACEMENT ZONE',b.right-133,beachheadY(b.right-133)+13)}
  const sel=s.selected,placing=canBuild()&&mouse.inside&&types[s.tool]?.ammo;
  for(const d of placementCoverage())if(d!==sel)weaponCoverage(d,d.constructing?.035:.065);
  if(sel&&types[sel.type].ammo&&(!placing||sel.type===s.tool))weaponCoverage(sel,.105);
  for(const e of s.enemies)drawEnemy(e);
  for(const defender of s.defenders)drawEnemy({...defender,weave:defender.id,mode:Math.hypot(defender.stationX-defender.x,defender.stationY-defender.y)>4?'disperse':'hide'});
  if(s.phase==='combat')for(const d of s.structures)if(d.type==='sniper')drawSniperAim(d);
  for(const d of s.structures)drawStructure(d);
  for(const worker of s.builders)drawBuilder(worker);
  for(const worker of s.supportCrews)if(!worker.gone)drawBuilder(worker);
  if(sel){c.strokeStyle='#e0eab9';c.strokeRect(sel.x-27,sel.y-26,54,55)}
  for(const q of s.shots){c.strokeStyle=q.enemy?'#ffb96f':tracerColor(q.rank,q.sniper);c.lineWidth=q.enemy?1.5/s.zoom:q.rank>=5?3/s.zoom:q.aa?2:1;c.globalAlpha=clamp(q.life*15,0,1);c.beginPath();if(q.enemy&&q.maxLife){const f=clamp(1-q.life/q.maxLife,0,1),start=Math.max(0,f-.24),dx=q.tx-q.x,dy=q.ty-q.y;c.moveTo(q.x+dx*start,q.y+dy*start);c.lineTo(q.x+dx*f,q.y+dy*f)}else{c.moveTo(q.x,q.y);c.lineTo(q.tx,q.ty)}c.stroke();if(!q.enemy&&q.rank>=5){c.strokeStyle='#edfff1';c.lineWidth=1/s.zoom;c.stroke()}c.globalAlpha=1}
  for(const q of s.shells){const h=q.rocket?0:Math.sin(q.t/q.duration*Math.PI)*65;c.fillStyle='#101e1770';c.fillRect(q.x-3,q.y-2,6,4);c.fillStyle=q.owner==='enemy'?'#f2b679':tracerColor(q.rank);c.fillRect(q.x-2,q.y-h-2,q.rank>=5?6:4,q.rank>=5?6:4)}
  for(const p of s.particles){c.globalAlpha=clamp(p.life/(p.kind==='smoke'?1.5:.3),0,1);c.fillStyle=p.kind==='blood'?'#934b42':p.kind==='gloop'?'#663c35':p.kind==='water'?'#c1e1dc':p.kind==='foam'?'#edf4dd':p.kind==='supply'?'#95d4d5':p.kind==='smoke'?'#48564e':p.kind==='fire'?(p.life>.25?'#ffc475':'#ce794c'):p.kind==='spark'?'#fff2b0':'#b4a47b';const size=p.kind==='fire'?p.size*clamp(p.life*3,0,1):p.size;c.fillRect(p.x|0,p.y|0,Math.max(1,size|0),Math.max(1,size|0))}c.globalAlpha=1;
  if(mouse.inside&&s.tool!=='select'&&!s.paused){const type=s.tool,t=types[type];if(t){const x=Math.round(mouse.x/4)*4,y=Math.round(mouse.y/4)*4,invalid=!!placementError(type,x,y),preview={x,y,type,angle:s.angle,headAngle:s.angle,flash:0};if(t.ammo)weaponCoverage(preview,.075,invalid);if(emergencyTool(type)){const plan=emergencyPlan(type,x,y);c.save();c.strokeStyle=invalid?'#ff655e':'#d8e6a3';c.fillStyle=invalid?'#ff655e14':'#d8e6a314';c.beginPath();c.arc(x,y,plan.radius,0,TAU);c.fill();c.stroke();c.restore();for(const p of plan.points)drawStructure({...preview,...p,fieldRadius:type==='mine'?plan.radius:undefined,charges:15},true)}else drawStructure(preview,true);canvas.style.cursor=invalid?'not-allowed':'crosshair';if(invalid){c.strokeStyle='#ff655e';c.lineWidth=2/state.zoom;c.strokeRect(x-25,y-24,50,48);c.beginPath();c.moveTo(x-12,y-12);c.lineTo(x+12,y+12);c.moveTo(x+12,y-12);c.lineTo(x-12,y+12);c.stroke()}}}else canvas.style.cursor='crosshair';
  drawLighting();
  c.restore();
  if(s.flash>0){c.fillStyle='#f8e6ac';c.globalAlpha=s.flash*.5;c.fillRect(0,0,W,H);c.globalAlpha=1}
  if(s.phase==='combat'){
    const guns=s.structures.filter(d=>d.maxAmmo&&!d.constructing),empty=guns.filter(d=>!d.ammo).length,hot=guns.filter(d=>d.overheated).length;
    if(empty||hot){c.fillStyle='#10231fe0';c.fillRect(W-202,15,187,27);c.font='10px monospace';c.fillStyle='#f4b888';c.fillText([empty?empty+' EMPTY':'',hot?hot+' HOT':''].filter(Boolean).join('   '),W-190,33)}
  }
  if(s.paused){c.fillStyle='#11231caa';c.fillRect(0,0,W,H);c.fillStyle='#e0e9bc';c.textAlign='center';c.font='24px monospace';c.fillText('PAUSED',W/2,H/2);c.font='11px monospace';c.fillText('SPACE TO RESUME',W/2,H/2+29);c.textAlign='left'}
}
let uiClock=0;
function frame(ts){const realDt=Math.min(.25,(ts-(last||ts))/1000),dt=Math.min(.05,realDt);last=ts;if(!state.paused&&!state.techOpen){advanceSupplyHold(realDt);let remaining=dt*state.speed;while(remaining>0){const step=Math.min(remaining,1/60);update(step);remaining-=step}uiClock+=dt;if(uiClock>.2){ui();uiClock=0}}draw();requestAnimationFrame(frame)}
setupResearchUI();init();requestAnimationFrame(frame);
window.Beachhead={get state(){return state},startWave,reset:init,step(seconds){for(let t=0;t<seconds;t+=1/60)update(1/60);ui()},place,types,wavePlan,resupply,boatManifest,expandWorld,worldPoint};
