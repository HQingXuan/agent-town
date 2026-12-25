// A separate intertown strip. Both lanes replay the engine's 20 Hz position samples.
import { CARS } from './data/cars.js';
import { STRIP } from './race.js';
import { carSide } from './sprites.js';

function distance(run, time) {
  if (time >= run.time) return STRIP;
  const step = time*20, i = Math.floor(step);
  const a = run.trace[i] ?? STRIP, b = run.trace[i+1] ?? STRIP;
  return a + (b-a)*(step-i);
}

export function showRace(modal, car, result, sound, done, view) {
  const { rival, a, b, won, prize, round, wet, deal } = result;
  const me = CARS[car.model], other = CARS[rival.model];
  modal.className = 'race';
  modal.innerHTML = `<div class="row"><h2>Round ${round+1} · ${wet?'Rain':'Dry track'} · 400 m</h2>
    <button id="finish">Skip race</button></div>
    <p>You · near lane <b id="near"></b> &nbsp; / &nbsp; ${rival.town} · far lane <b id="far"></b></p>
    <div class="trackwrap ${wet?'wet':''}"><canvas id="track" width="1120" height="470"></canvas></div><div id="result" role="status"></div>`;
  modal.showModal();
  let strip;
  try { strip = view.startRace?.(car,rival); } catch { /* Use the sprite strip without WebGL. */ }
  if (strip) {
    strip.canvas.id='track';
    modal.querySelector('canvas').replaceWith(strip.canvas);
  }
  const ctx = strip ? null : modal.querySelector('canvas').getContext('2d'), finish = modal.querySelector('#finish');
  const text = modal.querySelector('#result');
  const near=modal.querySelector('#near'), far=modal.querySelector('#far');
  if (ctx) { ctx.scale(2,2); ctx.imageSmoothingEnabled = false; }
  const rect = (color,x,y,w,h) => { ctx.fillStyle=color; ctx.fillRect(x,y,w,h); };
  function draw(t) {
    const x1=distance(a,t), x2=distance(b,t), scroll=Math.max(x1,x2)*2;
    // Keep both distances readable even when the rival is off camera.
    if(near) near.textContent=Math.floor(x1)+' m';
    if(far) far.textContent=Math.floor(x2)+' m';
    if (strip) return strip.draw(x1,x2);
    rect('#8cdaf7',0,0,560,235);
    for(let i=-1;i<11;i++) {
      const x = i*72 - scroll*.12%72;
      rect('#fffdeb',x,14+(i%2)*8,36,6);
      rect('#fffdeb',x+7,9+(i%2)*8,16,6);
      rect('#56ae88',x,38+(i%3)*5,75,50);
    }
    rect('#328567',0,59,560,32);
    for(let x=-scroll%35;x<560;x+=35) rect('#e7eaef',x,64,3,18);
    rect('#fff6de',0,69,560,4); rect('#425269',0,79,560,150);
    for(let x=-scroll%44;x<560;x+=44) rect('#f9d466',x,151,24,3);
    for(let i=0;i<19;i++) for(let j=0;j<2;j++) rect((i+j)%2?'#fff':'#1b2534',484+j*8,79+i*8,8,8);
    for(let x=-scroll%40;x<560;x+=40) {
      rect('#f05a4a',x,224,20,11); rect('#fff',x+20,224,20,11);
    }
    for (const [x, y, m, color, label] of [[x2,138,other,rival.paint,rival.town],[x1,211,me,car.paint,'You']]) {
      const front = 104 + x*.95;
      ctx.save(); ctx.translate(front,y); ctx.scale(1.66,1.66);
      carSide(ctx,0,0,m.shape,color,t*16); ctx.restore();
      ctx.fillStyle='#fff'; ctx.font='bold 12px system-ui'; ctx.fillText(label,front-84,y-44);
    }
  }
  let frame, start=performance.now(), previous, hush = () => {};
  function end() {
    cancelAnimationFrame(frame); hush();
    draw(Math.min(a.time,b.time));
    const heading = won?'You win!':rival.town+' wins';
    text.innerHTML = `${heading} ${prize?' +$'+prize.toLocaleString('en-US'):''}<p>${deal?'Sponsor bonus +$'+deal.toLocaleString('en-US')+' &nbsp; / &nbsp; ':''}${me.name} · ${a.time.toFixed(2)}s &nbsp; / &nbsp; ${other.name} · ${b.time.toFixed(2)}s</p>`;
    sound.play(won?'win':'loss');
    finish.textContent = 'Continue';
    finish.onclick = () => modal.close();
  }
  function animate(now) {
    const elapsed = (now-start)/1000, t=Math.max(0,(elapsed-3)*2.4);
    const count = Math.max(0,Math.min(3,Math.ceil(3-elapsed))); // the first frame may carry a time before the start
    if(count!==previous) {
      sound.play(count?'count':'go'); previous=count;
      if(!count) hush=sound.race(a,b,wet);
    }
    text.textContent=count || (t<1?'GO!':t.toFixed(2)+' s');
    if(t>=Math.min(a.time,b.time)) return end();
    draw(t); frame=requestAnimationFrame(animate);
  }
  // Chrome lets a second Esc close the window, so every way out ends the race here.
  modal.addEventListener('close',() => { cancelAnimationFrame(frame); hush(); done(); },{ once:true });
  finish.onclick=end; animate(start);
}
