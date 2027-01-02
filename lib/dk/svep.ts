export interface Punkt {
  x: number;
  y: number;
}

/** 1 er næste, -1 er forrige, 0 er ikke et svep: et kort træk er et tryk, og et lodret er rulning. */
export function svepRetning(fra: Punkt, til: Punkt): -1 | 0 | 1 {
  const [dx, dy] = [til.x - fra.x, til.y - fra.y];
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return dx < 0 ? 1 : -1;
}
