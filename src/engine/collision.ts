import { ColliderBox } from '../types/game';

/**
 * Pure ground elevation helper.
 * Flat central village courtyard (radius <= 20) transitions gently into
 * rolling valley hills beyond the playable perimeter so the horizon feels natural.
 */
export function groundHeightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  if (r <= 24) return 0;
  const t = Math.min(1, (r - 24) / 36);
  const smooth = t * t * (3 - 2 * t);
  const hillWave =
    Math.sin(x * 0.065) * Math.cos(z * 0.055) * 3.8 +
    Math.sin(x * 0.032 + z * 0.04) * 2.6 +
    2.4;
  return smooth * Math.max(0, hillWave);
}

/**
 * Resolves a player circle (radius) against static cylinder and axis-aligned
 * box colliders, keeping movement smooth along walls (sliding collision).
 */
export function resolveCircleCollisions(
  x: number,
  z: number,
  playerRadius: number,
  colliders: ColliderBox[]
): { x: number; z: number } {
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.kind === 'cylinder') {
        const dx = px - c.x;
        const dz = pz - c.z;
        const minDist = playerRadius + c.radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq);
          if (dist > 1e-5) {
            const push = minDist - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            px += minDist;
          }
        }
      } else {
        const nearestX = Math.max(c.x - c.halfW, Math.min(px, c.x + c.halfW));
        const nearestZ = Math.max(c.z - c.halfD, Math.min(pz, c.z + c.halfD));
        const dx = px - nearestX;
        const dz = pz - nearestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < playerRadius * playerRadius) {
          const dist = Math.sqrt(distSq);
          if (dist > 1e-5) {
            const push = playerRadius - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            // Inside box center fallback: push out along shortest axis
            const ox = c.halfW - Math.abs(px - c.x) + playerRadius;
            const oz = c.halfD - Math.abs(pz - c.z) + playerRadius;
            if (ox < oz) {
              px += px >= c.x ? ox : -ox;
            } else {
              pz += pz >= c.z ? oz : -oz;
            }
          }
        }
      }
    }
  }

  return { x: px, z: pz };
}

/**
 * Keeps the player comfortably inside the natural outdoor perimeter.
 */
export function clampToPlayableRadius(
  x: number,
  z: number,
  playableRadius: number,
  playerRadius = 0.45
): { x: number; z: number } {
  const maxR = Math.max(4, playableRadius - playerRadius);
  const dist = Math.hypot(x, z);
  if (dist <= maxR) return { x, z };
  const s = maxR / dist;
  return { x: x * s, z: z * s };
}
