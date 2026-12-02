/* Shared AI finishers over actual Super Turbo actor/contact events. */
'use strict';
((root)=>{
 const swap=m=>(m&~15)|((m&1)<<1)|((m&2)>>1)|((m&4)<<1)|((m&8)>>1),ATK=1008;
 function create({extension:ext,state,read,guests=null,host={},special,view,audio}={}){
  if(!root.SF2AIFINISHERS||!ext)throw Error('Native finisher core and actor boundary are required');
  let inputs=[0,0],players=[{i:0},{i:1}],roundWins=[0,0],previous=null,sceneKey=null,lastMove=null,banner='',camera=null,death=false,lastContacts=[],offered=null,afterFrame=-1,roundScored=false,lastAbort=null,specialAnchorX=null;
  const cachedArt=[null,null],poseName=[null,null],sourceKey=[null,null],sourceRefresh=[0,0],pendingHurt=[null,null],normalPlans=new Map(),precacheKeys=[null,null];let artCaptures=0;let core;
  function sync(){for(let i=0;i<2;i++){const p=ext.actor(i),guest=guests?.actor?.(i);Object.assign(players[i],p,{i,X:Math.round(p.x*256),Y:Math.round(p.y*256),VX:guest?.VX??(read(p.base+0x3c,2)<<16>>16),VY:guest?.VY??(read(p.base+0x3e,2)<<16>>16),FACE:p.face?1:0,HP:offered===i?0:p.hp,WINS:roundWins[i],KEYS:swap(inputs[i]||0)});}}
  function current(){sync();const n=state();return{enabled:ext.enabled,scene:core?.active()?'fight':n.gameStep===4&&n.matchStep===10?'fight':'win',phase:1,tick:n.frame,players,keys:inputs.map(swap),room:{left:296+ext.origin(),right:984+ext.origin()},finalRound:players.some(p=>p.WINS>=1),seed:n.frame,training:false};}
  function art(p){if(guests?.has?.(p.i))return guests.art(p.i);const a=ext.actor(p.i),tick=state().frame,key=a.frame+':'+a.face,burning=[24,34,42].includes(a.reactionCode)&&[14,20].includes(a.state),changed=sourceKey[p.i]!==key;if(!changed&&!burning&&cachedArt[p.i]&&(!sourceRefresh[p.i]||tick<sourceRefresh[p.i]))return cachedArt[p.i];const fresh=ext.capture(p.i,{body:true});artCaptures++;if(fresh){cachedArt[p.i]=fresh;if(changed){sourceKey[p.i]=key;sourceRefresh[p.i]=tick+1;}else sourceRefresh[p.i]=0;}return fresh||cachedArt[p.i];}
  function preserveRelease(slot){const p=ext.actor(slot),hp=p.hp;guests?.finisherReset?.(slot);ext.release(slot);ext.position(slot,p);ext.health(slot,hp,ext.maxHP(slot));poseName[slot]=null;}
  function pose(p,name){if(guests?.has?.(p.i)){guests.finisherPose?.(p.i,name);return;}if(name==='dizzy')return;if(poseName[p.i]===name)return;poseName[p.i]=name;const code=name==='jump'?4:name==='crouch'?2:0;ext.setState(p.i,code);}
  function kill(w,d){if(!death&&guests?.has?.(d.i))host.deathVoice?.(d.i);death=true;offered=null;ext.protect(d.i,false);ext.mode(d.i,'native');ext.health(d.i,-1,ext.maxHP(d.i));ext.setState(d.i,14);host.fallback?.(w.i,d.i);}
  const guestFinalStyles=new Set(['escape','uppercut','knife','airdown','airkick','grab','hold','pile','sodom-double','spin','grab-batter']);
  function finalRule(slot,m,options={}){if(guests?.has?.(slot)){const style=String(guests.actor(slot)?.F.moves[m.index]?.style||m.style||'').replace(/^hero-/,'');return guestFinalStyles.has(style)?{conditions:[]}:null;}const settings={strength:m.strength??2,air:ext.actor(slot).y>0,...options},supplied=host.finalRule?.(slot,m,settings);if(supplied)return supplied;const native=state().players[slot],pair=m.nativePair??m.pair,actor=(offset,value)=>({where:'actor',offset,size:1,value}),attack=(offset,value)=>({where:'attack',offset,size:1,value});
   if(!native.old&&!native.akuma&&[0,4].includes(native.id)&&pair===2){const air=ext.actor(slot).y>0;return{conditions:[actor(4,air?2:4),actor(0x9c,air?1:0),actor(0x1e,0),attack(0,air&&native.id===0?54:35)]};}
   if(!native.old&&!native.akuma&&/Hadouken|Sonic Boom|Tiger Shot|Air Slasher|Kikoken|Yoga Fire/.test(m.name||''))return{conditions:[{where:'object',offset:0x4f,size:1,value:255}]};
   return null;
  }
  function plan(w,d,action){
   const n=state().players[w.i],target=ext.actor(d.i),air=action.section==='air',crouch=['launch','crouching'].includes(action.section),key=[n.id,n.old,n.akuma,action.button,air,crouch,target.frame,target.face].join(':');if(normalPlans.has(key)){const cached=normalPlans.get(key);if(cached.upright&&ext.hurtPose(d.i,0))sourceKey[d.i]=null;return cached;}let upright=false;
   // Keep the native attack box unchanged. A low flinch can duck a high kick;
   // use the original upright hurt pose when its current boxes cannot meet it.
   if(action.section!=='air'&&ext.actor(d.i).state===14&&!guests?.has?.(d.i)){
    const predicted=ext.predictNormal(w.i,action.button,{crouch:['launch','crouching'].includes(action.section),gap:48}),boxes=()=>['head','body','legs'].map(kind=>root.SSF2TAICombat.box({read,aiExtension:ext},ext.base(d.i),kind)).filter(Boolean);
    if(predicted&&!boxes().some(b=>Math.abs(predicted.up-(b.y-d.Y/256-40))<predicted.ry+b.ry)&&ext.hurtPose(d.i,0)){sourceKey[d.i]=null;upright=true;}
   }

   const api={read,aiExtension:ext},dir=w.X<d.X?1:-1,hurt=['head','body','legs'].map(kind=>({kind,box:root.SSF2TAICombat.box(api,ext.base(d.i),kind)})).filter(q=>q.box),pushW=root.SSF2TAICombat.box(api,ext.base(w.i),'push'),pushD=root.SSF2TAICombat.box(api,ext.base(d.i),'push'),minimum=16;let gap=48,box=null,chosen=null;
   for(let i=0;i<3;i++){box=ext.predictNormal(w.i,action.button,{air,crouch,gap});if(!box)break;chosen=hurt.slice().sort((a,b)=>{const score=q=>air?(q.kind==='body'?0:1):Math.max(0,Math.abs(box.up-(q.box.y-(d.Y/256+40)))-box.ry-q.box.ry);return score(a)-score(b);})[0]?.box;const next=Math.max(minimum,Math.min(144,Math.abs(box.across)-(chosen?(chosen.x-d.X/256)*dir:0)));if(Math.abs(next-gap)<2){gap=next;break;}gap=next;}
   const result={gap,upright,offset:box&&chosen?box.up-(chosen.y-(d.Y/256+40)):16,box};if(box){normalPlans.set(key,result);if(normalPlans.size>192)normalPlans.delete(normalPlans.keys().next().value);}return result;
  }
  function specials(p){return(host.moves?.(p.i)||root.SSF2TAINativeEdition?.moves(state().players[p.i])||[]).filter(m=>m.available!==false&&(!m.super||read(ext.base(p.i)+0x2b4,1)>=48)&&finalRule(p.i,m)).map((m,index)=>({...m,index:m.index??index,mask:m.chord,descriptor:m}));}
  const adapter={
   context:current,backdrop(ctx,args){const v=view?.()?.frame?.()||camera||{zoom:1,cx:192,cy:87},left=v.cx-192/v.zoom;ctx.save();ctx.translate(left,0);root.SF2AIFinisherTunnel?.draw(ctx,{...args,camera:left,ground:0,top:-v.cy-112/v.zoom,width:384/v.zoom,height:224/v.zoom});ctx.restore();},art:p=>p.i===offered&&cachedArt[p.i]?cachedArt[p.i]:art(p),
   prepare(w,d){camera=view?.()?.baseline?.()||null;lastMove=null;death=false;if(!guests?.has?.(w.i))ext.mode(w.i,'scripted');host.prepare?.(w.i,d.i);guests?.finisherPose?.(w.i,'ready');guests?.finisherPose?.(d.i,'dizzy');ext.protect(d.i,true);ext.write(ext.base(d.i)+0x47,1,0);if(!guests?.has?.(d.i)){ext.write(ext.base(d.i)+0x123,1,1);ext.write(ext.base(d.i)+0x55,1,0x12);ext.setState(d.i,20);}},
   pose,specials,refreshArt(d){const fresh=art(d);if(!fresh)return false;cachedArt[d.i]=fresh;return true;},anatomy(p,a){const head=root.SSF2TAICombat.box({read,aiExtension:ext},ext.base(p.i),'head'),r=a.rect,sign=p.FACE?-1:1;return head?{head:{x:(head.x-p.X/256)*sign-r[4],y:p.Y/256-(head.y-40)-r[5],rx:head.rx*1.28,ry:head.ry*1.4}}:{};},position(p,position){const prior=ext.actor(p.i),f=core?.info();if(f&&p.i===f.victim&&f.phase==='approach'&&!guests?.has?.(p.i))ext.mode(p.i,'frozen');ext.position(p.i,position);if(f&&p.i===f.victim&&['combo','approach'].includes(f.phase)&&(f.phase==='approach'||lastMove?.action.kind!=='special')&&!guests?.has?.(p.i)&&position.y<=0&&(prior.inAir||prior.state===20||!['head','body','legs'].some(kind=>root.SSF2TAICombat.box({read,aiExtension:ext},ext.base(p.i),kind)))){ext.mode(p.i,'frozen');ext.hurtPose(p.i,(f.contacts||0)%2);pendingHurt[p.i]={tick:state().frame,frame:ext.actor(p.i).frame};sourceKey[p.i]=null;}if(guests?.has?.(p.i))guests.position?.(p.i,position);Object.assign(p,{X:Math.round(position.x*256),Y:Math.round(position.y*256),FACE:position.face});},
   recover:()=>150,recoverStep(d){const age=core.info().age;ext.invulnerable(d.i,2);if(guests?.has?.(d.i)){guests.finisherPose?.(d.i,age<45?'down':age<150?'dizzy':'dizzy');return;}if(age<2){ext.mode(d.i,'native');return;}if(age<45){ext.mode(d.i,'frozen');return;}ext.mode(d.i,age%2?'frozen':'native');},
   recovered(d){if(core.info().age<150||ext.actor(d.i).y>1)return false;if(guests?.has?.(d.i))return true;const p=ext.base(d.i),head=root.SSF2TAICombat.box({read,aiExtension:ext},p,'head');return read(p+0x124,1)!==0&&!!head&&head.y-(ext.actor(d.i).y+40)>=45;},
   stun(d){ext.mode(d.i,guests?.has?.(d.i)?'guest':'frozen');ext.protect(d.i,true);guests?.finisherPose?.(d.i,'dizzy');},
   promptMove(){},start(w){audio?.prepare?.(w.i);},isCPU:p=>!(state().playersIn&(1<<p.i)),
   gap:(w,d,a)=>{if(a.kind==='normal')return plan(w,d,a).gap;if(a.grab)return 30;if(/Hadouken|Sonic Boom|Tiger Shot|Air Slasher|Kikoken|Yoga Fire/.test(a.name||''))return 110;const boxes=[w,d].map(p=>root.SSF2TAICombat.box({read,aiExtension:ext},ext.base(p.i),'push'));return boxes.every(Boolean)?Math.max(16,boxes[0].rx+boxes[1].rx):30;},airOffset:(w,d,a)=>plan(w,d,a).offset,normalLead:(w,d,a)=>((plan(w,d,a).box?.lead||0)+1)*(core?.info().normalSpeed||1),
   begin(w,action,d){specialAnchorX=action.kind==='special'?d.X/256:null;preserveRelease(w.i);const y=w.Y/256;ext.position(w.i,{x:w.X/256,y,face:w.FACE});
    ext.protect(d.i,true);if(action.kind==='normal'){ext.mode(d.i,guests?.has?.(d.i)?'guest':'frozen');ext.write(ext.base(d.i)+0x47,1,0);ext.write(ext.base(d.i)+0x1b3,1,0);ext.write(ext.base(d.i)+0x1a1,1,0);ext.health(d.i,1,ext.maxHP(d.i));}
    if(!guests?.has?.(w.i))ext.mode(w.i,'scripted');ext.comboMode(w.i,true);ext.finalRule(w.i,null);lastMove={action,frame:state().frame,contacts:0,admitted:false,nativeAdmitted:false,pulse:0,tries:0};
    if(action.kind==='special'&&action.grab){ext.position(d.i,{y:0});guests?.position?.(d.i,{y:0});d.Y=0;ext.write(ext.base(d.i)+0x47,1,0);if(!guests?.has?.(d.i))ext.mode(d.i,'frozen');}
    if(guests?.has?.(w.i)){lastMove.admitted=guests.finisher?.(w.i,action)===true;}
    else if(action.kind==='normal'){const air=action.section==='air',crouch=action.section==='crouching'||action.section==='launch';ext.setState(w.i,air?4:crouch?2:0,air?2:0);ext.write(ext.base(w.i)+0x181,1,air?1:0);lastMove.pulse=(16<<action.button)|(crouch?4:0);lastMove.admitted=true;}
    else{if(!action.rotation&&!action.player){const rule=finalRule(w.i,action.descriptor||action,{strength:action.strength});if(!rule||!ext.finalRule(w.i,rule))return null;}ext.mode(d.i,'native');lastMove.admitted=special?.(w.i,action.descriptor||action,{strength:action.strength,finisher:true})===true;}
    return lastMove.admitted?{duration:600,contacts:[],action}:null;
   },
   animate(w,move,age){if(!lastMove||state().frame===lastMove.frame)return{advance:false};const specialMove=move.action.kind==='special',frame=state().frame;if(!specialMove&&lastMove.nativeAdmitted&&lastMove.observedFrame===frame&&ext.comboStep?.(w.i)){sync();recordContacts(ext.events());}lastMove.observedFrame=frame;const p=ext.actor(w.i);if(!specialMove&&lastMove.tries>12&&!lastMove.nativeAdmitted)return{done:true};if(lastMove.nativeAdmitted&&!specialMove){if(p.hitStop>0)return{advance:false};return{done:!p.attacking&&p.state!==10||move.action.section==='air'&&!!(read(ext.base(w.i)+0x14,1)&128)};}const pending=Array.from({length:8},(_,i)=>0xff97a2+i*0xc0).some(p=>read(p,1)===1&&(read(p+0x26,2)&65535)===(ext.base(w.i)&65535));return{done:specialMove&&lastMove.contacts>0&&![10,12,4].includes(p.state)&&!pending||age>=590};},
   finishMove(){},lockVictim:(w,d,phase)=>phase!=='special'&&lastMove?.action.kind!=='special',
   complete(w,d){audio?.music?.(false);ext.music?.(true);offered=null;ext.protect(d.i,false);host.complete?.(w.i,d.i);},fallback:kill,
   finalImpact({winner,victim}){if(death)return;death=true;audio?.impact?.(winner.i,victim.i,{serial:lastMove?.contactSerial,tick:lastMove?.contactTick});if(guests?.has?.(victim.i))host.deathVoice?.(victim.i);host.finalImpact?.(winner.i,victim.i);},
   damagePose(d,sequence,meta={}){if(guests?.has?.(d.i))return guests.damagePose?.(d.i,{...meta,sequence})||null;const serial=lastMove?.contactSerial,move=lastMove?.action,descriptor=move?.descriptor||move,native=state().players[1-d.i],tatsu=meta.special&&([0,4].includes(native.id)||native.akuma)&&(descriptor?.nativePair??descriptor?.pair)===2,prior=tatsu&&lastMove.contacts>1?ext.contactState?.(serial):null;if(!serial||!ext.reaction(d.i,serial,meta.special?2:sequence%2))return false;if(prior){ext.position(d.i,{x:prior.x,y:prior.y});ext.hurtMotion(d.i,prior);}pendingHurt[d.i]={tick:state().frame,frame:ext.actor(d.i).frame};sourceKey[d.i]=null;return null;},refreshDamageArt(d){const pending=pendingHurt[d.i];if(pending&&state().frame>pending.tick){art(d);pendingHurt[d.i]=null;}},impact:event=>host.impact?.(event),blood:(packets,d)=>host.blood?.(packets,d.i),stain:(d,n)=>host.stain?.(d.i,n),banner:text=>{banner=text;if(text){ext.music?.(false);audio?.music?.(true);}host.banner?.(text);},
   travel(w,d,dx){if(specialAnchorX!==null)specialAnchorX+=dx;ext.worldScroll(dx);ext.recenter?.();if(camera)camera={...camera,cx:camera.cx+dx};for(const p of [w,d])if(guests?.has?.(p.i)){const a=guests.actor(p.i);guests.position(p.i,{x:a.X/256+dx,y:a.Y/256,face:a.FACE});}sync();},camera:(w,active)=>{if(!active){camera=null;ext.stageScroll?.(0);}},
   cleanup(reason,w,d){audio?.music?.(false);ext.music?.(true);audio?.reset?.();camera=null;banner='';lastMove=null;offered=null;for(let i=0;i<2;i++){ext.comboMode(i,false);ext.hurtBox(i,null);ext.finalRule(i,null);ext.protect(i,false);if(guests?.has?.(i))guests.finisherReset?.(i);else if(ext.facts().modes[i])ext.release(i);}host.cleanup?.(reason);},aborted:reason=>{lastAbort=reason;host.aborted?.(reason);}
  };
  core=root.SF2AIFINISHERS.create(adapter);
  function before(raw,prior=raw){inputs=raw.slice();const n=state(),key=n.stage+':'+n.players.map(p=>p.id+':'+p.old+':'+p.akuma).join('/');if(sceneKey!==null&&sceneKey!==key)reset();sceneKey=key;
   if(previous?.matchStep!==10&&n.matchStep===10){roundScored=false;cachedArt.fill(null);precacheKeys.fill(null);}if(n.matchStep!==10&&n.gameStep===4&&!roundScored&&!core.active()){const result=read(0xff8dd2,1);if(result===1||result===2){roundWins[result-1]++;roundScored=true;}}
   const old=previous;previous={matchStep:n.matchStep,gameStep:n.gameStep};if(old?.gameStep===4&&n.gameStep!==4){reset();previous={matchStep:n.matchStep,gameStep:n.gameStep};}if(old&&old.matchStep!==10&&n.matchStep===10&&core.info().phase==='result')core.clear('next-round');if(n.gameStep!==4){if(core.active())core.clear('scene');return prior.slice();}
   if(!core.active()&&n.matchStep===10){for(let i=0;i<2;i++){ext.protect(i,roundWins[1-i]>=1);const p=ext.actor(i),appearance=[p.id,p.old,p.akuma,p.colour,n.players[i].profile||n.players[i].aiProfile||''].join(':');if(precacheKeys[i]!==appearance){cachedArt[i]=null;precacheKeys[i]=appearance;}if((!cachedArt[i]||p.id===11&&n.frame%12===0)&&[0,2].includes(p.state)){const a=art(players[i]);if(a)cachedArt[i]=a;}}}
   sync();core.step();if(!core.active())return prior.slice();ext.write(0xff8dce,2,0x9960);const f=core.info(),out=[0,0];
   // Positioning remains live while the victim is down/getting up; attack
   // admission stays gated until the shared core reaches the dizzy prompt.
   if(['ready','prompt'].includes(f.phase))out[f.winner]=raw[f.winner]&15;
   if(lastMove?.pulse){out[f.winner]=lastMove.pulse;lastMove.tries++;}
   if(f.phase==='ready')ext.protect(f.victim,true);if(['combo','approach','special'].includes(f.phase)&&!guests?.has?.(f.victim)){const a=art(players[f.victim]);if(a){const r=a.rect;ext.hurtBox(f.victim,{across:r[4]+r[2]/2,up:-r[5]-r[3]*.55,rx:Math.max(8,r[2]*.2),ry:Math.max(12,r[3]*.32)});}}return out;
  }
  function recordContacts(events){
   for(const e of events){if(e.blocked)continue;if(core.active()){const f=core.info();if(e.attacker===f.winner&&e.victim===f.victim&&(e.damage>0||e.lethal&&e.requested>0)){if(lastMove){lastMove.contacts++;lastMove.contactSerial=e.serial;lastMove.contactTick=e.tick;}core.notify(players[e.attacker],players[e.victim],e.serial,{final:!!e.final});}}
    else if(e.lethal&&e.requested>0&&roundWins[e.attacker]>=1){offered=e.victim;sync();if(!core.offer(players[e.victim],{unblocked:true,event:e})){offered=null;kill(players[e.attacker],players[e.victim]);}else core.step();}}
  }
  function after(events=[]){lastContacts=events.slice();sync();const n=state();if(n.frame===afterFrame)return;afterFrame=n.frame;if(lastMove?.action.kind==='normal'&&ext.actor(core.info().winner??0).attacking){lastMove.nativeAdmitted=true;lastMove.pulse=0;}
   recordContacts(events);const f=core.info();if(core.active()&&lastMove?.action.kind==='special'&&specialAnchorX!==null&&!ext.actor(f.victim).grabRole)ext.position(f.victim,{x:specialAnchorX});
  }
  function guestFinalContactWindow(slot,p,impact){
   const f=core.info();if(!core.active()||f.phase!=='special'||f.winner!==slot||lastMove?.action.kind!=='special'||lastMove.action.rotation||lastMove.action.player)return false;
   const style=String(p.MV?.style||p.AIHeroMove?.style||lastMove.action.style||'').replace(/^hero-/,'');
   if(p.AIHeroMove&&['uppercut','knife','airdown','airkick'].includes(style))return true;
   if(p.AIHeroMove?.style==='escape')return p.AIHeroMove.phase>=(p.aiProfile==='guy'?2:1);
   if(p.AIHeroGrab){const grab=p.AIHeroGrab;return grab.phase==='hold'?grab.punches>=4:grab.phase==='recover'&&!!impact;}
   if(p.AIFFHold){const hold=p.AIFFHold;return hold.kind==='abigail-choke'?hold.pulses>=6:hold.kind==='batter'?hold.pulses>=(p.aiProfile==='sodom'?1:3):!!impact&&!!hold.airborne;}
   if(p.AIFFThrow)return !!impact;
   if(p.AIFFMove&&style==='sodom-double')return p.AIFFMove.phase===1;
   if(p.AIFFMove&&style==='spin')return p.AIFFMove.phase>=2;
   // Other multi-object/shot sequences need their own last-component binding.
   return false;
  }
  function reset(){core.clear('reset');previous=null;sceneKey=null;roundWins=[0,0];lastMove=null;banner='';camera=null;death=false;offered=null;afterFrame=-1;roundScored=false;specialAnchorX=null;cachedArt.fill(null);poseName.fill(null);sourceKey.fill(null);sourceRefresh.fill(0);precacheKeys.fill(null);pendingHurt.fill(null);normalPlans.clear();}
  return Object.freeze({before,after,reset,guestFinalContactWindow,active:core.active,info:()=>({...core.info(),artCaptures,roundWins:roundWins.slice(),lastContacts,actualNativeFrame:state().frame,lastAbort,lastMove:lastMove?{action:lastMove.action,nativeAdmitted:lastMove.nativeAdmitted,pulse:lastMove.pulse,tries:lastMove.tries}:null}),requestedCamera:()=>camera,shade:()=>core.active()&&core.info().phase!=='ready'?.64:0,hiddenSlot:slot=>core.hidden(players[slot]),draw:core.draw,drawHUD(ctx){const f=core.info();if(!f.active)return;ctx.save();ctx.font='bold 18px monospace';ctx.textAlign='center';ctx.fillStyle='#ffce56';if(banner)ctx.fillText(banner,192,78);if(f.contacts){ctx.font='bold 14px monospace';ctx.fillText(f.contacts+' HITS',192,53);}ctx.restore();},core});
 }
 root.SSF2TAINativeFinishers=Object.freeze({create});
})(typeof window==='undefined'?globalThis:window);
