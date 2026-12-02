// SPDX-License-Identifier: GPL-3.0-only
// AI-only extension to the pinned native bridge. Included in native_bridge.cpp.
// Standard Turbo loads the original, unchanged binary and never executes this.
#include "lib/runtime/native.h"
#include <array>
#include <algorithm>
#include <cstring>

namespace {
constexpr uint32_t aiBase=0xff844e,aiStride=0x400,aiExtraBase=0xa00000;
struct AIContact {int32_t serial,frame,attacker,victim,damage,blocked,requested,lethal,projectile,source,object,final;};
struct AIPending {int hp=0,requested=0,owner=-1,object=0;bool active=false,lethal=false,projectile=false,final=false;std::array<int32_t,6> motion{};};
struct AIContactMotion {int32_t serial,victim,x,y,vx,vy,ax,ay;};
struct AIFinalCondition {int where=0,offset=0,size=1,mask=255,value=0;};
struct AIFinalRule {bool active=false;int count=0;std::array<AIFinalCondition,4> conditions{};};
struct AIVirtual {bool active=false;int id=0,owner=0,damage=0,serial=0,accepted=-1,x=0,face=-1;};
struct AIDamageBudget {bool active=false;int remaining=0,early=0,finalId=2,blocked=0;};
struct AIExtension {
 int renderOffset=0;bool voiceCalling=false,voiceIssued[2]={};bool enabled=false;int mode[2]={},protect[2]={},hidden[2]={},damage[2]={},nativeDamage[2]={-1,-1},projectileNumerator[2]={256,256},projectileDenominator[2]={256,256},stageShift=0;uint64_t invul[2]={};
 uint8_t kenHeat[2]={};bool admitting[2]={};bool twoHit[2]={},kneeAccepted[2]={},legAccepted[2]={};bool windowGap[2]={};int windowGroup[2]={-1,-1};bool combo[2]={},hurtFallback[2]={},redirect[2]={};uint32_t window[2]={};uint64_t scriptedAt[2]={~uint64_t(0),~uint64_t(0)};uint16_t scriptedInput[2]={};
 AIDamageBudget strikeBudget[2];bool probeObjects=false;uint8_t bodyOwners[2][1024]={},objectOwners[2][1024]={};uint32_t bodySets[2]={};std::vector<int32_t> objectWrites;int objectWriteData[1+4096*9]={};
 uint32_t serial=0,contacts[2]={},reacted[2]={},confirmedJump[2]={},confirmedNormal[2]={};AIPending pending[2],capture[2];std::array<AIContact,64> events{};std::array<AIContactMotion,64> contactMotion{};int count=0;
 RomSet extra;std::array<AIVirtual,16> objects{};int deferred[2]={};AIFinalRule finalRules[2];cps2recomp::native_video::Raster raster;std::vector<uint32_t> pixels;int width=384,height=224,top=0,renderMode=0;
 int32_t eventData[1+64*12]={},facts[16]={},prediction[8]={};uint32_t fingerprint[20]={};
} ai;
int aiSlot(uint32_t address){address&=0xffffff;return address==aiBase?0:address==aiBase+aiStride?1:-1;}
uint32_t aiPlayer(int slot){return aiBase+slot*aiStride;}
bool aiValidSlot(int slot){return slot>=0&&slot<2;}
void aiCaptureMotion(AIPending &p,int victim){if(!aiValidSlot(victim))return;const auto b=aiPlayer(victim);p.motion[0]=(static_cast<uint32_t>(machine->Read16(b+6))<<16)|machine->Read16(b+8);p.motion[1]=(static_cast<uint32_t>(machine->Read16(b+10))<<16)|machine->Read16(b+12);for(int n=0;n<4;n++)p.motion[n+2]=static_cast<int16_t>(machine->Read16(b+0x3c+n*2));}
uint32_t aiContactSource(uint32_t pc){switch(pc){case 0xbe646:return 0xbe678;case 0xbeba6:return 0xbebda;case 0x48fe:return 0x4912;case 0x49a2:return 0x49b8;case 0x4d96:return 0x4df2;case 0x4eaa:return 0x4ec4;case 0x4c88:return 0x4cb4;case 0x7ab2e:return 0x7ab58;case 0x7ab62:return 0x7ab8e;default:return 0;}}
bool aiFinal(cps2recomp::M68K &c,int victim,bool blocked,uint32_t source){
 if(!aiValidSlot(victim)||blocked||!ai.protect[victim])return false;auto &p=ai.pending[victim];if(!aiValidSlot(p.owner)||p.requested<1||p.hp<0||p.hp>1)return false;auto &rule=ai.finalRules[p.owner];if(!rule.active)return false;
 for(int n=0;n<rule.count;n++){const auto &q=rule.conditions[n];if(q.where==1&&!p.projectile)return false;if((q.where==2||q.where==4)&&source!=0xbe646&&source!=0xbeba6)return false;const uint32_t base=q.where==0?aiPlayer(p.owner):q.where==1?c.a[6]:c.a[3],address=base+q.offset;const int value=q.where==3?static_cast<int>(aiContactSource(source)):q.where==4?static_cast<int>(c.a[3]&0xffffff):q.size==1?machine->Read8(address):machine->Read16(address);if((value&q.mask)!=(q.value&q.mask))return false;}
 p.final=p.lethal=true;rule.active=false;return true;
}
int aiVirtual(uint32_t address){address&=0xffffff;return address>=0x660000&&address<0x664000&&!((address-0x660000)&0x3ff)?(address-0x660000)/0x400:-1;}
int aiOwner(cps2recomp::M68K &c,uint32_t object){int slot=aiSlot(object);if(slot>=0)return slot;return aiSlot(0xff0000|machine->Read16(object+0x26));}
bool aiFighterSet(int set,int slot){return slot==0?set>=1&&set<=5:set>=16&&set<=20;}
// CPS2 DrawObjects subtracts this value from its first source column.
int aiRasterOffset(uint32_t,uint16_t,int){return -ai.renderOffset;}
 bool aiHide(uint32_t,uint16_t attrs){
 const int set=attrs&31;
 if(ai.renderMode==2||ai.renderMode==3)return !aiFighterSet(set,ai.renderMode-2);
 if(ai.renderMode==4)return !(set==7||set==8||set==12||set==13||set==25);
 if(ai.renderMode==1)return aiFighterSet(set,0)||aiFighterSet(set,1)||(set!=10&&set!=14&&set!=11&&set<26);
 return ai.enabled&&((ai.hidden[0]&&aiFighterSet(set,0))||(ai.hidden[1]&&aiFighterSet(set,1)));
}
// Original KO voice selection (079CDC) is queued on the accepted fatal
// impact, before this physical frame reaches the sound board. Its ordinary
// later079CDC or07A2AC invocation is suppressed, without replacing samples.
void aiFinalVoice(cps2recomp::M68K &c,int victim){
 if(!aiValidSlot(victim)||ai.mode[victim]==1||ai.voiceIssued[victim])return;
 const auto kept=c.Keep();const auto pc=c.pc;const auto cycles=c.cycles,budget=c.budget;const auto wait=c.busWait;const auto waits=c.waitsCounted;
 std::array<uint8_t,20> scratch{};for(int n=0;n<20;n++)scratch[n]=machine->Read8(0xff0a66+n);
 c.a[5]=0xff8000;c.a[6]=aiPlayer(victim);c.d[3]=0;ai.voiceCalling=true;c.CallGuest(0x79cdc);ai.voiceCalling=false;ai.voiceIssued[victim]=true;
 for(int n=0;n<20;n++)machine->Write8(0xff0a66+n,scratch[n]);
 c.PutBack(kept);c.pc=pc;c.cycles=cycles;c.budget=budget;c.busWait=wait;c.waitsCounted=waits;
}
void aiPush(cps2recomp::M68K &c,int victim,uint32_t source){
 if(victim<0)return;auto &p=ai.pending[victim];if(!p.active)return;const auto base=aiPlayer(victim);
 const int hp=static_cast<int16_t>(machine->Read16(base+0x2a));
 const bool strike=source==0xbe678||source==0xbebda;const bool blocked=strike&&machine->Read8(base+0x49)!=0;
 const int taken=std::max(0,p.hp-std::max(-1,hp));if(!taken&&!p.lethal&&!blocked){p={};return;}
 const int owner=p.owner>=0?p.owner:1-victim;if(!blocked&&taken)ai.contacts[owner]++;
 if(source==0xbe678&&!p.projectile&&aiValidSlot(owner)&&ai.twoHit[owner]){const auto a=aiPlayer(owner);const uint32_t frame=(static_cast<uint32_t>(machine->Read16(a+0x1a))<<16)|machine->Read16(a+0x1c);if(machine->Read8(a+0x391)==9&&machine->Read8(a+3)==10&&machine->Read8(a+0x186)==2&&machine->Read8(a+0x187)==4&&(frame==0x15bb6a||frame==0x1ed31c))ai.kneeAccepted[owner]=true;}
 if(strike&&!p.projectile&&!blocked&&aiValidSlot(owner)&&ai.strikeBudget[owner].active)ai.strikeBudget[owner].remaining=std::max(0,ai.strikeBudget[owner].remaining-taken);
 AIContact e{static_cast<int32_t>(++ai.serial),static_cast<int32_t>(machine->frame),owner,victim,taken,blocked,p.requested,p.lethal,p.projectile,static_cast<int32_t>(source),p.object,p.final};
 if(e.final&&hp<0&&!blocked)aiFinalVoice(c,victim);
 AIContactMotion motion{e.serial,victim,p.motion[0],p.motion[1],p.motion[2],p.motion[3],p.motion[4],p.motion[5]};
 if(ai.count<64){ai.events[ai.count]=e;ai.contactMotion[ai.count++]=motion;}else{std::move(ai.events.begin()+1,ai.events.end(),ai.events.begin());ai.events.back()=e;std::move(ai.contactMotion.begin()+1,ai.contactMotion.end(),ai.contactMotion.begin());ai.contactMotion.back()=motion;}
 const int object=aiVirtual(c.a[6]);if(object>=0&&ai.objects[object].active)ai.objects[object].accepted=ai.objects[object].serial;if(!strike)ai.deferred[victim]=0;
 p={};
}
}
namespace cps2recomp {
void AIObserveObjectWrite(M68K &c,uint32_t address,uint16_t value,int bank){if(!ai.enabled)return;const bool source=c.pc>=0xc6d98&&c.pc<=0xc8452;const auto record=c.a[1]&0xffffff;const int owner=source?aiSlot(record):-1;int objectOwner=owner;if(source&&objectOwner<0&&record>=0xff97a2&&record<0xff9da2&&!((record-0xff97a2)%0xc0))objectOwner=aiSlot(0xff0000|machine->Read16(record+0x26));ai.bodyOwners[bank][(address&0x1fff)/8]=owner+1;ai.objectOwners[bank][(address&0x1fff)/8]=objectOwner+1;if(!ai.probeObjects||ai.objectWrites.size()>=4096*9)return;const int32_t data[]={static_cast<int32_t>(machine->frame),static_cast<int32_t>(address),bank,static_cast<int32_t>(c.pc),static_cast<int32_t>(c.a[6]),static_cast<int32_t>(c.a[0]),static_cast<int32_t>(c.a[1]),static_cast<int32_t>(c.a[3]),value};ai.objectWrites.insert(ai.objectWrites.end(),data,data+9);}
// Missing original static translation reached by Akuma's multi-hit red
// projectile continuation. Source PC07585E..07588A, reviewed instruction-for-
// instruction against the original decrypted program. No opcode interpreter.
void AIOriginal07585E(M68K &c){
 using namespace native;
 switch(c.pc){case 0x7585e:goto start;case 0x75866:goto range;case 0x7587e:goto animation;case 0x7588a:goto done;default:NotHere(c,0x7585e);}
 start: BLOCK(entry07585E,0x7585eu)
 {const auto value=R16(c,c.a[6]+0x80);Set16(c.d[0],value);c.Logic(value,1);c.cycles+=12;}c.cycles+=c.busWait*3u;
 if(!c.flagN){c.cycles+=10;goto range;}c.cycles+=8;{const auto value=c.Sub(0,c.d[0]&65535,1,false,false);Set16(c.d[0],value);c.cycles+=4;}
 range: BLOCK(entry075866,0x75866u)
 c.Sub(c.d[0]&65535,0xc0,1,false,false,false);c.cycles+=8;
 if(c.flagC){c.cycles+=10;goto done;}c.cycles+=8;
 {const auto address=c.a[6]+3;W8(c,address,c.Add(R8(c,address),2,0,false,false));c.cycles+=16;}c.cycles+=c.busWait*4u;
 c.a[0]=0x75914;c.cycles+=8;c.cycles+=c.busWait*2u;c.d[0]=0;c.Logic(0,2);c.cycles+=4;
 c.Logic(R8(c,c.a[6]+0x46),0);c.cycles+=12;c.cycles+=c.busWait*3u;
 if(!c.flagN){c.cycles+=10;goto animation;}c.cycles+=8;c.d[0]=8;c.Logic(8,2);c.cycles+=4;
 animation: BLOCK(entry07587E,0x7587eu)
 {const auto value=R16(c,c.a[0]+S16(c.d[0]));Set16(c.d[0],value);c.Logic(value,1);c.cycles+=14;}c.cycles+=c.busWait*3u;
 c.a[0]+=S16(c.d[0]);c.cycles+=12;c.cycles+=c.busWait*2u;c.pc=0x758fa;c.cycles+=10;return;
 done: BLOCK(entry07588A,0x7588au)
 c.pc=c.Pop32();c.cycles+=16;return;
}
bool AINativeHook(M68K &c,uint32_t address){
 if(!ai.enabled)return false;
 using namespace native;
 if(address==0x79cdc||address==0x7a2ac){const int slot=aiSlot(c.a[6]);if(slot>=0)ai.facts[10+slot]++;if(slot>=0&&ai.voiceIssued[slot]&&!ai.voiceCalling&&static_cast<int16_t>(machine->Read16(aiPlayer(slot)+0x2a))<0){ai.facts[14+slot]++;c.pc=c.Pop32();c.cycles+=16;return true;}return false;}
 // Extend the original projectile-threat query with independently admitted AI
 // objects. The surrounding original guard controller still checks direction,
 // posture, range and attack recovery; collision/damage stays in BEB0E.
 if(address==0x7afba){const int slot=aiSlot(c.a[6]);if(slot<0)return false;const int x=static_cast<int16_t>(machine->Read16(aiPlayer(slot)+6));for(int n=0;n<16;n++){const auto &o=ai.objects[n];if(!o.active||o.owner==slot||o.accepted==o.serial||o.id==90+o.owner)continue;const auto p=0x660000+n*0x400;const int dx=static_cast<int16_t>(machine->Read16(p+6))-x;const bool face=machine->Read8(p+0x12)!=0;const int range=dx<0?(face?224:112):(face?112:224);if(std::abs(dx)<=range){c.d[0]=1;c.Logic(1,2);c.pc=c.Pop32();c.cycles+=16;return true;}}return false;}
 if(address==0x863e0){const int slot=aiSlot(c.a[6]);if(slot>=0&&ai.kenHeat[slot]&&!ai.admitting[slot]&&machine->Read8(c.a[6]+0x391)==4&&!machine->Read8(c.a[6]+0x3b6)&&!machine->Read8(c.a[6]+0x3bd)){const int selector=machine->Read8(c.a[6]+0x88);if(selector==8||selector==10||selector==12){if(ai.kenHeat[slot]&2){c.pc=0x44ec;return true;}machine->Write8(c.a[6]+0x88,8);}}return false;}
 if(address==0xbf662){for(int owner=0;owner<2;owner++)if(ai.combo[owner]&&(ai.mode[1-owner]==1||ai.mode[1-owner]==2)&&!machine->Read8(aiPlayer(0)+0x63)&&!machine->Read8(aiPlayer(1)+0x63)){machine->Write16((c.a[5]-0x5678)&0xffffff,0);c.pc=c.Pop32();c.cycles+=16;return true;}return false;}
 if(address==0xbf558){const int slot=aiSlot(c.a[2]);if(slot>=0&&ai.hurtFallback[slot]){const auto p=aiPlayer(slot);const uint32_t f=(static_cast<uint32_t>(machine->Read16(p+0x1a))<<16)|machine->Read16(p+0x1c);
   if(!machine->Read8(f+8)&&!machine->Read8(f+9)&&!machine->Read8(f+10)){c.a[4]=aiExtraBase+0x7f00+slot*16;c.d[0]=1;c.d[1]=0;c.Logic(1,2);c.pc=c.Pop32();c.cycles+=80;return true;}}
  return false;
 }
 if(address==0x4a58){const int victim=aiSlot(c.a[3]);if(victim>=0){const int hp=static_cast<int16_t>(machine->Read16(aiPlayer(victim)+0x2a)),requested=c.d[4]&65535;ai.capture[victim]={};if(!ai.protect[victim]){auto &p=ai.capture[victim];p.active=true;p.hp=hp;aiCaptureMotion(p,victim);p.requested=requested;p.owner=aiSlot(c.a[6]);}else if(hp>=0&&requested>=hp){ai.deferred[victim]=requested;c.d[4]=(c.d[4]&0xffff0000)|std::max(0,hp-1);}}return false;}
 if(address==0x4a9a||address==0x4a9c||address==0x4a9e){const int victim=aiSlot(c.a[3]);if(victim>=0){auto &p=ai.capture[victim];if(address==0x4a9a&&p.active&&p.hp>=0&&static_cast<int16_t>(machine->Read16(aiPlayer(victim)+0x2a))<0){ai.pending[victim]=p;ai.pending[victim].lethal=true;aiPush(c,victim,address);}p={};}return false;}
 if(address==0x4c88){const int owner=aiSlot(c.a[6]),victim=owner>=0?1-owner:-1;if(victim<0)return false;auto &p=ai.pending[victim];p={};p.active=true;p.hp=static_cast<int16_t>(machine->Read16(aiPlayer(victim)+0x2a));aiCaptureMotion(p,victim);p.owner=owner;p.requested=machine->Read16(aiPlayer(victim)+0x78);if(ai.deferred[victim]){p.requested=ai.deferred[victim];p.lethal=true;}
  if(aiFinal(c,victim,false,address)){machine->Write16(aiPlayer(victim)+0x78,std::max(p.requested,p.hp+1));return false;}if(ai.protect[victim]&&p.hp>=0&&p.requested>=p.hp){p.lethal=true;machine->Write16(aiPlayer(victim)+0x78,std::max(0,p.hp-1));}return false;}
 if(address==0x4cb4){aiPush(c,aiSlot(c.a[3]),address);return false;}
 if(address==0x48fe||address==0x49a2||address==0x4d96||address==0x4eaa){const int victim=aiSlot(c.a[3]);if(victim<0)return false;auto &p=ai.pending[victim];p={};p.active=true;p.hp=static_cast<int16_t>(machine->Read16(aiPlayer(victim)+0x2a));aiCaptureMotion(p,victim);p.owner=aiSlot(c.a[6]);p.requested=c.d[4]&65535;
  if(aiFinal(c,victim,false,address)){c.d[4]=(c.d[4]&0xffff0000)|std::max(p.requested,p.hp+1);return false;}if(ai.protect[victim]&&p.hp>=0&&p.requested>=p.hp){p.lethal=true;c.d[4]=(c.d[4]&0xffff0000)|std::max(0,p.hp-1);}return false;}
 if(address==0x4912||address==0x49b8||address==0x4df2||address==0x4ec4){aiPush(c,aiSlot(c.a[3]),address);return false;}
 if(address==0x7ab2e||address==0x7ab62){const int victim=aiSlot(c.a[6]);if(victim<0)return false;auto &p=ai.pending[victim];p={};p.active=true;p.hp=static_cast<int16_t>(machine->Read16(aiPlayer(victim)+0x2a));aiCaptureMotion(p,victim);p.owner=1-victim;p.requested=machine->Read16(c.a[6]+0x78);if(ai.deferred[victim]){p.requested=ai.deferred[victim];p.lethal=true;}
  if(aiFinal(c,victim,false,address)){machine->Write16(c.a[6]+0x78,std::max(p.requested,p.hp+1));return false;}if(ai.protect[victim]&&p.hp>=0&&p.requested>=p.hp){p.lethal=true;machine->Write16(c.a[6]+0x78,std::max(0,p.hp-1));}return false;}
 if(address==0x7ab58||address==0x7ab8e){aiPush(c,aiSlot(c.a[6]),address);return false;}
 if(address==0x782d4||address==0x7bc12){const int slot=aiSlot(c.a[6]);if(slot<0)return false;if(static_cast<int16_t>(machine->Read16(aiPlayer(slot)+0x2a))>=0)ai.voiceIssued[slot]=false;
  if(machine->Read8(aiPlayer(slot)+3)!=10)ai.kneeAccepted[slot]=ai.legAccepted[slot]=false;
  if(ai.combo[slot]){const auto p=aiPlayer(slot);const uint32_t frame=(static_cast<uint32_t>(machine->Read16(p+0x1a))<<16)|machine->Read16(p+0x1c);if(frame>=0x100&&frame<0x400000&&!machine->Read8(frame+12))ai.windowGap[slot]=true;}
  if(ai.mode[slot]==1||ai.mode[slot]==2){c.pc=c.Pop32();c.cycles+=16;return true;}
  if(ai.mode[slot]==3){if(address==0x782d4&&ai.redirect[slot]){ai.redirect[slot]=false;return false;}
   if(ai.scriptedAt[slot]==machine->frame){c.pc=c.Pop32();c.cycles+=16;return true;}
   const uint16_t raw=machine->players[slot],keys=(raw&0x7f)|((raw&0x380)<<1);machine->Write16(aiPlayer(slot)+0x394,ai.scriptedInput[slot]);machine->Write16(aiPlayer(slot)+0x392,keys);ai.scriptedInput[slot]=keys;ai.scriptedAt[slot]=machine->frame;
   if(address==0x7bc12){ai.redirect[slot]=true;c.pc=0x782d4;return true;}
  }return false;
 }
 if(address==0xbe580||address==0xbeb0e){const int owner=aiOwner(c,c.a[6]),victim=address==0xbeb0e&&owner>=0?1-owner:aiSlot(c.a[2]);if(victim<0)return false;
  if(machine->frame<ai.invul[victim]){c.pc=c.Pop32();c.cycles+=16;return true;}
  if(address==0xbe580&&owner>=0&&ai.twoHit[owner]&&ai.kneeAccepted[owner]&&!ai.legAccepted[owner]&&!machine->Read8(aiPlayer(owner)+0x63)){const auto a=aiPlayer(owner);const uint32_t frame=(static_cast<uint32_t>(machine->Read16(a+0x1a))<<16)|machine->Read16(a+0x1c);if(machine->Read8(a+0x391)==9&&machine->Read8(a+3)==10&&machine->Read8(a+0x186)==2&&machine->Read8(a+0x187)==4&&(frame==0x15bb82||frame==0x1ed334)){machine->Write8(aiPlayer(victim)+0x4a,0);ai.legAccepted[owner]=true;}}
  if(address==0xbe580&&owner>=0&&ai.combo[owner]&&ai.mode[owner]!=1&&static_cast<int16_t>(machine->Read16(aiPlayer(victim)+0x2a))>=0){
   const int id=machine->Read8(c.a[3]+5),group=id&128?machine->Read8(c.a[3]):id;const bool fresh=!ai.window[owner]||ai.windowGap[owner]||group!=ai.windowGroup[owner];
   if(fresh){machine->Write8(aiPlayer(victim)+0x4a,0);machine->Write8(aiPlayer(victim)+0x1a1,0);machine->Write8(aiPlayer(victim)+0x1b3,0);machine->Write8(aiPlayer(victim)+0x1bf,0);}ai.window[owner]=c.a[3];ai.windowGroup[owner]=group;ai.windowGap[owner]=false;
  }
  auto &p=ai.pending[victim];p={};p.active=true;p.hp=static_cast<int16_t>(machine->Read16(aiPlayer(victim)+0x2a));aiCaptureMotion(p,victim);p.owner=aiOwner(c,c.a[6]);p.projectile=address==0xbeb0e;const int object=aiVirtual(c.a[6]);p.object=object>=0?ai.objects[object].id:p.projectile?static_cast<int32_t>(c.a[6]&0xffffff):0;return false;
 }
 if(address==0xbe646||address==0xbeba6){const int victim=aiSlot(c.a[2]);if(victim<0)return false;auto &p=ai.pending[victim];
  const int owner=aiOwner(c,c.a[6]),object=aiVirtual(c.a[6]);const bool held=object>=0&&ai.objects[object].active&&aiValidSlot(owner)&&ai.mode[owner]==1&&ai.objects[object].id==90+owner&&machine->Read8(c.a[6]+0x3f1);if(held)machine->Write8(aiPlayer(victim)+0x49,0);const bool blocked=machine->Read8(aiPlayer(victim)+0x49)!=0;
  if(owner>=0&&!p.projectile&&ai.mode[owner]==1&&ai.damage[owner]>0)c.d[6]=(c.d[6]&0xffff0000)|(blocked?0:std::min(999,ai.damage[owner]));
  if(object>=0&&ai.objects[object].active)c.d[6]=(c.d[6]&0xffff0000)|(blocked?0:ai.objects[object].damage);
  else if(owner>=0&&p.projectile)c.d[6]=(c.d[6]&0xffff0000)|std::clamp(static_cast<int>(c.d[6]&65535)*ai.projectileNumerator[owner]/ai.projectileDenominator[owner],0,999);
  else if(owner>=0&&!p.projectile&&ai.mode[owner]!=1){const bool blocked=machine->Read8(aiPlayer(victim)+0x49)!=0;auto &budget=ai.strikeBudget[owner];if(budget.active){const int id=machine->Read8(c.a[3]+5),value=blocked?budget.blocked:id==budget.finalId?budget.remaining:std::min(budget.early,budget.remaining);c.d[6]=(c.d[6]&0xffff0000)|value;}else if(ai.nativeDamage[owner]>=0&&!blocked)c.d[6]=(c.d[6]&0xffff0000)|ai.nativeDamage[owner];}
  p.requested=c.d[6]&65535;const int hp=static_cast<int16_t>(machine->Read16(aiPlayer(victim)+0x2a));
  if(aiFinal(c,victim,machine->Read8(aiPlayer(victim)+0x49)!=0,address)){c.d[6]=(c.d[6]&0xffff0000)|std::max(p.requested,hp+1);return false;}if(ai.protect[victim]&&hp>=0&&p.requested>=hp){p.lethal=true;c.d[6]=(c.d[6]&0xffff0000)|std::max(0,hp-1);}return false;
 }
 if(address==0xbe678||address==0xbebda){aiPush(c,aiSlot(c.a[2]),address);return false;}
 return false;
}
}
extern "C" {
EMSCRIPTEN_KEEPALIVE int ssf_ai_enable(int enabled){
 if(!machine)return 0;ai=AIExtension();ai.enabled=enabled!=0;
 if(ai.enabled){ai.extra.program.resize(65536);machine->SetExtraProgram(&ai.extra,aiExtraBase);ai.raster.SetGraphics(rom.graphics.data(),rom.graphics.size());machine->video.markObjects=true;machine->video.hideObject=aiHide;}
 else{machine->SetExtraProgram(nullptr,0);machine->nativeVideo.recording=false;machine->video.markObjects=false;machine->video.hideObject=nullptr;}return 1;
}
EMSCRIPTEN_KEEPALIVE int ssf_ai_mode(int slot,int mode){if(!ai.enabled||!aiValidSlot(slot)||mode<0||mode>3)return 0;if(ai.mode[slot]!=mode){ai.scriptedAt[slot]=~uint64_t(0);ai.redirect[slot]=false;}ai.mode[slot]=mode;ai.hidden[slot]=mode==1;return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_ken_heat(int slot,int enabled){if(!ai.enabled||!aiValidSlot(slot))return 0;ai.kenHeat[slot]=enabled&3;return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_two_hit(int slot,int enabled){if(!ai.enabled||!aiValidSlot(slot))return 0;ai.twoHit[slot]=enabled!=0;ai.kneeAccepted[slot]=ai.legAccepted[slot]=false;return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_combo(int slot,int enabled){if(!ai.enabled||!aiValidSlot(slot))return 0;ai.combo[slot]=enabled!=0;ai.window[slot]=0;ai.windowGroup[slot]=-1;ai.windowGap[slot]=false;return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_hurt_box(int slot,int across,int up,int rx,int ry){if(!ai.enabled||!aiValidSlot(slot))return 0;if(!rx||!ry){ai.hurtFallback[slot]=false;return 1;}if(across< -127||across>127||up< -127||up>127||rx<1||rx>127||ry<1||ry>127)return 0;const int at=0x7f00+slot*16;ai.extra.program[at]=across;ai.extra.program[at+1]=up;ai.extra.program[at+2]=rx;ai.extra.program[at+3]=ry;ai.hurtFallback[slot]=true;return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_protect(int slot,int value){if(!ai.enabled||!aiValidSlot(slot))return 0;ai.protect[slot]=value!=0;return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_hide(int slot,int value){if(!ai.enabled||!aiValidSlot(slot))return 0;ai.hidden[slot]=value!=0;return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_damage(int slot,int damage){if(!ai.enabled||!aiValidSlot(slot)||damage<0||damage>999)return 0;ai.damage[slot]=damage;return 1;}
// QSound's documented music-only stop. Voice/effect channels keep playing.
// LeaveSoundRequest supplies the original mailbox handshake/backpressure.
EMSCRIPTEN_KEEPALIVE int ssf_ai_music_stop(){if(!ai.enabled||!machine)return 0;uint8_t request[16]={0xff,0x05};return machine->LeaveSoundRequest(request)?1:0;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_scroll(int pixels){if(!ai.enabled)return 0;ai.stageShift=pixels;return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_final_rule(int slot,int index,int where,int offset,int size,int mask,int value){
 if(!ai.enabled||!aiValidSlot(slot))return 0;auto &rule=ai.finalRules[slot];if(index== -1){rule={};return 1;}if(index== -2){rule.active=true;return 1;}
 if(index<0||index>3||index!=rule.count||where<0||where>4||(size!=1&&size!=2)||(size==2&&(offset&1))||offset<0||offset+size>(where==0?0x400:where==1?0x400:16))return 0;
 rule.conditions[rule.count++]={where,offset,size,mask,value};return 1;
}
// Enter only an explicitly prepared native special startup. This executes
// the original character dispatcher on the spot, without a board/audio frame.
EMSCRIPTEN_KEEPALIVE int ssf_ai_enter(int slot){
 if(!ai.enabled||!machine||!aiValidSlot(slot)||(ai.mode[slot]!=0&&ai.mode[slot]!=3)||machine->Read16(0xff8004)!=4||machine->Read16(0xff8008)!=10)return 0;
 const auto p=aiPlayer(slot),other=aiPlayer(1-slot);if(machine->Read8(p+2)!=2||machine->Read8(p+3)!=12)return 0;const uint32_t beforeFrame=(static_cast<uint32_t>(machine->Read16(p+0x1a))<<16)|machine->Read16(p+0x1c);
 const auto savedRam=machine->ram,savedVideo=machine->videoRam,savedObjects=machine->objectRam,savedExtra=machine->extraRam;const auto savedScriptedAt=ai.scriptedAt[slot];const auto savedScriptedInput=ai.scriptedInput[slot];const auto savedRedirect=ai.redirect[slot];
 std::array<uint8_t,4096> savedSound,savedSound2;std::memcpy(savedSound.data(),machine->soundRam,4096);std::memcpy(savedSound2.data(),machine->soundRam2,4096);const auto beforeSerial=ai.serial;
 auto &c=machine->cpu;const auto kept=c.Keep();const auto pc=c.pc;const auto cycles=c.cycles,budget=c.budget;const auto wait=c.busWait;const auto waits=c.waitsCounted;
 c.a[5]=0xff8000;c.a[6]=p;c.a[4]=c.a[3]=c.a[2]=other;ai.admitting[slot]=true;c.CallGuest(0x782d4);ai.admitting[slot]=false;c.PutBack(kept);c.pc=pc;c.cycles=cycles;c.budget=budget;c.busWait=wait;c.waitsCounted=waits;
 const uint32_t afterFrame=(static_cast<uint32_t>(machine->Read16(p+0x1a))<<16)|machine->Read16(p+0x1c);
 const bool accepted=(machine->Read8(p+3)==12&&(machine->Read8(p+4)>0||afterFrame!=beforeFrame))||machine->Read8(p+0x63)!=0||ai.serial>beforeSerial;
 if(!accepted){std::copy(savedRam.begin(),savedRam.end(),machine->ram.begin());std::copy(savedVideo.begin(),savedVideo.end(),machine->videoRam.begin());std::copy(savedObjects.begin(),savedObjects.end(),machine->objectRam.begin());std::copy(savedExtra.begin(),savedExtra.end(),machine->extraRam.begin());std::memcpy(machine->soundRam,savedSound.data(),4096);std::memcpy(machine->soundRam2,savedSound2.data(),4096);ai.scriptedAt[slot]=savedScriptedAt;ai.scriptedInput[slot]=savedScriptedInput;ai.redirect[slot]=savedRedirect;}return accepted;
}
// Authored AI finisher normal substep: original actor controller and original
// one-way collision only. Board/audio/stage/round clocks never advance here.
EMSCRIPTEN_KEEPALIVE int ssf_ai_combo_step(int slot){
 if(!ai.enabled||!machine||!aiValidSlot(slot)||!ai.combo[slot]||ai.mode[slot]!=3||machine->Read16(0xff8004)!=4||machine->Read16(0xff8008)!=10)return 0;
 const auto p=aiPlayer(slot),other=aiPlayer(1-slot);const int state=machine->Read8(p+3);
 if((state!=10&&(state!=4||!machine->Read8(p+0x18b)))||static_cast<int16_t>(machine->Read16(p+0x2a))<0||static_cast<int16_t>(machine->Read16(other+0x2a))<0||machine->Read8(p+0x63)||machine->Read8(other+0x63))return 0;
 auto &c=machine->cpu;const auto kept=c.Keep();const auto pc=c.pc;const auto cycles=c.cycles,budget=c.budget;const auto wait=c.busWait;const auto waits=c.waitsCounted;
 const auto savedPlayer=machine->players[slot];const auto scriptedAt=ai.scriptedAt[slot];const auto scriptedInput=ai.scriptedInput[slot];const auto redirect=ai.redirect[slot];
 machine->Write8(p+0x47,0);machine->Write8(other+0x47,0);ai.scriptedAt[slot]=~uint64_t(0);ai.scriptedInput[slot]=0;machine->players[slot]=0;
 c.a[5]=0xff8000;c.a[6]=p;c.a[4]=c.a[3]=c.a[2]=other;c.CallGuest(0x782d4);
 c.a[5]=0xff8000;c.a[6]=p;c.a[2]=other;c.CallGuest(0xbe574);
 machine->Write8(p+0x47,0);machine->Write8(other+0x47,0);
 c.PutBack(kept);c.pc=pc;c.cycles=cycles;c.budget=budget;c.busWait=wait;c.waitsCounted=waits;ai.scriptedAt[slot]=scriptedAt;ai.scriptedInput[slot]=scriptedInput;ai.redirect[slot]=redirect;machine->players[slot]=savedPlayer;return 1;
}
// Source hurt-pose admission is allowed only for one real accepted event.
// 0/2 are the native grounded hurt animation selectors at 078F5A; the original
// reaction-motion flags remain those of that actual contact.
EMSCRIPTEN_KEEPALIVE int ssf_ai_reaction(int slot,int serial,int variant){
 if(!ai.enabled||!machine||!aiValidSlot(slot)||serial<=0||static_cast<uint32_t>(serial)<=ai.reacted[slot]||variant<0||variant>2)return 0;
 const AIContact *hit=nullptr;for(int n=ai.count-1;n>=0;n--)if(ai.events[n].serial==serial&&ai.events[n].victim==slot){hit=&ai.events[n];break;}
 if(!hit||hit->blocked||(!hit->damage&&!hit->lethal)||hit->frame+1<static_cast<int>(machine->frame))return 0;
 const auto p=aiPlayer(slot);const int hp=static_cast<int16_t>(machine->Read16(p+0x2a));if(hp<0)return 0;
 machine->Write8(p+0x123,0);machine->Write8(p+0x124,0);machine->Write8(p+0x1f0,0);machine->Write16(p+0x5e,0);machine->Write16(p+0x2c,hp+1);if(variant<2)machine->Write8(p+0x4b,variant*2);
 auto &c=machine->cpu;const auto kept=c.Keep();const auto pc=c.pc;const auto cycles=c.cycles,budget=c.budget;const auto wait=c.busWait;const auto waits=c.waitsCounted;
 c.a[5]=0xff8000;c.a[6]=p;c.a[4]=c.a[3]=c.a[2]=aiPlayer(1-slot);c.CallGuest(0x7ac78);c.PutBack(kept);c.pc=pc;c.cycles=cycles;c.budget=budget;c.busWait=wait;c.waitsCounted=waits;ai.reacted[slot]=serial;return 1;
}
// A real confirmed normal may cancel into the original jump/air-normal input
// path. Fresh user edges and queued hitstop are managed by the caller; the native
// boundary independently checks contact provenance, one-shot ownership and state.
EMSCRIPTEN_KEEPALIVE int ssf_ai_confirm_action(int slot,int serial,int button,int direction){
 if(!ai.enabled||!machine||!aiValidSlot(slot)||serial<=0||button< -1||button>5||ai.combo[slot]||(ai.mode[slot]!=0&&ai.mode[slot]!=3)||machine->Read16(0xff8004)!=4||machine->Read16(0xff8008)!=10)return 0;
 const auto p=aiPlayer(slot),other=aiPlayer(1-slot);const int current=machine->Read8(p+3);if(static_cast<int16_t>(machine->Read16(p+0x2a))<0||machine->Read8(p+0x47)||machine->Read8(p+0x63)||machine->Read8(other+0x63))return 0;
 const bool jump=button<0;if(jump?(current!=10||machine->Read16(p+10)!=40):(current!=4||machine->Read16(p+10)<=40))return 0;auto &used=jump?ai.confirmedJump[slot]:ai.confirmedNormal[slot];if(static_cast<uint32_t>(serial)<=used)return 0;
 const AIContact *hit=nullptr;for(int n=ai.count-1;n>=0;n--)if(ai.events[n].attacker==slot){hit=&ai.events[n];break;}if(!hit||hit->serial!=serial||hit->blocked||hit->projectile||hit->source!=0xbe678||!hit->damage||hit->frame+64<static_cast<int>(machine->frame))return 0;
 const auto savedRam=machine->ram,savedVideo=machine->videoRam,savedObjects=machine->objectRam,savedExtra=machine->extraRam;std::array<uint8_t,4096> savedSound,savedSound2;std::memcpy(savedSound.data(),machine->soundRam,4096);std::memcpy(savedSound2.data(),machine->soundRam2,4096);const auto savedPlayer=machine->players[slot];const auto savedAt=ai.scriptedAt[slot];const auto savedInput=ai.scriptedInput[slot];const auto savedRedirect=ai.redirect[slot];
 auto &c=machine->cpu;const auto kept=c.Keep();const auto pc=c.pc;const auto cycles=c.cycles,budget=c.budget;const auto wait=c.busWait;const auto waits=c.waitsCounted;const uint32_t beforeFrame=(static_cast<uint32_t>(machine->Read16(p+0x1a))<<16)|machine->Read16(p+0x1c);
 machine->Write8(p+3,jump?0:4);machine->Write8(p+4,jump?0:2);machine->Write8(p+5,0);machine->Write8(p+0x18b,0);const int horizontal=direction<0?machine->players[slot]&3:direction&3;const uint16_t key=horizontal|(jump?8:button<3?16<<button:256<<(button-3));machine->Write16(p+0x392,key);machine->Write16(p+0x394,0);
 bool accepted=false;for(int t=0;t<5;t++){ai.scriptedAt[slot]=~uint64_t(0);if(ai.mode[slot]==3)machine->players[slot]=horizontal|(jump?8:button<3?16<<button:128<<(button-3));c.a[5]=0xff8000;c.a[6]=p;c.a[4]=c.a[3]=c.a[2]=other;c.CallGuest(0x782d4);const uint32_t frame=(static_cast<uint32_t>(machine->Read16(p+0x1a))<<16)|machine->Read16(p+0x1c);accepted=machine->Read8(p+3)==4&&(jump?machine->Read8(p+0x181)&&static_cast<int16_t>(machine->Read16(p+0x3e))>0:machine->Read8(p+0x18b)&&frame!=beforeFrame);if(accepted)break;}
 c.PutBack(kept);c.pc=pc;c.cycles=cycles;c.budget=budget;c.busWait=wait;c.waitsCounted=waits;ai.scriptedAt[slot]=savedAt;ai.scriptedInput[slot]=savedInput;ai.redirect[slot]=savedRedirect;machine->players[slot]=savedPlayer;
 if(!accepted){std::copy(savedRam.begin(),savedRam.end(),machine->ram.begin());std::copy(savedVideo.begin(),savedVideo.end(),machine->videoRam.begin());std::copy(savedObjects.begin(),savedObjects.end(),machine->objectRam.begin());std::copy(savedExtra.begin(),savedExtra.end(),machine->extraRam.begin());std::memcpy(machine->soundRam,savedSound.data(),4096);std::memcpy(machine->soundRam2,savedSound2.data(),4096);return 0;}used=serial;return 1;
}
// Read-only native normal plan: actual input admission, then original animation
// steps to its first active source box. All mutable board/CPU state is restored.
EMSCRIPTEN_KEEPALIVE const int32_t*ssf_ai_predict_normal(int slot,int button,int posture,int gap){
 std::fill(ai.prediction,ai.prediction+8,0);if(!ai.enabled||!machine||!aiValidSlot(slot)||button<0||button>5||posture<0||posture>2||gap<16||gap>256)return ai.prediction;
 const uint32_t p=aiPlayer(slot),other=aiPlayer(1-slot),oldFrame=(static_cast<uint32_t>(machine->Read16(p+0x1a))<<16)|machine->Read16(p+0x1c);if(oldFrame<0x100||oldFrame>=0x400000)return ai.prediction;
 const auto savedRam=machine->ram,savedVideo=machine->videoRam,savedObjects=machine->objectRam,savedExtra=machine->extraRam;std::array<uint8_t,4096> savedSound,savedSound2;std::memcpy(savedSound.data(),machine->soundRam,4096);std::memcpy(savedSound2.data(),machine->soundRam2,4096);
 auto &c=machine->cpu;const auto kept=c.Keep();const auto pc=c.pc;const auto cycles=c.cycles,budget=c.budget;const auto wait=c.busWait;const auto waits=c.waitsCounted;ai.enabled=false;
 const auto read32=[&](uint32_t address){return(static_cast<uint32_t>(machine->Read16(address))<<16)|machine->Read16(address+2);};
 const auto call=[&](uint32_t address){c.a[5]=0xff8000;c.a[6]=p;c.a[4]=c.a[3]=c.a[2]=other;c.CallGuest(address);};
 for(uint32_t o=0x80;o<0x100;o++)machine->Write8(p+o,0);
 machine->Write8(p+0x38e,1);machine->Write8(p+3,posture==2?4:posture==1?2:0);machine->Write8(p+4,posture==2?2:0);machine->Write8(p+5,0);machine->Write8(p+0x181,posture==2?1:0);machine->Write8(p+0x18b,0);machine->Write8(p+0x47,0);machine->Write8(p+0x63,0);
 for(uint32_t o=0x3c;o<=0x42;o+=2)machine->Write16(p+o,0);machine->Write16(p+10,posture==2?136:40);machine->Write16(p+12,0);
 const int x=static_cast<int16_t>(machine->Read16(p+6)),direction=machine->Read8(p+0x12)?1:-1;machine->Write16(other+6,x+direction*gap);machine->Write16(other+8,0);
 const uint16_t key=button<3?16<<button:256<<(button-3);machine->Write16(p+0x392,key|(posture==1?4:0));machine->Write16(p+0x394,0);
 bool admitted=false;for(int i=0;i<5;i++){call(0x782d4);const int state=machine->Read8(p+3);admitted=state==10&&machine->Read8(p+4)>0||state==4&&machine->Read8(p+0x18b)&&read32(p+0x1a)!=oldFrame;if(admitted||state==12)break;}
 if(admitted)for(int tick=0;tick<180;tick++){const uint32_t frame=read32(p+0x1a),tables=read32(p+0x34);const int index=machine->Read8(frame+12);if(index&&frame<0x400000&&tables<0x400000){const uint32_t box=tables+static_cast<int16_t>(machine->Read16(tables+6))+index*16;const int rx=static_cast<int8_t>(machine->Read8(box+2)),ry=static_cast<int8_t>(machine->Read8(box+3));if(rx>0&&ry>0){const int id=machine->Read8(box+5);ai.prediction[0]=1;ai.prediction[1]=(id&128)?-id:static_cast<int8_t>(machine->Read8(box));ai.prediction[2]=static_cast<int8_t>(machine->Read8(box+1));ai.prediction[3]=rx;ai.prediction[4]=ry;ai.prediction[5]=tick;ai.prediction[6]=frame;ai.prediction[7]=box;break;}}call(0x2ee2);}
 c.PutBack(kept);c.pc=pc;c.cycles=cycles;c.budget=budget;c.busWait=wait;c.waitsCounted=waits;std::copy(savedRam.begin(),savedRam.end(),machine->ram.begin());std::copy(savedVideo.begin(),savedVideo.end(),machine->videoRam.begin());std::copy(savedObjects.begin(),savedObjects.end(),machine->objectRam.begin());std::copy(savedExtra.begin(),savedExtra.end(),machine->extraRam.begin());std::memcpy(machine->soundRam,savedSound.data(),4096);std::memcpy(machine->soundRam2,savedSound2.data(),4096);ai.enabled=true;return ai.prediction;
}
EMSCRIPTEN_KEEPALIVE const uint32_t*ssf_ai_fingerprint(){
 if(!ai.enabled||!machine)return nullptr;uint64_t h=14695981039346656037ull;auto add=[&](const void *data,size_t length){const auto *p=static_cast<const uint8_t*>(data);for(size_t i=0;i<length;i++){h^=p[i];h*=1099511628211ull;}};auto done=[&](int n){ai.fingerprint[n*2]=h;ai.fingerprint[n*2+1]=h>>32;h=14695981039346656037ull;};
 add(machine->ram.data(),machine->ram.size());done(0);add(machine->videoRam.data(),machine->videoRam.size());done(1);add(machine->objectRam.data(),machine->objectRam.size());done(2);add(machine->extraRam.data(),machine->extraRam.size());done(3);add(machine->soundRam,4096);add(machine->soundRam2,4096);done(4);
 auto &c=machine->cpu;add(c.d,sizeof(c.d));add(c.a,sizeof(c.a));const auto sr=c.SR();add(&sr,sizeof(sr));add(&c.pc,sizeof(c.pc));add(&c.cycles,sizeof(c.cycles));add(&c.budget,sizeof(c.budget));add(&c.busWait,sizeof(c.busWait));add(&c.waitsCounted,sizeof(c.waitsCounted));add(&c.waitArmed,sizeof(c.waitArmed));add(&c.waitCycles,sizeof(c.waitCycles));add(&c.waitResume,sizeof(c.waitResume));add(&c.waitStack,sizeof(c.waitStack));done(5);
 add(&machine->frame,sizeof(machine->frame));add(machine->players,sizeof(machine->players));add(machine->audio.data(),machine->audio.size()*sizeof(int16_t));add(&machine->soundCpu.pc,sizeof(machine->soundCpu.pc));add(&machine->soundCpu.cycles,sizeof(machine->soundCpu.cycles));done(6);add(machine->Picture(),static_cast<size_t>(machine->PictureWidth())*224*4);done(7);
 add(&ai.serial,sizeof(ai.serial));add(&ai.count,sizeof(ai.count));add(ai.contactMotion.data(),ai.contactMotion.size()*sizeof(AIContactMotion));add(ai.contacts,sizeof(ai.contacts));add(ai.reacted,sizeof(ai.reacted));add(ai.mode,sizeof(ai.mode));add(ai.voiceIssued,sizeof(ai.voiceIssued));add(&ai.voiceCalling,sizeof(ai.voiceCalling));add(ai.combo,sizeof(ai.combo));add(ai.window,sizeof(ai.window));add(ai.windowGap,sizeof(ai.windowGap));add(ai.windowGroup,sizeof(ai.windowGroup));add(ai.scriptedAt,sizeof(ai.scriptedAt));add(ai.scriptedInput,sizeof(ai.scriptedInput));add(ai.redirect,sizeof(ai.redirect));done(8);add(machine->cpsA,sizeof(machine->cpsA));add(machine->cpsB,sizeof(machine->cpsB));add(machine->objectRegs,sizeof(machine->objectRegs));done(9);return ai.fingerprint;
}
EMSCRIPTEN_KEEPALIVE const uint32_t*ssf_ai_palettes(){if(!ai.enabled||!machine)return nullptr;ai.raster.Upload(machine->video.DecodePalette());return ai.raster.Colours();}
EMSCRIPTEN_KEEPALIVE int ssf_ai_native_damage(int slot,int value){if(!ai.enabled||!aiValidSlot(slot)||value< -1||value>999)return 0;ai.nativeDamage[slot]=value;ai.strikeBudget[slot]={};return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_damage_budget(int slot,int total,int early,int finalId,int blocked){if(!ai.enabled||!aiValidSlot(slot)||total<0||total>999||early<0||early>total||finalId<0||finalId>255||blocked<0||blocked>999)return 0;ai.nativeDamage[slot]=-1;ai.strikeBudget[slot]={true,total,early,finalId,blocked};return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_probe_objects(int enabled){if(!ai.enabled)return 0;ai.probeObjects=enabled!=0;ai.objectWrites.clear();return 1;}
EMSCRIPTEN_KEEPALIVE const int32_t*ssf_ai_object_writes(){ai.objectWriteData[0]=ai.objectWrites.size()/9;std::copy(ai.objectWrites.begin(),ai.objectWrites.end(),ai.objectWriteData+1);return ai.objectWriteData;}
EMSCRIPTEN_KEEPALIVE uint32_t ssf_ai_body_sets(int slot){return aiValidSlot(slot)?ai.bodySets[slot]:0;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_projectile_scale(int slot,int numerator,int denominator){if(!ai.enabled||!aiValidSlot(slot)||numerator<0||numerator>1024||denominator<1||denominator>1024)return 0;ai.projectileNumerator[slot]=numerator;ai.projectileDenominator[slot]=denominator;return 1;}
// Continue a source hurt animation at the floor after an owned air arc. This is
// pose lifecycle only: no health/contact/event or board/audio advancement.
EMSCRIPTEN_KEEPALIVE int ssf_ai_hurt_pose(int slot,int variant){
 if(!ai.enabled||!machine||!aiValidSlot(slot)||variant<0||variant>1||ai.mode[slot]!=2||!ai.combo[1-slot]||static_cast<int16_t>(machine->Read16(aiPlayer(slot)+0x2a))<0)return 0;const auto p=aiPlayer(slot);
 machine->Write8(p+3,14);machine->Write8(p+4,2);machine->Write8(p+0x4b,variant*2);machine->Write8(p+0x55,variant*2);if(static_cast<int16_t>(machine->Read16(p+10))<=40)machine->Write8(p+0x181,0);
 auto &c=machine->cpu;const auto kept=c.Keep();const auto pc=c.pc;const auto cycles=c.cycles,budget=c.budget;const auto wait=c.busWait;const auto waits=c.waitsCounted;c.a[5]=0xff8000;c.a[6]=p;c.d[0]=machine->Read8(p+0x1fd);const int family=0x790d4+variant*2;c.d[1]=(rom.opcodes[family]<<8)|rom.opcodes[family+1];c.CallGuest(0x524e);c.PutBack(kept);c.pc=pc;c.cycles=cycles;c.budget=budget;c.busWait=wait;c.waitsCounted=waits;return 1;
}
// Shift the native physical island between unheld finisher ticks. Logical world
// coordinates are preserved by the JS origin; the next original drawing pass
// sees the translated camera and actors together.
EMSCRIPTEN_KEEPALIVE int ssf_ai_recenter(int center){
 if(!ai.enabled||!machine||center<400||center>880||machine->Read8(aiPlayer(0)+0x63)||machine->Read8(aiPlayer(1)+0x63))return 0;
 const int x0=static_cast<int16_t>(machine->Read16(aiPlayer(0)+6)),x1=static_cast<int16_t>(machine->Read16(aiPlayer(1)+6)),delta=(x0+x1)/2-center;if(std::abs(delta)<96||std::abs(delta)>1024)return 0;
 const auto shift=[&](uint32_t p){const uint32_t x=(static_cast<uint32_t>(machine->Read16(p+6))<<16)|machine->Read16(p+8),next=x-static_cast<int32_t>(delta)*65536;machine->Write16(p+6,next>>16);machine->Write16(p+8,next);};
 for(int i=0;i<2;i++)shift(aiPlayer(i));for(int i=0;i<8;i++){const uint32_t p=0xff97a2+i*0xc0;if(machine->Read8(p)==1)shift(p);}for(int i=0;i<16;i++)if(ai.objects[i].active)shift(0x660000+i*0x400);
 machine->Write16(0xff8ed4,static_cast<int16_t>(machine->Read16(0xff8ed4))-delta);return delta;
}
EMSCRIPTEN_KEEPALIVE int ssf_ai_invulnerable(int slot,int frames){if(!ai.enabled||!aiValidSlot(slot)||frames<0||frames>120)return 0;ai.invul[slot]=machine->frame+frames;return 1;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_write(int address,int size,int value){
 if(!ai.enabled||!machine||(size!=1&&size!=2&&size!=4)||(size>1&&(address&1)))return 0;
 const uint32_t a=static_cast<uint32_t>(address);if(a>0xffffff||a+size<a)return 0;const bool actor=a>=aiBase&&a+size<=aiBase+2*aiStride;
 const bool camera=a>=0xff8ed4&&a+size<=0xff8eda,clock=a>=0xff8dce&&a+size<=0xff8dd0;
 if(a>=aiExtraBase&&a+size<=aiExtraBase+ai.extra.program.size()){for(int n=0;n<size;n++)ai.extra.program[a-aiExtraBase+n]=static_cast<uint8_t>(value>>((size-1-n)*8));return 1;}
 if(!actor&&!camera&&!clock)return 0;
 if(size==1)machine->Write8(a,value);else if(size==2)machine->Write16(a,value);else{machine->Write16(a,value>>16);machine->Write16(a+2,value);}return 1;
}
EMSCRIPTEN_KEEPALIVE int ssf_ai_cancel(int slot){
 if(!ai.enabled||!aiValidSlot(slot))return 0;const uint32_t p=aiPlayer(slot);
 if(machine->Read8(p+3)!=10||machine->Read16(p+10)!=40||machine->Read8(p+0x63))return 0;
 machine->Write8(p+3,0);machine->Write8(p+4,0);machine->Write8(p+0x18b,0);return 1;
}
EMSCRIPTEN_KEEPALIVE int ssf_ai_release(int slot){
 if(!ai.enabled||!aiValidSlot(slot))return 0;const uint32_t p=aiPlayer(slot);ai.mode[slot]=0;ai.voiceIssued[slot]=false;ai.protect[slot]=0;ai.hidden[slot]=0;ai.deferred[slot]=0;ai.finalRules[slot]={};ai.kenHeat[slot]=ai.admitting[slot]=ai.combo[slot]=ai.hurtFallback[slot]=ai.redirect[slot]=ai.twoHit[slot]=ai.kneeAccepted[slot]=ai.legAccepted[slot]=false;ai.confirmedJump[slot]=ai.confirmedNormal[slot]=0;ai.window[slot]=0;ai.windowGroup[slot]=-1;ai.windowGap[slot]=false;ai.scriptedAt[slot]=~uint64_t(0);
 machine->Write8(p+3,0);machine->Write8(p+4,0);machine->Write8(p+0x47,0);machine->Write8(p+0x49,0);machine->Write8(p+0x181,0);machine->Write8(p+0x18b,0);
 machine->Write8(p+0x1a1,0);machine->Write8(p+0x1b3,0);machine->Write8(p+0x1bf,0);machine->Write16(p+0x78,0);
 machine->Write16(p+10,40);machine->Write16(p+12,0);for(uint32_t o=0x3c;o<=0x42;o+=2)machine->Write16(p+o,0);return 1;
}
EMSCRIPTEN_KEEPALIVE const AIContactMotion*ssf_ai_contact_state(int serial){if(!ai.enabled||serial<=0)return nullptr;for(int n=ai.count-1;n>=0;n--)if(ai.contactMotion[n].serial==serial)return &ai.contactMotion[n];return nullptr;}
EMSCRIPTEN_KEEPALIVE int ssf_ai_event_words(){return 12;}
EMSCRIPTEN_KEEPALIVE int32_t*ssf_ai_events(){ai.eventData[0]=ai.count;for(int n=0;n<ai.count;n++)std::memcpy(ai.eventData+1+n*12,&ai.events[n],48);return ai.eventData;}
EMSCRIPTEN_KEEPALIVE int32_t*ssf_ai_facts(){ai.facts[0]=ai.enabled;for(int i=0;i<2;i++){ai.facts[1+i]=ai.mode[i];ai.facts[3+i]=ai.protect[i];ai.facts[5+i]=ai.hidden[i];ai.facts[8+i]=ai.contacts[i];}ai.facts[7]=ai.serial;ai.facts[12]=ai.voiceIssued[0];ai.facts[13]=ai.voiceIssued[1];return ai.facts;}
// Independent world-space objects use the original native projectile resolver.
// This runs only its collision routine; no board frame, stage or sound clock advances.
EMSCRIPTEN_KEEPALIVE int ssf_ai_projectile(int id,int owner,int x,int y,int rx,int ry,int damage,int serial,int flags){
 if(!ai.enabled||!machine||id<1||!aiValidSlot(owner)||rx<1||rx>127||ry<1||ry>127||damage<1||damage>999||serial<0)return 0;
 int index=-1;for(int n=0;n<16;n++)if(ai.objects[n].active&&ai.objects[n].id==id){index=n;break;}
 if(flags&1){if(index>=0)ai.objects[index]={};return 1;}
 if(index<0)for(int n=0;n<16;n++)if(!ai.objects[n].active){index=n;ai.objects[n]={true,id,owner,damage,serial,-1};break;}
 if(index<0)return 0;auto &object=ai.objects[index];if(object.owner!=owner)return 0;if(object.accepted==serial)return 1;object.damage=damage;object.serial=serial;
 const uint32_t p=0x660000+index*0x400;const bool face=object.face<0?machine->Read8(aiPlayer(owner)+0x12)!=0:x==object.x?object.face!=0:x>object.x;object.x=x;object.face=face?1:0;const uint32_t frame=aiExtraBase+0x1000+index*0x100,table=frame+0x20;
 for(int n=0;n<0x400;n++)machine->Write8(p+n,0);
 machine->Write8(p,1);machine->Write8(p+0x12,face?1:0);machine->Write16(p+6,x);machine->Write16(p+10,y+40);machine->Write16(p+0x26,aiPlayer(owner)&65535);machine->Write16(p+0x2a,1);machine->Write8(p+0x4f,0);machine->Write8(p+0x3f0,(flags&2)?1:0);machine->Write8(p+0x3f1,(flags&4)?1:0);
 machine->Write16(p+0x1a,frame>>16);machine->Write16(p+0x1c,frame);machine->Write16(p+0x34,table>>16);machine->Write16(p+0x36,table);
 auto byte=[&](uint32_t address,int value){ai.extra.program[address-aiExtraBase]=static_cast<uint8_t>(value);};
 for(int n=0;n<0x100;n++)byte(frame+n,0);byte(frame+12,1);byte(table+6,0);byte(table+7,16);
 const int record[16]={0,0,rx,ry,0,1+serial%127,0x2a,0,2,0,0,0,0,0,0,0};for(int n=0;n<16;n++)byte(table+32+n,record[n]);
 auto &c=machine->cpu;const auto kept=c.Keep();const auto pc=c.pc;const auto cycles=c.cycles,budget=c.budget;const auto wait=c.busWait;const auto waits=c.waitsCounted;
 c.a[5]=0xff8000;c.a[6]=p;c.CallGuest(0xbeb0e);c.PutBack(kept);c.pc=pc;c.cycles=cycles;c.budget=budget;c.busWait=wait;c.waitsCounted=waits;
 return object.accepted==serial?2:1;
}
EMSCRIPTEN_KEEPALIVE const uint32_t*ssf_ai_render(int top,int height,int side,int mode,int offset){
 if(!ai.enabled||!machine||top< -512||top>224||height<1||height>768||side<0||side>192||mode<0||mode>9||offset< -8192||offset>8192)return nullptr;
 ai.width=384+side*2;ai.height=height;ai.top=top;ai.pixels.resize(static_cast<size_t>(ai.width)*height);auto options=machine->video.Options();options.side=side;options.hideObject=aiHide;options.markObjects=true;options.layerMask=mode>=7?1u<<(mode-6):mode>=2?1:15;if(mode>=7)options.markLayers=options.layerMask;if(offset)options.object=aiRasterOffset;options.objectEntries=nullptr;ai.renderMode=mode;ai.renderOffset=offset;
 ai.raster.Upload(machine->video.DecodePalette());options.hideObject=nullptr;ai.raster.Objects(cps2recomp::native_video::DecodeObjects(machine->ObjectsToCome(),machine->objectRegs),options);
 auto layers=cps2recomp::native_video::DecodeLayers(machine->cpsA,machine->cpsB,machine->objectRegs,rom.board.layerControl);for(int n=0;n<3;n++)layers.scroll[n][0]=static_cast<uint16_t>(layers.scroll[n][0]+offset+((mode==1||mode>=7)?ai.stageShift:0));
 const int bodySlot=mode==5||mode==6?mode-5:-1,bank=static_cast<int>((machine->ObjectsToCome()-machine->objectRam.data())/0x2000);if(bodySlot>=0)ai.bodySets[bodySlot]=0;
 ai.raster.KeepTiles([&](const cps2recomp::native_video::ObjectTile &t){
  if(bodySlot>=0){const bool keep=t.entry<1024&&ai.bodyOwners[bank][t.entry]==bodySlot+1;if(keep)ai.bodySets[bodySlot]|=uint32_t(1)<<(t.attributes&31);return keep;}
  if(mode>=7)return false;const int set=t.attributes&31;int owner=t.entry<1024?static_cast<int>(ai.objectOwners[bank][t.entry])-1:-1;if(owner<0)owner=aiFighterSet(set,0)?0:aiFighterSet(set,1)?1:-1;
  // Native burning actors alternate the shared colour/silhouette palettes 9/15.
  // Their owner is the actual hurt actor at that native object-job position,
  // never whichever fighter happens to use the same shared palette elsewhere.
  if(owner<0&&(set==6||set==9||set==15||set==28||set==29)){int best=1000000;const auto wrap=[](int n){n&=1023;return n>511?n-1024:n;};
   const int tx=wrap(t.x+(t.relative?0:-layers.xOffset))+8,ty=wrap(t.y+(t.relative?0:-layers.yOffset))+8;
   for(int slot=0;slot<2;slot++){const auto p=aiPlayer(slot);const int reaction=machine->Read8(p+0x4b),hurt=machine->Read8(p+3);if((hurt!=14&&hurt!=20)||(reaction!=24&&reaction!=34&&reaction!=42)||((set==6||set==29)&&reaction!=34)||(set==28&&reaction==34))continue;
    const int x=static_cast<int16_t>(machine->Read16(p+6))-static_cast<int16_t>(machine->Read16(0xff8ed4));
    const int y=239-static_cast<int16_t>(machine->Read16(p+10))+static_cast<int16_t>(machine->Read16(0xff8ed8));
    const int dx=tx-x,dy=ty-(y-48),distance=dx*dx+dy*dy;if(dx>=-96&&dx<=96&&ty>=y-168&&ty<=y+24&&distance<best){owner=slot;best=distance;}
   }
  }
  const bool hud=set==7||set==8||set==12||set==13||set==25;
  if(mode==4)return hud;if(mode==2||mode==3)return owner==mode-2;if(mode==1)return owner<0&&!hud;
  return owner<0||!ai.hidden[owner];
 });
 for(int row=0;row<height;row++){const int line=((top+row+16+1024)%1024)-16;auto *out=ai.pixels.data()+static_cast<size_t>(row)*ai.width;ai.raster.Line(line,layers,machine->videoRam.data(),options,out);
  if(mode>=2)for(int x=0;x<ai.width;x++){const auto mark=out[x]>>24;out[x]=(out[x]&0xffffff)|((mark&0x80)?0xff000000:0);}
  else for(int x=0;x<ai.width;x++)out[x]|=0xff000000;
 }ai.renderMode=0;ai.renderOffset=0;return ai.pixels.data();
}
}
