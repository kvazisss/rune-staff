import {
  GRID_COLS,
  GRID_ROWS,
  DIR,
  DIR_DX,
  DIR_DZ,
  OPPOSITE_DIR,
  MANA_SOURCE,
  BOARD_SOCKETS,
  GEM_DEFS,
  DEFAULT_EQUIPPED_GEMS,
  TILE_DEFS
} from './constants.js?v=pol1';

/**
 * Given a tile { type, rot } and world entry direction (0=N, 1=E, 2=S, 3=W),
 * returns an array of world exit directions.
 */
export function getTileExits(tile, worldEntryDir) {
  if (!tile) return [];
  const def = TILE_DEFS[tile.type];
  if (!def) return [];
  const rot = ((tile.rot % 4) + 4) % 4;
  const localIn = (worldEntryDir - rot + 4) % 4;
  const localOuts = def.ports[localIn];
  if (!localOuts || localOuts.length === 0) return [];
  return localOuts.map(d => (d + rot) % 4);
}

/**
 * Evaluates mana flow across the 5x5 grid starting from MANA_SOURCE (0,2) entering W.
 * Optionally overlays a ghost tile `{ col, row, type, rot }` for live preview!
 *
 * Returns:
 * {
 *   energized: Map<"c,r", { h: boolean, v: boolean, any: boolean, step: number }>,
 *   circuits: Array<{
 *     runeId: 'fire'|'dome'|'support',
 *     runeLabel: string,
 *     cells: Array<{ col, row, entryDir, exitDir, type }>,
 *     uniqueKeys: Set<string>,
 *     effectiveLength: number,
 *     powerScale: number
 *   }>,
 *   allCircuitKeys: Set<string>
 * }
 */
