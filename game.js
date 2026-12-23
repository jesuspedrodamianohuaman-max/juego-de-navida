(()=>{
'use strict';

const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];

const W=MAZE.W;
const H=MAZE.H;
const STEP=22;

const START=[MAZE.START.x,MAZE.START.y];
const EXIT=[MAZE.EXIT.x,MAZE.EXIT.y];

const canvas=$('#world');
const ctx=canvas.getContext('2d');

const mini=$('#minimap');
const mctx=mini.getContext('2d');

const viewport=$('#viewport');

const state={
  screen:'loading',
  character:'navier',
  player:START.slice(),
  facing:'down',
  collected:new Set(),
  pending:null,
  help:2,
  trail:[],
  camera:START.slice(),
  manual:false,
  drag:null,
  doorOpen:false,
  ended:false,
  startedAt:0,
  elapsed:0,
  moveLock:false,
  movingUntil:0,
  winScene:false,
  winZoom:1.75
};

const letters=[
['Tus ojos','En tus ojos encuentro una calma que no sabía que necesitaba. Podría perderme en ellos y aun así sentir que estoy en casa.'],
['Tu sonrisa','Tu sonrisa tiene esa manera sencilla de mejorar cualquier día, incluso sin que te des cuenta.'],
['Tu cabello','Hay pequeños detalles de ti que se quedan en mi memoria. Tu cabello es uno de esos detalles que adoro.'],
['Tu voz','Tu voz tiene algo especial: basta escucharte para que todo parezca un poquito mejor.'],
['Tu forma de ser','Me gusta tu manera de mirar el mundo, tus ideas y esa forma tan tuya de ser.'],
['Tus abrazos','En un abrazo tuyo cabe una tranquilidad que no encuentro en ningún otro lugar.'],
['Tus ocurrencias','Tus ocurrencias hacen que hasta los momentos más simples se conviertan en recuerdos bonitos.'],
['Tu ternura','Tu ternura aparece en pequeños gestos que quizá pasan desapercibidos, pero que yo guardo con mucho cariño.'],
['Tus pequeños detalles','No hacen falta grandes cosas: son tus pequeños detalles los que hacen que seas tan especial.'],
['Lo especial que eres','Este último cofre guarda algo que los demás apenas intentan explicar: lo mucho que significas para mí.']
];

const sprites={
  navier:{
    idle:'assets/characters/navier/idle.gif',
    up:'assets/characters/navier/up.gif',
    down:'assets/characters/navier/down.gif',
    left:'assets/characters/navier/left.gif',
    right:'assets/characters/navier/right.gif'
  },
  heinrey:{
    idle:'assets/characters/heinrey/idle.gif',
    up:'assets/characters/heinrey/up.gif',
    down:'assets/characters/heinrey/down.gif',
    left:'assets/characters/heinrey/left.gif',
    right:'assets/characters/heinrey/right.gif'
  }
};

const spriteImages={};

for(const who in sprites){
  spriteImages[who]={};

  for(const dir in sprites[who]){
    const im=new Image();
    im.src=sprites[who][dir];
    spriteImages[who][dir]=im;
  }
}

let base=null;
let collision=null;
let route=[];
let chests=[];
let hintLine=null;
let hintUntil=0;
let lastRender=0;

/* =====================================================
   CONSTRUCCIÓN DEL MAPA Y MÁSCARA DE COLISIONES
   ===================================================== */

function buildMaps(){

  const art=document.createElement('canvas');
  art.width=W;
  art.height=H;

  const g=art.getContext('2d');

  const grad=g.createLinearGradient(0,0,W,H);
  grad.addColorStop(0,'#526f4a');
  grad.addColorStop(.5,'#405e3c');
  grad.addColorStop(1,'#314b34');

  g.fillStyle=grad;
  g.fillRect(0,0,W,H);

  const off=document.createElement('canvas');
  off.width=W;
  off.height=H;

  const c=off.getContext('2d');
  c.clearRect(0,0,W,H);
  c.fillStyle='#fff';

  for(let y=0;y<MAZE.ROWS;y++){
    for(let x=0;x<MAZE.COLS;x++){
      if(MAZE.GRID[y][x]===1){
        c.fillRect(
          x*MAZE.CELL,
          y*MAZE.CELL,
          MAZE.CELL,
          MAZE.CELL
        );
      }
    }
  }

  collision=c.getImageData(0,0,W,H).data;

  for(let y=0;y<H;y+=MAZE.CELL){
    for(let x=0;x<W;x+=MAZE.CELL){

      g.fillStyle=
        ((x/MAZE.CELL+y/MAZE.CELL)%2)
          ?'#ffffff08'
          :'#173b2510';

      g.fillRect(
        x+1,
        y+1,
        MAZE.CELL-2,
        MAZE.CELL-2
      );

      g.strokeStyle='#d9f0d01a';
      g.lineWidth=1;

      g.strokeRect(
        x+.5,
        y+.5,
        MAZE.CELL-1,
        MAZE.CELL-1
      );
    }
  }

  for(let y=0;y<MAZE.ROWS;y++){
    for(let x=0;x<MAZE.COLS;x++){

      if(MAZE.GRID[y][x]!==1)continue;

      const px=x*MAZE.CELL;
      const py=y*MAZE.CELL;

      const shade=g.createLinearGradient(
        px,py,px+MAZE.CELL,py+MAZE.CELL
      );

      shade.addColorStop(0,'#a6c982');
      shade.addColorStop(.38,'#527d45');
      shade.addColorStop(1,'#294d31');

      g.fillStyle='#203c2a';
      g.fillRect(
        px+1,
        py+2,
        MAZE.CELL,
        MAZE.CELL
      );

      g.fillStyle=shade;
      g.fillRect(
        px+1,
        py+1,
        MAZE.CELL-2,
        MAZE.CELL-2
      );

      g.fillStyle='#c0e59a66';
      g.fillRect(
        px+2,
        py+2,
        MAZE.CELL-4,
        3
      );

      g.fillStyle='#203c2a88';
      g.fillRect(
        px+2,
        py+MAZE.CELL-5,
        MAZE.CELL-4,
        3
      );

      g.fillStyle='#355a37';
      g.fillRect(px+10,py+5,2,2);
      g.fillRect(px+5,py+15,2,2);

      if((x*7+y*11)%13===0){
        g.fillStyle='#82a95d';
        g.fillRect(px+3,py+4,5,3);

        g.fillStyle='#e98bb8';
        g.fillRect(px+5,py+1,3,3);

        g.fillStyle='#ffe08a';
        g.fillRect(px+6,py+2,1,1);

      }else if((x*3+y*5)%19===0){

        g.fillStyle='#e8c76d';
        g.fillRect(px+14,py+5,3,3);

        g.fillStyle='#fff0b0';
        g.fillRect(px+15,py+4,1,1);
      }
    }
  }

  let seed=81723;

  const rand=()=>{
    seed=(seed*1664525+1013904223)>>>0;
    return seed/4294967296;
  };

  for(let i=0;i<250;i++){

    const x=Math.floor(rand()*MAZE.COLS);
    const y=Math.floor(rand()*MAZE.ROWS);

    if(MAZE.SILHOUETTE[y][x])continue;

    const px=x*MAZE.CELL;
    const py=y*MAZE.CELL;

    if(i%3===0){

      g.fillStyle='#526f48';
      g.fillRect(px+4,py+10,13,7);

      g.fillStyle='#75975b';
      g.fillRect(px+6,py+6,9,6);

      g.fillStyle='#d88db0';
      g.fillRect(px+8,py+4,3,3);

      g.fillStyle='#f5d27c';
      g.fillRect(px+10,py+5,2,2);

    }else if(i%3===1){

      g.fillStyle='#8e8276';
      g.fillRect(px+5,py+8,11,7);

      g.fillStyle='#c1b2a0';
      g.fillRect(px+7,py+8,5,2);

    }else{

      g.fillStyle='#4d794e';
      g.fillRect(px+6,py+8,9,6);

      g.fillStyle='#f2a9c8';
      g.fillRect(px+8,py+4,4,4);

      g.fillStyle='#ffe08a';
      g.fillRect(px+9,py+5,2,2);
    }
  }

  base=art;
}

/* =====================================================
   COLISIONES Y MOVIMIENTO ENTRE CELDAS
   ===================================================== */

function wall(x,y){

  if(x<0||x>=W||y<0||y>=H)return true;

  const barrierHalfWidth=(MAZE.BARRIER_WIDTH || MAZE.CELL*4)/2;
  const barrierHalfHeight=(MAZE.BARRIER_HEIGHT || MAZE.CELL)/2;

  if(
    !state.doorOpen&&
    x>=EXIT[0]-barrierHalfWidth&&
    x<=EXIT[0]+barrierHalfWidth&&
    y>=EXIT[1]-barrierHalfHeight&&
    y<=EXIT[1]+barrierHalfHeight
  ){
    return true;
  }

  const index=((Math.floor(y))*W+Math.floor(x))*4+3;
  return collision[index]>0;
}

const offsets=[
  [0,0],
  [21,0],
  [-21,0],
  [0,21],
  [0,-21],
  [21,21],
  [-21,21],
  [21,-21],
  [-21,-21]
];

function free(x,y){
  return offsets.every(([ox,oy])=>{
    return !wall(x+ox,y+oy);
  });
}

function nearestFree(origin,max=150){

  if(free(origin[0],origin[1])){
    return origin.slice();
  }

  for(let r=STEP;r<=max;r+=STEP){
    for(let a=0;a<Math.PI*2;a+=Math.PI/16){

      const p=[
        Math.round(
          (origin[0]-MAZE.CELL/2+Math.cos(a)*r)/STEP
        )*STEP+MAZE.CELL/2,

        Math.round(
          (origin[1]-MAZE.CELL/2+Math.sin(a)*r)/STEP
        )*STEP+MAZE.CELL/2
      ];

      if(free(p[0],p[1])){
        return p;
      }
    }
  }

  return null;
}

/* =====================================================
   BÚSQUEDA DE RUTA
   ===================================================== */

function solve(){

  const start=nearestFree(START,150);
  const doorApproach=[EXIT[0],EXIT[1]-STEP*2];
  const goal=nearestFree(doorApproach,66);

  if(!start||!goal){
    return {path:[],start,goal};
  }

  const cols=Math.ceil(W/STEP);
  const rows=Math.ceil(H/STEP);
  const total=cols*rows;

  const idx=(x,y)=>
    Math.round((y-MAZE.CELL/2)/STEP)*cols+
    Math.round((x-MAZE.CELL/2)/STEP);

  const prev=new Int32Array(total);
  prev.fill(-2);

  const q=new Int32Array(total);

  let h=0,t=0;

  const si=idx(start[0],start[1]);
  let gi=idx(goal[0],goal[1]);

  q[t++]=si;
  prev[si]=-1;

  while(h<t){

    const at=q[h++];

    const x=(at%cols)*STEP+MAZE.CELL/2;
    const y=Math.floor(at/cols)*STEP+MAZE.CELL/2;

    if(Math.hypot(x-goal[0],y-goal[1])<=STEP*1.5){
      gi=at;
      break;
    }

    for(const [dx,dy] of [
      [STEP,0],
      [-STEP,0],
      [0,STEP],
      [0,-STEP]
    ]){

      const nx=x+dx;
      const ny=y+dy;

      if(
        nx<0||
        nx>=W||
        ny<0||
        ny>=H||
        !free(nx,ny)
      ){
        continue;
      }

      const ni=idx(nx,ny);

      if(prev[ni]!==-2){
        continue;
      }

      prev[ni]=at;
      q[t++]=ni;
    }
  }

  if(prev[gi]===-2){
    return {path:[],start,goal};
  }

  const out=[];

  for(let at=gi;at!==-1;at=prev[at]){
    out.push([
      (at%cols)*STEP+MAZE.CELL/2,
      Math.floor(at/cols)*STEP+MAZE.CELL/2
    ]);
  }

  out.reverse();

  return {path:out,start,goal};
}

function setupRoute(){

  const solved=solve();
  route=solved.path;

  if(!route.length){

    console.error(
      'No se encontró una ruta libre con la máscara actual.',
      solved
    );

    toast(
      'No se pudo validar la conexión centro–salida. Revisa los pasillos de la geometría.'
    );

    state.player=nearestFree(START)||START.slice();

    return false;
  }

  state.player=solved.start;
  state.camera=state.player.slice();
  state.trail=[state.player.slice()];

  chests=MAZE.CHESTS.map(c=>({
    id:c.id,
    x:c.x,
    y:c.y,
    side:c.side,
    opened:false
  }));

  const leftCount=chests.filter(c=>c.side==='left').length;
  const rightCount=chests.filter(c=>c.side==='right').length;

  if(
    chests.length!==10||
    leftCount!==5||
    rightCount!==5
  ){
    console.error(
      'La geometría debe tener cinco cofres a cada lado.',
      {
        total:chests.length,
        left:leftCount,
        right:rightCount
      }
    );

    return false;
  }

  return true;
}

/* =====================================================
   PANTALLAS E INTERFAZ
   ===================================================== */

function showScreen(id){

  $$('.screen').forEach(s=>{
    s.classList.remove('active');
  });

  const screen=$('#'+id);

  if(!screen){
    console.error('No existe la pantalla:',id);
    return;
  }

  screen.classList.add('active');
  state.screen=id;

  if(window.gsap){
    gsap.fromTo(
      $('#'+id+' > *'),
      {y:12,opacity:.6},
      {
        y:0,
        opacity:1,
        duration:.35,
        ease:'power2.out'
      }
    );
  }
}

function toast(s){

  const el=$('#toast');

  if(!el)return;

  el.textContent=s;

  clearTimeout(toast.timer);

  toast.timer=setTimeout(()=>{
    el.textContent='';
  },2500);
}

function updateHud(){

  $('#keyCount').textContent=state.collected.size;
  $('#helpCount').textContent=state.help;

  $('#doorStatus').textContent=
    state.doorOpen
      ?'Salida abierta · encuentro final'
      :state.collected.size===10
        ?'Diez llaves · salida lista'
        :'Salida bloqueada';

  $('#keySlots').innerHTML=
    Array.from({length:10},(_,i)=>
      `<span class="${i<state.collected.size?'filled':''}"></span>`
    ).join('');

  $('#openDoor').disabled=state.collected.size!==10;
}

/* =====================================================
   CÁMARA Y ESCALA
   ===================================================== */

function resize(){

  const r=viewport.getBoundingClientRect();
  const d=Math.min(devicePixelRatio||1,2);

  canvas.width=Math.max(1,Math.round(r.width*d));
  canvas.height=Math.max(1,Math.round(r.height*d));

  render();
}

function worldScale(){

  const fit=Math.min(canvas.width/W,canvas.height/H);
  const zoom=state.winScene?state.winZoom:2.2;

  return Math.max(.28,fit*zoom);
}

let scale=1;

function cameraUpdate(){

  if(state.winScene&&MAZE.OUTSIDE){
    state.camera[0]=EXIT[0];
    state.camera[1]=(EXIT[1]+MAZE.OUTSIDE.y)/2;
    return;
  }

  if(state.manual)return;

  const dpr=Math.min(devicePixelRatio||1,2);
  const vw=canvas.width/dpr/scale;
  const vh=canvas.height/dpr/scale;
  const marginX=vw*.25;
  const marginY=vh*.25;

  let cx=state.camera[0];
  let cy=state.camera[1];
  const x=state.player[0];
  const y=state.player[1];

  if(x<cx-marginX)cx=x+marginX;
  else if(x>cx+marginX)cx=x-marginX;

  if(y<cy-marginY)cy=y+marginY;
  else if(y>cy+marginY)cy=y-marginY;

  state.camera[0]+=(cx-state.camera[0])*.16;
  state.camera[1]+=(cy-state.camera[1])*.16;
}

/* =====================================================
   COFRES Y BARRERA
   ===================================================== */

function drawChest(g,x,y,opened=false){

  g.save();
  g.translate(x,y);

  g.fillStyle='#263b28';
  g.fillRect(-22,-13,44,29);

  g.fillStyle=opened?'#667d58':'#8b4e32';
  g.fillRect(-22,-9,44,23);

  g.fillStyle=opened?'#78946a':'#bd7950';
  g.fillRect(-22,-16,44,12);

  g.fillStyle='#e5b76d';
  g.fillRect(-22,-16,44,3);

  g.fillStyle='#57352e';
  g.fillRect(-22,-9,3,23);
  g.fillRect(19,-9,3,23);

  g.fillStyle='#f8d778';
  g.fillRect(-3,-5,6,11);

  g.fillStyle='#65422d';
  g.fillRect(-1,-2,2,5);

  g.strokeStyle='#e8c28b';
  g.lineWidth=2;
  g.strokeRect(-22,-16,44,30);

  g.restore();
}

function drawBarrier(g,x,y,unlocked){

  if(unlocked)return;

  g.save();

  const width=MAZE.BARRIER_WIDTH || MAZE.CELL*4;
  const height=MAZE.BARRIER_HEIGHT || MAZE.CELL;
  const left=x-width/2;
  const top=y-height/2;

  g.fillStyle='#1a291dcc';
  g.fillRect(left-2,top+height-1,width+4,5);

  g.fillStyle='#68402b';
  g.fillRect(left,top,width,height);

  g.fillStyle='#95603b';
  g.fillRect(left+2,top+2,width-4,height-4);

  g.fillStyle='#b47b4d';
  g.fillRect(left+4,top+4,width-8,3);

  g.fillStyle='#75452e';
  g.fillRect(left+5,top+height-6,width-10,2);

  g.fillStyle='#c28b59';
  g.fillRect(left+12,top+9,18,2);
  g.fillRect(left+48,top+9,22,2);

  g.fillStyle='#593723';
  g.fillRect(left+5,top+2,4,height-4);
  g.fillRect(left+width-9,top+2,4,height-4);

  g.fillStyle='#e0b77b';
  g.fillRect(left+7,top+5,2,2);
  g.fillRect(left+width-8,top+5,2,2);
  g.fillRect(left+7,top+height-7,2,2);
  g.fillRect(left+width-8,top+height-7,2,2);

  g.strokeStyle='#4b2d20';
  g.lineWidth=2;
  g.strokeRect(left+1,top+1,width-2,height-2);

  g.restore();
}

function partnerCharacter(){
  return state.character==='navier'?'heinrey':'navier';
}

function drawSpriteAt(g,who,x,y,size=76){

  const im=spriteImages[who]?.idle;

  if(im&&im.complete&&im.naturalWidth){
    g.save();
    g.imageSmoothingEnabled=false;
    g.shadowColor='#170b1c';
    g.shadowBlur=10;
    g.drawImage(im,x-size/2,y-size*.82,size,size);
    g.restore();
  }
}

function drawOutsideCharacter(g){

  if(!MAZE.OUTSIDE)return;

  const partner=partnerCharacter();

  if(state.winScene){
    drawSpriteAt(g,state.character,MAZE.OUTSIDE.x-34,MAZE.OUTSIDE.y,76);
    drawSpriteAt(g,partner,MAZE.OUTSIDE.x+34,MAZE.OUTSIDE.y,76);
    return;
  }

  drawSpriteAt(g,partner,MAZE.OUTSIDE.x,MAZE.OUTSIDE.y,76);
}

/* =====================================================
   RENDERIZADO
   ===================================================== */

function render(){

  if(!base||!canvas.width){
    return;
  }

  scale=worldScale();

  cameraUpdate();

  const dpr=Math.min(devicePixelRatio||1,2);

  const vw=canvas.width/dpr;
  const vh=canvas.height/dpr;

  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,vw,vh);

  const s=scale/dpr;

  const ox=state.camera[0]-vw/(2*s);
  const oy=state.camera[1]-vh/(2*s);

  ctx.save();

  ctx.scale(s,s);
  ctx.translate(-ox,-oy);

  ctx.drawImage(base,0,0);

  for(let i=0;i<12;i++){

    const x=90+(i*173)%1160;
    const y=90+(i*239)%1010;

    ctx.fillStyle='#ffe2f155';

    ctx.beginPath();
    ctx.arc(x,y,2,0,Math.PI*2);
    ctx.fill();
  }

  chests.forEach(c=>{
    if(!state.collected.has(c.id)){
      drawChest(ctx,c.x,c.y,false);
    }
  });

  if(state.winScene){
    drawBarrier(ctx,EXIT[0],EXIT[1],state.doorOpen);
    drawOutsideCharacter(ctx);
  }else{
    drawOutsideCharacter(ctx);
    drawBarrier(ctx,EXIT[0],EXIT[1],state.doorOpen);
  }

  if(!state.winScene){

    const who=state.character;

    const dir=
      performance.now()<(state.movingUntil||0)
        ?state.facing
        :'idle';

    const im=spriteImages[who][dir]||spriteImages[who].idle;

    if(im&&im.complete&&im.naturalWidth){

      const size=62;

      ctx.save();
      ctx.shadowColor='#170b1c';
      ctx.shadowBlur=10;

      ctx.drawImage(
        im,
        state.player[0]-size/2,
        state.player[1]-size*.82,
        size,
        size
      );

      ctx.restore();

    }else{

      ctx.fillStyle='#ff80ba';

      ctx.beginPath();
      ctx.arc(state.player[0],state.player[1],12,0,Math.PI*2);
      ctx.fill();
    }
  }

  if(hintLine&&performance.now()<hintUntil){

    ctx.strokeStyle='#ff304f';
    ctx.lineWidth=7;
    ctx.setLineDash([13,9]);

    ctx.beginPath();

    hintLine.forEach(([x,y],i)=>{
      ctx[i?'lineTo':'moveTo'](x,y);
    });

    ctx.stroke();
    ctx.setLineDash([]);

    if(hintLine.length>=2){

      const a=hintLine[hintLine.length-2];
      const b=hintLine[hintLine.length-1];

      const angle=Math.atan2(
        b[1]-a[1],
        b[0]-a[0]
      );

      ctx.save();
      ctx.translate(b[0],b[1]);
      ctx.rotate(angle);
      ctx.fillStyle='#ff304f';

      ctx.beginPath();
      ctx.moveTo(13,0);
      ctx.lineTo(-11,-10);
      ctx.lineTo(-7,0);
      ctx.lineTo(-11,10);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }
  }

  ctx.restore();

  drawMinimap();

  requestAnimationFrame(render);
}

