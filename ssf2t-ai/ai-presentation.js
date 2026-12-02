/* Native-stage AI presentation, reusing the existing weather and quote catalog. */
'use strict';
((root)=>{
 const FILTERS=['none','sepia(0.35) saturate(1.15) hue-rotate(335deg) brightness(0.85)','sepia(0.4) saturate(0.8) hue-rotate(155deg) brightness(0.6)'],OUTDOORS=new Set([0,2,3,4,5,8,9,10,12,13,14,15]);
 function create({state,host={},shared=root.parent!==root?root.parent:root,seed=0x53544632}={}){
  if(typeof state!=='function')throw TypeError('Native state is required');const weather=shared.SF2AIWEATHER,atmosphere=shared.SF2AIATMOSPHERE,quotes=shared.SF2AIVictoryQuotes;if(!weather?.sample)throw Error('AI presentation assets are not prepared');
  let start=null,last=-1,stage=null,round=1,sample=null,result=null,quote=null;
  function reset(){weather.stop();start=null;last=-1;stage=null;round=1;sample=result=quote=null;}
  function step(){const s=state();if(!s?.ready)return;if(s.frame===last)return;if(s.frame<last)reset();last=s.frame;const actualRound=Math.max(1,Number(host.round?.()||1));if(stage!==s.stage||start===null){stage=s.stage;start=s.frame;weather.stop();}round=actualRound;
   const chosen=Number(host.seed?.()??seed)>>>0;sample=weather.sample(stage,round,chosen,s.frame-start);if(!OUTDOORS.has(stage))sample={...sample,kind:0,name:'CLEAR',flash:0,thunder:false};
   const audio=host.audio?.();if(s.gameStep===4&&audio)weather.sound(sample,chosen,round,stage,audio.context,audio.gain,!!audio.muted);
   result=host.result?.()||null;quote=result&&quotes?.choose(result.winner,result.loser,{death:!!result.death,seed:chosen,matchSerial:result.matchSerial??0});
  }
  function filter(){const level=Math.min(2,Math.max(0,round-1)),base=FILTERS[level],flash=sample?.flash||0;return flash?(base==='none'?'':base+' ')+'brightness('+(1+flash)+')':base;}
  function draw(ctx,view){if(!sample||state().gameStep!==4)return;const zoom=view.view.zoom,width=384/zoom,height=224/zoom,left=view.view.cx-width/2,top=-view.view.cy-height/2,chosen=Number(host.seed?.()??seed)>>>0,frame={s:sample,seed:chosen,cam:left,width,top,height,inset:0,ground:0,filter:filter()};
   ctx.save();ctx.translate(left,0);if(view.pass==='back')atmosphere?.mist(ctx,frame,'back');if(view.pass==='front'){weather.rain(ctx,sample,chosen,left,width,0,top,height);atmosphere?.mist(ctx,frame,'front');atmosphere?.petals(ctx,frame);}ctx.restore();
  }
  function drawHUD(ctx){if(!quote)return;ctx.save();ctx.fillStyle='#000';ctx.fillRect(0,160,384,64);ctx.font='bold 11px monospace';ctx.textAlign='center';ctx.textBaseline='alphabetic';ctx.fillStyle=result.death?'#ff9988':'#fff';quote.lines.forEach((line,i)=>ctx.fillText(line,192,quotes.layout.baselines[i]));ctx.restore();}
  return Object.freeze({step,draw,drawHUD,filter,reset,info:()=>({stage,round,seed:Number(host.seed?.()??seed)>>>0,weather:sample&&({...sample}),quote:quote&&{lines:quote.lines.slice(),source:quote.source},coverage:{nativeStages:true,weather:true,mist:true,petals:true,roundTint:true,resultQuotes:!!host.result,roomExtensions:false,skyCloudMasks:false}})});
 }
 root.SSF2TAIPresentation=Object.freeze({create,FILTERS:FILTERS.slice()});
})(typeof window==='undefined'?globalThis:window);
