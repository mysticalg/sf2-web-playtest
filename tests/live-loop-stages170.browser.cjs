const {chromium,install,url,artifacts}=require('./browser-runtime.cjs');
const fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-precise-memory-info']}),page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 try{
  await install(page);await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});await page.waitForFunction(()=>SF2?.VER.loading===2);const build=await page.evaluate(()=>window.SF2BUILD||null);if(process.env.SF2_EXPECTED_COMMIT)assert.equal(build?.commit,process.env.SF2_EXPECTED_COMMIT);if(process.env.SF2_SOUND){await page.locator('#c').click({position:{x:4,y:4}});await page.waitForFunction(()=>AC?.state==='running');}
  const tracer=process.env.SF2_TRACE?await page.context().newCDPSession(page):null;if(tracer)await tracer.send('Tracing.start',{categories:'devtools.timeline,v8,blink.user_timing,gpu,disabled-by-default-v8.gc',transferMode:'ReturnAsStream'});const routes=await page.evaluate(()=>[...Array.from({length:12},(_,stage)=>({stage})),...ffGuestIds().map(profile=>({profile}))]);
  const cases=[];
  for(const route of routes.slice(0,Number(process.env.SF2_STAGE_LIMIT)||routes.length)){
   const result=await page.evaluate(async route=>{
    SF2.freeze=1;await SF2AI.configure({p1:'ryu',p2:route.profile||'ken',mode:'versus',training:false,seed:42});SF2.freeze=1;
    if(!route.profile)SF2.startfight(0,route.stage);
    SF2Graphics.setMode('smooth2x');SF2Graphics.setMotionBlur('off');IDEL=0;G.gph=1;G.round=3;G.hfz=G.slow=0;G.mode2p=1;
    P[0].X=360*256;P[1].X=415*256;P[0].HP=P[1].HP=2000;
    let renderMs=0,stepMs=0,renders=0,previousTick=G.tick,previous=performance.now();const rows=[],originalRender=render,originalStep=step;
    render=function(){const start=performance.now();try{return originalRender();}finally{renderMs+=performance.now()-start;renders++;}};
    step=function(){const start=performance.now();try{return originalStep(...arguments);}finally{stepMs+=performance.now()-start;}};performance.mark('battle-stage:'+JSON.stringify(route));SF2.freeze=0;
    try{for(let frame=0;frame<480;frame++){
     await new Promise(requestAnimationFrame);const now=performance.now(),phase=frame%480;performance.mark('battle-frame:'+frame);
     SF2Input.keys[0]=phase<180?(phase%60===0?512:phase%60===30?K_D|512:0):phase<300?K_L:phase<310?K_L|K_U:phase===314?512:0;
     SF2Input.keys[1]=phase<180?(phase%80===10?16:0):phase<300?K_R:phase<310?K_R|K_U:phase===318?128:0;
     rows.push({frame,interval:now-previous,tick:G.tick,steps:G.tick-previousTick,renders,renderMs,stepMs,width:aiViewWidth(),hp:P.map(p=>p.HP),positions:P.map(p=>[p.X,p.Y]),hfz:G.hfz,slow:G.slow});previous=now;previousTick=G.tick;renderMs=0;stepMs=0;renders=0;
    }}finally{SF2.freeze=1;SF2Input.keys[0]=SF2Input.keys[1]=0;render=originalRender;step=originalStep;}
    return {route,scene:G.scene,weather:aiWeather(),rows,graphics:SF2Graphics.stats(),worldContext:aiWorldSurface.getContext('2d').getContextAttributes(),heap:performance.memory?.usedJSHeapSize,audio:{enabled:SF2.sound,context:typeof AC!=='undefined'?AC?.state:null}};
   },route);
   cases.push(result);fs.writeFileSync(artifacts('live-loop-stages.json'),JSON.stringify({scope:'Chrome/RX580 actual automatic game loop, virtual input channel, 480 RAF observations per route, night lighting/Smooth2x, close fighting then retreat/jump toward wide camera; HP2000 and initial positions are controlled setup only. This does not manually invoke SF2.step or SF2.render; normal simulation/RAF pacing remains active.',build,cases,errors}));
   const warm=result.rows.slice(60),times=warm.map(x=>x.renderMs).sort((a,b)=>a-b),summary={route,ticks:result.rows.at(-1).tick-result.rows[0].tick,medianRender:times[Math.floor(times.length/2)],p95Render:times[Math.floor(times.length*.95)],maxRender:Math.max(...times),intervalOver50:warm.filter(x=>x.interval>50).length,maxWidth:Math.max(...result.rows.map(x=>x.width)),damage:result.rows.at(-1).hp};
   console.log(JSON.stringify(summary));assert.equal(result.scene,'fight');
  }
  if(tracer){const done=new Promise(resolve=>tracer.once('Tracing.tracingComplete',resolve));await tracer.send('Tracing.end');const {stream}=await done;const chunks=[];for(;;){const r=await tracer.send('IO.read',{handle:stream});chunks.push(r.base64Encoded?Buffer.from(r.data,'base64'):Buffer.from(r.data));if(r.eof)break;}await tracer.send('IO.close',{handle:stream});fs.writeFileSync(artifacts('live-loop-timeline.json'),Buffer.concat(chunks));}assert.deepEqual(errors,[]);console.log(JSON.stringify({routes:cases.length,errors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