function drawMinimap(){

  const w=mini.width;
  const h=mini.height;

  mctx.clearRect(0,0,w,h);

  mctx.fillStyle='#211527';
  mctx.fillRect(0,0,w,h);

  mctx.save();

  mctx.scale(w/W,h/H);

  for(let y=0;y<MAZE.ROWS;y++){
    for(let x=0;x<MAZE.COLS;x++){

      if(MAZE.GRID[y][x]===1){

        mctx.fillStyle='#527d45';

        mctx.fillRect(
          x*MAZE.CELL,
          y*MAZE.CELL,
          MAZE.CELL,
          MAZE.CELL
        );
      }
    }
  }

  chests.forEach(c=>{

    if(state.collected.has(c.id))return;

    mctx.fillStyle='#ffd65f';

    mctx.beginPath();
    mctx.arc(c.x,c.y,12,0,Math.PI*2);
    mctx.fill();
  });

  mctx.fillStyle=
    state.doorOpen
      ?'#62c8ff'
      :'#c58ba9';

  mctx.beginPath();
  mctx.arc(EXIT[0],EXIT[1],16,0,Math.PI*2);
  mctx.fill();

  if(MAZE.OUTSIDE){

    const partner=partnerCharacter();

    mctx.fillStyle=
      partner==='navier'
        ?'#e98bb8'
        :'#8dd5ff';

    mctx.beginPath();

    mctx.arc(
      MAZE.OUTSIDE.x,
      MAZE.OUTSIDE.y,
      12,
      0,
      Math.PI*2
    );

    mctx.fill();
  }

  mctx.fillStyle='#ff6ea9';

  mctx.beginPath();

  mctx.arc(
    state.player[0],
    state.player[1],
    17,
    0,
    Math.PI*2
  );

  mctx.fill();

  if(hintLine&&performance.now()<hintUntil){

    mctx.strokeStyle='#ff304f';
    mctx.lineWidth=10;

    mctx.beginPath();

    hintLine.forEach(([x,y],i)=>{
      mctx[i?'lineTo':'moveTo'](x,y);
    });

    mctx.stroke();
  }

  mctx.restore();
}

