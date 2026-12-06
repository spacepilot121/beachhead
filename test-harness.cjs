const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
function harness(initialSave){
  const saved=new Map(initialSave?[['beachhead.research.v1',initialSave]]:[]),elements=new Map();let seed=71;
  const math=Object.create(Math);math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296};
  const context=new Proxy({}, {get:(o,k)=>o[k]??((...args)=>{for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a),'Invalid canvas argument')}),set:(o,k,v)=>(o[k]=v,true)});
  function element(id){if(!elements.has(id)){const classes=new Set();elements.set(id,{textContent:'',style:{},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k),toggle:(k,on)=>{if(on??!classes.has(k))classes.add(k);else classes.delete(k)}},getContext:()=>context,addEventListener:()=>{},getBoundingClientRect:()=>({left:0,top:0,width:960,height:840}),focus:()=>{}})}return elements.get(id)}
  const storage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
  const sandbox={console,Math:math,window:{localStorage:storage},document:{getElementById:element,querySelectorAll:()=>[],createElement:()=>element('canvas'+elements.size),addEventListener:()=>{}},requestAnimationFrame:()=>{}};
  vm.createContext(sandbox);vm.runInContext(source,sandbox);const run=code=>vm.runInContext(code,sandbox),game=sandbox.window.Beachhead;
  function ready(type='mg',x=480,y=690){game.state.tool=type;game.place(x,y);const d=game.state.structures.at(-1);assert.ok(d);run('finishConstruction(state.structures.at(-1))');game.state.builders=[];return d}
  function isolate(){game.state.phase='combat';game.state.intensity='surge';game.state.intensityLeft=1e6;game.state.spawnClock=1e6;game.state.barrage=1e6}
  return {run,game,element,saved,storage,ready,isolate};
}
module.exports={harness};
