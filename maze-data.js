/*
 * LABERINTO PIXEL ART — 62 × 70 celdas de 22 px.
 * Silueta simétrica y muro perimetral de 2 celdas.
 */
(() => {
  'use strict';

  const COLS = 62, ROWS = 70, CELL = 22;
  const CENTER = { x: 30.5, y: 30.5 };
  const TOTAL_W = COLS * CELL, TOTAL_H = ROWS * CELL;

  const insideHeart = (x, y) => {
    if (y >= 61) return false;
    let spans = [];

    if (y < 6) return false;

    if (y <= 10) {
      const inset = 10 - (y - 6) * 2;
      spans = [
        [inset, 25 - Math.floor((10-y)*0.5)],
        [36 + Math.floor((10-y)*0.5), 61-inset]
      ];
    } else if (y <= 16) {
      const inset = 7 - Math.floor((y - 11) * 0.6);
      spans = [[inset, 61-inset]];
    } else if (y <= 34) {
      spans = [[4,57]];
    } else if (y <= 42) {
      const inset = y - 34;
      spans = [[4+inset,57-inset]];
    } else if (y <= 50) {
      const inset = 8 + (y - 42);
      spans = [[inset,61-inset]];
    } else {
      const inset = Math.min(29,17 + (y - 50) * 2);
      spans = [[inset,61-inset]];
    }

    return spans.some(([left,right]) => x >= left && x <= right);
  };

  const silhouette = Array.from({length:ROWS},(_,y)=>
    Array.from({length:COLS},(_,x)=>insideHeart(x,y))
  );

  const safe = Array.from({length:ROWS},(_,y)=>
    Array.from({length:COLS},(_,x)=>{
      if (!silhouette[y][x]) return false;
      for(let dy=-2;dy<=2;dy++){
        for(let dx=-2;dx<=2;dx++){
          const xx=x+dx, yy=y+dy;
          if(xx<0||xx>=COLS||yy<0||yy>=ROWS||!silhouette[yy][xx]) return false;
        }
      }
      return true;
    })
  );

  const nodes=[];
  for(let y=6;y<=54;y+=4){
    for(let x=6;x<=54;x+=4){
      let valid=true;
      for(let dy=-1;dy<=1;dy++){
        for(let dx=-1;dx<=1;dx++){
          if(!safe[y+dy]?.[x+dx]) valid=false;
        }
      }
      if(valid) nodes.push({x,y,id:`${x},${y}`});
    }
  }

  const nodeMap=new Map(nodes.map(n=>[n.id,n]));
  const neighbors=n=>
    [[4,0],[-4,0],[0,4],[0,-4]]
      .map(([dx,dy])=>nodeMap.get(`${n.x+dx},${n.y+dy}`))
      .filter(Boolean)
      .filter(m=>{
        const dx=Math.sign(m.x-n.x),dy=Math.sign(m.y-n.y);
        for(let k=-1;k<=1;k++){
          const x=n.x+(m.x-n.x)/4*2+(dy?k:0);
          const y=n.y+(m.y-n.y)/4*2+(dx?k:0);
          if(!safe[Math.round(y)]?.[Math.round(x)]) return false;
        }
        return true;
      });

  const startNode=nodes.reduce((best,n)=>
    Math.hypot(n.x-CENTER.x,n.y-CENTER.y)<
    Math.hypot(best.x-CENTER.x,best.y-CENTER.y)?n:best,nodes[0]);

  const visited=new Set(),edges=[],stack=[startNode];
  if(startNode) visited.add(startNode.id);

  let seed=20261222;
  const rand=()=>{
    seed=(seed*1664525+1013904223)>>>0;
    return seed/4294967296;
  };

  while(stack.length){
    const current=stack[stack.length-1];
    const opts=neighbors(current).filter(n=>!visited.has(n.id));
    if(!opts.length){stack.pop();continue;}
    opts.sort(()=>rand()-.5);
    const next=opts[0];
    visited.add(next.id);
    edges.push([current,next]);
    stack.push(next);
  }

  const grid=Array.from({length:ROWS},(_,y)=>
    Array.from({length:COLS},(_,x)=>silhouette[y][x]?1:0)
  );

  for(const id of visited){
    const [x,y]=id.split(',').map(Number);
    for(let dy=-1;dy<=1;dy++){
      for(let dx=-1;dx<=1;dx++) grid[y+dy][x+dx]=0;
    }
  }

  for(const [a,b] of edges){
    const dx=Math.sign(b.x-a.x),dy=Math.sign(b.y-a.y);
    for(let step=0;step<=4;step++){
      const cx=a.x+dx*step,cy=a.y+dy*step;
      for(let side=-1;side<=1;side++){
        grid[cy+(dx?side:0)][cx+(dy?side:0)]=0;
      }
    }
  }

  const start={x:startNode.x,y:startNode.y};
  const reachable=[...visited].map(id=>{
    const [x,y]=id.split(',').map(Number);
    return {x,y,id};
  });

  const chooseSide=side=>{
    const pool=reachable.filter(n=>side==='left'?n.x<30:n.x>31);
    const bands=[[6,17],[18,26],[27,35],[36,44],[45,56]];
    const chosen=[];

    for(const [lo,hi] of bands){
      const band=pool.filter(n=>
        n.y>=lo&&n.y<=hi&&
        chosen.every(c=>Math.hypot(c.x-n.x,c.y-n.y)>=7)
      );
      band.sort((a,b)=>Math.abs(b.x-30.5)-Math.abs(a.x-30.5));
      if(band[0]) chosen.push(band[0]);
    }

    if(chosen.length<5){
      const rest=pool
        .filter(n=>!chosen.some(c=>c.id===n.id))
        .sort((a,b)=>
          Math.hypot(b.x-start.x,b.y-start.y)-
          Math.hypot(a.x-start.x,a.y-start.y)
        );
      for(const n of rest){
        if(chosen.every(c=>Math.hypot(c.x-n.x,c.y-n.y)>=7)){
          chosen.push(n);
          if(chosen.length===5) break;
        }
      }
    }
    return chosen;
  };

  const left=chooseSide('left'),right=chooseSide('right');
  const chestNodes=[...left,...right];

  /*
   * UBICACIÓN DE LA PUERTA
   * Barrera transversal horizontal.
   */
  const exitX = 31;
  const exitRow = 55;

  const exitNode = reachable
    .filter(n => n.y >= 42)
    .sort((a,b) =>
      Math.abs(a.y-exitRow)-Math.abs(b.y-exitRow) ||
      Math.abs(a.x-exitX)-Math.abs(b.x-exitX)
    )[0] || reachable[reachable.length-1];

  let cx = exitNode.x;
  let cy = exitNode.y;

  const carve = (x,y) => {
    for(const xx of [x-1,x,x+1,x+2]){
      if(xx>=0&&xx<COLS&&y>=0&&y<ROWS) grid[y][xx]=0;
    }
  };

  while(cx !== exitX){
    carve(cx,cy);
    cx += Math.sign(exitX-cx);
  }

  carve(exitX,cy);

  const yStep = Math.sign(exitRow-cy) || 1;

  while(cy !== exitRow){
    carve(exitX,cy);
    cy += yStep;
  }

  carve(exitX,exitRow);

  // ELIMINACIÓN DE LOS BLOQUES SOBRANTES DEBAJO DE LA PUERTA.
  // Se despejan solamente las columnas 30, 31, 32 y 33.
  // No se modifican los bloques laterales ni otros pasillos.
  for(let y=exitRow+1;y<ROWS;y++){
    for(const x of [exitX-1,exitX,exitX+1,exitX+2]){
      if(x>=0&&x<COLS){
        grid[y][x]=0;
      }
    }
  }

  const door = {
    x: exitX*CELL + CELL,
    y: exitRow*CELL + CELL/2
  };

  const outside = {
    x: exitX*CELL + CELL,
    y: 66*CELL + CELL/2
  };

  const toPx=n=>({
    x:n.x*CELL+CELL/2,
    y:n.y*CELL+CELL/2
  });

  window.MAZE={
    COLS,
    ROWS,
    CELL,
    W:TOTAL_W,
    H:TOTAL_H,
    GRID:grid,
    SILHOUETTE:silhouette,
    START:toPx(start),
    EXIT:door,
    OUTSIDE:outside,

    CHESTS:chestNodes.map((n,i)=>({
      id:i,
      ...toPx(n),
      side:i<left.length?'left':'right'
    })),

    WALL_THICKNESS:CELL*2,
    CORRIDOR_WIDTH:CELL*3,
    DOOR_WIDTH:CELL*4,
    BARRIER_WIDTH:CELL*4,
    BARRIER_HEIGHT:CELL,

    CENTER:{
      x:TOTAL_W/2,
      y:TOTAL_H/2
    }
  };

})();