/* =====================================================
   MOVIMIENTO DEL PERSONAJE
   ===================================================== */

let heldDirection=null;
let lastMoveAt=0;
let repeatStartsAt=0;
let heldStepsRemaining=0;
let nextHeldStepAt=0;

const MOVE_REPEAT_DELAY=260;
const MOVE_REPEAT_INTERVAL=210;
const HELD_STEP_INTERVAL=95;

function move(dx,dy){

  if(
    state.screen!=='game'||
    state.pending!==null||
    state.ended||
    state.winScene
  ){
    return false;
  }

  const sx=Math.sign(dx);
  const sy=Math.sign(dy);

  const nextX=state.player[0]+sx*STEP;
  const nextY=state.player[1]+sy*STEP;

  if(!free(nextX,nextY)){

    if(!state.doorOpen&&nextY>=EXIT[1]-STEP*2){
      toast(`La salida está bloqueada. Te faltan ${10-state.collected.size} llaves.`);
    }

    return false;
  }

  state.player[0]=nextX;
  state.player[1]=nextY;

  state.facing=
    sx!==0
      ?(sx>0?'right':'left')
      :(sy>0?'down':'up');

  state.movingUntil=performance.now()+150;
  state.trail.push(state.player.slice());

  checkChest();
  checkDoor();

  return true;
}

