/* Native Super Turbo AI scene compositor. World x is pixels; y is height above the floor. */
'use strict';
((root)=>{
 const W=384,H=224,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),finite=(n,f)=>Number.isFinite(n)?n:f;
 function fit(bounds,baseline,current=baseline,{margin=12,locked=false,arena=null}={}){
  const valid=bounds.filter(b=>b&&[b.left,b.right,b.low,b.high].every(Number.isFinite)&&b.right>=b.left&&b.high>=b.low);
  if(!valid.length)return{...baseline};
  const left=Math.min(...valid.map(b=>b.left))-margin,right=Math.max(...valid.map(b=>b.right))+margin,low=Math.min(...valid.map(b=>b.low))-margin,high=Math.max(...valid.map(b=>b.high))+margin;
  const ceiling=locked?Math.min(baseline.zoom,current.zoom):baseline.zoom,needed=Math.min(ceiling,W/Math.max(1,right-left),H/Math.max(1,high-low));
  const minimum=arena&&Number.isFinite(arena.left)&&Number.isFinite(arena.right)&&arena.right>arena.left?W/(arena.right-arena.left):0,zoom=Math.max(minimum,needed<current.zoom?needed:current.zoom+(needed-current.zoom)*.12),halfW=W/(2*zoom),halfH=H/(2*zoom);
  // The closest feasible centre avoids preset wide framing or gratuitous pans.
  const desired=locked?current:baseline,cx=arena&&minimum?clamp(clamp(desired.cx,right-halfW,left+halfW),arena.left+halfW,arena.right-halfW):clamp(desired.cx,right-halfW,left+halfW),cy=clamp(desired.cy,high-halfH,low+halfH);
  return{zoom,cx,cy,baselineZoom:baseline.zoom};
 }
 function create({canvas,extension:ext,snapshot,guests=null,finisher=null,effects=null,presentation=null,nativeArt=null,rules=null}={}){
  if(!canvas?.getContext||!ext?.render||typeof snapshot!=='function')throw TypeError('Canvas, native extension and snapshot are required');
  const ctx=canvas.getContext('2d'),surface=document.createElement('canvas'),sx=surface.getContext('2d',{willReadFrequently:true}),hudSurface=document.createElement('canvas'),hudContext=hudSurface.getContext('2d',{willReadFrequently:true});hudSurface.width=W;hudSurface.height=H;let surfaceGrowths=0;let current=null,locked=null,sceneKey=null,last=null;const captureCache=[null,null];
  canvas.width=W;canvas.height=H;
  const fin=()=>typeof finisher==='function'?finisher():finisher;
  function reset(){current=locked=last=null;sceneKey=null;captureCache.fill(null);}
  function baseline(){return current?{...current}:null;}
  function project(point,view=current){if(!view)return null;return{x:W/2+(point.x-view.cx)*view.zoom,y:H/2-(point.y-view.cy)*view.zoom};}
  function nativeBounds(slot,tick){const p=ext.actor(slot),saved=captureCache[slot],same=saved?.frame===p.frame&&saved?.face===p.face,refresh=same&&saved.pending&&Number.isFinite(tick)&&tick>saved.tick;let art=same&&!refresh?saved.art:null;if(!art){art=ext.bodyBounds?.(slot)||ext.capture(slot,{body:true,boundsOnly:true});captureCache[slot]={frame:p.frame,face:p.face,art,tick,pending:!same};}if(!art)return null;const r=art.rect,left=p.x+(p.face?-r[4]-r[2]:r[4]);return{left,right:left+r[2],high:p.y-r[5],low:p.y-r[5]-r[3]};}
  function layer(name,view,camera){
   const sourceLeft=view.cx-W/(2*view.zoom)-camera.x,sourceRight=view.cx+W/(2*view.zoom)-camera.x,side=Math.max(0,Math.ceil(-sourceLeft),Math.ceil(sourceRight-W)),centreY=199+camera.y-view.cy,top=Math.floor(centreY-H/(2*view.zoom)),height=Math.ceil(H/view.zoom)+2;
   const data=ext.render({top,height,side,layer:name});if(!data)return;
   if(surface.width<data.width||surface.height<data.height){surface.width=Math.max(surface.width,data.width);surface.height=Math.max(surface.height,data.height);surfaceGrowths++;}
   sx.putImageData(new ImageData(data.data,data.width,data.height),0,0);ctx.drawImage(surface,0,0,data.width,data.height,W/2+(camera.x-side-view.cx)*view.zoom,H/2+(top-centreY)*view.zoom,data.width*view.zoom,data.height*view.zoom);
  }
  function world(view,callback){ctx.save();ctx.setTransform(view.zoom,0,0,view.zoom,W/2-view.cx*view.zoom,H/2+view.cy*view.zoom);callback(ctx);ctx.restore();}
  function draw(){
   const state=snapshot();if(!state)return false;const key=state.stage+':'+state.game;if(sceneKey!==key){reset();sceneKey=key;}
   const camera=state.camera||{x:0,y:0},base={zoom:1,cx:camera.x+W/2,cy:camera.y+87},f=fin(),active=!!(f?.active?.()??f?.active),requested=typeof f?.requestedCamera==='function'?f.requestedCamera():f?.requestedCamera;
   current??={...base};if(active&&!locked)locked={...current};if(!active)locked=null;
   const source=active?(requested||locked):base,basis={zoom:finite(source.zoom,current.zoom),cx:finite(source.cx,current.cx),cy:finite(source.cy,current.cy)};
   if(active)basis.zoom=Math.min(locked.zoom,basis.zoom);const bounds=state.active===false?[]:[0,1].map(i=>guests?.bounds?.(i)||nativeBounds(i,state.frame));
   const arena=state.active===false?null:ext.worldBounds?.();current=fit(bounds,basis,current,{locked:active,arena});if(!bounds.some(Boolean))current=basis;
   ctx.setTransform(1,0,0,1,0,0);ctx.imageSmoothingEnabled=false;ctx.fillStyle='#000';ctx.fillRect(0,0,W,H);ctx.filter=presentation?.filter?.()||'none';layer('stage',current,camera);ctx.filter='none';
   const shade=clamp(typeof f?.shade==='function'?f.shade():f?.shade||0,0,1);if(shade){ctx.fillStyle='rgba(0,0,0,'+shade+')';ctx.fillRect(0,0,W,H);}
   const host={view:{...current},project:p=>project(p),camera,ground:0};
   world(current,g=>{presentation?.draw?.(g,{...host,pass:'back'});effects?.draw?.(g,{...host,pass:'back'});guests?.draw?.(g,{...host,pass:'back'});f?.draw?.(g,0,0,'back');});
   for(const slot of[0,1])if(!guests?.has?.(slot)&&!f?.hiddenSlot?.(slot)){const supplied=nativeArt?.(slot),overlays=(Array.isArray(supplied)?supplied:[supplied]).filter(Boolean);if(!overlays.some(a=>a.replace))layer(slot?'p2':'p1',current,camera);for(const a of overlays)world(current,g=>{const r=a.rect;g.save();g.translate(a.x,-a.y);if(a.face)g.scale(-1,1);g.drawImage(a.image,...r.slice(0,4),r[4],r[5],r[2],r[3]);g.restore();});}
   world(current,g=>{guests?.draw?.(g,{...host,pass:'actors'});effects?.draw?.(g,{...host,pass:'front'});guests?.draw?.(g,{...host,pass:'front'});f?.draw?.(g,0,0,'front');f?.drawFire?.(g,0,0);presentation?.draw?.(g,{...host,pass:'front'});});
   const hud=ext.render({top:0,height:H,side:0,layer:'hud'});if(hud){const image=new ImageData(hud.data,W,H);guests?.maskHUD?.(image);hudContext.putImageData(image,0,0);ctx.drawImage(hudSurface,0,0);}
   guests?.drawHUD?.(ctx,host);rules?.drawHUD?.(ctx,host);f?.drawHUD?.(ctx,host);presentation?.drawHUD?.(ctx,host);last={...current,arena,surfaces:{world:[surface.width,surface.height],hud:[W,H],growths:surfaceGrowths},baselineZoom:locked?.zoom??base.zoom,bounds:bounds.map(b=>b&&({...b})),active};return true;
  }
  return Object.freeze({draw,reset,baseline,project,frame:()=>last&&({...last,bounds:last.bounds.map(b=>b&&({...b}))})});
 }
 root.SSF2TAIView=Object.freeze({create,fit});
})(typeof window==='undefined'?globalThis:window);
