/* Authored AI command admission into original ST special controllers. The
 * dispatch fields/values are checked against original-motion diagnostics; no
 * CE controller, pose, fabricated contact or damage increment is substituted. */
'use strict';
((root)=>{
 const SELECTOR=[0x88,0x80,0x86,0x8b,0x88,0x86,0x96,0x92,0x98,0x98,0x87,0x94,0x90,0x8b,0x98,0x90,0x88];
 const VALUES=[[0,4,2,6,8],[0,4,2,8,6],[0,4,2,6,8,10,12],[0,2,null,null,4],[0,4,2,10,6,8,12],[4,0,2,6,8],[2,0,6,4,8,10],[0,2,8,4,6,4,4,4],[0,2,4,6,8],[0,4,2,6,8],[0,2,6,4,8,10,12],[0,2,6,12,10,4,8],[2,0,4,8,6],[4,0,2,null,6],[0,2,6,null,4],[4,0,6,2,8]];
 const CONTROLLERS=[0x80594,0x8188e,0x82ec8,0x84c8a,0x863a6,0x87eee,0x89d38,0x8bcd4,0x8ce38,0x8e3b4,0x8f81c,0x90d4e,0x92ccc,0x947c8,0x96058,0x979ea,0xa8b2a];
 // Dedicated working-strength bytes, observed under all three real buttons and
 // retained by the original per-move controller (the adjacent byte commonly
 // belongs to its motion recognizer). The second value is native strength step.
 const POWER=[[[0x97,2],[0x9b,2],[0x93,2],[0xe3,2]],[[0x8b,2],[0x93,2],[0x8f,2],[0x99,2]],[[0x87,1],[0xb3,1],[0x98,1],[0xbe,1]],[[0x90,1],[0x91,1],null,null,[0x99,1]],[[0x97,2],[0x9b,2],[0x93,2],null,[0xa3,2]],[[0xb3,2],[0x84,1],[0x98,1],[0xbd,2]],[[0xa9,1],null,null,[0x9f,1],[0xb1,1],[0xb5,2]],[[0x83,2],[0x87,2],[0x9d,2]],[[0x86,1],[0x8e,1],[0x97,1],[0xaf,2],[0xca,1]],[[0x8b,2],[0x8f,2],[0x83,2],[0x87,2]],[[0x86,1],[0x8e,1],[0xc6,1],null,null,[0xdc,1],[0xe3,1]],[[0x8b,2],[0x8f,2],[0x93,2],[0xa0,2],[0x9b,2]],[[0x99,2],[0x95,2],[0xa4,2]],[[0x95,2],[0x8f,2],null,null,[0xa1,1]],[[0x93,2],[0x97,2],[0xb7,2]],[[0xa9,2],[0x95,2],[0xae,2],[0x99,2]]];
 const OLD_CONTROLLERS=[0x98f34,0x99e74,0x9ad02,0x9c1b6,0x98f34,0x9cf72,0x9e5c4,0x9f9c0,0xa071a,0xa1806,0xa256e,0xa3326,0xa4ac2,0xa5986,0xa6982,0xa7a6c];
 function schema(player,move,{strength=2}={}){
  if(!player||!move||!Number.isFinite(strength)||player.old&&(move.newOnly||move.super))return null;const id=player.akuma?16:player.id,pair=move.nativePair??move.pair,value=(id===16?[0,4,2,6,8,8,8,8]:VALUES[id])?.[pair],selector=player.old&&id===1?0x86:player.old&&id===13?0x90:SELECTOR[id];if(!Number.isInteger(value))return null;
  const level=Math.max(0,Math.min(2,Math.round(strength))),writes=[[selector,value],[0x186,id===5&&pair===2?2:0],[0x187,[[1,2],[2,2],[5,2],[6,4]].some(v=>v[0]===id&&v[1]===pair)?level*2:0]],power=id===16?POWER[0]?.[pair]:player.old&&id===1?[[0x87,1],[0xad,1],[0x98,1]][pair]:player.old&&id===13?[[0x9d,2],[0xa2,2]][pair]:POWER[id]?.[pair];if(power)writes.push([power[0],level*power[1]]);
  if(id===16&&pair>=4)writes.push([0xa1,{4:0,5:2,6:1,7:3}[pair]]);
  if(id===7&&[3,5,6,7].includes(pair))writes.push([0x8b,{3:4,5:2,6:6,7:0}[pair]]);
  if(id===6&&(pair===1||pair===2))writes.push([0x95,27]);
  if(id===0&&pair===4)writes.push([0xa3,4]);
  if(id===10&&pair===3)writes.push([0xbc,1]);
  return{id,pair,controller:player.old?OLD_CONTROLLERS[id]:CONTROLLERS[id],selector,value,writes};
 }
 function create({extension:ext,state,read}={}){
  if(!ext?.enter||!ext?.actor||typeof state!=='function'||typeof read!=='function')throw TypeError('Synchronous native extension, state and read required');
  const history=[],airReturns=[null,null];let starts=0,refused=0;
  function special(slot,move,options={}){
   if(slot!==0&&slot!==1){refused++;return false;}
   const s=state(),p=ext.actor(slot),other=ext.actor(1-slot),spec=schema(s.players[slot],move,options),reason=()=>{refused++;return false;};
   if(!spec||!ext.enabled||s.gameStep!==4||s.matchStep!==10||p.hp<0||p.hitStop&&!options.breaker||read(p.base+0x63,1))return reason();
   const neutral=[0,2,4].includes(p.state)||p.state===8&&!read(p.base+0x49,1),chain=options.chain&&p.state===10&&p.y<=0,breaker=options.breaker&&[14,20].includes(p.state)&&p.y<=0;
   if(!neutral&&!chain&&!breaker)return reason();if(move.super&&read(p.base+0x2b4,1)<48)return reason();
   const air=p.y>0,pair=spec.pair,id=spec.id,airOK=id===16&&[0,2].includes(pair)||(id===0||id===4)&&pair===2||id===13&&pair===2||options.authoredAir===true&&id===4&&[3,5,6].includes(pair);
   if(air&&!airOK&&!options.authoredAir||id===13&&pair===2&&!air)return reason();
   if(id===16&&pair===0)spec.writes.push([0xe6,air?1:0]);
   if((id===0||id===4||id===16)&&pair===2)spec.writes.push([0x9c,air?1:0]);
   // Source-native command grabs have separate range admission upstream of the
   // state12 controller. This conservative AI range is explicit, never a warp.
   if(move.grab&&(other.hp<0||other.y>0||Math.abs(other.x-p.x)>48||read(other.base+0x63,1)))return reason();
   const offsets=[3,4,5,0x2c,0x2d,0x47,0x49,0x181,0x18b,0x1b3,...spec.writes.map(q=>q[0])],saved=[...new Set(offsets)].map(o=>[o,read(p.base+o,1)]),beforeFrame=s.frame;
   for(const[o,value]of spec.writes)ext.write(p.base+o,1,value);ext.write(p.base+4,1,0);ext.write(p.base+5,1,0);ext.write(p.base+3,1,12);ext.write(p.base+0x18b,1,1);
   if(breaker){ext.write(p.base+0x2c,2,p.hp);ext.write(p.base+0x47,1,0);ext.write(p.base+0x49,1,0);ext.write(p.base+0x1b3,1,0);}
   const returnPose=air&&!airOK&&options.authoredAir?{frame:p.frame,vx:read(p.base+0x3c,2),vy:read(p.base+0x3e,2),ay:read(p.base+0x42,2),header:[0x14,0x16,0x18].map(o=>[o,read(p.base+o,2)])}:null;const accepted=ext.enter(slot)===true;
   if(!accepted){for(const[o,value]of saved)ext.write(p.base+o,1,value);return reason();}
   if(returnPose)airReturns[slot]=returnPose;starts++;history.push({slot,id,pair,name:move.name,frame:beforeFrame,state:ext.actor(slot).state,step:ext.actor(slot).step,source:spec.controller});if(history.length>32)history.shift();return true;
  }
  function finalRule(slot,move,options={}){
   if(slot!==0&&slot!==1)return null;const spec=schema(state().players[slot],move,options);if(!spec)return null;
   const {id,pair}=spec,level=Math.max(0,Math.min(2,Math.round(options.strength??2))),air=options.air??ext.actor(slot).y>0;
   const byte=(where,offset,value)=>({where,offset,size:1,mask:255,value}),attackID=id=>({conditions:[byte('attack',5,id)]}),frame=(pointer,...extra)=>({conditions:[{where:'actor',offset:0x1c,size:2,mask:65535,value:pointer&65535},...extra]});
   // The final contact phase starts before recovery. A late frame within a
   // previously accepted ID cannot be used as a substitute for its actual hit.
   // Preserve every facing-side spin; the following rear phase faces away from the victim.
   if((id===0||id===4)&&pair===2){const frames=id===0?(air?[1120990,1121114,1121238]:[1120494,1120618,1120742]):(air?[1258092,1258216,1258340]:[1257596,1257720,1257844]);return frame(frames[level],byte('actor',0x1e,0));}
   if(id===4){if(pair===1)return attackID(level===2?4:2);if([3,5,6].includes(pair))return attackID(2);if(pair===4)return attackID(4);}
   if(id===9){if(pair===2)return attackID(level===2?6:1);if(pair===3)return attackID(2);if(pair===4)return frame(1427686);}
   // Reviewed final components of the original supers. Reused contact IDs
   // require the final component's source frame/step as well as the ID.
   if(pair===4){
    if(id===1)return frame(1151410); // Oni Muso: final contact2 after contact1.
    if(id===2)return attackID(2); // Ground Shave: second rolling component.
    if(id===3)return frame(1222276); // Second somersault's last contact1.
    if(id===5)return attackID(6); // Senretsukyaku: contacts1 through6.
    if(id===8)return frame(1396988); // Second scissor's contact2.
    if(id===10)return frame(1454546); // Fifth/final Buffalo dash.
    if(id===12)return attackID(4); // Spin Drive: source contacts2/1,3,4.
    if(id===14)return frame(1574992); // Fifth Rekka component (reuses ID1).
    if(id===15)return{conditions:[byte('actor',4,18),byte('attack',5,2)]};
   }
   // One source projectile owns its remaining-hit counter. The native final
   // gate evaluates object4F only after the real projectile contact decrements it.
   if(id===0&&[0,3,4].includes(pair)||id===4&&pair===0||id===3&&pair===0||id===5&&pair===0||id===7&&[0,1,4].includes(pair)||id===9&&[0,1].includes(pair)||id===15&&pair===0)return{conditions:[byte('object',0x4f,255)]};
   // Original grab helpers produce separate real impacts, including all three
   // Atomic Buster slams. Only the source helper for the last slam qualifies.
   if(id===1&&pair===3)return{conditions:[{where:'source',value:0x4ec4}]};
   if(id===6&&[0,3,4].includes(pair)||id===13&&[0,4].includes(pair))return{conditions:[{where:'source',value:0x4df2}]};
   return null;
  }
  function after(){for(let slot=0;slot<2;slot++){const saved=airReturns[slot];if(!saved)continue;const p=ext.actor(slot);if(p.state===12&&p.hp>=0&&!p.grabRole)continue;airReturns[slot]=null;if(p.hp<0||p.grabRole||p.y<=0||![0,2].includes(p.state))continue;ext.setState(slot,4,2);ext.write(p.base+0x181,1,1);ext.write(p.base+0x18b,1,0);ext.write(p.base+0x1a,4,saved.frame);for(const[o,v]of saved.header)ext.write(p.base+o,2,v);ext.write(p.base+0x3c,2,saved.vx);ext.write(p.base+0x3e,2,Math.min(-256,(saved.vy&65535)<<16>>16));ext.write(p.base+0x42,2,saved.ay);}}
  return Object.freeze({special,after,finalRule,schema:(slot,m,o)=>schema(state().players[slot],m,o),reset(){starts=refused=0;history.length=0;airReturns.fill(null);},info:()=>({starts,refused,history:history.map(v=>({...v})),coverage:{nativeControllers:true,originalContacts:true,oldForms:true,akuma:true,grabRange:'conservative AI 48px',airFollow:false,finalRules:'reviewed shoto Tatsumaki, Ken/Sagat phase IDs, native command grabs; null for unreviewed actions'}})});
 }
 root.SSF2TAINativeActions=Object.freeze({create,schema,selectors:SELECTOR.slice(),controllers:CONTROLLERS.slice()});
})(typeof window==='undefined'?globalThis:window);