function stopMoving(){

  heldDirection=null;
  repeatStartsAt=0;
  heldStepsRemaining=0;
  nextHeldStepAt=0;
  state.movingUntil=0;
}

function beginMoving(direction){

  if(
    state.screen!=='game'||
    state.pending!==null||
    state.ended
  ){
    return;
  }

  if(heldDirection===direction)return;

  heldDirection=direction;

  const now=performance.now();

  lastMoveAt=now;
  repeatStartsAt=now+MOVE_REPEAT_DELAY;

  heldStepsRemaining=0;
  nextHeldStepAt=0;

  move(...dirs[direction]);
}

function movementLoop(now){

  if(
    heldDirection&&
    state.screen==='game'&&
    state.pending===null&&
    !state.ended&&
    repeatStartsAt&&
    now>=repeatStartsAt
  ){

    const d=dirs[heldDirection];

    if(
      d&&
      heldStepsRemaining===0&&
      now-lastMoveAt>=MOVE_REPEAT_INTERVAL
    ){

      heldStepsRemaining=2;
      nextHeldStepAt=now;
      lastMoveAt=now;
    }

    if(
      d&&
      heldStepsRemaining>0&&
      now>=nextHeldStepAt
    ){

      const moved=move(...d);

      heldStepsRemaining--;
      nextHeldStepAt=now+HELD_STEP_INTERVAL;

      if(
        !moved||
        state.pending!==null||
        state.ended
      ){

        heldStepsRemaining=0;
        stopMoving();
      }
    }
  }

  requestAnimationFrame(movementLoop);
}

