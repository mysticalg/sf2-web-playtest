// SPDX-License-Identifier: GPL-3.0-only
/* Lazy native Turbo host. The existing editions stop while Turbo owns input/audio. */
'use strict';
window.SF2Turbo=(()=>{
 let frame=null,returnFocus=null;
 const sharedKey='sf2:shared-options';
 function preferences(){try{return{sound:true,size:'fit',...JSON.parse(localStorage.getItem(sharedKey)||'{}')};}catch{return{sound:true,size:'fit'};}}
 function savePreferences(patch){const value={...preferences(),...patch};try{localStorage.setItem(sharedKey,JSON.stringify(value));}catch{}applyDisplay();window.dispatchEvent(new CustomEvent('sf2-settings',{detail:value}));frame?.contentWindow?.postMessage({type:'sf2-settings',value},location.origin);return value;}
 function applyDisplay(){const size=preferences().size,canvas=document.querySelector('body>canvas');if(canvas)canvas.style.width=size==='fit'?'':Math.min(3,Math.max(1,Number(size)))*384+'px';}
 const controls=document.createElement('button');controls.id='sf2-common-options';controls.textContent='Menu / sound / display';controls.onclick=()=>menu();document.body.append(controls);
 const panel=document.createElement('dialog');panel.id='sf2-common-menu';panel.innerHTML='<form method="dialog"><strong>Game menu</strong><p><button value="resume">Resume</button> <button value="select">Character select</button> <button value="title">Version menu</button> <button value="restart">Restart</button></p><p><label><input id="sf2-common-sound" type="checkbox"> Sound</label></p><p><label>Screen size <select id="sf2-common-size"><option value="fit">Fit screen</option><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option></select></label></p><p><label>Graphics <select id="sf2-common-graphics"><option value="original">Original pixels</option><option value="smooth2x">Smooth 2x (MMPX)</option><option value="smooth4x">Smooth 4x (slower)</option></select></label></p><p><label>Motion blur <select id="sf2-common-blur"><option value="off">Off</option><option value="light">Light</option><option value="medium">Medium</option><option value="strong">Strong</option></select></label></p><p>Start / Enter or Esc resumes · G cycles graphics · M sound</p></form>';document.body.append(panel);
 let menuPadPrev=[];
 function menuPads(){if(panel.open){const pads=Array.from(navigator.getGamepads?.()||[]);pads.forEach((p,i)=>{if(!p)return;const b=n=>p.buttons[n]?.pressed||p.buttons[n]?.value>.5,bits=(b(9)?1:0)|(b(1)||b(8)?2:0)|(b(0)?4:0)|(b(12)?8:0)|(b(13)?16:0)|(b(14)?32:0)|(b(15)?64:0),edge=bits&~(menuPadPrev[i]??bits);menuPadPrev[i]=bits;if(edge&3)panel.close('resume');else if(edge&4)document.activeElement?.click();else if(edge&96&&document.activeElement?.matches('select')){const el=document.activeElement;el.selectedIndex=(el.selectedIndex+(edge&32?el.options.length-1:1))%el.options.length;el.dispatchEvent(new Event('change',{bubbles:true}));}else if(edge&24){const items=[...panel.querySelectorAll('button,input,select')],at=items.indexOf(document.activeElement);items[(at+(edge&8?items.length-1:1))%items.length]?.focus();}});}else menuPadPrev=[];requestAnimationFrame(menuPads);}requestAnimationFrame(menuPads);
 function menu(){if(panel.open){panel.close('resume');return;}const q=preferences();for(const button of panel.querySelectorAll('button[value=select],button[value=title],button[value=restart]'))button.disabled=!!window.SF2?.online;panel.querySelector('#sf2-common-sound').checked=q.sound;panel.querySelector('#sf2-common-size').value=q.size;panel.querySelector('#sf2-common-graphics').value=window.SF2Graphics?.mode||'smooth2x';panel.querySelector('#sf2-common-blur').value=window.SF2Graphics?.motionBlur||'off';if(frame)frame.contentWindow.postMessage({type:'sf2-menu',paused:true},location.origin);else window.SF2?.pause?.();panel.returnValue='resume';panel.showModal();}
 panel.querySelector('#sf2-common-sound').onchange=e=>{savePreferences({sound:e.target.checked});window.SF2?.setSound?.(e.target.checked);};
 panel.querySelector('#sf2-common-size').onchange=e=>savePreferences({size:e.target.value});
 panel.querySelector('#sf2-common-graphics').onchange=e=>{window.SF2Graphics?.setMode(e.target.value);frame?.contentWindow.postMessage({type:'sf2-graphics',mode:e.target.value},location.origin);};
 panel.querySelector('#sf2-common-blur').onchange=e=>{window.SF2Graphics?.setMotionBlur(e.target.value);frame?.contentWindow.postMessage({type:'sf2-motion-blur',value:e.target.value},location.origin);};
 panel.addEventListener('keyup',e=>e.stopPropagation());panel.addEventListener('keydown',e=>{e.stopPropagation();if(e.code==='Escape'||e.code==='Enter'&&!e.target.closest('select,input')){e.preventDefault();panel.close('resume');}});
 panel.addEventListener('close',()=>{const command=panel.returnValue||'resume';if(frame){if(command==='title')close();else frame.contentWindow.postMessage({type:'sf2-menu-action',command},location.origin);}else if(command==='title')window.SF2?.menuTitle?.();else if(command==='select')window.SF2?.select?.();else if(command==='restart')window.SF2?.restart?.();else window.SF2?.resume?.();});
 window.addEventListener('storage',e=>{if(e.key==='sf2:graphics:v1')window.SF2Graphics?.setMode(e.newValue);if(e.key===sharedKey){applyDisplay();window.SF2?.setSound?.(preferences().sound);}});
 window.addEventListener('sf2-settings',()=>applyDisplay());window.addEventListener('load',applyDisplay);

 const key=id=>'sf2:turbo-options:'+id;
 function settings(id='st'){try{const legacy=JSON.parse(localStorage.getItem(key(id))||'{}'),shared=preferences(),s={...legacy,...shared.turbo};return{difficulty:Number.isInteger(s.difficulty)&&s.difficulty>=0&&s.difficulty<8?s.difficulty:3,speed:Number.isInteger(s.speed)&&s.speed>=0&&s.speed<5?s.speed:0};}catch{return{difficulty:3,speed:0};}}
 function adjust(id,row,delta){const s=settings(id),name=row===2?'difficulty':'speed',count=row===2?8:5;s[name]=(s[name]+delta+count)%count;try{localStorage.setItem(key(id),JSON.stringify(s));}catch{}savePreferences({turbo:s});return s;}

 const host=document.createElement('section');host.id='sf2-turbo';host.hidden=true;
 const back=document.createElement('button');back.type='button';back.textContent='Back to version menu';
 const status=document.createElement('span');status.textContent='Loading Super Street Fighter II Turbo...';status.setAttribute('role','status');
 host.append(back,status);document.body.append(host);
 const style=document.createElement('style');style.textContent='#sf2-turbo[hidden]{display:none}#sf2-turbo{width:100vw;height:100dvh;display:flex;flex-direction:column;background:#000}#sf2-turbo button{align-self:center;margin:5px;padding:7px 14px;background:#222;color:#ddd;border:1px solid #666;cursor:pointer}#sf2-turbo span{align-self:center}#sf2-turbo iframe{border:0;width:100%;flex:1;min-height:0}body.sf2-turbo-active>*:not(#sf2-turbo):not(#sf2-common-options):not(#sf2-common-menu){display:none!important}#sf2-common-options{position:fixed;right:8px;top:5px;z-index:5}#sf2-common-menu{background:#171717;color:#eee;border:1px solid #888;z-index:10}#sf2-common-menu::backdrop{background:#0009}';document.head.append(style);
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
 window.addEventListener('message',e=>{if(!frame||e.origin!==location.origin||e.source!==frame.contentWindow)return;if(e.data?.type==='ssf2t-back')close();if(e.data?.type==='sf2-menu-open')menu();if(e.data?.type==='sf2-audio-setting'){savePreferences({sound:!!e.data.sound});window.SF2?.setSound?.(!!e.data.sound);}});
 return Object.freeze({open,close,settings,adjust,preferences,savePreferences,menu,get active(){return !!frame;}});
})();
