function makeStreet(canvas,bubble){
 const ctx=canvas.getContext('2d'), floor=Math.floor,round=Math.round;
 let w=0,h=0,scale=1,seed=6,road=0,copX,thiefX,ground,phase=0,fx=[],last=0;
 const box=(x,y,a,b,c)=>{ctx.fillStyle=c;ctx.fillRect(floor(x),floor(y),floor(a),floor(b))};
 const rand=n=>{seed=(seed*16807)%2147483647;return floor(seed*n/2147483647)};
 const dot=(x,y,r,c)=>{for(let i=-r;i<=r;i++){let s=round(Math.sqrt(r*r-i*i));box(x-s,y+i,2*s+1,1,c)}};
 const star=(x,y,n,c)=>{box(x-n,y,n*2+1,1,c);box(x,y-n,1,n*2+1,c)};
 function size(){const a=canvas.clientWidth,b=canvas.clientHeight;scale=Math.max(1.25,Math.min(b/150,a/205));w=canvas.width=round(a/scale);h=canvas.height=round(b/scale);ground=floor(h*.84)}
 new ResizeObserver(size).observe(canvas);size();
 function city(t){
  seed=19;
  const sky=ctx.createLinearGradient(0,0,0,h*.7);['#172050','#3c4096','#905ac0','#fe91a4'].forEach((color,i)=>sky.addColorStop(i/3,color));box(0,0,w,h,sky);
  for(let i=0;i<w/6;i++){let x=rand(w),y=rand(floor(h*.44));star(x,y,i%8===0?1:0,Math.sin(i+t*.002)>0?'#ffecbb':'#9691dc')}
  const mx=floor(w*.76),my=floor(h*.145);dot(mx,my,19,'#fff0bd14');dot(mx,my,16,'#fff0bd22');dot(mx,my,13,'#ffe6ad');dot(mx+1,my-1,12,'#fff5d8');box(mx-8,my+4,5,2,'#ffe6be');box(mx-5,my+6,3,1,'#ffe6be');
  for(let i=0;i<9;i++){const x=((rand(w+80)-floor(road*.045))%(w+80)+w+80)%(w+80)-50,y=floor(h*.14)+rand(43);const c=i%2?'#aaa0f055':'#ffb7e244';box(x,y,43,2,c);box(x+9,y-3,22,3,c);box(x+18,y-5,8,2,c);box(x+42,y+4,9,1,c)}
  for(let l=0;l<2;l++){
   let k=floor(road*(l?.22:.08)),step=l?27:17;
   for(let i=floor(k/step)-1;i<(k+w)/step+1;i++){
    seed=1171+(i+70)*733+l*4;rand(7);const x=i*step-k,y=ground-(l?54:64)-rand(l?23:21),width=step-rand(5),c=l?'#222b62':'#49418e';
    box(x,y,width,90,c);box(x+3,y-3,width-8,4,c);box(x,y,2,80,l?'#363478':'#6b54ad');
    if(rand(4)===1){box(x+8,y-15,1,12,c);box(x+7,y-16,3,2,'#ff819d');box(x+6,y-8,5,6,c)}
    for(let a=3;a<width-2;a+=5)for(let b=4;b<53;b+=6){const color=rand(9);if(color<6)box(x+a,y+b,3,3,color===0?'#ffc189':color===1?'#83bfed':l?'#464689':'#7060b4')}
   }
  }
  const curb=ground-17,facade=curb-30;
  box(0,curb,w,50,'#182443');box(0,curb,w,6,'#635a99');box(0,curb+6,w,2,'#a489c7');box(0,curb+8,w,2,'#0c122c');
  for(let i=-(floor(road)%19);i<w;i+=19){box(i,curb,1,6,'#433976');box(i+4,curb+6,6,2,'#635888')}
  for(let i=-(floor(road)%40);i<w;i+=40){box(i,ground+9,21,2,'#efb96e');box(i+2,ground+11,21,1,'#76535f');box(i+21,ground+15,14,1,'#38406a');box(i+11,ground-4,9,1,'#30385f')}
  let r=floor(road*.66);
  for(let i=floor(r/86)-1;i<(w+r)/86+1;i++){
   let x=i*86-r,y=facade-(i%2?0:3),neon=i%2?'#6bf4f1':'#ff7bb6';
   box(x,y,78,curb-y,'#131944');box(x-1,y-1,80,3,'#0d1233');box(x,y,76,1,'#7e60ba');
   for(let a=4;a<73;a+=14){box(x+a,y+11,11,15,'#34437c');box(x+a+1,y+12,9,5,i%2?'#5882bd':'#bd638d');box(x+a+1,y+18,9,7,i%2?'#43649f':'#854b7b');box(x+a+2,y+12,1,13,'#222b56');box(x+a,y+28,11,1,'#564b85')}
   box(x+1,y+8,75,3,'#44397e');box(x+1,y+8,75,1,neon);box(x+6,y-6,24,13,'#161b41');box(x+7,y-5,22,11,neon);box(x+8,y-4,20,9,'#252048');
   const letters=i%2?['111010100010101','001010100010101','111011101011111','100000100010101','111000100010101']:['111011101110111','100010101000100','100011101100110','100010101000100','111010101000111'];
   letters.forEach((s,l)=>[...s].forEach((v,j)=>{if(+v)box(x+11+j,y+l-2,1,1,neon)}));
   for(let a=1;a<8;a++)box(x+41+4*a,y+4,2,2,a%2?'#554993':neon);
   let lx=x+80;box(lx,curb-46,2,46,'#101638');box(lx-1,curb-9,4,9,'#101638');box(lx-10,curb-47,13,2,'#101638');box(lx-11,curb-46,9,3,'#fff3a6');box(lx-11,curb-43,9,1,'#ffb063');
   for(let a=0;a<44;a+=2)box(lx-11-a*.27,curb-42+a,9+a*.54,2,`rgba(255,208,104,${.18-a*.004})`);
   for(let a=0;a<4;a++){box(lx-19+a*3,curb+12+a*3,7,1,'#796078')}
  }
  box(0,ground+20,w,18,'#101831');box(0,ground+20,w,2,'#3c4370');
  const edge=w-7;box(edge,ground-37,6,40,'#141b38');for(let i=0;i<6;i++)for(let j=0;j<4;j++)box(edge+1+j,ground-35+i*6-j,1,3,'#ffbc45');box(edge-1,ground-40,8,3,'#ff566e');box(edge,ground-41,5,1,'#ffd1b7');dot(edge+2,ground-39,6,'#ff637130');
 }
 const palette={x:'#0b1027',b:'#306adf',B:'#599fff',s:'#ffb378',S:'#ffda9f',p:'#f67763',w:'#fff8da',g:'#ffca47',y:'#dd8733',n:'#242b50',v:'#4b5276',r:'#fa4e62',a:'#8f4a46'};
 const cop=[
 '    xxxxxxxxxx  ', '  xxBBBBBbbbbbx ', ' xBBBBBbbbggbbx ', ' xbbbbbbbbggwbx ', ' xnnnngggggggxxx', '  xnnnxxxxxxxxxx', '  xnnnSSSSSSSx  ', '  xsnsSSSxSSSx  ', '  xssSSSSxSSSSx ', '   xssSSSSppSx  ', '    xxssssssx   ', '    xbBwwnBx    ', '   xbbbwnBBgx   ', '   xBbbbnBbgx   ', '   xbbbbbbbx    ', '   xnnnxggnx    ', '    xnnnnnnx    '];
 const thief=[
 '      xxxxxxx   ', '    xxvvvvvnnx  ', '   xvnvvvvvnnnx ', '   xnnnnnnnnnnx ', '  xxxxxxxxxxxxxx', '  xnnnnnnnnnnnnx', '   xnnssssSSssx ', '   xxxxxxxxxxxx ', '   xssxwwwxxwwx ', '   xssxwwxxxwxx ', '    xxssssSSSSx ', '     xsSxxxwSx  ', '    xxxsssssx   ', '    xwwwwwwx    ', '   xxxxxxxxx    ', '   xwwwwwwwx    ', '   xnnnnnnnx    '];
 const bag=['  xxxxx   ','  xgggx   ','   xyx    ','  xgggx   ',' xggwggx  ','xgwwgggyx ','xgggaggyx ','xggaaagyx ','xgggaagyx ','xygaagyyx ',' xyyyyyx  ','  xxxxx   '];
 function sprite(map,x,y){map.forEach((row,j)=>{for(let i=0;i<row.length;i++){let c=palette[row[i]];if(c)box(x+i,y+j,1,1,c)}})}
 function actor(x,bad,frame){const y=ground-22-(frame%2);x=round(x)-8;
  box(x-3,ground,22,2,'#090f27');box(x,ground+2,15,1,'#10162d');
  const u=frame===0?-1:frame===2?1:0;
  for(let j of [-1,1]){let dx=3*j*u;box(x+5+(j+1),y+16,4,4,'#0b1027');box(x+6+(j+1)+dx,y+18,4,3,'#0b1027');box(x+7+(j+1)+dx,y+18,2,2,bad?'#424967':'#2b4391');box(x+5+(j+1)+dx*2,y+20,6,3,'#0b1027');box(x+6+(j+1)+dx*2,y+21,4,1,bad?'#fff6dd':'#597bd2')}
  if(bad)sprite(bag,x-6,y+5);
  box(x+10,y+13,5,3,'#0b1027');box(x+13,y+12+u,3,3,'#0b1027');box(x+14,y+12+u,2,2,'#ffc489');
  sprite(bad?thief:cop,x,y);box(x+1+u*2,y+12,6,4,'#0b1027');box(x+2+u*2,y+12,4,3,bad?'#fff7dc':'#448bff');box(x+1+u*2,y+14,4,3,'#0b1027');box(x+2+u*2,y+14,2,2,'#ffb378');
  for(let j=0;j<3;j++){let z=(phase*25+j*4)%12;box(x-2-z,ground-1-j*2,4-j,1,'#a9c5f0')}
 }
 function fire(won){for(let i=0;i<16;i++)fx.push({x:thiefX,y:ground-15,vx:Math.random()*74-37,vy:-Math.random()*55-5,c:won?['#68ffe0','#ffe480','#fff'][i%3]:'#ff7693',life:.55})}
 function draw(now,game){
  const dt=Math.min(.05,(now-last)/1000);last=now;if(game.state==='paused')return;
  let active=game.state==='play',speed=active?35:10;road+=dt*speed;phase+=dt*(active?2.6:1.6);
  city(now);
  const frame=floor(phase*4)%4;
  const dest=active?(w*.52+(w*.48-14)*game.ratio):w*.64;
  const aim=active?w*.15+(dest-19-w*.15)*game.progress:w*.27;
  thiefX=dest;copX=copX===undefined?aim:copX+(aim-copX)*Math.min(1,dt*14);
  copX=Math.min(copX,thiefX-21);
  actor(copX,false,frame);actor(thiefX,true,(frame+1)%4);
  fx=fx.filter(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=140*dt;p.life-=dt;star(round(p.x),round(p.y),p.life>.25?1:0,p.c);return p.life>0});
  let x=thiefX/w*canvas.clientWidth,half=bubble.offsetWidth/2,mid=Math.max(half+6,Math.min(canvas.clientWidth-half-6,x));
  bubble.style.left=mid+'px';bubble.style.top=((ground-28)*canvas.clientHeight/h-bubble.offsetHeight/2)+'px';bubble.style.setProperty('--tip',Math.min(half*2-12,half+x-mid)+'px');
 }
 return {draw,fire};
}