/* =====================================================
   COLECCIÓN DE LLAVES Y PERGAMINOS
   ===================================================== */

function addScrollIllustration(id){

  const old=$('#scrollIllustration');
  if(old)old.remove();

  const wrap=document.createElement('div');
  wrap.id='scrollIllustration';
  wrap.setAttribute('aria-hidden','true');

  const illustrations=[
    '👀','🌸','✨','🎵','💗',
    '🤗','🌟','🧸','🎀','❤️'
  ];

  wrap.textContent=illustrations[id]||'💗';

  const title=$('#letterTitle');
  title?.insertAdjacentElement('beforebegin',wrap);

  wrap.style.cssText=[
    'font-size:38px',
    'line-height:1',
    'text-align:center',
    'margin:0 auto 10px',
    'filter:drop-shadow(0 3px 5px rgba(0,0,0,.16))'
  ].join(';');
}

function checkChest(){

  for(const c of chests){

    if(
      !state.collected.has(c.id)&&
      Math.hypot(
        state.player[0]-c.x,
        state.player[1]-c.y
      )<25
    ){

      state.pending=c.id;

      stopMoving();

      const [title,body]=letters[c.id];

      $('#letterTitle').textContent=title;
      $('#letterText').textContent=body;

      addScrollIllustration(c.id);

      $('#chestModal').classList.remove('hidden');

      GameAudio.play('chest');

      break;
    }
  }
}

