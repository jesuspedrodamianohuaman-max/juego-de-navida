
/*
 * LABERINTO PIXEL ART — CORAZÓN
 * Cuadrícula de 62 × 62 celdas de 22 px.
 * Cinco cofres en el lado izquierdo y cinco en el derecho.
 * La puerta está en la punta inferior del corazón y el corredor
 * continúa hasta el personaje masculino situado en el exterior.
 */
(() => {
  'use strict';

  const COLS = 62;
  const ROWS = 62;
  const CELL = 22;
  const TOTAL_W = COLS * CELL;
  const TOTAL_H = ROWS * CELL;
  const CENTER = { x: 30, y: 30 };

  const insideHeart = (x, y) => {
    let left, right;

    if (y <= 12) {
      const grow = Math.floor(y * 0.45);
      left = 5 - Math.floor(grow * 0.25);
      right = 27 + grow;

      return (x >= left && x <= right) ||
        (x >= COLS - 1 - right && x <= COLS - 1 - left);
    }

    if (y <= 24) {
      left = 3;
      right = 58;
    } else if (y <= 34) {
      left = 4;
      right = 57;
    } else if (y <= 43) {
      left = 5 + (y - 34);
      right = 56 - (y - 34);
    } else if (y <= 51) {
      left = 14 + (y - 43);
      right = 47 - (y - 43);
    } else {
      left = Math.min(30, 22 + (y - 51));
      right = 61 - left;
    }

    return x >= left && x <= right;
  };

  const silhouette = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => insideHeart(x, y))
  );

  // Reserva un borde de vegetación alrededor del corazón.
  const safe = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => {
      if (!silhouette[y][x]) return false;

      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const xx = x + dx;
          const yy = y + dy;

          if (
            xx < 0 || xx >= COLS ||
            yy < 0 || yy >= ROWS ||
            !silhouette[yy][xx]
          ) return false;
        }
      }

      return true;
    })
  );

  // Centros de pasillos cada cuatro celdas:
  // tres libres y una pared.
  const nodes = [];

  for (let y = 6; y <= 54; y += 4) {
    for (let x = 6; x <= 54; x += 4) {
      let valid = true;

      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!safe[y + dy]?.[x + dx]) valid = false;
        }
      }

      if (valid) {
        nodes.push({ x, y, id: `${x},${y}` });
      }
    }
  }

  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  const neighbors = n =>
    [[4, 0], [-4, 0], [0, 4], [0, -4]]
      .map(([dx, dy]) =>
        nodeMap.get(`${n.x + dx},${n.y + dy}`)
      )
      .filter(Boolean)
      .filter(m => {
        const dx = Math.sign(m.x - n.x);
        const dy = Math.sign(m.y - n.y);

        for (let k = -1; k <= 1; k++) {
          const x = n.x + (m.x - n.x) / 4 * 2 + (dy ? k : 0);
          const y = n.y + (m.y - n.y) / 4 * 2 + (dx ? k : 0);

          if (!safe[Math.round(y)]?.[Math.round(x)]) {
            return false;
          }
        }

        return true;
      });

  const startNode = nodes.reduce((best, n) =>
    Math.hypot(n.x - CENTER.x, n.y - CENTER.y) <
    Math.hypot(best.x - CENTER.x, best.y - CENTER.y) ? n : best,
    nodes[0]
  );

  // Árbol generador determinista del laberinto.
  const visited = new Set();
  const edges = [];
  const stack = [startNode];

  if (startNode) visited.add(startNode.id);

  let seed = 20261222;

  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  while (stack.length) {
    const current = stack[stack.length - 1];

    const options = neighbors(current)
      .filter(n => !visited.has(n.id));

    if (!options.length) {
      stack.pop();
      continue;
    }

    options.sort(() => rand() - 0.5);

    const next = options[0];

    visited.add(next.id);
    edges.push([current, next]);
    stack.push(next);
  }

  // 1 = muro, 0 = pasillo o espacio exterior.
  const grid = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) =>
      silhouette[y][x] ? 1 : 0
    )
  );

  // Habitaciones de tres por tres celdas.
  for (const id of visited) {
    const [x, y] = id.split(',').map(Number);

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        grid[y + dy][x + dx] = 0;
      }
    }
  }

  // Pasillos de tres celdas de ancho.
  for (const [a, b] of edges) {
    const dx = Math.sign(b.x - a.x);
    const dy = Math.sign(b.y - a.y);

    for (let step = 0; step <= 4; step++) {
      const cx = a.x + dx * step;
      const cy = a.y + dy * step;

      for (let side = -1; side <= 1; side++) {
        grid[
          cy + (dx ? side : 0)
        ][
          cx + (dy ? side : 0)
        ] = 0;
      }
    }
  }

  const reachable = [...visited].map(id => {
    const [x, y] = id.split(',').map(Number);
    return { x, y, id };
  });

  // Puerta centrada en la punta inferior,
  // justo antes de abandonar el corazón.
  const doorCell = { x: 30, y: 54 };

  const exitNode = reachable
    .filter(n => n.y >= 42)
    .sort((a, b) =>
      Math.abs(a.y - doorCell.y) - Math.abs(b.y - doorCell.y) ||
      Math.abs(a.x - doorCell.x) - Math.abs(b.x - doorCell.x)
    )[0];

  // Abre un corredor de tres celdas de ancho.
  const carve = (x, y) => {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        const yy = y + dy;

        if (
          xx >= 0 && xx < COLS &&
          yy >= 0 && yy < ROWS
        ) {
          grid[yy][xx] = 0;
        }
      }
    }
  };

  // Conecta el nodo inferior con la puerta central.
  let cx = exitNode.x;
  let cy = exitNode.y;

  carve(cx, cy);

  while (cx !== doorCell.x) {
    cx += Math.sign(doorCell.x - cx);
    carve(cx, cy);
  }

  while (cy !== doorCell.y) {
    cy += Math.sign(doorCell.y - cy);
    carve(cx, cy);
  }

  // Corredor exterior hasta el personaje masculino.
  for (let y = doorCell.y; y <= 60; y++) {
    carve(doorCell.x, y);
  }

  /*
   * Calcula las posiciones realmente transitables.
   * El personaje ocupa 44 × 44 px.
   * En corredores de 66 px conserva 11 px de margen
   * por cada lado.
   */
  const isPlayerFree = (cellX, cellY) => {
    const px = cellX * CELL + CELL / 2;
    const py = cellY * CELL + CELL / 2;

    const samples = [
      [0, 0],
      [21, 0],
      [-21, 0],
      [0, 21],
      [0, -21],
      [21, 21],
      [-21, 21],
      [21, -21],
      [-21, -21]
    ];

    return samples.every(([dx, dy]) => {
      const x = px + dx;
      const y = py + dy;

      if (
        x < 0 || y < 0 ||
        x >= TOTAL_W || y >= TOTAL_H
      ) return false;

      return grid[
        Math.floor(y / CELL)
      ][
        Math.floor(x / CELL)
      ] === 0;
    });
  };

  const startCell = {
    x: Math.round(startNode.x),
    y: Math.round(startNode.y)
  };

  const playerQueue = [startCell];

  const playerSeen = new Set([
    `${startCell.x},${startCell.y}`
  ]);

  // Calcula las celdas alcanzables con la hitbox del personaje.
  for (let qi = 0; qi < playerQueue.length; qi++) {
    const current = playerQueue[qi];

    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ]) {
      const x = current.x + dx;
      const y = current.y + dy;
      const id = `${x},${y}`;

      if (
        x < 0 || y < 0 ||
        x >= COLS || y >= ROWS ||
        playerSeen.has(id) ||
        !isPlayerFree(x, y)
      ) continue;

      playerSeen.add(id);
      playerQueue.push({ x, y });
    }
  }

  // Solo se seleccionan posiciones interiores y transitables.
  const playerReachable = playerQueue
    .filter(n => safe[n.y]?.[n.x])
    .map(n => ({
      x: n.x,
      y: n.y,
      id: `${n.x},${n.y}`
    }));

  // Cinco cofres a cada lado, distribuidos verticalmente.
  function chooseSide(side) {
    const pool = playerReachable.filter(n =>
      (side === 'left' ? n.x <= 30 : n.x >= 31) &&
      Math.hypot(n.x - doorCell.x, n.y - doorCell.y) > 6 &&
      Math.hypot(n.x - startCell.x, n.y - startCell.y) > 3
    );

    const bands = [
      [6, 17],
      [18, 26],
      [27, 35],
      [36, 44],
      [45, 51]
    ];

    const chosen = [];

    for (const [lo, hi] of bands) {
      const candidates = pool
        .filter(n =>
          n.y >= lo &&
          n.y <= hi &&
          !chosen.some(c => c.id === n.id) &&
          chosen.every(c =>
            Math.hypot(c.x - n.x, c.y - n.y) >= 6
          )
        )
        .sort((a, b) =>
          Math.abs(b.x - 30.5) -
          Math.abs(a.x - 30.5)
        );

      if (candidates.length) {
        chosen.push(candidates[0]);
      }
    }

    if (chosen.length < 5) {
      const rest = pool
        .filter(n => !chosen.some(c => c.id === n.id))
        .sort((a, b) =>
          Math.hypot(b.x - startCell.x, b.y - startCell.y) -
          Math.hypot(a.x - startCell.x, a.y - startCell.y)
        );

      for (const n of rest) {
        if (
          chosen.every(c =>
            Math.hypot(c.x - n.x, c.y - n.y) >= 6
          )
        ) {
          chosen.push(n);
        }

        if (chosen.length === 5) break;
      }
    }

    if (chosen.length !== 5) {
      throw new Error(
        `No se pudieron ubicar cinco cofres alcanzables en ${side}.`
      );
    }

    return chosen;
  }

  const leftChests = chooseSide('left');
  const rightChests = chooseSide('right');

  const chestNodes = [
    ...leftChests.map(n => ({ ...n, side: 'left' })),
    ...rightChests.map(n => ({ ...n, side: 'right' }))
  ];

  const toPx = n => ({
    x: n.x * CELL + CELL / 2,
    y: n.y * CELL + CELL / 2
  });

  window.MAZE = {
    COLS,
    ROWS,
    CELL,
    W: TOTAL_W,
    H: TOTAL_H,

    GRID: grid,
    SILHOUETTE: silhouette,

    START: toPx(startNode),

    // Puerta en la punta inferior del corazón.
    EXIT: toPx(doorCell),

    // Posición de Heinrey fuera del corazón.
    OUTSIDE: {
      x: doorCell.x * CELL + CELL / 2,
      y: 60 * CELL + CELL / 2
    },

    CHESTS: chestNodes.map((n, i) => ({
      id: i,
      ...toPx(n),
      side: n.side
    })),

    WALL_THICKNESS: CELL,
    CORRIDOR_WIDTH: CELL * 3,

    CENTER: {
      x: TOTAL_W / 2,
      y: TOTAL_H / 2
    }
  };
})();
