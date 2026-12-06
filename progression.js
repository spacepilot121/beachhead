'use strict';
const PROFILE_KEY='beachhead.research.v1';
const RESEARCH_BRANCHES=[
  {id:'logistics',name:'Logistics',colour:'#bfcf91'},
  {id:'mg',name:'Pillboxes',colour:'#8bbca9'},
  {id:'arty',name:'Artillery',colour:'#cea47c'},
  {id:'aa',name:'Air defence',colour:'#87b8cd'},
  {id:'sniper',name:'Snipers',colour:'#b7a3cc'},
  {id:'engineering',name:'Engineering',colour:'#c4ba8a'},
  {id:'infantry',name:'Infantry',colour:'#86baa8'},
  {id:'operations',name:'Operations',colour:'#d1a291'}
];
const RESEARCH=[];
function researchNode(branch,id,name,description,cost,max=5,requires=null,bestWave=0){
  const previous=RESEARCH.filter(n=>n.branch===branch).at(-1);
  RESEARCH.push({branch,id,name,description,cost,max,requires:requires||(previous?[{id:previous.id,rank:1}]:[]),bestWave});
}
researchNode('logistics','starting_supplies','Supply caches','Start each run with 100 extra supplies per rank.',3);
researchNode('logistics','global_discount','Bulk contracts','All defences cost 2% less per rank.',5);
researchNode('logistics','build_speed','Construction drills','Construction work takes 8% less time per rank.',5);
researchNode('logistics','wave_supplies','Supply convoys','Receive 15 extra supplies after each surge per rank.',6);
researchNode('logistics','crew_speed','Fast runners','Construction and ammunition crews run 10% faster per rank.',7);
researchNode('logistics','research_yield','Battlefield lessons','Earn 10% more research points per rank.',8);
researchNode('logistics','global_auto','Supply network','Each empty magazine has an extra 3% chance per rank to call a resupply crew automatically.',10);
researchNode('logistics','veteran_corps','Veteran corps','All new guns begin with one additional star.',24,1);
for(const [branch,label] of [['mg','Pillbox'],['arty','Artillery'],['aa','Flak'],['sniper','Sniper']]){
  researchNode(branch,branch+'_damage',label+' training','Permanent 8% damage increase per rank.',4,5,[]);
  researchNode(branch,branch+'_cost','Standardised parts',label+' positions cost 5% less per rank.',4);
  researchNode(branch,branch+'_ammo','Deep magazines','Carry 10% more ammunition per rank.',5);
  researchNode(branch,branch+'_stars','Veteran gunners','New '+label.toLowerCase()+' positions start one star higher per rank, up to five stars. Normal combat promotions continue.',6);
  researchNode(branch,branch+'_cooling','Cooling systems','Dissipate heat 12% faster per rank.',7);
  researchNode(branch,branch+'_auto','Reserve magazines','Each empty magazine has an 8% chance per rank to automatically dispatch ammunition runners. Each magazine gets one roll.',8);
  researchNode(branch,branch+'_armour','Reinforced positions','Positions have 10% more health per rank.',9);
  researchNode(branch,branch+'_reload','Loading drills','Crew loading work takes 8% less time per rank.',10);
}
researchNode('engineering','wall_cost','Wall reserves','Receive one additional emergency wall drop per wave per rank.',3,5,[]);
researchNode('engineering','wall_hp','Reinforced walls','Walls have 15% more health per rank.',4);
researchNode('engineering','mine_damage','Shaped charges','Mines deal 12% more damage per rank.',5);
researchNode('engineering','mine_charges','Dense minefields','Each enlarged minefield has five extra charges per rank.',6,3);
researchNode('engineering','trap_hp','Forged steel','Tank traps have 20% more health per rank.',6);
researchNode('engineering','field_repair','Repair parties','Between surges, structures repair an extra 3% of maximum health per rank.',8);
researchNode('engineering','line_health','Defence in depth','The defensive line has 10 extra health per rank.',9);
researchNode('engineering','line_repair','Rallying point','Restore 2 line health after each surge per rank.',10);
researchNode('infantry','tent_cost','Camp supplies','Troop tents cost 5% less per rank.',3,5,[]);
researchNode('infantry','troop_hp','Body armour','Friendly soldiers have 10% more health per rank.',4);
researchNode('infantry','troop_damage','Rifle training','Friendly soldiers deal 10% more damage per rank.',5);
researchNode('infantry','troop_range','Marksman drills','Friendly rifle range increases by 10 per rank.',6);
researchNode('infantry','troop_speed','Rapid deployment','Friendly soldiers run 10% faster per rank.',6);
researchNode('infantry','troop_capacity','Expanded squads','Each tent supports one extra living soldier per rank.',8,4);
researchNode('infantry','troop_fire','Fire discipline','Friendly soldiers fire 7% faster per rank.',9);
researchNode('infantry','tent_hp','Fortified camps','Troop tents have 15% more health per rank.',10);
researchNode('operations','start_3','Forward deployment','Unlock starting a run at intensity 3. Reach intensity 3 first.',6,1,[],3);
researchNode('operations','start_5','Veteran deployment','Unlock starting at intensity 5. Reach intensity 5 first.',10,1,null,5);
researchNode('operations','moor','Moorland operation','Unlock the moor and cliffs as a separate optional operation, with 25% more research rewards.',14,1,[{id:'start_5',rank:1},{id:'wall_hp',rank:1}],5);
researchNode('operations','start_8','Armoured assault','Unlock starting at intensity 8. Reach intensity 8 first.',16,1,[{id:'start_5',rank:1}],8);
researchNode('operations','start_9','Naval assault','Unlock starting at intensity 9. Reach intensity 9 first.',20,1,null,9);
researchNode('operations','base','Base operation','Unlock the military base as a separate optional operation, with 50% more research rewards.',24,1,[{id:'moor',rank:1},{id:'start_9',rank:1}],9);
researchNode('operations','start_13','Carrier assault','Unlock starting at intensity 13. Reach intensity 13 first.',32,1,[{id:'start_9',rank:1}],13);
researchNode('operations','operation_supplies','Forward stockpiles','Start each run with another 150 supplies per rank.',12,5,[{id:'start_8',rank:1}]);
// Forks offer different routes through each discipline without removing saved purchases.
function researchRequires(id,...parents){RESEARCH.find(n=>n.id===id).requires=parents.map(p=>typeof p==='string'?{id:p,rank:1}:p)}
for(const branch of ['mg','arty','aa','sniper']){
  researchRequires(branch+'_ammo',branch+'_damage');researchRequires(branch+'_stars',branch+'_ammo');researchRequires(branch+'_cooling',branch+'_damage');researchRequires(branch+'_auto',branch+'_ammo',branch+'_cost');researchRequires(branch+'_armour',branch+'_cost');researchRequires(branch+'_reload',branch+'_auto',branch+'_cooling');
}
researchRequires('build_speed','starting_supplies');researchRequires('wave_supplies','starting_supplies');researchRequires('crew_speed','build_speed');researchRequires('research_yield','wave_supplies');researchRequires('global_auto','crew_speed','global_discount');researchRequires('veteran_corps','research_yield','global_auto');
researchRequires('mine_damage');researchRequires('mine_charges','mine_damage');researchRequires('trap_hp','wall_hp');researchRequires('field_repair','wall_hp');researchRequires('line_health','trap_hp');researchRequires('line_repair','line_health','field_repair');
researchRequires('troop_damage','tent_cost');researchRequires('troop_range','troop_damage');researchRequires('troop_speed','troop_hp');researchRequires('troop_capacity','troop_speed');researchRequires('troop_fire','troop_range');researchRequires('tent_hp','troop_capacity');
researchNode('logistics','emergency_reserves','Emergency reserves','Once per run, dropping below 25% line health grants 200 supplies and dispatches crews to every gun needing ammunition.',24,1,[{id:'global_auto',rank:1},{id:'wave_supplies',rank:2}]);
researchNode('mg','crossfire','Interlocking fire','Pillboxes deal 20% more damage when another operational pillbox also covers their target.',24,1,[{id:'mg_stars',rank:2},{id:'mg_auto',rank:1}]);
researchNode('arty','cluster_shells','Cluster shells','Artillery blast radius grows by 35%, making each shell cover more of the sea.',26,1,[{id:'arty_stars',rank:1},{id:'arty_ammo',rank:2}]);
researchNode('aa','proximity_fuses','Proximity fuses','Flak hits also deal 30% damage to other airborne targets within 65 units.',26,1,[{id:'aa_damage',rank:2},{id:'aa_auto',rank:1}]);
researchNode('sniper','priority_intel','Priority intelligence','Snipers acquire rocket troops, flamethrowers and enemy engineers twice as quickly.',24,1,[{id:'sniper_stars',rank:1},{id:'sniper_cooling',rank:1}]);
researchNode('engineering','blast_shelters','Blast shelters','Finished walls protect nearby guns and friendly soldiers, reducing enemy explosive damage by 25% within 100 units.',24,1,[{id:'wall_hp',rank:2},{id:'field_repair',rank:1}]);
researchNode('infantry','rapid_replacements','Rapid replacements','Tents below half squad strength send replacements every 2 seconds until the squad recovers.',24,1,[{id:'troop_capacity',rank:1},{id:'troop_hp',rank:2}]);
researchNode('operations','field_intelligence','Breakthrough intelligence','Beating your previous best intensity grants 20% extra research points for that run.',28,1,[{id:'start_9',rank:1},{id:'research_yield',rank:2}]);
researchNode('engineering','mine_stock','Mine reserves','Receive one additional emergency minefield drop per wave per rank.',5,3,[{id:'mine_damage',rank:1}]);
researchNode('engineering','trap_stock','Obstacle reserves','Receive one additional emergency tank trap drop per wave per rank.',5,3,[{id:'trap_hp',rank:1}]);
researchNode('engineering','wall_size','Defensive frontage','Add one straight wall section to every emergency wall drop per rank.',6,3,[{id:'wall_hp',rank:1}]);
researchNode('engineering','mine_size','Wide minefields','Increase each emergency minefield radius by 12 world units per rank.',6,3,[{id:'mine_charges',rank:1}]);
researchNode('engineering','trap_size','Obstacle belts','Add one tank trap group to every emergency trap drop per rank.',6,3,[{id:'trap_hp',rank:1}]);
for(const node of RESEARCH)node.doctrine=['emergency_reserves','crossfire','cluster_shells','proximity_fuses','priority_intel','blast_shelters','rapid_replacements','field_intelligence'].includes(node.id);
const researchById=new Map(RESEARCH.map(n=>[n.id,n]));
function freshProfile(){return {version:1,points:0,totalEarned:0,runs:0,totalKills:0,bestWave:1,ranks:{},mission:0,startWave:1}}
function cleanProfile(raw){
  if(!raw||typeof raw!=='object'||raw.version!==1)throw Error('Unsupported save');
  const clean=freshProfile();
  for(const key of ['points','totalEarned','runs','totalKills','bestWave'])clean[key]=Number.isFinite(raw[key])?clampProfile(raw[key],key==='bestWave'?1:0,1e9):clean[key];
  for(const node of RESEARCH)clean.ranks[node.id]=clampProfile(Number(raw.ranks?.[node.id])||0,0,node.max);
  clean.mission=raw.mission===1&&clean.ranks.moor?1:raw.mission===2&&clean.ranks.base?2:0;
  const wave=Number(raw.startWave);clean.startWave=[3,5,8,9,13].includes(wave)&&clean.ranks['start_'+wave]?wave:1;
  return clean;
}
function clampProfile(value,min,max){return Math.max(min,Math.min(max,Math.floor(value)))}
let profile=freshProfile(),storageWarning='',selectedResearch='starting_supplies',researchFilter='all',researchZoom=.75;
try{const saved=window.localStorage?.getItem(PROFILE_KEY);if(saved)profile=cleanProfile(JSON.parse(saved))}catch{storageWarning='Progress could not be loaded. Export a backup before closing.'}
function saveProfile(){try{if(!window.localStorage)throw Error('Storage unavailable');window.localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));storageWarning='';return true}catch{storageWarning='Browser saving is unavailable. Export progress to keep it.';return false}}
function researchRank(id,ranks=state?.tech||profile.ranks){return ranks[id]||0}
function researchPrice(node){return Math.ceil(node.cost*Math.pow(1+(profile.ranks[node.id]||0),1.55))}
function researchAllowed(){return state.phase==='over'||state.phase==='build'&&state.structures.length===0}
function researchBlock(node){
  if((profile.ranks[node.id]||0)>=node.max)return 'Fully researched';
  if(profile.bestWave<node.bestWave)return 'Reach intensity '+node.bestWave;
  const missing=node.requires.filter(r=>(profile.ranks[r.id]||0)<r.rank);
  return missing.length?'Requires '+missing.map(r=>researchById.get(r.id).name+(r.rank>1?' '+r.rank:'')).join(', '):'';
}
function buyResearch(id){
  const node=researchById.get(id);if(!node||!researchAllowed()||researchBlock(node)||profile.points<researchPrice(node))return false;
  profile.points-=researchPrice(node);profile.ranks[id]=(profile.ranks[id]||0)+1;saveProfile();renderResearch();return true;
}
function buildPrice(type){if(['mine','wall','trap'].includes(type))return 0;const base=types[type]?.cost||0,discount=researchRank('global_discount')*.02+researchRank(type==='wall'?'wall_cost':type==='tent'?'tent_cost':type+'_cost')*.05;return Math.max(1,Math.round(base*(1-Math.min(.6,discount))))}
function loadingTime(d){return types[d.type].reload*(1-researchRank(d.type+'_reload')*.08)}
function troopLimit(){return 6+researchRank('troop_capacity')}
function sniperLockTime(target){return types.sniper.acquireTime*(researchRank('priority_intel')&&['rocket','flamer','engineer'].includes(target?.kind) ? .5 : 1)}
function blastProtection(target){return researchRank('blast_shelters')&&state.structures.some(d=>d!==target&&d.type==='wall'&&!d.constructing&&d.hp>0&&Math.hypot(d.x-target.x,d.y-target.y)<100) ? .75 : 1}
function emergencyReserves(){
  if(state.phase!=='combat'||state.hp<=0||state.hp>(state.maxLineHp||100)*.25||state.emergencyUsed||!researchRank('emergency_reserves'))return;
  state.emergencyUsed=true;state.money+=200;for(const d of state.structures)if(d.hp>0&&!d.constructing&&d.maxAmmo&&d.ammo<d.maxAmmo)dispatchSupply(d);message('Emergency reserves deployed');
}
function applyResearch(d){
  const type=d.type,t=types[type];d.buildTime*=1-researchRank('build_speed')*.08;
  let health=1+researchRank(type+'_armour')*.1;if(type==='wall')health+=researchRank('wall_hp')*.15;if(type==='trap')health+=researchRank('trap_hp')*.2;if(type==='tent')health+=researchRank('tent_hp')*.15;
  d.hp=d.maxHp=Math.round(d.maxHp*health);
  if(type==='mine')d.charges+=researchRank('mine_charges');
  if(t.ammo){d.damage*=1+researchRank(type+'_damage')*.08;d.maxAmmo=Math.round(d.maxAmmo*(1+researchRank(type+'_ammo')*.1));d.stars=Math.min(5,researchRank(type+'_stars')+researchRank('veteran_corps'));d.startingStars=d.stars;d.combatKills=0;
    for(let i=0;i<d.stars;i++){d.damage*=1.1;d.rate*=.94;d.range+=10;d.maxHp+=Math.max(1,Math.round(d.maxHp*.08));d.maxAmmo+=Math.max(1,Math.round(d.maxAmmo*.08))}d.hp=d.maxHp;
  }
}
function automaticReload(d){
  if(d.ammo!==0||d.reloadLeft>0||d.constructing||d.hp<=0||d.autoRollSpent)return;
  d.autoRollSpent=true;const chance=researchRank(d.type+'_auto')*.08+researchRank('global_auto')*.03;
  if(chance>0&&Math.random()<chance)dispatchSupply(d);
}
function finishRun(){
  if(state.rewardClaimed)return;state.rewardClaimed=true;state.hp=0;state.phase='over';state.supplyHold=null;
  const base=3+Math.floor(state.kills/8)+Math.max(0,state.wave-state.startWave)*3+Math.floor(state.elapsed/90);
  state.runPoints=Math.max(3,Math.floor(base*(1+state.frontIndex*.25)*(1+researchRank('research_yield')*.1)*(researchRank('field_intelligence')&&state.wave>profile.bestWave?1.2:1)));
  profile.points+=state.runPoints;profile.totalEarned+=state.runPoints;profile.runs++;profile.totalKills+=state.kills;profile.bestWave=Math.max(profile.bestWave,state.wave);saveProfile();ui();openResearch();
}
function openResearch(){cancelSupplyHold();state.techOpen=true;document.getElementById('techScreen').classList.remove('hidden');renderResearch();focusResearch(selectedResearch);document.getElementById('techClose').focus?.()}
function closeResearch(){state.techOpen=false;document.getElementById('techScreen').classList.add('hidden');if(state.phase==='build'&&state.structures.length===0)init()}
const RESEARCH_MAP_SIZE=3200;
function researchMapLayout(){
  const positions=new Map(),centre=RESEARCH_MAP_SIZE/2;
  RESEARCH_BRANCHES.forEach((branch,branchIndex)=>{
    const nodes=RESEARCH.filter(n=>n.branch===branch.id),angle=-Math.PI/2+branchIndex*TAU/8,axis={x:Math.cos(angle),y:Math.sin(angle)},levels=new Map();
    function depth(node,visiting=new Set()){
      if(levels.has(node.id))return levels.get(node.id);if(visiting.has(node.id))throw Error('Research dependency cycle');visiting.add(node.id);
      const parents=node.requires.map(r=>researchById.get(r.id)).filter(n=>n.branch===branch.id),value=parents.length?1+Math.max(...parents.map(n=>depth(n,new Set(visiting)))):0;levels.set(node.id,value);return value;
    }
    for(const node of nodes)depth(node);
    for(const level of new Set(levels.values())){const group=nodes.filter(n=>levels.get(n.id)===level);group.forEach((node,i)=>{const radius=450+level*195,lane=(i-(group.length-1)/2)*195;positions.set(node.id,{x:centre+axis.x*radius-axis.y*lane,y:centre+axis.y*radius+axis.x*lane,axis,level,branch:branch.id})})}
  });return positions;
}
function researchIcon(node){if(node.id==='wall_cost'||node.id.endsWith('_stock'))return 'DROP';if(node.doctrine)return '\u2726';if(node.id.includes('stars')||node.id==='veteran_corps')return '\u2605';if(node.id.includes('cost')||node.id.includes('discount'))return '$';if(node.id.includes('auto'))return 'AUTO';if(node.id.includes('damage'))return 'DMG';if(node.id.includes('ammo'))return 'MAG';if(node.id.includes('cooling'))return 'COOL';if(node.id.includes('reload'))return 'LOAD';if(node.id.includes('hp')||node.id.includes('health')||node.id.includes('armour'))return 'HP';if(node.id.startsWith('start_'))return node.id.slice(6);if(node.id==='moor')return 'II';if(node.id==='base')return 'III';return {starting_supplies:'BOX',build_speed:'BUILD',wave_supplies:'DROP',crew_speed:'RUN',research_yield:'RP',mine_charges:'MINE',field_repair:'FIX',line_repair:'HEAL',troop_range:'AIM',troop_speed:'RUN',troop_capacity:'TEAM',troop_fire:'FIRE',operation_supplies:'BOX'}[node.id]||'+'}
function researchPreview(node,rank){
  if(node.id==='wall_cost'||node.id.endsWith('_stock'))return (1+rank)+' drops per wave';
  if(node.max===1)return rank?'Unlocked':'Not researched';
  if(node.id.includes('_stars'))return rank+' starting stars';
  if(node.id.includes('_cost'))return rank*5+'% cheaper';
  if(node.id==='global_discount')return rank*2+'% cheaper';
  if(node.id.includes('_auto'))return rank*(node.id==='global_auto'?3:8)+'% auto reload';
  if(node.id==='starting_supplies'||node.id==='operation_supplies')return '+'+rank*(node.id==='starting_supplies'?100:150)+' supplies';
  if(node.id==='troop_capacity')return (6+rank)+' soldiers per tent';
  if(node.id==='mine_charges')return (15+rank*5)+' charges';
  if(node.id==='mine_size')return (80+rank*12)+' field radius';
  if(node.id==='wall_size'||node.id==='trap_size')return (5+rank)+' sections per drop';
  if(node.id.endsWith('_damage'))return '+'+rank*(node.id==='mine_damage'?12:node.id==='troop_damage'?10:8)+'% damage';
  if(node.id.endsWith('_cooling'))return '+'+rank*12+'% cooling';
  if(node.id.endsWith('_ammo'))return '+'+rank*10+'% ammunition';
  if(node.id.endsWith('_reload')||node.id==='build_speed')return rank*8+'% faster work';
  if(node.id==='research_yield')return '+'+rank*10+'% RP';
  if(node.id==='wave_supplies')return '+'+rank*15+' supplies / surge';
  if(node.id==='crew_speed'||node.id==='troop_speed')return '+'+rank*10+'% speed';
  if(node.id==='troop_range')return (230+rank*10)+' rifle range';
  if(node.id==='troop_fire')return '+'+rank*7+'% firing speed';
  if(node.id==='line_health')return (100+rank*10)+' line health';
  if(node.id==='line_repair')return '+'+rank*2+' line repair';
  if(node.id==='field_repair')return (12+rank*3)+'% health / surge';
  if(node.id.endsWith('_armour')||node.id.endsWith('_hp'))return '+'+rank*(node.id==='wall_hp'||node.id==='tent_hp'?15:node.id==='trap_hp'?20:10)+'% health';
  return 'Rank '+rank+' benefit';
}
function renderResearchMap(){
  const container=document.getElementById('researchBranches'),positions=researchMapLayout(),allowed=researchAllowed(),selected=researchById.get(selectedResearch),related=new Set([selected.id,...selected.requires.map(r=>r.id),...RESEARCH.filter(n=>n.requires.some(r=>r.id===selected.id)).map(n=>n.id)]),centre=RESEARCH_MAP_SIZE/2;
  const edges=[];
  for(const node of RESEARCH){const to=positions.get(node.id);if(!node.requires.length){edges.push('<path class="research-trunk" d="M '+centre+' '+centre+' L '+to.x+' '+to.y+'"/>')}
    for(const requirement of node.requires){const from=positions.get(requirement.id),met=(profile.ranks[requirement.id]||0)>=requirement.rank,highlight=selected.id===node.id||selected.id===requirement.id;edges.push('<path class="research-link '+(met?'powered ':'')+(highlight?'highlight':'')+'" d="M '+from.x+' '+from.y+' C '+(from.x+from.axis.x*95)+' '+(from.y+from.axis.y*95)+' '+(to.x-to.axis.x*95)+' '+(to.y-to.axis.y*95)+' '+to.x+' '+to.y+'"/>')}
  }
  const labels=RESEARCH_BRANCHES.map((branch,i)=>{const angle=-Math.PI/2+i*TAU/8;return '<div class="research-sector" style="left:'+(centre+Math.cos(angle)*285)+'px;top:'+(centre+Math.sin(angle)*285)+'px;color:'+branch.colour+';font-size:'+Math.max(24,14/researchZoom)+'px">'+branch.name+'</div>'}).join('');
  const nodes=RESEARCH.map(node=>{const p=positions.get(node.id),branch=RESEARCH_BRANCHES.find(b=>b.id===node.branch),rank=profile.ranks[node.id]||0,blocked=researchBlock(node),complete=rank===node.max,available=!blocked&&allowed&&profile.points>=researchPrice(node),dim=researchFilter!=='all'&&researchFilter!==node.branch&&!related.has(node.id),key=node.doctrine||node.max===1||node.id.includes('_stars')||node.id.includes('_auto');
    return '<button class="research-node '+(node.id===selectedResearch?'chosen ':'')+(complete?'complete ':blocked?'locked ':available?'affordable ':'')+(key?'milestone ':'')+(node.doctrine?'doctrine ':'')+(dim?'dimmed':'')+'" data-research="'+node.id+'" title="'+node.name+' / '+(complete?'Complete':blocked||researchPrice(node)+' RP')+'" style="left:'+p.x+'px;top:'+p.y+'px;--branch:'+branch.colour+'"><svg class="node-ring" viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="49"/><circle class="rank-ring" cx="55" cy="55" r="49" stroke-dasharray="'+(rank/node.max*308)+' 308"/></svg><span class="node-icon">'+researchIcon(node)+'</span><span class="node-rank">'+rank+'/'+node.max+'</span><strong class="node-label">'+node.name+'</strong><small class="node-price">'+(complete?'COMPLETE':node.doctrine?'DOCTRINE / '+researchPrice(node)+' RP':researchPrice(node)+' RP')+'</small></button>';
  }).join('');
  const left=container.scrollLeft||0,top=container.scrollTop||0;container.innerHTML='<div class="research-stage" style="width:'+RESEARCH_MAP_SIZE*researchZoom+'px;height:'+RESEARCH_MAP_SIZE*researchZoom+'px"><div class="research-map '+(researchZoom<.45?'overview':'')+'" style="transform:scale('+researchZoom+')"><svg class="research-wires" viewBox="0 0 3200 3200" aria-hidden="true">'+edges.join('')+'</svg><div class="command-core"><span>COMMAND</span><strong>'+profile.points+'</strong><span>RESEARCH POINTS</span></div>'+labels+nodes+'</div></div>';container.scrollLeft=left;container.scrollTop=top;
  document.getElementById('researchZoomLabel').textContent=Math.round(researchZoom*100)+'%';
}
function focusResearch(id){const p=researchMapLayout().get(id),view=document.getElementById('researchBranches');if(!p)return;view.scrollLeft=Math.max(0,p.x*researchZoom-(view.clientWidth||800)/2);view.scrollTop=Math.max(0,p.y*researchZoom-(view.clientHeight||650)/2)}
function zoomResearch(value){const view=document.getElementById('researchBranches'),width=view.clientWidth||800,height=view.clientHeight||650,x=((view.scrollLeft||0)+width/2)/researchZoom,y=((view.scrollTop||0)+height/2)/researchZoom;researchZoom=Math.max(.18,Math.min(1.35,value));renderResearchMap();view.scrollLeft=Math.max(0,x*researchZoom-width/2);view.scrollTop=Math.max(0,y*researchZoom-height/2)}
function renderResearch(){
  const el=id=>document.getElementById(id),allowed=researchAllowed();
  el('researchPoints').textContent=profile.points+' RP';el('researchSummary').textContent=state.phase==='over'?'Run ended at intensity '+state.wave+' / '+state.kills+' kills / +'+state.runPoints+' RP':'Permanent research / best intensity '+profile.bestWave+' / '+profile.runs+' runs';
  el('researchWarning').textContent=storageWarning;el('researchMode').textContent=allowed?'Upgrades apply to your next deployment.':'Research can be purchased between runs.';
  el('techClose').textContent=state.phase==='over'?'VIEW BATTLEFIELD':'BACK';
  renderResearchMap();
  const node=researchById.get(selectedResearch),rank=profile.ranks[node.id]||0,blocked=researchBlock(node);
  el('researchName').textContent=node.name;el('researchDescription').textContent=node.description;el('researchRequirements').textContent=node.requires.length?'Requires: '+node.requires.map(r=>researchById.get(r.id).name+' '+r.rank).join(', '):'Starting technology';
  el('researchRank').textContent='Rank '+rank+' of '+node.max;
  el('researchPreview').innerHTML='<div><small>NOW</small><strong>'+researchPreview(node,rank)+'</strong></div><div><small>NEXT</small><strong>'+researchPreview(node,Math.min(node.max,rank+1))+'</strong></div>';
  el('researchBuy').textContent=rank===node.max?'FULLY RESEARCHED':'RESEARCH / '+researchPrice(node)+' RP';el('researchBuy').disabled=!allowed||!!blocked||profile.points<researchPrice(node);
  el('researchReason').textContent=blocked||(!allowed?'Finish the current run to research.':profile.points<researchPrice(node)?'Earn more RP by defending the line.':'Ready to research');
  el('deployOperation').disabled=!allowed;
  for(let i=0;i<3;i++){const b=el('mission'+i),unlocked=i===0||profile.ranks[i===1?'moor':'base'];b.disabled=!allowed||!unlocked;b.classList.toggle('active',profile.mission===i);b.textContent=['BEACH','MOOR','BASE'][i]+(unlocked?'':' / LOCKED');b.title=unlocked?'Research rewards '+(100+i*25)+'%':'Unlock in Operations'}
  el('researchImport').disabled=!allowed;
  el('startIntensity').innerHTML=[1,3,5,8,9,13].map(w=>'<option value="'+w+'" '+(w===profile.startWave?'selected ':'')+(w!==1&&!profile.ranks['start_'+w]?'disabled':'')+'>Intensity '+w+(w!==1&&!profile.ranks['start_'+w]?' / locked':'')+'</option>').join('');el('startIntensity').disabled=!allowed;
  el('techTree').textContent='TECH TREE / '+profile.points+' RP';
}
function setupResearchUI(){
  const el=id=>document.getElementById(id);
  el('researchFilter').innerHTML='<option value="all">All branches</option>'+RESEARCH_BRANCHES.map(b=>'<option value="'+b.id+'">'+b.name+'</option>').join('');
  el('researchFilter').onchange=e=>{researchFilter=e.target.value;renderResearch();if(researchFilter!=='all'){researchZoom=.8;renderResearchMap();focusResearch(RESEARCH.find(n=>n.branch===researchFilter).id)}};
  el('researchBranches').addEventListener('click',e=>{const button=e.target.closest('[data-research]');if(button){selectedResearch=button.dataset.research;renderResearch()}});
  el('researchBuy').onclick=()=>buyResearch(selectedResearch);el('techTree').onclick=openResearch;el('techClose').onclick=closeResearch;
  el('deployOperation').onclick=()=>{if(researchAllowed()){saveProfile();init()}};
  for(let i=0;i<3;i++)el('mission'+i).onclick=()=>{if(researchAllowed()&&(i===0||profile.ranks[i===1?'moor':'base'])){profile.mission=i;saveProfile();renderResearch()}};
  el('startIntensity').onchange=e=>{const value=Number(e.target.value);if(researchAllowed()&&(value===1||profile.ranks['start_'+value])){profile.startWave=value;saveProfile()}};
  el('researchExport').onclick=()=>{const blob=new Blob([JSON.stringify(profile,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Beachhead-progress.json';a.click();URL.revokeObjectURL(url)};
  el('researchImport').onchange=async e=>{if(!researchAllowed()||!e.target.files?.[0])return;try{const imported=cleanProfile(JSON.parse(await e.target.files[0].text()));profile=imported;saveProfile();renderResearch()}catch{el('researchWarning').textContent='That file is not a valid Beachhead progress save.'}e.target.value=''};
  el('researchZoomIn').onclick=()=>zoomResearch(researchZoom*1.25);el('researchZoomOut').onclick=()=>zoomResearch(researchZoom/1.25);el('researchFocus').onclick=()=>focusResearch(selectedResearch);
  el('researchOverview').onclick=()=>{const view=el('researchBranches');zoomResearch(Math.min((view.clientWidth||800)/3200,(view.clientHeight||650)/3200));view.scrollLeft=0;view.scrollTop=0};
  let drag=null;const view=el('researchBranches');view.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('[data-research]'))return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:view.scrollLeft,top:view.scrollTop};view.setPointerCapture?.(e.pointerId)});
  view.addEventListener('pointermove',e=>{if(!drag)return;view.scrollLeft=drag.left-(e.clientX-drag.x);view.scrollTop=drag.top-(e.clientY-drag.y)});view.addEventListener('pointerup',()=>{drag=null});view.addEventListener('pointercancel',()=>{drag=null});
  view.addEventListener('wheel',e=>{if(e.ctrlKey){e.preventDefault();zoomResearch(researchZoom*(e.deltaY<0?1.1:1/1.1))}},{passive:false});
}