export function evaluateBoard(grid, ghost = null, equippedGems = DEFAULT_EQUIPPED_GEMS, bonusChain = 0) {
  const getCellTile = (c, r) => {
    if (c < 0 || c >= GRID_COLS || r < 0 || r >= GRID_ROWS) return null;
    if (ghost && ghost.col === c && ghost.row === r) {
      return { type: ghost.type, rot: ghost.rot };
    }
    const cell = grid[r][c];
    if (!cell || cell.scorchedTimer > 0) return null;
    return cell.tile || null;
  };

  // Energized visual state map (now records exact directional flows for animated mana!)
  const energized = new Map();
  const markEnergized = (c, r, entryDir, exitDir, step) => {
    const key = `${c},${r}`;
    let info = energized.get(key);
    if (!info) {
      info = { h: false, v: false, any: true, step, flows: [] };
      energized.set(key, info);
    } else {
      info.step = Math.min(info.step, step);
    }
    if (!info.flows.some(f => f.in === entryDir && f.out === exitDir)) {
      info.flows.push({ in: entryDir, out: exitDir, step });
    }
    if (entryDir === DIR.W || entryDir === DIR.E || exitDir === DIR.W || exitDir === DIR.E) {
      info.h = true;
    }
    if (entryDir === DIR.N || entryDir === DIR.S || exitDir === DIR.N || exitDir === DIR.S) {
      info.v = true;
    }
  };

  // 1) BFS for energized cells (fast, handles arbitrary splits & cross bridges)
  const visitedStates = new Set();
  const queue = [{ col: MANA_SOURCE.col, row: MANA_SOURCE.row, entryDir: MANA_SOURCE.entryDir, step: 0 }];

  while (queue.length > 0) {
    const cur = queue.shift();
    const tile = getCellTile(cur.col, cur.row);
    if (!tile) continue;

    const exits = getTileExits(tile, cur.entryDir);
    if (exits.length === 0) continue;

    const isBridge = TILE_DEFS[tile.type]?.isBridge;
    const axis = (cur.entryDir === DIR.W || cur.entryDir === DIR.E) ? 'H' : 'V';
    const stateKey = isBridge ? `${cur.col},${cur.row},${axis}` : `${cur.col},${cur.row}`;
    if (visitedStates.has(stateKey)) continue;
    visitedStates.add(stateKey);

    for (const exitDir of exits) {
      markEnergized(cur.col, cur.row, cur.entryDir, exitDir, cur.step);
      const nc = cur.col + DIR_DX[exitDir];
      const nr = cur.row + DIR_DZ[exitDir];
      if (nc >= 0 && nc < GRID_COLS && nr >= 0 && nr < GRID_ROWS) {
        queue.push({ col: nc, row: nr, entryDir: OPPOSITE_DIR[exitDir], step: cur.step + 1 });
      }
    }
  }

  // 2) DFS to find the best (longest valid simple) path to each reachable Gem Socket
  const bestBySlot = new Map();
  const socketMap = new Map();
  for (const s of BOARD_SOCKETS) {
    socketMap.set(`${s.col},${s.row},${s.exitDir}`, s);
  }

  const MAX_DFS_DEPTH = 32;
  let dfsOps = 0;
  const MAX_DFS_OPS = 4000;

  function dfs(col, row, entryDir, path, visitedSet) {
    if (++dfsOps > MAX_DFS_OPS || path.length > MAX_DFS_DEPTH) return;
    const tile = getCellTile(col, row);
    if (!tile) return;

    const exits = getTileExits(tile, entryDir);
    if (exits.length === 0) return;

    const isBridge = TILE_DEFS[tile.type]?.isBridge;
    const axis = (entryDir === DIR.W || entryDir === DIR.E) ? 'H' : 'V';
    const stateKey = isBridge ? `${col},${row},${axis}` : `${col},${row}`;
    if (visitedSet.has(stateKey)) return;

    visitedSet.add(stateKey);

    for (const exitDir of exits) {
      const node = { col, row, entryDir, exitDir, type: tile.type };
      path.push(node);

      const sock = socketMap.get(`${col},${row},${exitDir}`);
      if (sock) {
        // Compute effective chain length:
        // count steps (each cell traversal, so crossing a bridge on both axes rewards +1!) + accumulator bonus (+2 each unique accumulator)
        const uniqueKeys = new Set();
        let bonusLen = 0;
        const bonusSeen = new Set();
        for (const p of path) {
          const k = `${p.col},${p.row}`;
          uniqueKeys.add(k);
          const tDef = TILE_DEFS[p.type];
          if (tDef && tDef.bonusLength > 0 && !bonusSeen.has(k)) {
            bonusSeen.add(k);
            bonusLen += tDef.bonusLength;
          }
        }
        const effectiveLength = path.length + bonusLen + bonusChain;
        const gemId = (equippedGems && equippedGems[sock.slotIndex]) || DEFAULT_EQUIPPED_GEMS[sock.slotIndex];
        const gemDef = GEM_DEFS[gemId] || GEM_DEFS.fire;
        const prev = bestBySlot.get(sock.slotIndex);
        if (!prev || effectiveLength > prev.effectiveLength) {
          bestBySlot.set(sock.slotIndex, {
            slotIndex: sock.slotIndex,
            socketId: sock.id,
            gemId: gemDef.id,
            gemDef,
            runeId: gemDef.id,
            runeLabel: gemDef.boardLabel,
            cells: path.slice(),
            uniqueKeys,
            effectiveLength,
            powerScale: 1.0
          });
        }
      } else {
        const nc = col + DIR_DX[exitDir];
        const nr = row + DIR_DZ[exitDir];
        if (nc >= 0 && nc < GRID_COLS && nr >= 0 && nr < GRID_ROWS) {
          dfs(nc, nr, OPPOSITE_DIR[exitDir], path, visitedSet);
        }
      }

      path.pop();
    }

    visitedSet.delete(stateKey);
  }

  dfs(MANA_SOURCE.col, MANA_SOURCE.row, MANA_SOURCE.entryDir, [], new Set());

  const circuits = Array.from(bestBySlot.values());
  // T-Splitter multi-rune rule: triggering 2+ runes simultaneously fires each at full 100% power!
  const allCircuitKeys = new Set();
  for (const c of circuits) {
    for (const k of c.uniqueKeys) allCircuitKeys.add(k);
  }

  return { energized, circuits, allCircuitKeys };
}
