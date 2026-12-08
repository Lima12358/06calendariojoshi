(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const giftScene = $("gift-scene"), bookScene = $("book-scene"), giftBox = $("gift-box");
  const hint = $("gift-hint"), modal = $("gift-modal");
  const card = $("gift-card"), musicPlayer = $("music-player");
  const START_DAY = 8, END_DAY = 31;
  const TEST_MODE = true; // CAMBIAR A false ANTES DE COMPARTIR EL CALENDARIO.
  let boxClicks = 0, musicStarted = false, muted = false, playerReady = false, ytPlayer = null;
  const doorProgress = new Map();

  // 12 puertas por página. Se colocan en dos márgenes laterales despejados:
  // el árbol conserva su área central en la página izquierda y el mensaje/Santa
  // conservan el área superior de la derecha. Las pequeñas variaciones evitan una cuadrícula rígida.
  const leftPlacements = [
    [2,7,-3],[83,15,2],[5,23,3],[80,31,-2],
    [1,39,-2],[84,47,3],[5,55,2],[81,63,-3],
    [2,71,-3],[84,79,2],[6,84,2],[80,88,-2]
  ];
  const rightPlacements = [
    [2,25,2],[83,29,-3],[5,35,-2],[80,39,3],
    [1,45,3],[84,49,-2],[5,55,-3],[81,59,2],
    [2,65,2],[84,69,-3],[6,73,-2],[80,77,3]
  ];
  const specialDays = new Set([24,31]);

  function createSnow(layerId, count, front=false) {
    const layer = $(layerId);
    const symbols = ["❄","✧","❅","•","❄","·"];
    for(let i=0;i<count;i++){
      const flake=document.createElement("span");
      flake.className="snowflake"+(i%11===0?" red":"");
      flake.textContent=symbols[i%symbols.length];
      flake.style.setProperty("--left",(Math.random()*100)+"%");
      flake.style.setProperty("--size",(5+Math.random()*(front?12:16))+"px");
      flake.style.setProperty("--fall",(10+Math.random()*17)+"s");
      flake.style.setProperty("--delay",(-Math.random()*25)+"s");
      flake.style.setProperty("--drift",((Math.random()-.5)*26)+"px");
      flake.style.setProperty("--alpha",(0.25+Math.random()*.55).toFixed(2));
      layer.appendChild(flake);
    }
  }
  createSnow("snow-back",42,false);
  createSnow("snow-front",19,true);

  function createBoxGlints(){
    const holder=giftBox.querySelector(".box-glints");
    for(let i=0;i<20;i++){
      const g=document.createElement("i");
      g.style.left=(8+Math.random()*84)+"%";
      g.style.top=(8+Math.random()*82)+"%";
      g.style.animationDelay=(-Math.random()*3)+"s";
      g.style.animationDuration=(1.8+Math.random()*2.6)+"s";
      holder.appendChild(g);
    }
  }
  createBoxGlints();

  // Árbol de guirnaldas múltiples: 10 vueltas, dos hilos ligeramente desfasados,
  // centenares de bombillas y destellos individuales siguiendo el recorrido real.
  function makeSpiralPath(path, phase, radiusScale=1){
    const pts=[]; const steps=900; const top=90, bottom=510;
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      const radius=(7+174*t)*radiusScale;
      const angle=t*Math.PI*2*9.7+phase;
      const x=220+Math.sin(angle)*radius;
      const y=top+(bottom-top)*t;
      pts.push((i===0?'M':'L')+x.toFixed(2)+' '+y.toFixed(2));
    }
    path.setAttribute('d',pts.join(' '));
  }
  const paths=[$("spiral-a"),$("spiral-b")];
  makeSpiralPath(paths[0],0,1);
  makeSpiralPath(paths[1],Math.PI*.84,.965);
  function pointOnPath(path,t){return path.getPointAtLength(Math.max(0,Math.min(1,t))*path.getTotalLength());}
  function buildTreeLights(){
    const group=$("tree-lights");
    paths.forEach((path,row)=>{
      const n=row===0?230:218;
      for(let i=0;i<n;i++){
        const t=i/(n-1),pt=pointOnPath(path,t);
        const c=document.createElementNS("http://www.w3.org/2000/svg","circle");
        c.setAttribute("cx",pt.x);c.setAttribute("cy",pt.y);
        c.setAttribute("r",i%13===0?3.8:(i%4===0?2.65:1.75));
        c.setAttribute("fill",i%7===0?"#fff9d8":(i%3===0?"#ffe19a":"#ffad38"));
        c.dataset.progress=String(t);c.dataset.row=String(row);
        c.style.setProperty("--delay",(-Math.random()*3.8)+"s");
        c.style.setProperty("--twinkle",(0.75+Math.random()*2.2)+"s");
        group.appendChild(c);
      }
    });
    // Fine secondary fairy-light dust around the tree's silhouette.
    for(let i=0;i<155;i++){
      const t=Math.random(),y=105+t*385;
      const maxR=8+166*t;
      const x=220+(Math.random()*2-1)*maxR;
      const c=document.createElementNS("http://www.w3.org/2000/svg","circle");
      c.setAttribute("cx",x);c.setAttribute("cy",y);c.setAttribute("r",.65+Math.random()*1.5);
      c.setAttribute("fill",Math.random()>.5?"#ffe6a3":"#fff8dc");
      c.dataset.progress=String(t);c.dataset.row="2";
      c.style.setProperty("--delay",(-Math.random()*5)+"s");
      c.style.setProperty("--twinkle",(0.8+Math.random()*2.8)+"s");
      group.appendChild(c);
    }
    // Small four-point glints at selected bulbs, each with its own timing.
    for(let i=0;i<36;i++){
      const t=.08+Math.random()*.88,pt=pointOnPath(paths[i%2],t);
      const g=document.createElementNS("http://www.w3.org/2000/svg","path");
      const s=2+Math.random()*3;
      g.setAttribute("d",`M${pt.x} ${pt.y-s*2} L${pt.x+s*.45} ${pt.y-s*.45} L${pt.x+s*2} ${pt.y} L${pt.x+s*.45} ${pt.y+s*.45} L${pt.x} ${pt.y+s*2} L${pt.x-s*.45} ${pt.y+s*.45} L${pt.x-s*2} ${pt.y} L${pt.x-s*.45} ${pt.y-s*.45} Z`);
      g.setAttribute("fill","#fff5c2");g.setAttribute("class","tree-glint");
      g.style.setProperty("--delay",(-Math.random()*4)+"s");
      g.style.setProperty("--twinkle",(1.1+Math.random()*2.5)+"s");
      group.appendChild(g);
    }
  }
  buildTreeLights();
  const lights=[...$("tree-lights").children];
  const star=document.querySelector(".tree-star");
  const cycle=8200;
  function animateTree(now){
    const phase=(now%cycle)/cycle;
    const ascending=phase<.40, starFlash=phase>=.40&&phase<.53, descending=phase>=.53&&phase<.93;
    const wave=ascending?phase/.40:(descending?1-(phase-.53)/.40:1);
    lights.forEach(light=>{
      const t=Number(light.dataset.progress||0),row=Number(light.dataset.row||0);
      const offset=row===0?0:(row===1?.075:.025);
      const adjusted=(t+offset)%1;
      const d=Math.min(Math.abs(adjusted-wave),1-Math.abs(adjusted-wave));
      const pulse=Math.max(0,1-d/(row===2?.12:.19));
      const base=row===2?.48:.58;
      light.style.opacity=String(base+pulse*.42);
      if(light.tagName.toLowerCase()==="circle") light.style.transform=`scale(${.78+pulse*.72})`;
    });
    if(star){
      // Three distinct flashes on every arrival at the top.
      const flashPhase=phase-.40;
      const flashOn=starFlash && ([0,1,2].some(k=>flashPhase>=k*.035&&flashPhase<k*.035+.022));
      star.style.filter=`drop-shadow(0 0 ${flashOn?31:11}px ${flashOn?'#fff5c4':'#ffbf50'})`;
      star.style.opacity=flashOn?"1":".88";
    }
    requestAnimationFrame(animateTree);
  }
  requestAnimationFrame(animateTree);

  function todayAllowed(day){
    if(TEST_MODE) return true;
    const now=new Date();
    return now.getFullYear()>2026 || (now.getFullYear()===2026 && now.getMonth()===11 && day<=now.getDate());
  }
  function createDoors(){
    const left=$("doors-left"),right=$("doors-right");
    for(let day=START_DAY;day<=END_DAY;day++){
      const local=day-START_DAY;
      const isLeft=local<12;
      const [x,y,rot]=(isLeft?leftPlacements:rightPlacements)[isLeft?local:local-12];
      const door=document.createElement("button");
      door.type="button";door.className="door"+(specialDays.has(day)?" special":"");
      door.style.left=x+"%";door.style.top=y+"%";door.style.setProperty("--rot",rot+"deg");
      door.setAttribute("aria-label",`Abrir casilla del día ${day}`);
      door.innerHTML=`<span class="hinge" aria-hidden="true"></span><span class="door-number">${day}</span><span class="door-corner" aria-hidden="true">✧</span>`;
      door.disabled=!todayAllowed(day);
      door.addEventListener("click",()=>handleDoor(day,door));
      (isLeft?left:right).appendChild(door);
    }
  }
  createDoors();

  function handleDoor(day,door){
    if(!todayAllowed(day)) return;
    if(door.dataset.opened === "true"){ showGift(day); return; }
    const count=(doorProgress.get(day)||0)+1;
    doorProgress.set(day,count);
    if(count===1){
      door.classList.remove("tearing");void door.offsetWidth;door.classList.add("tearing");
      edgeSparkles(door);
    }else if(count===2){
      door.classList.add("cracking");edgeSparkles(door);
    }else{
      door.classList.add("opened");
      door.dataset.opened = "true";
      window.setTimeout(()=>{
        door.classList.remove("opened");
        door.classList.add("opened-state");
        door.setAttribute("aria-label",`Volver a ver el regalo del día ${day}`);
        showGift(day);
        if(specialDays.has(day)) launchFireworks(30000);
      },240);
    }
  }
  function edgeSparkles(door){
    for(let i=0;i<9;i++){
      const s=document.createElement("i");s.className="door-spark";
      s.style.cssText=`position:absolute;z-index:12;left:${Math.random()*100}%;top:${Math.random()*100}%;width:4px;height:4px;border-radius:50%;background:#fff0b1;box-shadow:0 0 10px 3px #ffc75b;pointer-events:none;animation:glint .55s ease-out forwards`;
      door.appendChild(s);setTimeout(()=>s.remove(),650);
    }
  }
  // Fuegos artificiales para las casillas 24 y 31: 30 segundos, en una capa
  // independiente para no modificar el árbol, el libro ni el contenido del regalo.
  let fireworksCanvas=null, fireworksFrame=0, fireworksStop=0, fireworksBursts=[];
  function launchFireworks(duration=30000){
    if(fireworksFrame) cancelAnimationFrame(fireworksFrame);
    if(fireworksCanvas) fireworksCanvas.remove();
    fireworksCanvas=document.createElement("canvas");
    fireworksCanvas.className="fireworks-overlay";
    fireworksCanvas.setAttribute("aria-hidden","true");
    document.body.appendChild(fireworksCanvas);
    const ctx=fireworksCanvas.getContext("2d");
    const dpr=Math.min(window.devicePixelRatio||1,2);
    let w=0,h=0;
    const resize=()=>{w=window.innerWidth;h=window.innerHeight;fireworksCanvas.width=Math.round(w*dpr);fireworksCanvas.height=Math.round(h*dpr);fireworksCanvas.style.width=w+"px";fireworksCanvas.style.height=h+"px";ctx.setTransform(dpr,0,0,dpr,0,0);};
    resize();window.addEventListener("resize",resize,{passive:true});
    const colors=["#fff4c4","#ffd36f","#f5ad3d","#fffdf0","#e94b3f"];
    fireworksBursts=[];
    let lastBurst=0;
    const endAt=performance.now()+duration;
    function burst(){
      const x=w*(.12+Math.random()*.76), y=h*(.12+Math.random()*.52);
      const color=colors[Math.floor(Math.random()*colors.length)];
      const count=48+Math.floor(Math.random()*38), particles=[];
      for(let i=0;i<count;i++){
        const a=Math.PI*2*i/count+(Math.random()-.5)*.12;
        const speed=1.1+Math.random()*3.5;
        particles.push({x,y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:55+Math.random()*35,max:90,size:.8+Math.random()*2.1});
      }
      fireworksBursts.push({particles,color,age:0});
    }
    function frame(now){
      ctx.clearRect(0,0,w,h);
      if(now<endAt && now-lastBurst>430+Math.random()*330){burst();lastBurst=now;}
      fireworksBursts=fireworksBursts.filter(b=>b.particles.some(p=>p.life>0));
      for(const b of fireworksBursts){
        for(const q of b.particles){if(q.life<=0)continue;q.x+=q.vx;q.y+=q.vy;q.vy+=.025;q.vx*=.992;q.vy*=.992;q.life--;
          const alpha=Math.min(1,q.life/22);
          ctx.globalAlpha=alpha;ctx.fillStyle=b.color;ctx.shadowColor=b.color;ctx.shadowBlur=9;
          ctx.beginPath();ctx.arc(q.x,q.y,q.size,0,Math.PI*2);ctx.fill();
        }
      }
      ctx.globalAlpha=1;ctx.shadowBlur=0;
      if(now<endAt || fireworksBursts.length){fireworksFrame=requestAnimationFrame(frame);}
      else{window.removeEventListener("resize",resize);fireworksCanvas.remove();fireworksCanvas=null;fireworksFrame=0;}
    }
    fireworksFrame=requestAnimationFrame(frame);
  }

  function showGift(day){
    const data=(window.REGALOS&&window.REGALOS[day])||{title:"Una sorpresa",type:"text",text:"Tu regalo de hoy."};
    const variant=specialDays.has(day)?0:((day*7+3)%4)+1;
    card.className="parchment "+(specialDays.has(day)?"special-parchment":"variant-"+variant);
    if(specialDays.has(day)){
      card.style.background="linear-gradient(135deg,#fff0b0,#d7a64e 28%,#fff4c8 48%,#bd842d 72%,#fff0b0)";
      card.style.boxShadow="0 22px 80px rgba(0,0,0,.7),inset 0 0 0 3px #fff0b0,inset 0 0 0 8px #b47a27,inset 0 0 35px #a56c25";
    }else{
      card.style.background="";card.style.boxShadow="";
    }
    $("gift-day").textContent=`Diciembre · ${day}`;
    $("gift-title").textContent=data.title||"Una sorpresa";
    const content=$("gift-content");content.replaceChildren();
    if(data.type==="image"){
      const img=document.createElement("img");img.src=data.src;img.alt=data.alt||"Imagen del regalo";content.appendChild(img);
    }else if(data.type==="video"){
      const video=document.createElement("video");video.src=data.src;video.controls=true;content.appendChild(video);
    }else if(data.type==="audio"){
      const audio=document.createElement("audio");audio.src=data.src;audio.controls=true;content.appendChild(audio);
    }else if(data.type==="link"){
      const a=document.createElement("a");a.href=data.url;a.target="_blank";a.rel="noopener";a.textContent=data.text||"Abrir enlace";content.appendChild(a);
    }else{
      content.textContent=data.text||"";
    }
    modal.classList.remove("hidden");
    $("close-gift").focus();
  }
  function closeGift(){
    modal.classList.add("hidden");
    const media=$("gift-content").querySelectorAll("video,audio");
    media.forEach(el=>{el.pause();el.currentTime=0;});
  }
  $("close-gift").addEventListener("click",closeGift);
  modal.addEventListener("click",e=>{if(e.target.classList.contains("modal-backdrop"))closeGift();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.classList.contains("hidden"))closeGift();});

  function openBook(){
    if(boxClicks>=4)return;
    boxClicks++;
    giftBox.classList.remove("shake-1","shake-2","shake-3");void giftBox.offsetWidth;
    if(boxClicks<4){
      giftBox.classList.add("shake-"+boxClicks);
      hint.textContent=["","Algo se está despertando…","¡La magia está cada vez más cerca!","Un último toque…"][boxClicks];
    }else{
      giftBox.classList.add("opening");
      hint.textContent="";
      startMusic();
      setTimeout(()=>{giftScene.classList.add("hidden");bookScene.classList.remove("hidden");},1050);
    }
  }
  giftBox.addEventListener("click",openBook);
  giftBox.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();openBook();}});

  function loadYouTube(){
    if(window.YT&&window.YT.Player){createPlayer();return;}
    if(document.querySelector('script[data-youtube-api]'))return;
    const tag=document.createElement("script");tag.src="https://www.youtube.com/iframe_api";tag.dataset.youtubeApi="true";
    document.head.appendChild(tag);
    window.onYouTubeIframeAPIReady=createPlayer;
  }
  function createPlayer(){
    if(ytPlayer)return;
    ytPlayer=new YT.Player("music-player",{height:"1",width:"1",videoId:"aAkMkVFwAoo",
      playerVars:{autoplay:0,loop:1,playlist:"aAkMkVFwAoo",controls:0,playsinline:1,rel:0},
      events:{onReady:()=>{playerReady=true;ytPlayer.setVolume(Number($("music-volume").value));if(musicStarted)ytPlayer.playVideo();},
        onStateChange:e=>{if(e.data===YT.PlayerState.ENDED)ytPlayer.playVideo();}}
    });
  }
  function startMusic(){
    musicStarted=true;loadYouTube();
    if(playerReady&&ytPlayer){ytPlayer.unMute();ytPlayer.playVideo();}
    $("music-toggle").textContent="Ⅱ Pausar";
  }
  $("music-toggle").addEventListener("click",()=>{
    if(!musicStarted){startMusic();return;}
    if(playerReady&&ytPlayer){
      const state=ytPlayer.getPlayerState();
      if(state===YT.PlayerState.PLAYING){ytPlayer.pauseVideo();$("music-toggle").textContent="♫ Reanudar";}
      else{ytPlayer.playVideo();$("music-toggle").textContent="Ⅱ Pausar";}
    }else{startMusic();}
  });
  $("music-mute").addEventListener("click",()=>{
    muted=!muted;
    if(playerReady&&ytPlayer){muted?ytPlayer.mute():ytPlayer.unMute();}
    $("music-mute").textContent=muted?"Activar sonido":"Sonido";
  });
  $("music-volume").addEventListener("input",e=>{if(playerReady&&ytPlayer)ytPlayer.setVolume(Number(e.target.value));});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&playerReady&&ytPlayer)ytPlayer.pauseVideo();});
  window.addEventListener("pagehide",()=>{if(playerReady&&ytPlayer)ytPlayer.stopVideo();});
})();