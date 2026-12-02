/* Additional AI rules for the native Super Turbo edition. Contacts stay native. */
'use strict';
((root)=>{
 const ATK=1008,DIR=15,PAIRS=[144,288,576,544,272,192,528,160,320],LABELS=['LP + LK','MP + MK','HP + HK','MP + HK','LP + MK','HP + LK','LP + HK','MP + LK','HP + MK'];
 // Source descriptor pair numbers, in the existing AI Edition's move order.
 const LEGACY=[[0,1,2],[2,0,2],[2,0,2],[0,1,0],[0,1,2],[2,1,2],[0,1,0],[1,0,1],[0,1,2],[0,1,2,3],[0,1,3,3],[0,1,5]];
 function moves(player){
  const original=root.SSF2TAIShortcuts?.moves(player)||[],legacy=player.akuma?null:LEGACY[player.id],result=[],taken=new Set();
  if(legacy)legacy.forEach((pair,i)=>{const m=original.find(m=>m.pair===pair);if(m){result.push({...m,chord:PAIRS[i],label:LABELS[i],strength:Math.min(i,2),nativePair:m.pair});taken.add(m.pair);}});
  for(const m of original){if(taken.has(m.pair))continue;const i=result.length;if(i>=PAIRS.length)break;result.push({...m,chord:PAIRS[i],label:LABELS[i],strength:Math.min(i,2),nativePair:m.pair});taken.add(m.pair);}
  return result;
 }
 const slot=()=>({key:null,previous:0,locked:0,pending:new Map(),times:{},directions:[],direction:'',presses:[],used:0,cycles:0,normalButton:-1,confirmed:false,confirmedAt:-999,opened:-999,combo:{hits:0,damage:0,active:false},cancels:0,specialCancels:0,breakers:0,specials:0,display:null,last:null});
 function create({extension:ext,state,read,host={},guests=null,finisher=null}={}){
  if(!ext?.actor||typeof state!=='function'||typeof read!=='function')throw TypeError('Native extension, state and read are required');let slots=[slot(),slot()],frame=-1,lastEvent=0,active=false;
  function reset(){slots=[slot(),slot()];frame=-1;lastEvent=0;active=false;}
  const finish=()=>typeof finisher==='function'?finisher():finisher;
  function cleanCombo(i){Object.assign(slots[i].combo,{active:false,hits:0,damage:0});slots[i].used=0;slots[i].confirmed=false;}
  function matchingMotion(s,m,button,tick){
   const family=button<3?'P':'K';if(typeof m.button==='string'&&m.button!==family)return false;
   if(m.motion==='rapid')return s.presses.filter(p=>tick-p.tick<=30&&(p.button<3?'P':'K')===family).length>=3;
   const paths={qcf:['D','DF','F'],qcb:['D','DB','B'],dp:['F','D','DF'],rdp:['B','D','DB'],hcf:['B','DB','D','DF','F'],hcb:['F','DF','D','DB','B'],tiger:['D','DF','F','UF'],greenhand:['F','DF','D']},path=paths[m.motion];if(!path)return false;const tail=s.directions.filter(p=>p.dir).slice(-path.length);return tail.length===path.length&&tail.every((p,i)=>p.dir===path[i])&&tick-tail[0].tick<=24&&tick-tail.at(-1).tick<=12;
  }
  function special(i,m,options,tick){
   const s=slots[i],p=ext.actor(i);if(m.super&&read(p.base+0x2b4,1)<48){s.last={name:m.name,status:'meter-needed',tick};return false;}
   const accepted=host.special?.(i,m,{strength:m.strength??2,air:p.y>0,...options})===true;
   s.last={name:m.name,status:accepted?'started':'unavailable',tick,chain:!!options.chain,breaker:!!options.breaker};
   if(!accepted)return false;s.specials++;s.confirmed=false;if(options.chain)s.specialCancels++;if(options.breaker){s.breakers++;s.opened=-999;cleanCombo(i);cleanCombo(1-i);ext.invulnerable(i,12);host.breaker?.(i,tick);}return true;
  }
  function before(input){
   const now=state();if(!now?.ready)return input.slice();if(now.frame<frame)reset();frame=now.frame;const inFight=now.gameStep===4&&now.matchStep===10&&now.playersIn>0,f=finish(),finActive=!!(f?.active?.()??f?.active);if(inFight&&!active){for(let i=0;i<2;i++)if(!guests?.has?.(i)){const p=now.players[i],profile=p.aiProfile||p.profile||'',max=host.maxHP?.(i,p)??(profile.startsWith('evil-')?272:288);ext.health?.(i,max,max);slots[i].display=max;cleanCombo(i);}}active=inFight;
   const output=input.slice();for(let i=0;i<2;i++){
    const s=slots[i],p=ext.actor(i),native=now.players[i],raw=input[i]||0,attacks=raw&ATK,key=native.id+':'+!!native.akuma+':'+!!native.old;
    if(!inFight||guests?.has?.(i)||finActive||p.hp<0){s.key=null;s.previous=attacks;s.pending.clear();s.locked=attacks;s.confirmed=false;continue;}
    if(s.key!==key){Object.assign(s,slot(),{key,previous:attacks,locked:attacks,display:p.hp});output[i]=raw&~ATK;continue;}
    s.display=s.display===null?p.hp:Math.max(p.hp,s.display-1);if(!(attacks&s.locked))s.locked=0;const pressed=attacks&~s.previous;s.previous=attacks;
    const forward=p.face?1:2,back=p.face?2:1,direction=(raw&4?'D':raw&8?'U':'')+(raw&forward?'F':raw&back?'B':'');if(direction!==s.direction){s.direction=direction;s.directions.push({dir:direction,tick:frame});}s.directions=s.directions.filter(d=>frame-d.tick<=30).slice(-16);
    for(let b=0;b<6;b++)if(pressed&(16<<b)&&!(s.locked&(16<<b))){s.times[16<<b]=frame;s.pending.set(16<<b,frame);s.presses.push({button:b,tick:frame});}s.presses=s.presses.filter(q=>frame-q.tick<=30);
    const catalog=moves(native),chord=catalog.find(m=>m.chord===attacks&&!(s.locked&m.chord)&&[...s.pending.keys()].filter(bit=>m.chord&bit).length===2&&Math.max(...[...s.pending.entries()].filter(([bit])=>m.chord&bit).map(([,t])=>t))-Math.min(...[...s.pending.entries()].filter(([bit])=>m.chord&bit).map(([,t])=>t))<=2),breaking=frame-s.opened>0&&frame-s.opened<=8&&[14,20].includes(p.state)&&p.y<=0,chain=p.state===10&&p.y<=0&&s.confirmed&&read(p.base+0x63,1)===0;
    let consumed=false;if(chord){const fresh=[...s.pending.entries()].filter(([bit])=>chord.chord&bit).every(([,t])=>t>(breaking?s.opened:chain?s.confirmedAt:-999));if(fresh&&([0,2,4].includes(p.state)||breaking||chain)){consumed=special(i,chord,{chain,breaker:breaking},frame);}s.locked|=chord.chord;for(const bit of[...s.pending.keys()])if(chord.chord&bit)s.pending.delete(bit);}
    let effective=raw&~s.locked;for(const bit of s.pending.keys())effective&=~bit;
    if(!consumed)for(const[bit,tick]of[...s.pending])if(frame-tick>=2){if(frame-tick>40){s.pending.delete(bit);continue;}if(chain&&p.hitStop>0&&!host.normal)continue;s.pending.delete(bit);const b=Math.log2(bit)-4;const motion=(chain||breaking)&&catalog.find(m=>matchingMotion(s,m,b,frame));if(motion&&tick>(breaking?s.opened:s.confirmedAt)&&special(i,{...motion,strength:b%3},{chain,breaker:breaking},frame)){effective&=~ATK;consumed=true;break;}
      if(chain&&!(s.used&(1<<b))){const accepted=host.normal?host.normal(i,b,{crouch:!!(raw&4)})===true:ext.cancel(i)===true;if(accepted){s.cancels++;s.confirmed=false;effective=(raw&DIR)|bit;s.normalButton=b;break;}}
      effective|=bit;s.normalButton=b;
    }
    output[i]=consumed?raw&~ATK:effective;
   }return output;
  }
  function after(events=[]){
   const now=state();if(!now?.ready)return;const touched=new Set();for(const e of events){if(e.serial<=lastEvent)continue;lastEvent=e.serial;if(![0,1].includes(e.attacker)||![0,1].includes(e.victim))continue;const s=slots[e.attacker],d=slots[e.victim];if(e.blocked){s.confirmed=false;cleanCombo(e.attacker);continue;}if(!(e.damage>0||e.lethal&&e.requested>0))continue;
    s.combo.active=true;s.combo.hits++;s.combo.damage+=Math.max(0,e.damage);touched.add(e.attacker);d.opened=now.frame;const p=ext.actor(e.attacker);if(e.source===0x0be678&&!e.projectile&&p.state===10&&p.y<=0&&read(p.base+0x63,1)===0&&s.normalButton>=0){s.confirmed=true;s.confirmedAt=now.frame;s.used|=1<<s.normalButton;if(s.used===63){s.used=0;s.cycles++;}}host.contact?.(e,{...s.combo});
   }
   if(!active)return;for(let i=0;i<2;i++){const p=ext.actor(i),d=ext.actor(1-i),s=slots[i];if(p.state!==10||read(p.base+0x63,1)!==0)s.confirmed=false;if(s.combo.active&&!touched.has(i)&&![8,14,20,6].includes(d.state)&&!d.hitStop)cleanCombo(i);}
  }
  function drawHUD(ctx){if(!active)return;ctx.save();for(let i=0;i<2;i++){const p=ext.actor(i),max=ext.maxHP?.(i)||144,n=Math.max(0,Math.min(144,Math.round(Math.max(0,p.hp)/max*144))),x=i?208:32,nd=Math.max(n,Math.min(144,Math.round(Math.max(0,slots[i].display??p.hp)/max*144)));ctx.fillStyle='#ff0000';ctx.fillRect(x,22,144,7);ctx.fillStyle='#ffffff';ctx.fillRect(x+(i?0:144-nd),22,nd,7);ctx.fillStyle='#ffff00';ctx.fillRect(x+(i?0:144-n),22,n,7);ctx.fillStyle='#aaaa00';ctx.fillRect(x+(i?0:144-n),22,n,1);}if(finish()?.active?.()){ctx.restore();return;}ctx.font='bold 11px monospace';ctx.fillStyle='#ffdc5b';ctx.strokeStyle='#511700';ctx.lineWidth=2;for(let i=0;i<2;i++){const s=slots[i];if(s.combo.hits>=2){const label=s.combo.hits+' HITS';ctx.textAlign=i?'right':'left';ctx.strokeText(label,i?360:24,66);ctx.fillText(label,i?360:24,66);}if(s.last?.breaker&&frame-s.last.tick<60){ctx.textAlign=i?'right':'left';ctx.fillText('COMBO BREAK',i?360:24,82);}}ctx.restore();}
  return Object.freeze({before,after,reset,drawHUD,moves:i=>moves(state().players[i]),info:()=>({active,frame,directSpecials:typeof host.special==='function',players:slots.map(s=>({used:s.used,cycles:s.cycles,confirmed:s.confirmed,breakerRemaining:Math.max(0,8-(frame-s.opened)),cancels:s.cancels,specialCancels:s.specialCancels,breakers:s.breakers,specials:s.specials,combo:{...s.combo},last:s.last&&({...s.last})}))})});
 }
 root.SSF2TAINativeEdition=Object.freeze({create,moves});
})(typeof window==='undefined'?globalThis:window);
