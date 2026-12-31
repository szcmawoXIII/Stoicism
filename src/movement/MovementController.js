const DIRECTIONS = [
  { dx: 1, dy: 0, name: 'right', cost: 1 },
  { dx: 1, dy: 1, name: 'down_right', cost: Math.SQRT2 },
  { dx: 0, dy: 1, name: 'down', cost: 1 },
  { dx: -1, dy: 1, name: 'down_left', cost: Math.SQRT2 },
  { dx: -1, dy: 0, name: 'left', cost: 1 },
  { dx: -1, dy: -1, name: 'up_left', cost: Math.SQRT2 },
  { dx: 0, dy: -1, name: 'up', cost: 1 },
  { dx: 1, dy: -1, name: 'up_right', cost: Math.SQRT2 }
];

const keyOf = (x, y) => `${x},${y}`;

export default class MovementController {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.toCell = options.toCell;
    this.toWorld = options.toWorld;
    this.isBlocked = options.isBlocked;
    this.onDirection = options.onDirection || (() => {});
    this.onFrame = options.onFrame || (() => {});
    this.onArrival = options.onArrival || (() => {});
    this.speed = options.speed || 137.18;
    this.frameDuration = options.frameDuration || 82;
    this.route = [];
    this.state = 'idle';
    this.direction = 'down';
    this.walkElapsed = 0;
    this.frame = 0;
    this.lastVector = { x: 0, y: 0 };
    this.destination = null;
    this.revision = 0;
  }

  get isMoving() { return this.state === 'moving' && this.route.length > 0; }

  directionFromVector(dx, dy) {
    if (Math.hypot(dx, dy) < 0.001) return this.direction;
    const sector = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
    return DIRECTIONS[sector].name;
  }


  canStep(from, to) {
    const dx = to.x - from.x, dy = to.y - from.y;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (!dx && !dy)) return false;
    if (this.isBlocked(to.x, to.y)) return false;
    if (dx && dy && (this.isBlocked(from.x + dx, from.y) || this.isBlocked(from.x, from.y + dy))) return false;
    return true;
  }

  lineIsClear(a, b) {
    let x = a.x, y = a.y;
    const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
    const sx = a.x < b.x ? 1 : -1, sy = a.y < b.y ? 1 : -1;
    let err = dx - dy;
    while (x !== b.x || y !== b.y) {
      const e2 = err * 2;
      let nx = x, ny = y;
      if (e2 > -dy) { err -= dy; nx += sx; }
      if (e2 < dx) { err += dx; ny += sy; }
      if (!this.canStep({ x, y }, { x: nx, y: ny })) return false;
      x = nx; y = ny;
    }
    return true;
  }

  findPath(start, goal) {
    if (!start || !goal || this.isBlocked(goal.x, goal.y)) return [];
    if (start.x === goal.x && start.y === goal.y) return [];
    const heuristic = (x, y) => {
      const dx = Math.abs(goal.x - x), dy = Math.abs(goal.y - y);
      return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
    };
    const open = [{ x: start.x, y: start.y, g: 0, f: heuristic(start.x, start.y) }];
    const costs = new Map([[keyOf(start.x, start.y), 0]]);
    const parents = new Map();
    const closed = new Set();
    let found = false;
    while (open.length) {
      open.sort((a, b) => a.f - b.f);
      const current = open.shift();
      const currentKey = keyOf(current.x, current.y);
      if (closed.has(currentKey)) continue;
      if (current.x === goal.x && current.y === goal.y) { found = true; break; }
      closed.add(currentKey);
      for (const dir of DIRECTIONS) {
        const next = { x: current.x + dir.dx, y: current.y + dir.dy };
        const nextKey = keyOf(next.x, next.y);
        if (closed.has(nextKey) || !this.canStep(current, next)) continue;
        const nextCost = current.g + dir.cost;
        if (nextCost >= (costs.get(nextKey) ?? Infinity)) continue;
        costs.set(nextKey, nextCost);
        parents.set(nextKey, currentKey);
        open.push({ ...next, g: nextCost, f: nextCost + heuristic(next.x, next.y) });
      }
    }
    if (!found) return [];
    const raw = [];
    let cursor = keyOf(goal.x, goal.y);
    while (cursor) {
      const [x, y] = cursor.split(',').map(Number);
      raw.push({ x, y });
      cursor = parents.get(cursor);
    }
    raw.reverse();
    const smooth = [];
    let anchor = 0;
    while (anchor < raw.length - 1) {
      let farthest = anchor + 1;
      for (let i = raw.length - 1; i > anchor + 1; i--) {
        if (this.lineIsClear(raw[anchor], raw[i])) { farthest = i; break; }
      }
      smooth.push(raw[farthest]);
      anchor = farthest;
    }
    return smooth;
  }

  findBestAdjacentPath(from, target) {
    const candidates = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const cell = { x: target.x + dx, y: target.y + dy };
      if (this.isBlocked(cell.x, cell.y)) continue;
      const path = cell.x === from.x && cell.y === from.y ? [] : this.findPath(from, cell);
      if (cell.x !== from.x || cell.y !== from.y) {
        if (!path.length) continue;
      }
      const length = path.reduce((sum, p, i) => {
        const prev = i ? path[i - 1] : from;
        return sum + Math.hypot(p.x - prev.x, p.y - prev.y);
      }, 0);
      candidates.push({ path, length });
    }
    candidates.sort((a, b) => a.length - b.length);
    return candidates.length ? candidates[0].path : null;
  }

  startPath(path) {
    this.revision++;
    this.route = Array.isArray(path) ? path.map(p => ({ x: p.x, y: p.y })) : [];
    this.destination = this.route.length ? this.route[this.route.length - 1] : null;
    if (!this.isMoving) {
      this.walkElapsed = 0;
      this.frame = 0;
    }
    this.state = this.route.length ? 'moving' : 'idle';
    if (!this.route.length) this.onFrame(this.direction, 0);
    return this.route;
  }

  moveToCell(cell) {
    const start = this.toCell(this.scene.hero.x, this.scene.hero.y);
    if (!cell || this.isBlocked(cell.x, cell.y)) { this.stop('invalid-destination'); return false; }
    const path = this.findPath(start, cell);
    if (start.x !== cell.x || start.y !== cell.y) {
      if (!path.length) { this.stop('unreachable'); return false; }
    }
    this.startPath(path);
    return true;
  }

  moveToWorld(x, y) {
    return this.moveToCell(this.toCell(x, y));
  }

  stop() {
    this.revision++;
    this.route = [];
    this.destination = null;
    this.state = 'idle';
    this.walkElapsed = 0;
    this.frame = 0;
    this.onFrame(this.direction, 0);
  }

  update(delta) {
    const hero = this.scene.hero;
    if (!hero?.active || !this.isMoving) return false;
    let remaining = Math.min(Math.max(delta || 0, 0), 50) / 1000 * this.speed;
    let moved = false;
    while (remaining > 0 && this.route.length) {
      const next = this.route[0];
      const point = this.toWorld(next.x, next.y);
      const dx = point.x - hero.x, dy = point.y - hero.y;
      const distance = Math.hypot(dx, dy);
      if (distance <= 0.8) {
        hero.setPosition(point.x, point.y);
        this.route.shift();
        continue;
      }
      const direction = this.directionFromVector(dx, dy);
      this.direction = direction;
      this.lastVector = { x: dx, y: dy };
      this.onDirection(direction);
      const step = Math.min(distance, remaining);
      hero.setPosition(hero.x + dx / distance * step, hero.y + dy / distance * step);
      remaining -= step;
      moved = true;
      break;
    }
    if (this.route.length) {
      this.walkElapsed += Math.min(Math.max(delta || 0, 0), 50);
      const nextFrame = Math.floor(this.walkElapsed / this.frameDuration) % 8;
      if (nextFrame !== this.frame || moved) {
        this.frame = nextFrame;
        this.onFrame(this.direction, this.frame);
      }
    }
    if (!this.route.length) {
      // Не разворачиваем персонажа после прибытия: он сохраняет последнее
      // направление шага. Останавливается только цикл ходьбы.
      this.state = 'idle';
      this.walkElapsed = 0;
      this.frame = 0;
      this.onFrame(this.direction, 0);
      this.onArrival(this.direction);
    }
    return moved;
  }
}
