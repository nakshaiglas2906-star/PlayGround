(() => {
  const canvas = document.getElementById('world'), ctx = canvas.getContext('2d');
  const mini = document.getElementById('minimap'), mctx = mini.getContext('2d');
  const ROAD = 104, BLOCK = 760, STEP = ROAD + BLOCK, W = STEP * 3, H = STEP * 3;
  const colors = {grass:'#536b55', road:'#42494a', line:'#d3c59a', building:'#b9ad91'};
  const player = {x: 1170, y: 1120, angle: -Math.PI/2, speed:0, steer:0, inCar:true, char:0, car:'Silvia S15', distance:0, cash:2450, parked:{x:1170,y:1120,angle:-Math.PI/2}};
  const crew = [
    {name:'AARAV', icon:'A', look:'linear-gradient(145deg,#d9aa87 0 42%,#21343a 43%)'},
    {name:'MIRA', icon:'M', look:'linear-gradient(145deg,#d5a080 0 42%,#a65355 43%)'},
    {name:'KAI', icon:'K', look:'linear-gradient(145deg,#e1b58a 0 42%,#344b58 43%)'},
    {name:'LEELA', icon:'L', look:'linear-gradient(145deg,#bc8769 0 42%,#777c56 43%)'}
  ];
  const districts = [
    {name:'MARINA DISTRICT', cx:0, cy:0, color:'#536b55', building:'#b9ad91', accent:'#c58355'},
    {name:'OLD TOWN', cx:1, cy:0, color:'#586b52', building:'#a98e70', accent:'#d2a75a'},
    {name:'NEON QUARTER', cx:2, cy:0, color:'#465c51', building:'#777e78', accent:'#d46e82'},
    {name:'HILLSIDE', cx:0, cy:1, color:'#5d7358', building:'#b2a689', accent:'#bc896d'},
    {name:'GARDEN WARD', cx:1, cy:1, color:'#62795b', building:'#bcb9a0', accent:'#cd9c58'},
    {name:'EAST DOCKS', cx:2, cy:1, color:'#53685c', building:'#9d9c8b', accent:'#7daaa2'},
    {name:'COUNTRYSIDE', cx:0, cy:2, color:'#617957', building:'#c1b695', accent:'#c7866d'},
    {name:'TEMPLE ROAD', cx:1, cy:2, color:'#607458', building:'#b5a68c', accent:'#d4b264'},
    {name:'AIRPORT ROAD', cx:2, cy:2, color:'#526b5c', building:'#b0ad9d', accent:'#7aacc1'}
  ];
  const buildings=[], traffic=[], trees=[], parks=[], roads=[], landmarks=[];
  const rand=(a,b)=>{let n=Math.sin(a*127.1+b*311.7+7.13)*43758.5453;return n-Math.floor(n)};
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const keys = new Set(); let running=false, last=0, camera={x:player.x,y:player.y}, elapsed=0, dayTime=12.8, weather='CLEAR', mapExpanded=false, cameraMode=0, toastTimer=0, currentDistrict='', destination=null, slowmo=0;
  function resize(){const d=Math.min(devicePixelRatio||1,2);canvas.width=Math.floor(innerWidth*d);canvas.height=Math.floor(innerHeight*d);ctx.setTransform(d,0,0,d,0,0)}
  addEventListener('resize',resize); resize();
  function setupWorld(){
    // Coastal water and promenades
    roads.push({x:0,y:0,w:W,h:H,type:'ground'});
    for(let gx=0;gx<3;gx++)for(let gy=0;gy<3;gy++){
      let d=districts[gy*3+gx], ox=gx*STEP, oy=gy*STEP;
      if(gx===0&&gy===0){parks.push({x:ox+4,y:oy+4,w:BLOCK-8,h:BLOCK-8,type:'water'}); landmarks.push({x:ox+30,y:oy+42,name:'MARINA PROMENADE',kind:'pier'});}
      if(gx===2&&gy===0){parks.push({x:ox+4,y:oy+4,w:BLOCK-8,h:BLOCK-8,type:'plaza'});landmarks.push({x:ox+50,y:oy+55,name:'NEON CROSSING',kind:'plaza'});}
      if(gx===1&&gy===1){parks.push({x:ox+4,y:oy+4,w:BLOCK-8,h:BLOCK-8,type:'park'});landmarks.push({x:ox+80,y:oy+62,name:'GARDEN WALK',kind:'park'});}
      if(gx===2&&gy===2){landmarks.push({x:ox+25,y:oy+38,name:'COASTLINE AIRFIELD',kind:'airport'});}
      if(gx===0&&gy===2){parks.push({x:ox+4,y:oy+4,w:BLOCK-8,h:BLOCK-8,type:'hills'});}
      if(!parks.some(p=>p.x===ox+4&&p.y===oy+4)){
        const count=4+(rand(gx,gy)*3|0);
        for(let i=0;i<count;i++){
          let bw=55+rand(i+gx*7,gy)*55,bh=52+rand(i+gy*5,gx)*48;
          let col=i%2, row=Math.floor(i/2);
          let bx=ox+20+col*119+rand(i,gy)*15, by=oy+20+row*112+rand(gx,i)*14;
          buildings.push({x:bx,y:by,w:bw,h:bh,d,seed:i+gx*13+gy*31,type:['shop','home','office','cafe','hotel'][Math.floor(rand(i,gx+gy)*5)],name:['CORNER SHOP','RESIDENCE','STUDIO 48','KISSA CAFE','HOTEL SOL'][Math.floor(rand(i+5,gy)*5)],accessible:rand(i+8,gx)>.25});
        }
      }
      // Fine street furniture on each avenue
      for(let i=0;i<5;i++){
        let tx=ox+25+i*49, ty=oy+30+rand(i,gx+gy)*178;
        if(tx<W-30&&ty<H-30) trees.push({x:tx,y:ty,size:8+rand(i+2,gy)*6});
      }
    }
    // peripheral hillside greenery
    for(let i=0;i<110;i++) trees.push({x:rand(i,54)*W,y:rand(i+7,93)*H,size:6+rand(i+4,73)*10});
    for(let lane=0;lane<4;lane++)for(let i=0;i<8;i++){
      traffic.push({x:150+rand(lane,i)*2300,y:lane%2?1080+lane*25:520+lane*28,angle:lane%2?0:Math.PI, speed:1.15+rand(i,lane)*.9, color:['#e8e4d7','#bc6354','#d2a950','#647f83','#343b3c','#e4ede0'][(lane+i)%6], type: i%7===0?'bike':'car'});
    }
  }
  setupWorld();
  function districtAt(x,y){let gx=clamp(Math.floor(x/STEP),0,2),gy=clamp(Math.floor(y/STEP),0,2);return districts[gy*3+gx]}
  function notify(message){const el=document.getElementById('toast');el.textContent=message;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2100)}
  function drawWorld(){
    const vw=innerWidth,vh=innerHeight; camera.x+=(player.x-camera.x)*.12;camera.y+=(player.y-camera.y)*.12;
    ctx.save();ctx.translate(vw/2-camera.x,vh/2-camera.y);
    ctx.fillStyle=colors.grass;ctx.fillRect(0,0,W,H);
    // world texture and green spaces
    for(let x=0;x<W;x+=42)for(let y=0;y<H;y+=42){let n=rand(x,y);if(n>.66){ctx.fillStyle=n>.86?'rgba(26,45,38,.13)':'rgba(220,217,164,.045)';ctx.fillRect(x+rand(x+2,y)*20,y+rand(x,y+3)*20,2+n*3,2+n*2)}}
    drawParks(); drawRoads(); drawTrees(); drawBuildings(); drawLandmarks(); drawTraffic(); drawPlayer();
    if(destination){ctx.strokeStyle='#d9efbf';ctx.lineWidth=2;ctx.setLineDash([6,7]);ctx.beginPath();ctx.moveTo(player.x,player.y);ctx.lineTo(destination.x,destination.y);ctx.stroke();ctx.setLineDash([]);ctx.beginPath();ctx.arc(destination.x,destination.y,13+Math.sin(elapsed*3)*3,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#d9efbf';ctx.font='10px DM Mono';ctx.fillText('DESTINATION',destination.x-30,destination.y-22)}
    ctx.restore();
  }
  function drawParks(){
    for(const p of parks){
      if(p.type==='water'){
        let g=ctx.createLinearGradient(p.x,p.y,p.x+p.w,p.y+p.h);g.addColorStop(0,'#38666a');g.addColorStop(.55,'#4c8582');g.addColorStop(1,'#315a61');ctx.fillStyle=g;ctx.fillRect(p.x,p.y,p.w,p.h);
        ctx.strokeStyle='rgba(190,224,205,.2)';ctx.lineWidth=1;for(let i=0;i<10;i++){let yy=p.y+20+i*25,xx=p.x+12+Math.sin(elapsed*.25+i)*9;ctx.beginPath();ctx.moveTo(xx,yy);ctx.lineTo(xx+65+rand(i,3)*35,yy);ctx.stroke()}
        ctx.fillStyle='#c2b79a';ctx.fillRect(p.x+p.w-19,p.y+18,18,p.h-18);ctx.fillRect(p.x+30,p.y+p.h-20,p.w-30,18);
        ctx.strokeStyle='#dfd8bf';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.x+p.w-10,p.y+40);ctx.lineTo(p.x+p.w-10,p.y+p.h-28);ctx.stroke();
      } else if(p.type==='hills'){
        ctx.fillStyle='#536d4b';ctx.fillRect(p.x,p.y,p.w,p.h);for(let i=0;i<12;i++){ctx.fillStyle=i%2?'#627c55':'#74875e';ctx.beginPath();ctx.ellipse(p.x+rand(i,5)*p.w,p.y+rand(i+7,2)*p.h,30+rand(i,9)*38,22+rand(i,11)*30,0,0,Math.PI*2);ctx.fill()}
      } else if(p.type==='park'){
        ctx.fillStyle='#69805a';ctx.fillRect(p.x,p.y,p.w,p.h);ctx.fillStyle='#c1b898';ctx.fillRect(p.x+105,p.y+10,20,p.h-20);ctx.fillRect(p.x+10,p.y+112,p.w-20,20);ctx.fillStyle='#3d6c68';ctx.beginPath();ctx.ellipse(p.x+68,p.y+66,31,20,.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#d5c9ab';ctx.lineWidth=4;ctx.strokeRect(p.x+10,p.y+10,p.w-20,p.h-20);for(let i=0;i<24;i++)drawTree(p.x+15+rand(i,13)*220,p.y+14+rand(i+10,14)*220,7+rand(i,4)*3);
      }else{ctx.fillStyle='#6b705c';ctx.fillRect(p.x,p.y,p.w,p.h);ctx.strokeStyle='#d3c9ad';ctx.lineWidth=5;for(let i=0;i<4;i++){ctx.beginPath();ctx.moveTo(p.x+15+i*54,p.y+15);ctx.lineTo(p.x+30+i*54,p.y+p.h-15);ctx.stroke()}ctx.fillStyle='#baac8f';ctx.fillRect(p.x+70,p.y+60,85,60);ctx.fillStyle='#858574';ctx.fillRect(p.x+82,p.y+74,61,31)}
    }
  }
  function drawRoads(){
    const roadW=ROAD;ctx.fillStyle='#3b4344';
    for(let x=STEP-ROAD;x<W;x+=STEP){ctx.fillRect(x,0,roadW,H);ctx.fillStyle='rgba(255,255,255,.025)';ctx.fillRect(x+4,0,3,H);ctx.fillRect(x+roadW-7,0,3,H);ctx.fillStyle='#3b4344';}
    for(let y=STEP-ROAD;y<H;y+=STEP){ctx.fillRect(0,y,W,roadW);ctx.fillStyle='rgba(255,255,255,.025)';ctx.fillRect(0,y+4,W,3);ctx.fillRect(0,y+roadW-7,W,3);ctx.fillStyle='#3b4344';}
    ctx.strokeStyle='rgba(229,212,163,.58)';ctx.lineWidth=1.5;ctx.setLineDash([13,15]);
    for(let x=STEP-ROAD;x<W;x+=STEP){ctx.beginPath();ctx.moveTo(x+ROAD/2,0);ctx.lineTo(x+ROAD/2,H);ctx.stroke()}
    for(let y=STEP-ROAD;y<H;y+=STEP){ctx.beginPath();ctx.moveTo(0,y+ROAD/2);ctx.lineTo(W,y+ROAD/2);ctx.stroke()}ctx.setLineDash([]);
    // sidewalk seams and zebra crossings
    ctx.fillStyle='#777b70';for(let x=STEP-ROAD;x<W;x+=STEP)for(let y=0;y<H;y+=75){ctx.fillRect(x-4,y,4,36);ctx.fillRect(x+ROAD,y+38,4,36)}
    for(let x=STEP-ROAD;x<W;x+=STEP)for(let y=STEP-ROAD;y<H;y+=STEP){ctx.fillStyle='rgba(231,228,209,.56)';for(let i=0;i<6;i++){ctx.fillRect(x+12+i*13,y+8,7,24);ctx.fillRect(x+12+i*13,y+ROAD-32,7,24);ctx.fillRect(x+8,y+12+i*13,24,7);ctx.fillRect(x+ROAD-32,y+12+i*13,24,7)}}
    // roadside parking marks
    ctx.strokeStyle='rgba(226,228,213,.34)';ctx.lineWidth=1;for(let x=STEP-ROAD;x<W;x+=STEP){for(let y=24;y<H;y+=90){ctx.strokeRect(x+4,y,17,31);ctx.strokeRect(x+ROAD-21,y+44,17,31)}}
  }
  function drawTree(x,y,s){ctx.fillStyle='rgba(10,20,16,.22)';ctx.beginPath();ctx.ellipse(x+3,y+5,s*1.2,s*.85,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#31483a';ctx.beginPath();ctx.arc(x,y,s,0,Math.PI*2);ctx.fill();ctx.fillStyle='#70815a';ctx.beginPath();ctx.arc(x-s*.22,y-s*.28,s*.64,0,Math.PI*2);ctx.fill();ctx.fillStyle='rgba(206,211,150,.22)';ctx.beginPath();ctx.arc(x-s*.25,y-s*.4,s*.24,0,Math.PI*2);ctx.fill()}
  function drawTrees(){for(const t of trees)drawTree(t.x,t.y,t.size)}
  function drawBuildings(){
    for(const b of buildings){
      ctx.fillStyle='rgba(11,17,17,.24)';ctx.fillRect(b.x+7,b.y+9,b.w,b.h);
      ctx.fillStyle='#777769';ctx.fillRect(b.x-4,b.y-4,b.w+8,b.h+8);
      ctx.fillStyle=b.d.building;ctx.fillRect(b.x,b.y,b.w,b.h);
      ctx.fillStyle='rgba(255,255,255,.16)';ctx.fillRect(b.x+4,b.y+4,b.w-8,4);
      // rooftops are rendered as intentional architectural details
      const roof=b.type==='home'?'#9b795e':b.type==='shop'?'#9b6250':b.type==='hotel'?'#777872':b.type==='cafe'?'#aa865d':'#85877e';
      ctx.fillStyle=roof;ctx.fillRect(b.x+6,b.y+8,b.w-12,9);ctx.fillStyle='rgba(31,39,36,.23)';ctx.fillRect(b.x+6,b.y+17,b.w-12,3);
      ctx.fillStyle='rgba(235,230,202,.55)';for(let i=0;i<Math.floor((b.w-20)/18);i++){ctx.fillRect(b.x+12+i*18,b.y+28,7,8);ctx.fillRect(b.x+12+i*18,b.y+b.h-19,7,8)}
      ctx.fillStyle='#655e50';ctx.fillRect(b.x+b.w/2-5,b.y+b.h-12,10,12);
      if(b.type==='shop'||b.type==='cafe'){ctx.fillStyle=b.d.accent;ctx.fillRect(b.x+6,b.y+b.h-25,b.w-12,4);ctx.fillStyle='#e6d9bb';ctx.font='6px DM Mono';ctx.textAlign='center';ctx.fillText(b.name,b.x+b.w/2,b.y+b.h-29)}
      if(b.accessible){ctx.fillStyle='rgba(222,239,197,.7)';ctx.beginPath();ctx.arc(b.x+b.w-8,b.y+8,2,0,Math.PI*2);ctx.fill()}
    }
  }
  function drawLandmarks(){for(const l of landmarks){ctx.fillStyle='#dfd6ba';ctx.font='8px DM Mono';ctx.textAlign='left';ctx.fillText(l.name,l.x,l.y);ctx.fillStyle='rgba(231,230,205,.2)';ctx.fillRect(l.x,l.y+7,70,1)}}
  function vehicleShape(x,y,a,color,scale=1,isPlayer=false,bike=false){
    ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(scale,scale);
    ctx.fillStyle='rgba(0,0,0,.36)';ctx.beginPath();ctx.ellipse(2,3,bike?7:15,bike?4:9,0,0,Math.PI*2);ctx.fill();
    if(bike){ctx.fillStyle='#222729';ctx.beginPath();ctx.arc(-7,0,3.2,0,Math.PI*2);ctx.arc(7,0,3.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle=color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(-2,-2);ctx.lineTo(3,0);ctx.lineTo(7,0);ctx.stroke();ctx.fillStyle='#232b2b';ctx.beginPath();ctx.ellipse(0,-1,4,2.4,0,0,Math.PI*2);ctx.fill()}
    else{ctx.fillStyle='#222a2a';ctx.fillRect(-13,-8,7,3);ctx.fillRect(6,-8,7,3);ctx.fillRect(-13,5,7,3);ctx.fillRect(6,5,7,3);ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(-15,-6.5,30,13,4);ctx.fill();ctx.fillStyle=isPlayer?'#24383b':'rgba(34,54,57,.95)';ctx.beginPath();ctx.roundRect(-7,-5,13,10,3);ctx.fill();ctx.fillStyle='rgba(215,232,218,.65)';ctx.fillRect(-5,-4,4,8);ctx.fillRect(1,-4,3,8);ctx.fillStyle='#f8e6af';ctx.fillRect(12,-4,2,2);ctx.fillRect(12,2,2,2);ctx.fillStyle='#d8755b';ctx.fillRect(-15,-4,2,2);ctx.fillRect(-15,2,2,2);if(isPlayer){ctx.fillStyle='rgba(197,224,168,.14)';ctx.beginPath();ctx.moveTo(13,-6);ctx.lineTo(36,-13);ctx.lineTo(36,13);ctx.lineTo(13,6);ctx.fill()}}
    ctx.restore();
  }
  function drawTraffic(){for(const t of traffic)vehicleShape(t.x,t.y,t.angle,t.color,.88,t.type==='bike',t.type==='bike')}
  function drawPlayer(){if(player.inCar){vehicleShape(player.x,player.y,player.angle,'#c7ddd0',1.14,true)}else{ctx.save();ctx.translate(player.x,player.y);ctx.rotate(player.angle);ctx.fillStyle='rgba(0,0,0,.3)';ctx.beginPath();ctx.ellipse(2,4,8,5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle='#262e2c';ctx.fillRect(-4,1,3,7);ctx.fillRect(2,1,3,7);ctx.fillStyle=crew[player.char].look.includes('linear')?'#d1a183':'#c99979';ctx.beginPath();ctx.arc(0,-3,4,0,Math.PI*2);ctx.fill();ctx.fillStyle=['#24343b','#a65355','#344b58','#777c56'][player.char];ctx.beginPath();ctx.ellipse(0,2,5,5,0,0,Math.PI*2);ctx.fill();ctx.restore()}}
  function drawMinimap(){
    const w=mini.width,h=mini.height,sx=w/W,sy=h/H;mctx.fillStyle='#526c55';mctx.fillRect(0,0,w,h);
    mctx.fillStyle='#3d696a';mctx.fillRect(0,0,STEP*sx,STEP*sy);
    mctx.fillStyle='#65795a';mctx.fillRect(STEP*sx,STEP*sy,STEP*sx,STEP*sy);
    mctx.fillStyle='#41494a';for(let x=STEP-ROAD;x<W;x+=STEP)mctx.fillRect(x*sx,0,ROAD*sx,h);for(let y=STEP-ROAD;y<H;y+=STEP)mctx.fillRect(0,y*sy,w,ROAD*sy);
    mctx.fillStyle='rgba(191,176,145,.9)';for(const b of buildings)mctx.fillRect(b.x*sx,b.y*sy,b.w*sx,b.h*sy);
    if(destination){mctx.fillStyle='#e3f2c8';mctx.beginPath();mctx.arc(destination.x*sx,destination.y*sy,3,0,Math.PI*2);mctx.fill()}
    mctx.save();mctx.translate(player.x*sx,player.y*sy);mctx.rotate(player.angle);mctx.fillStyle='#e4f6c8';mctx.shadowColor='#ddffc1';mctx.shadowBlur=8;mctx.beginPath();mctx.moveTo(5,0);mctx.lineTo(-3,-3);mctx.lineTo(-2,3);mctx.closePath();mctx.fill();mctx.restore();
    if(mapExpanded){mctx.strokeStyle='rgba(226,245,206,.3)';mctx.lineWidth=2;mctx.strokeRect(player.x*sx-18,player.y*sy-13,36,26)}
  }
  function update(dt){
    elapsed+=dt;dayTime=(dayTime+dt*.0144)%24;
    for(const t of traffic){t.x+=Math.cos(t.angle)*t.speed*dt*60;t.y+=Math.sin(t.angle)*t.speed*dt*60;if(t.x<0)t.x=W;if(t.x>W)t.x=0;}
    if(!running)return;
    const forward=keys.has('w')||keys.has('arrowup'),back=keys.has('s')||keys.has('arrowdown'),left=keys.has('a')||keys.has('arrowleft'),right=keys.has('d')||keys.has('arrowright'),hand=keys.has(' ');
    if(player.inCar){const accel=forward?1:back?-.68:0;player.speed+=accel*(player.speed<0?-.065:.055)*dt*60;if(!accel)player.speed*=Math.pow(.985,dt*60);if(hand)player.speed*=Math.pow(.955,dt*60);player.speed=clamp(player.speed,-5.5,18);const steer=(left?-1:0)+(right?1:0);player.steer+=(steer-player.steer)*Math.min(1,dt*8);player.angle+=player.steer*(.018+Math.min(Math.abs(player.speed),12)*.0024)*Math.sign(player.speed||1)*dt*60;
      player.x+=Math.cos(player.angle)*player.speed*dt*60;player.y+=Math.sin(player.angle)*player.speed*dt*60;
      const oldX=player.x,oldY=player.y;player.x=clamp(player.x,14,W-14);player.y=clamp(player.y,14,H-14);
      // buildings slow the car rather than trapping the player at a hard border
      for(const b of buildings)if(player.x>b.x-17&&player.x<b.x+b.w+17&&player.y>b.y-15&&player.y<b.y+b.h+15){player.x=oldX-Math.cos(player.angle)*player.speed*dt*60;player.y=oldY-Math.sin(player.angle)*player.speed*dt*60;player.speed*=-.22;if(Math.abs(player.speed)>3)slowmo=.8}
      if(Math.abs(player.speed)>0.3)player.distance+=Math.abs(player.speed)*dt*.00012;
    }else{
      const dx=(right?1:0)-(left?1:0),dy=(back?1:0)-(forward?1:0);if(dx||dy){player.angle=Math.atan2(dy,dx);player.x+=dx*105*dt;player.y+=dy*105*dt}
    }
    if(slowmo>0)slowmo-=dt;
    if(destination&&Math.hypot(destination.x-player.x,destination.y-player.y)<45){destination=null;player.cash+=250;notify('DESTINATION REACHED  ·  +$250');}
    const d=districtAt(player.x,player.y);if(d.name!==currentDistrict){currentDistrict=d.name;document.getElementById('districtName').textContent=d.name;}
    updateHud();
  }
  function updateHud(){const speed=Math.round(Math.abs(player.speed)*7.2);document.getElementById('speedValue').textContent=String(speed).padStart(3,'0');document.getElementById('speedBar').style.width=Math.min(100,speed/190*100)+'%';document.getElementById('gearValue').innerHTML=(player.speed<-.4?'R':speed<1?'P':'D')+' <b>'+String(Math.max(1,Math.min(6,Math.ceil(speed/35))).padStart(2,'0'))+'</b>';document.getElementById('distanceRead').innerHTML=player.distance.toFixed(1)+' <small>KM</small>';document.getElementById('missionProgress').style.width=Math.min(100,player.distance*2.7+6)+'%';document.getElementById('locationName').textContent=nearestLocation();const hh=Math.floor(dayTime),mm=Math.floor((dayTime%1)*60);document.querySelector('.location-tag small').textContent=`WEST COAST · ${String(hh%12||12).padStart(2,'0')}:${String(mm).padStart(2,'0')} ${hh>=12?'PM':'AM'}`;document.getElementById('mapCoords').textContent=`${(18+player.y/H).toFixed(0)}° ${String(Math.floor(55+player.x/W*4)).padStart(2,'0')}' N`;}
  function nearestLocation(){let best='MARINA PROMENADE',dist=Infinity;for(const l of landmarks){let d=Math.hypot(l.x-player.x,l.y-player.y);if(d<dist){dist=d;best=l.name}}if(dist>330){const b=buildings.find(b=>Math.hypot(b.x+b.w/2-player.x,b.y+b.h/2-player.y)<110);return b?b.name:'OPEN ROAD'}return best}
  function render(){const dim=dayTime<5.5||dayTime>19.5?0.34:dayTime<7?0.34+(dayTime-5.5)*.11:dayTime>17.5?0.34+(19.5-dayTime)*.11:0;drawWorld();
    if(dim>0){ctx.fillStyle=`rgba(12,21,36,${dim})`;ctx.fillRect(0,0,innerWidth,innerHeight)}
    const sun=Math.max(0,Math.sin((dayTime-6)/12*Math.PI));if(sun>.1){let g=ctx.createLinearGradient(0,0,0,innerHeight);g.addColorStop(0,`rgba(238,174,111,${sun*.08})`);g.addColorStop(.5,'transparent');g.addColorStop(1,`rgba(37,71,74,${sun*.06})`);ctx.fillStyle=g;ctx.fillRect(0,0,innerWidth,innerHeight)}
    if(weather==='RAIN'||weather==='STORM'){ctx.strokeStyle='rgba(200,218,221,.33)';ctx.lineWidth=1;for(let i=0;i<95;i++){let x=(i*117+elapsed*420)%innerWidth,y=(i*79+elapsed*670)%innerHeight;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-7,y+16);ctx.stroke()}}
    drawMinimap();requestAnimationFrame(render);
  }
  function openModal(type){const back=document.getElementById('modalBackdrop'),body=document.getElementById('modalContent');back.classList.add('open');
    if(type==='map'){body.innerHTML=`<div class="modal-kicker">NEON COAST / WORLD MAP</div><h2>Everywhere is somewhere.</h2><p>Choose a district to set a waypoint. Discover the coastline, quiet streets and the city's late-night lights.</p><canvas class="map-large" id="largeMap" width="900" height="520"></canvas><div class="choice-grid">${districts.map((d,i)=>`<button class="choice" data-district="${i}"><b>${d.name}</b><span>${['COASTAL CITY','MARKET STREETS','AFTER DARK','HILL COUNTRY','PARKS & CAFES','WORKING HARBOR','COUNTRY ROADS','CULTURAL QUARTER','THE LONG WAY'][i]}<br>SET WAYPOINT ↗</span></button>`).join('')}</div>`;drawLargeMap();body.querySelectorAll('[data-district]').forEach(btn=>btn.onclick=()=>{const d=districts[+btn.dataset.district];destination={x:d.cx*STEP+ROAD+BLOCK/2,y:d.cy*STEP+ROAD+BLOCK/2};back.classList.remove('open');notify(`${d.name}  ·  WAYPOINT SET`)});
    }else if(type==='garage'){body.innerHTML=`<div class="modal-kicker">YOUR GARAGE / 01</div><h2>Pick your next ride.</h2><p>Every car has a different attitude. Take one for a spin around the coast.</p><div class="choice-grid">${[['Silvia S15','247 HP · RWD · SPORT','▰'],['Kitsune GT-R','565 HP · AWD · STREET','◈'],['Cobalt Roadster','181 HP · RWD · CLASSIC','◉'],['Kumo 900','198 HP · RWD · MOTORCYCLE','⌁'],['Monsoon SUV','312 HP · AWD · UTILITY','▰'],['Hikari RS','710 HP · AWD · HYPER','◈']].map((c,i)=>`<button class="choice vehicle-choice ${player.car===c[0]?'selected':''}" data-car="${c[0]}"><b style="font-size:23px;color:#d4e4c4">${c[2]}</b><span>${c[1]}</span><b>${c[0]}</b></button>`).join('')}</div>`;body.querySelectorAll('[data-car]').forEach(btn=>btn.onclick=()=>{player.car=btn.dataset.car;document.querySelector('.vehicle-info h2').textContent=player.car;body.querySelectorAll('[data-car]').forEach(b=>b.classList.toggle('selected',b===btn));notify(`${player.car.toUpperCase()} SELECTED`)});
    }else if(type==='building'){const b=findBuilding();const name=b?.name||'NEIGHBORHOOD';body.innerHTML=`<div class="modal-kicker">${b?.type?.toUpperCase()||'CITY'} / OPEN DOOR</div><h2>${name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())}</h2><p>A little pause from the open road. Step inside, look around, and take what you need.</p><div class="choice-grid"><button class="choice" data-action="rest"><b>☾ &nbsp; REST UP</b><span>Catch your breath. Restore energy.</span></button><button class="choice" data-action="food"><b>◉ &nbsp; GRAB A BITE</b><span>Something warm from the counter. $12</span></button><button class="choice" data-action="shop"><b>＋ &nbsp; PICK UP SUPPLIES</b><span>Snacks, water and essentials. $25</span></button></div>`;body.querySelectorAll('[data-action]').forEach(btn=>btn.onclick=()=>{const a=btn.dataset.action;if(a==='rest')notify('A MOMENT OF QUIET  ·  ENERGY RESTORED');else{player.cash=Math.max(0,player.cash-(a==='food'?12:25));notify(a==='food'?'THAT HIT THE SPOT  ·  HUNGER RESTORED':'SUPPLIES ADDED TO YOUR BAG')}back.classList.remove('open')});
    }else{body.innerHTML=`<div class="modal-kicker">PAUSE / YOUR WORLD</div><h2>Take it easy.</h2><p>The city keeps moving, even when you stop. Try the controls, switch the weather, or head out on a different ride.</p><div class="choice-grid"><button class="choice" id="weatherChoice"><b>☁ &nbsp; WEATHER</b><span>${weather} · TAP TO CHANGE</span></button><button class="choice" id="camChoice"><b>◉ &nbsp; CAMERA</b><span>${cameraMode?'COCKPIT':'CHASE'} VIEW · SWITCH</span></button><button class="choice" id="resumeChoice"><b>→ &nbsp; BACK TO DRIVE</b><span>Return to the open road.</span></button></div>`;document.getElementById('weatherChoice').onclick=()=>{weather=weather==='CLEAR'?'RAIN':weather==='RAIN'?'STORM':'CLEAR';document.getElementById('weatherName').textContent=weather;openModal('settings')};document.getElementById('camChoice').onclick=()=>{cameraMode=1-cameraMode;notify(cameraMode?'COCKPIT VIEW':'CHASE VIEW');openModal('settings')};document.getElementById('resumeChoice').onclick=()=>back.classList.remove('open')}
  }
  function drawLargeMap(){const c=document.getElementById('largeMap');if(!c)return;const x=c.getContext('2d'),sx=c.width/W,sy=c.height/H;x.fillStyle='#566f57';x.fillRect(0,0,c.width,c.height);x.fillStyle='#3c696c';x.fillRect(0,0,STEP*sx,STEP*sy);x.fillStyle='#697c5c';x.fillRect(STEP*sx,STEP*sy,STEP*sx,STEP*sy);x.fillStyle='#41494a';for(let r=STEP-ROAD;r<W;r+=STEP)x.fillRect(r*sx,0,ROAD*sx,c.height);for(let r=STEP-ROAD;r<H;r+=STEP)x.fillRect(0,r*sy,c.width,ROAD*sy);x.fillStyle='#b9ac8e';for(const b of buildings)x.fillRect(b.x*sx,b.y*sy,b.w*sx,b.h*sy);x.fillStyle='#c6dfa7';x.beginPath();x.arc(player.x*sx,player.y*sy,7,0,Math.PI*2);x.fill();x.strokeStyle='#e3f2c8';x.lineWidth=2;x.strokeRect(player.x*sx-15,player.y*sy-15,30,30)}
  function findBuilding(){return buildings.find(b=>player.x>b.x-35&&player.x<b.x+b.w+35&&player.y>b.y-35&&player.y<b.y+b.h+35)}
  function interact(){if(player.inCar){if(Math.abs(player.speed)>2){notify('SLOW DOWN TO GET OUT');return}player.parked={x:player.x,y:player.y,angle:player.angle};player.inCar=false;player.speed=0;notify('ON FOOT  ·  E TO INTERACT');}else{if(Math.hypot(player.x-player.parked.x,player.y-player.parked.y)<50){player.x=player.parked.x;player.y=player.parked.y;player.angle=player.parked.angle;player.inCar=true;notify('BACK ON THE ROAD');return}const b=findBuilding();if(b){openModal('building');return}notify('NO DOOR NEARBY  ·  FIND AN OPEN SHOP')}}
  function addCrew(){const root=document.getElementById('crewList');root.innerHTML=crew.map((p,i)=>`<button class="crew-person ${i===player.char?'active':''}" data-char="${i}" title="${p.name}"><span class="face" style="background:${p.look}">${p.icon}</span><span>${p.name}</span></button>`).join('');root.querySelectorAll('[data-char]').forEach(b=>b.onclick=()=>switchChar(+b.dataset.char))}
  function switchChar(i){player.char=i;document.getElementById('profileName').textContent=crew[i].name;document.getElementById('profileAvatar').textContent=crew[i].icon;addCrew();notify(`${crew[i].name} IS READY`)}
  function toggleMap(){mapExpanded=!mapExpanded;openModal('map')}
  addCrew();
  document.getElementById('startBtn').onclick=()=>{running=true;document.getElementById('startScreen').classList.add('hidden');notify('WELCOME TO THE COAST  ·  TAKE THE SCENIC ROUTE')};
  document.getElementById('mapToggle').onclick=toggleMap;document.getElementById('expandMap').onclick=toggleMap;document.getElementById('routeBtn').onclick=()=>{destination={x:STEP+ROAD+BLOCK*.7,y:STEP*.45};notify('COASTAL LOOKOUT  ·  WAYPOINT SET')};
  document.getElementById('garageBtn').onclick=()=>openModal('garage');document.getElementById('settingsBtn').onclick=()=>openModal('settings');document.getElementById('soundBtn').onclick=e=>{e.currentTarget.classList.toggle('muted');notify('AMBIENT AUDIO  ·  TOGGLE')};
  document.getElementById('modalClose').onclick=()=>document.getElementById('modalBackdrop').classList.remove('open');document.getElementById('modalBackdrop').addEventListener('click',e=>{if(e.target.id==='modalBackdrop')e.currentTarget.classList.remove('open')});
  addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();if(['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k))e.preventDefault();
    if(k==='m'){toggleMap();return}if(k==='escape'){document.getElementById('modalBackdrop').classList.remove('open');return}if(k==='c'){cameraMode=1-cameraMode;notify(cameraMode?'COCKPIT VIEW':'CHASE VIEW');return}if(k==='e'){interact();return}if(k>='1'&&k<='4'){switchChar(+k-1);return}keys.add(k);
  });
  addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>keys.clear());
  mini.addEventListener('click',e=>{const r=mini.getBoundingClientRect();destination={x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};notify('WAYPOINT SET  ·  FOLLOW THE ROAD')});
  let previous=performance.now();function frame(now){const dt=Math.min(.05,(now-previous)/1000);previous=now;update(dt);requestAnimationFrame(frame)}requestAnimationFrame(frame);requestAnimationFrame(render);
})();
