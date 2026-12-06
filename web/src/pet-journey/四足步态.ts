/** Distance-driven, four-beat lateral walk. Coordinates are in the artwork's 300px space. */
export type Point = { x: number; y: number };
export type LegIndex = 0 | 1 | 2 | 3;
export type GaitSkeleton = {
  rear: number; front: number; hip: number; ground: number;
  stride: number; upper: number; lower: number;
};
export const STANCE = .625;
// Near hind → near fore → far hind → far fore. Each pair exchanges support every half cycle.
const OFFSETS = [0, .5, .75, .25] as const;
const cycle = (n: number) => ((n % 1) + 1) % 1;

/** Clamp the target AND normalize against its real length, so unreachable targets cannot stretch a bone. */
export function solveLeg(hip: Point, target: Point, upper: number, lower: number, bend: number) {
  const dx = target.x - hip.x, dy = target.y - hip.y;
  const raw = Math.hypot(dx, dy);
  const ux = raw > 1e-6 ? dx / raw : 0, uy = raw > 1e-6 ? dy / raw : 1;
  const distance = Math.max(Math.abs(upper - lower) + .001, Math.min(raw, upper + lower - .001));
  const foot = { x: hip.x + ux * distance, y: hip.y + uy * distance };
  const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
  const height = Math.sqrt(Math.max(0, upper ** 2 - along ** 2));
  const joint = { x: hip.x + ux * along + uy * height * bend, y: hip.y + uy * along - ux * height * bend };
  return { hip, joint, foot };
}

export function sampleWalk(rig: GaitSkeleton, phase: number, settle = 0) {
  const weight = 1 - Math.max(0, Math.min(1, settle));
  const center = (rig.rear + rig.front) / 2;
  const height = rig.ground - rig.hip;
  // Subpixel weight transfer, rather than stretching or bouncing the entire pet.
  const bob = Math.cos(phase * Math.PI * 4) * Math.min(1.5, height * .025) * weight;
  const pitch = Math.sin(phase * Math.PI * 2) * .45 * weight;
  const radians = pitch * Math.PI / 180;
  const legs = ([0, 1, 2, 3] as const).map(index => {
    const q = cycle(phase + OFFSETS[index]);
    const rootX = (index < 2 ? rig.rear : rig.front) + (index % 2 ? 7 : 0);
    const hip = { x: center + (rootX - center) * Math.cos(radians), y: rig.hip + bob + (rootX - center) * Math.sin(radians) };
    let offset: number, lift = 0;
    if (q < STANCE) offset = rig.stride * (.5 - q / STANCE);
    else {
      const s = (q - STANCE) / (1 - STANCE);
      // Hermite recovery matches the backwards stance velocity at BOTH ends.
      // This gives toe-off/follow-through without the old stop-and-reverse hitch.
      const tangent = -(1 - STANCE) / STANCE;
      const recovery = -2 * s ** 3 + 3 * s ** 2 + tangent * (2 * s ** 3 - 3 * s ** 2 + s);
      offset = rig.stride * (-.5 + recovery);
      const arc = Math.sin(Math.PI * s);
      lift = arc * arc * Math.min(index < 2 ? 16 : 13, height * .24);
    }
    const target = { x: rootX + offset * weight + (index % 2 ? -5 : 5) * (1 - weight), y: rig.ground - lift * weight };
    // Individual rigs leave enough reach for the full stance, including body weight transfer.
    return { ...solveLeg(hip, target, rig.upper, rig.lower, index < 2 ? 1 : -1), q, support: weight < .01 || q < STANCE };
  });
  return { legs, bob, pitch, center };
}