function collectKey(){

  if(state.pending===null){
    return;
  }

  state.collected.add(state.pending);
  state.pending=null;

  $('#chestModal').classList.add('hidden');

  GameAudio.play('key');

  updateHud();

  toast(`Llave recogida · ${state.collected.size}/10`);

  checkDoor();
}

/* =====================================================
   SALIDA DEL LABERINTO Y BARRERA
   ===================================================== */

function checkDoor(){

  if(state.ended)return;

  const barrierApproachY=EXIT[1]-STEP*2;

  const atBarrier=Math.hypot(
    state.player[0]-EXIT[0],
    state.player[1]-barrierApproachY
  )<17;

  if(atBarrier&&!state.doorOpen){

    stopMoving();

    if(state.collected.size!==10){

      toast(
        `La salida está bloqueada. Te faltan ${10-state.collected.size} llaves.`
      );

      return;
    }

    $('#doorModal').classList.remove('hidden');

    $('#doorMessage').textContent=
      'Has reunido las diez llaves. Puedes retirar la barrera y abrir la salida del corazón.';

    $('#openDoor').disabled=false;

    return;
  }

  if(state.doorOpen&&MAZE.OUTSIDE){

    const outside=Math.hypot(
      state.player[0]-MAZE.OUTSIDE.x,
      state.player[1]-MAZE.OUTSIDE.y
    )<25;

    if(outside){
      showEnding();
    }
  }
}

/* =====================================================
   HABILIDAD DE AYUDA
   ===================================================== */

function findHintPath(target){

  const cols=Math.ceil(W/STEP);
  const rows=Math.ceil(H/STEP);

  const toCell=(x,y)=>({
    cx:Math.round((x-MAZE.CELL/2)/STEP),
    cy:Math.round((y-MAZE.CELL/2)/STEP)
  });

  const start=toCell(state.player[0],state.player[1]);
  const goal=toCell(target.x,target.y);

  const key=(x,y)=>`${x},${y}`;

  const queue=[[start.cx,start.cy]];

  const previous=new Map([
    [key(start.cx,start.cy),null]
  ]);

  let found=null;

  for(let head=0;head<queue.length;head++){

    const [cx,cy]=queue[head];

    if(cx===goal.cx&&cy===goal.cy){
      found=[cx,cy];
      break;
    }

    for(const [dx,dy] of [
      [1,0],
      [-1,0],
      [0,1],
      [0,-1]
    ]){

      const nx=cx+dx;
      const ny=cy+dy;

      if(
        nx<0||
        ny<0||
        nx>=cols||
        ny>=rows
      ){
        continue;
      }

      const px=nx*STEP+MAZE.CELL/2;
      const py=ny*STEP+MAZE.CELL/2;

      const k=key(nx,ny);

      if(previous.has(k)||!free(px,py)){
        continue;
      }

      previous.set(k,[cx,cy]);
      queue.push([nx,ny]);
    }
  }

  if(!found)return [];

  const path=[];
  let current=found;

  while(current){

    path.push([
      current[0]*STEP+MAZE.CELL/2,
      current[1]*STEP+MAZE.CELL/2
    ]);

    current=previous.get(
      key(current[0],current[1])
    );
  }

  return path.reverse();
}

function useHelp(){

  if(state.help<=0){
    toast('Ya utilizaste las dos ayudas.');
    return;
  }

  const remaining=chests
    .filter(c=>!state.collected.has(c.id))
    .sort((a,b)=>
      Math.hypot(
        a.x-state.player[0],
        a.y-state.player[1]
      )-
      Math.hypot(
        b.x-state.player[0],
        b.y-state.player[1]
      )
    );

  if(!remaining.length){
    toast('Ya reuniste todas las llaves.');
    return;
  }

  const path=findHintPath(remaining[0]);

  if(!path.length){
    toast('No se encontró un camino libre hacia el cofre.');
    return;
  }

  state.help--;

  GameAudio.play('heart');

  hintLine=path;
  hintUntil=performance.now()+5000;

  toast('Sigue la flecha para encontrar el cofre más cercano.');

  updateHud();
}

/* =====================================================
   FINAL DE LA AVENTURA
   ===================================================== */

