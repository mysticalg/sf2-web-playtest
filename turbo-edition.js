// SPDX-License-Identifier: GPL-3.0-only
/* Lazy native Turbo host. The existing editions stop while Turbo owns input/audio. */
'use strict';
window.SF2Turbo=(()=>{
 let frame=null,returnFocus=null;
 const key=id=>'sf2:turbo-options:'+id;
 function settings(id='st'){try{const s=JSON.parse(localStorage.getItem(key(id))||'{}');return{difficulty:Number.isInteger(s.difficulty)&&s.difficulty>=0&&s.difficulty<8?s.difficulty:3,speed:Number.isInteger(s.speed)&&s.speed>=0&&s.speed<5?s.speed:0};}catch{return{difficulty:3,speed:0};}}
 function adjust(id,row,delta){const s=settings(id),name=row===2?'difficulty':'speed',count=row===2?8:5;s[name]=(s[name]+delta+count)%count;try{localStorage.setItem(key(id),JSON.stringify(s));}catch{}return s;}

 const host=document.createElement('section');host.id='sf2-turbo';host.hidden=true;
 const back=document.createElement('button');back.type='button';back.textContent='Back to version menu';
 const status=document.createElement('span');status.textContent='Loading Super Street Fighter II Turbo...';status.setAttribute('role','status');
 host.append(back,status);document.body.append(host);
 const style=document.createElement('style');style.textContent='#sf2-turbo[hidden]{display:none}#sf2-turbo{width:100vw;height:100dvh;display:flex;flex-direction:column;background:#000}#sf2-turbo button{align-self:center;margin:5px;padding:7px 14px;background:#222;color:#ddd;border:1px solid #666;cursor:pointer}#sf2-turbo span{align-self:center}#sf2-turbo iframe{border:0;width:100%;flex:1;min-height:0}body.sf2-turbo-active>*:not(#sf2-turbo){display:none!important}';document.head.append(style);
 function close(){if(!frame)return;frame.remove();frame=null;host.hidden=true;document.body.classList.remove('sf2-turbo-active');window.SF2?.resumeFromTurbo?.();returnFocus?.focus();}
 function open(mode=0,options={}){
  if(frame)return;
  returnFocus=document.activeElement;window.SF2?.suspendForTurbo?.();host.hidden=false;status.hidden=false;document.body.classList.add('sf2-turbo-active');
  frame=document.createElement('iframe');frame.title='Super Street Fighter II Turbo';frame.allow='autoplay; fullscreen; gamepad';
  const edition=options.edition==='st-ai'?'st-ai':'st',ai=edition==='st-ai',s=settings(edition);frame.title=ai?'Super Street Fighter II Turbo AI Edition':'Super Street Fighter II Turbo';
  const query=new URLSearchParams({boot:'1',embedded:'1',unified:'1',edition,start:mode?'2':'1',effects:ai?'1':'0',shortcuts:ai?'1':'0',difficulty:String(s.difficulty),speed:String(s.speed),v:window.SF2BUILD?.commit||'local'});frame.src='ssf2t-ai/?'+query;host.append(frame);
  frame.onload=()=>{status.hidden=true;frame?.focus();};
 }
 back.onclick=close;
 window.addEventListener('message',e=>{if(frame&&e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='ssf2t-back')close();});
 return Object.freeze({open,close,settings,adjust,get active(){return !!frame;}});
})();
