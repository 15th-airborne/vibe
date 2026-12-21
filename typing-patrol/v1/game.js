(() => {
 const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
 const word=$('#word'),stage=makeStreet($('#street'),word), keys={}, game={state:'ready',ratio:0,progress:0};
 const lists=[
 'run cat fox sun hat bus key dog hop pen gem sky red fly map jet bag cup ice zip owl tea pig ant car wig top zoo web cab blue jump cash gold moon fast safe star stop fish park time dash road kite mask duck shoe frog rock door hand wolf lock bird ship rain book bike wind snow cake bear fire',
 'chase catch swift vault night badge siren alarm thief radio train river truck light watch speed cloud smile flash track tiger brave clock magic guard cable laser drive sprint patrol shadow street wallet escape signal sunset rocket bridge ticket silver castle purple yellow rescue police pocket coffee',
 'suspect getaway lookout traffic highway station lantern diamond witness mystery rooftop thunder bicycle blanket fighter victory courier whistle crystal instant rainbow package captain skyline midnight security evidence treasure keyboard mountain backpack daylight umbrella crosswalk detective adventure helicopter'
 ].map(s=>s.split(' ').filter(a=>a.length<=9));
 let mode=0,score,caught,escaped,combo,streak,target,index,start,finish,spawn,limit,paused,history=[],muted=false,audio,record=0,lastClock,stamp=0,feedbackEnd=0;
 const storage='typing-patrol:best:1';try{record=Number(localStorage.getItem(storage))||0}catch(e){}$('#best').textContent=record;
 function sound(freq,length=.065,offset=0){if(!audio||muted)return;let t=audio.currentTime+offset,o=audio.createOscillator(),a=audio.createGain();o.type='triangle';o.frequency.value=freq;o.connect(a);a.connect(audio.destination);a.gain.setValueAtTime(.09,t);a.gain.exponentialRampToValueAtTime(.001,t+length);o.start(t);o.stop(t+length)}
 function enable(){try{if(!audio)audio=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume()}catch(e){}}
 $('#sound').onclick=e=>{muted=!muted;e.currentTarget.setAttribute('aria-pressed',String(!muted));enable();sound(740)};
 function note(text,kind='',duration=950){$('#notice').textContent=text;$('#notice').className=kind;feedbackEnd=performance.now()+duration}
 function guide(){note('按亮起的字母追捕小偷','',Infinity)}
 function stats(){ $('#score').textContent=String(score).padStart(4,'0');$('#caught').textContent=caught;$('#combo').textContent='×'+combo;$('#miss').textContent='逃脱 '+escaped+' 人' }
 function show(){
  word.classList.remove('error');word.replaceChildren();
  for(let i=0;i<target.length;i++){let span=document.createElement('span');span.textContent=target[i];span.className=i<index?'done':i===index?'next':'';word.append(span)}
  for(const [letter,button] of Object.entries(keys))button.classList.toggle('hint',letter===target[index]);
  game.progress=index/target.length;
 }
 function preview(){target=['run','chase','getaway'][mode];index=0;show()}
 function next(now){const available=lists[mode].filter(w=>!history.includes(w));target=available[Math.floor(Math.random()*available.length)];history.push(target);if(history.length>12)history.shift();index=0;spawn=now;limit=[9000,7300,6000][mode]-Math.min(caught*50,1400);game.ratio=0;show()}
 function openReport(title,sub,details,resume){$('.overlay').hidden=false;$('#headline').textContent=title;$('#result').textContent=sub;$('#details').textContent=details;$('#resume').hidden=!resume;word.hidden=true}
 function begin(){
  enable();sound(494);sound(740,.13,.09);start=performance.now();finish=start+60000;lastClock=-1;score=caught=combo=escaped=streak=0;history=[];game.state='play';
  document.body.classList.add('playing');$('#controls').hidden=$('#pause').hidden=word.hidden=false;$('.overlay').hidden=$('#launch').hidden=true;$('#guide').textContent='电脑直接敲字母，手机点屏幕键盘。打错或逃脱会中断连击。';
  stats();guide();next(start);update(start);document.activeElement.blur();
 }
 function pause(){if(game.state!=='play')return;paused=performance.now();if(!update(paused))return;game.state='paused';$('#pause').hidden=true;openReport('追捕暂停',`剩余 ${lastClock} 秒`,`抓获 ${caught} 人 · ${score} 分`,true);document.activeElement.blur()}
 function resume(){if(game.state!=='paused')return;const gap=performance.now()-paused;finish+=gap;spawn+=gap;feedbackEnd+=gap;game.state='play';$('.overlay').hidden=word.hidden=$('#pause').hidden=false;document.activeElement.blur()}
 function end(){
  game.state='over';sound(660,.13);sound(494,.15,.14);sound(330,.25,.29);
  const high=score>record;if(high){record=score;$('#best').textContent=score;try{localStorage.setItem(storage,String(score))}catch(e){}}
  openReport(high?'刷新最高分！':'追捕结束',`${score} 分 · 抓到 ${caught} 人`,`逃脱 ${escaped} 人　最高连击 ×${streak}`,false);
  document.body.classList.remove('playing');$('#pause').hidden=$('#controls').hidden=true;$('#launch').hidden=false;$('#start span').textContent='再来一局';$('#guide').textContent='换个难度，看看 60 秒能抓到多少个小偷！';
 }
 function update(now){
  const sec=Math.max(0,Math.ceil((finish-now)/1000));if(sec!==lastClock){lastClock=sec;$('#clock').textContent=sec;$('#clock').classList.toggle('low',sec<=10)}
  if(!sec){end();return false}
  game.ratio=(now-spawn)/limit;
  if(game.ratio>=1){escaped++;combo=0;stage.fire(false);sound(125,.25);next(now);note('小偷跑了！追下一个','bad');stats()}
  if(now>feedbackEnd)guide();return true;
 }
 function press(c){
  const now=performance.now();if(game.state!=='play'||!update(now))return;
  const ok=c===target[index],btn=keys[c];btn.classList.add(ok?'hit':'wrong');setTimeout(()=>btn.classList.remove('hit','wrong'),110);
  if(!ok){combo=0;stats();sound(165,.13);note('打错啦，按 '+target[index].toUpperCase()+' 继续','bad');word.classList.remove('error');void word.offsetWidth;word.classList.add('error');return}
  index++;sound(340+index*48);
  if(index===target.length){
   caught++;combo++;streak=Math.max(streak,combo);const points=10*target.length+Math.min(10,combo-1)*5;score+=points;
   note(`抓到了！ +${points} 分`,'good');sound(840,.12,.05);sound(1060,.13,.12);stage.fire(true);stats();next(now);
  }else{if($('#notice').classList.contains('bad'))guide();show()}
 }
 for(const row of ['qwertyuiop','asdfghjkl','zxcvbnm']){
  const el=document.createElement('div');$('#keys').append(el);
  for(const c of row){const b=document.createElement('button');b.textContent=c.toUpperCase();b.tabIndex=-1;el.append(b);keys[c]=b;
   b.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();press(c)};b.onclick=e=>{if(e.detail===0)press(c)};
  }
 }
 for(const b of all('[data-mode]'))b.onclick=()=>{mode=Number(b.dataset.mode);all('[data-mode]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));if(game.state==='ready')preview();b.blur()};
 $('#start').onclick=begin;$('#pause').onclick=pause;$('#resume').onclick=resume;
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(e.key==='Escape'){if(game.state==='paused')resume();else pause();return}
  if(e.key==='Enter'&&document.activeElement===document.body){if(game.state==='paused')resume();else if(game.state!=='play')begin();return}
  const c=/^[a-z]$/i.test(e.key)?e.key.toLowerCase():/^Key[A-Z]$/.test(e.code)?e.code[3].toLowerCase():'';if(c&&game.state==='play'){e.preventDefault();press(c)}
 });
 function frame(){let now=performance.now();if(game.state==='play')update(now);if(now-stamp>30){stage.draw(now,game);stamp=now}requestAnimationFrame(frame)}preview();frame();
})();