function completeEndingScene(){

  const ending=$('#ending');
  const win=$('#win');

  // Esta función se ejecuta únicamente cuando el vídeo llega al final.
  ending.classList.add('hidden');

  state.winScene=true;
  state.winZoom=1;

  // Presentación final GAME WIN después del vídeo completo.
  const eyebrow=win.querySelector('.eyebrow');
  const title=win.querySelector('h2');
  const message=win.querySelector('p');
  const againButton=$('#again');

  if(eyebrow) eyebrow.textContent='GAME WIN';
  if(title) title.textContent='¡JUEGO GANADO!';
  if(message) message.textContent='Has completado el laberinto y reunido los diez tesoros.';
  if(againButton) againButton.textContent='Volver a empezar';

  win.classList.remove('hidden');
}

function showEnding(){

  if(state.ended)return;

  state.ended=true;

  stopMoving();

  GameAudio.play('door');

  $('#doorModal').classList.add('hidden');
  $('#endingFallback').classList.add('hidden');

  const video=$('#endingVideo');
  const ending=$('#ending');

  video.pause();
  video.onended=null;
  video.onerror=null;
  video.removeAttribute('src');
  video.load();

  // Vídeo correspondiente al personaje seleccionado.
  video.src=state.character==='navier'
    ?'assets/endings/navier.mp4'
    :'assets/endings/heinrey.mp4';

  video.currentTime=0;
  video.controls=false;
  video.loop=false;
  video.autoplay=false;

  video.style.width='100vw';
  video.style.height='100vh';
  video.style.maxWidth='100vw';
  video.style.maxHeight='100vh';
  video.style.objectFit='contain';
  video.style.display='block';

  ending.style.display='grid';
  ending.style.placeItems='center';
  ending.style.padding='0';
  ending.style.background='#000';
  ending.style.position='fixed';
  ending.style.inset='0';
  ending.style.zIndex='9999';
  ending.style.opacity='0';
  ending.style.transition='opacity .65s ease';

  // Al terminar el vídeo, aparece GAME WIN.
  video.onended=completeEndingScene;

  video.onerror=()=>{
    $('#endingFallback').classList.remove('hidden');
  };

  ending.classList.remove('hidden');

  requestAnimationFrame(()=>{
    ending.style.opacity='1';
  });

  const playPromise=video.play();

  if(playPromise&&typeof playPromise.catch==='function'){
    playPromise.catch(()=>{
      $('#endingFallback').classList.remove('hidden');
    });
  }
}

function finish(){

  if(state.collected.size!==10){
    toast('Necesitas las diez llaves para abrir la puerta de salida.');
    return;
  }

  state.doorOpen=true;

  updateHud();

  $('#doorModal').classList.add('hidden');

  showEnding();
}

/* =====================================================
   INICIAR Y REINICIAR PARTIDA
   ===================================================== */

function startGame(){

  if(!route.length&&!setupRoute()){

    showScreen('welcome');

    toast(
      'No se pudo validar el camino desde el centro hasta la salida.'
    );

    return;
  }

  state.collected.clear();
  state.pending=null;
  state.help=2;
  state.doorOpen=false;
  state.ended=false;
  state.winScene=false;
  state.winZoom=1.75;

  state.player=route[0].slice();
  state.camera=state.player.slice();
  state.trail=[state.player.slice()];

  state.facing='down';
  state.movingUntil=0;
  state.manual=false;
  state.drag=null;

  hintLine=null;
  hintUntil=0;

  $('#chestModal').classList.add('hidden');
  $('#doorModal').classList.add('hidden');
  $('#win').classList.add('hidden');
  $('#ending').classList.add('hidden');
  $('#endingFallback').classList.add('hidden');

  updateHud();

  showScreen('game');

  GameAudio.playMusic();

  resize();
  render();
}

function resetAll(){

  stopMoving();

  state.collected.clear();
  state.pending=null;
  state.help=2;
  state.doorOpen=false;
  state.ended=false;
  state.winScene=false;
  state.winZoom=1.75;

  state.player=route[0]?.slice()||START.slice();
  state.camera=state.player.slice();

  $('#endingVideo').pause();
  $('#endingVideo').removeAttribute('src');
  $('#endingVideo').load();

  $('#endingFallback').classList.add('hidden');
  $('#ending').classList.add('hidden');
  $('#win').classList.add('hidden');
  $('#doorModal').classList.add('hidden');
  $('#chestModal').classList.add('hidden');

  updateHud();
}

/* =====================================================
   CÁMARA MANUAL
   ===================================================== */

function pointerDown(e){

  if(
    state.screen!=='game'||
    e.target!==canvas
  ){
    return;
  }

  state.manual=true;

  state.drag={
    id:e.pointerId,
    x:e.clientX,
    y:e.clientY,
    origin:state.camera.slice()
  };

  canvas.setPointerCapture(e.pointerId);
}

function pointerMove(e){

  if(
    !state.drag||
    state.drag.id!==e.pointerId
  ){
    return;
  }

  const dx=e.clientX-state.drag.x;
  const dy=e.clientY-state.drag.y;

  const scaleCss=
    scale/Math.min(devicePixelRatio||1,2);

  state.camera[0]=
    state.drag.origin[0]-dx/scaleCss;

  state.camera[1]=
    state.drag.origin[1]-dy/scaleCss;
}

function pointerUp(e){

  if(state.drag?.id!==e.pointerId){
    return;
  }

  state.drag=null;
  state.manual=false;
}

/* =====================================================
   BOTONES DE INTERFAZ
   ===================================================== */

$('#play').onclick=()=>{

  state.character='navier';

  $$('[data-character]').forEach(b=>{
    b.classList.toggle(
      'selected',
      b.dataset.character==='navier'
    );
  });

  startGame();
};

$('#openCharacters').onclick=()=>{
  showScreen('characters');
};

$('#backWelcome').onclick=()=>{
  showScreen('welcome');
};

$('#confirmCharacter').onclick=()=>{

  state.character=
    $('.character-choice.selected')?.dataset.character||'navier';

  startGame();
};

$$('[data-character]').forEach(b=>{

  b.onclick=()=>{

    $$('[data-character]').forEach(x=>{
      x.classList.toggle('selected',x===b);
    });
  };
});

if($('#enterMaze')){
  $('#enterMaze').onclick=startGame;
}

$('#collectKey').onclick=collectKey;

$('#closeChest').onclick=()=>{

  $('#chestModal').classList.add('hidden');
  state.pending=null;
};

$('#openDoor').onclick=finish;

$('#endingContinue').onclick=completeEndingScene;

$('#again').onclick=()=>{

  resetAll();
  showScreen('characters');
};

$('#heartSkill').onclick=useHelp;

$('#soundToggle').onclick=()=>{

  $('#soundToggle').textContent=
    GameAudio.toggle()
      ?'♫ Sonido'
      :'♫ Silencio';
};

if($('#toggle3d')){

  $('#toggle3d').onclick=()=>{

    const on=window.Maze3D?.toggle();

    $('#toggle3d').textContent=
      on?'Vista 2D':'Vista 3D';

    canvas.style.visibility=
      on?'hidden':'visible';
  };
}

/* =====================================================
   CONTROLES DE MOVIMIENTO
   ===================================================== */

const dirs={
  up:[0,-1],
  down:[0,1],
  left:[-1,0],
  right:[1,0]
};

$$('[data-move]').forEach(b=>{

  const begin=e=>{

    e.preventDefault();

    beginMoving(b.dataset.move);
  };

  const end=e=>{

    e.preventDefault();

    if(heldDirection===b.dataset.move){
      stopMoving();
    }
  };

  b.addEventListener('pointerdown',begin);
  b.addEventListener('pointerup',end);
  b.addEventListener('pointercancel',end);
  b.addEventListener('lostpointercapture',end);

  b.addEventListener('contextmenu',e=>{
    e.preventDefault();
  });
});

/* =====================================================
   CONTROLES DE TECLADO
   ===================================================== */

const keyMap={
  arrowup:'up',
  w:'up',
  arrowdown:'down',
  s:'down',
  arrowleft:'left',
  a:'left',
  arrowright:'right',
  d:'right'
};

document.addEventListener('keydown',e=>{

  const d=keyMap[e.key.toLowerCase()];

  if(d&&state.screen==='game'){

    e.preventDefault();

    beginMoving(d);
  }

  if(e.key===' '&&state.screen==='game'){

    e.preventDefault();

    useHelp();
  }
});

document.addEventListener('keyup',e=>{

  const d=keyMap[e.key.toLowerCase()];

  if(d&&heldDirection===d){
    stopMoving();
  }
});

window.addEventListener('blur',stopMoving);

requestAnimationFrame(movementLoop);

/* =====================================================
   EVENTOS DEL CANVAS
   ===================================================== */

canvas.addEventListener('pointerdown',pointerDown);
canvas.addEventListener('pointermove',pointerMove);
canvas.addEventListener('pointerup',pointerUp);
canvas.addEventListener('pointercancel',pointerUp);

window.addEventListener('resize',resize);

/* =====================================================
   VIDEO DE BIENVENIDA
   ===================================================== */

const welcomeVideo=$('#navierWelcomeVideo');
const welcomeAvatar=$('.welcome-avatar');

if(welcomeVideo){

  welcomeVideo.addEventListener('error',()=>{
    welcomeAvatar?.classList.add('video-fallback');
  });

  welcomeVideo.addEventListener('loadeddata',()=>{
    welcomeAvatar?.classList.remove('video-fallback');
  });

  welcomeVideo.play().catch(()=>{
    welcomeAvatar?.classList.add('video-fallback');
  });
}

/* =====================================================
   INICIALIZACIÓN
   ===================================================== */

buildMaps();

const routeOK=setupRoute();

if(!routeOK){
  console.error(
    'La partida no se habilita porque no hay ruta validada.'
  );
}

updateHud();

/* =====================================================
   CARGA ORIGINAL: BARRA Y PERSONAJE SINCRONIZADOS
   ===================================================== */

function startLoadingSequence(){

  const character=document.getElementById('loadingCharacter');
  const progressBar=document.getElementById('loadingProgress');
  const percentText=document.getElementById('loadingPercent');

  if(
    !character||
    !progressBar||
    !percentText||
    !character.parentElement
  ){
    console.warn(
      'No se encontraron todos los elementos de la pantalla de carga.'
    );

    showScreen('welcome');
    return;
  }

  let progress=0;
  const duration=650;
  const track=character.parentElement;

  progressBar.style.width='0%';
  percentText.textContent='0%';
  character.style.left='0px';

  const loadingInterval=setInterval(()=>{

    progress=Math.min(100,progress+10);

    progressBar.style.width=`${progress}%`;
    percentText.textContent=`${progress}%`;

    const maxDistance=Math.max(
      0,
      track.clientWidth-character.offsetWidth
    );

    character.style.left=
      `${maxDistance*progress/100}px`;

    if(progress>=100){

      clearInterval(loadingInterval);

      setTimeout(()=>{
        showScreen('welcome');
      },450);
    }

  },duration);
}

requestAnimationFrame(render);
startLoadingSequence();

})();