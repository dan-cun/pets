import { useId } from "react";
import type { DogAppearanceId } from "./狗狗外观";
import type { CatSkinId } from "./猫咪外观";

type LegIndex = 0 | 1 | 2 | 3;
type Point = { x: number; y: number };
type Rig = {
  rear: number; front: number; hip: number; ground: number; stride: number;
  upper: number; lower: number; legWidth: number; fur: string; far: string; paw: string;
  torso: [number, number, number, number]; cut: string; belly?: string;
};
const DOG_RIGS: Record<DogAppearanceId, Rig> = {
  shiba: { rear: 64, front: 174, hip: 213, ground: 278, stride: 54, upper: 39, lower: 35, legWidth: 34, fur: "#f19331", far: "#b97738", paw: "#fff2da", torso: [120, 208, 77, 32], cut: "M0 0H300V211L220 211 219 223 191 211 165 202H0Z", belly: "#fff2da" },
  corgi: { rear: 46, front: 183, hip: 236, ground: 279, stride: 36, upper: 26, lower: 24, legWidth: 29, fur: "#f3ab52", far: "#c48d53", paw: "#fff6e4", torso: [113, 233, 88, 26], cut: "M0 0H300V225L222 225 191 233 164 246 140 253 81 248 50 239H0Z", belly: "#fff6e4" },
  husky: { rear: 61, front: 178, hip: 218, ground: 279, stride: 47, upper: 36, lower: 33, legWidth: 33, fur: "#444444", far: "#727071", paw: "#f7f3ec", torso: [120, 212, 78, 32], cut: "M0 0H300V211L220 211 208 229 187 216 164 210H0Z", belly: "#f7f3ec" },
  samoyed: { rear: 74, front: 181, hip: 218, ground: 280, stride: 48, upper: 36, lower: 34, legWidth: 36, fur: "#fcf6f1", far: "#d6e4e7", paw: "#fcf6f1", torso: [126, 213, 78, 34], cut: "M0 0H300V211L219 214 185 222 163 236 132 231 105 217 62 220H0Z" },
  poodle: { rear: 67, front: 177, hip: 220, ground: 279, stride: 46, upper: 35, lower: 33, legWidth: 33, fur: "#d2874f", far: "#a9663c", paw: "#d2874f", torso: [120, 216, 76, 31], cut: "M0 0H300V209L221 207 192 215 158 220 139 235 93 225 62 222H0Z" },
  dachshund: { rear: 55, front: 181, hip: 253, ground: 280, stride: 25, upper: 18, lower: 16, legWidth: 17, fur: "#ad5a30", far: "#7a482d", paw: "#f5d4ab", torso: [127, 247, 86, 22], cut: "M0 0H300V246L222 249 199 257 176 263 150 268 86 264 57 255H0Z", belly: "#f5d4ab" },
};
// The supplied side-view artwork owns the whole head, coat, torso, tail and accessories.
// Only the four legs below the natural belly edge are articulated.
const CAT_RIGS: Record<CatSkinId, Rig> = {
  black: { rear: 86, front: 182, hip: 218, ground: 279, stride: 46, upper: 36, lower: 33, legWidth: 33, fur: "#070707", far: "#3b3c3c", paw: "#070707", torso: [136, 206, 68, 29], cut: "M0 0H300V206L224 206 210 213 193 220 177 230Q138 242 104 230L83 222 63 224H0Z" },
  calico: { rear: 86, front: 187, hip: 220, ground: 279, stride: 44, upper: 35, lower: 33, legWidth: 32, fur: "#fffefa", far: "#a2a3a3", paw: "#fffefa", torso: [137, 210, 69, 28], cut: "M0 0H300V204L225 209 210 216 193 228Q159 245 119 239L92 230 63 227H0Z" },
  tuxedo: { rear: 98, front: 193, hip: 219, ground: 279, stride: 46, upper: 35, lower: 33, legWidth: 30, fur: "#fffffc", far: "#8b8c8e", paw: "#fffffc", torso: [151, 207, 65, 27], cut: "M0 0H300V207L225 210 212 217 198 229Q162 242 127 237L103 226 79 228H0Z" },
  fluffy: { rear: 85, front: 187, hip: 220, ground: 279, stride: 44, upper: 35, lower: 33, legWidth: 38, fur: "#fefdfb", far: "#c1c4cd", paw: "#fefdfb", torso: [135, 204, 72, 32], cut: "M0 0H300V204L222 207 212 216 204 211 199 225 191 219 181 231 175 225 165 235 157 230 144 238 139 231 125 239 121 232 106 239 103 232 91 235 78 228 65 229H0Z" },
  blue: { rear: 87, front: 185, hip: 222, ground: 279, stride: 42, upper: 34, lower: 32, legWidth: 36, fur: "#fffffd", far: "#b9b0c0", paw: "#fffffd", torso: [137, 211, 70, 30], cut: "M0 0H300V211L227 213 214 217 203 224 197 219 190 234 182 229 172 239 165 233 150 242 146 235 133 241 128 234 115 242 111 234 99 239 91 232 76 233 63 229H0Z" },
};

/** Four-beat walk. The paired feet share an anatomical root, not the old drawing's raised-foot position. */
function legPose(rig: Rig, phase: number, index: LegIndex, settle = 0) {
  const q = (phase + ([0, .5, .25, .75] as const)[index]) % 1;
  const stance = .625;
  const hip: Point = { x: (index < 2 ? rig.rear : rig.front) + (index % 2 ? 7 : 0), y: rig.hip };
  let offset: number; let lift = 0;
  if (q < stance) offset = rig.stride * (.5 - q / stance);
  else {
    const swing = (q - stance) / (1 - stance);
    offset = rig.stride * (-.5 + swing * swing * (3 - 2 * swing));
    lift = Math.sin(Math.PI * swing) * Math.min(18, (rig.ground - rig.hip) * .25);
  }
  const foot: Point = { x: hip.x + offset * (1 - settle) + (index % 2 ? -5 : 5) * settle, y: rig.ground - lift * (1 - settle) };
  const dx = foot.x - hip.x, dy = foot.y - hip.y;
  const distance = Math.min(Math.hypot(dx, dy), rig.upper + rig.lower - .1);
  const along = (rig.upper ** 2 - rig.lower ** 2 + distance ** 2) / (2 * distance);
  const height = Math.sqrt(Math.max(0, rig.upper ** 2 - along ** 2));
  const bend = index < 2 ? 1 : -1;
  const joint: Point = { x: hip.x + dx / distance * along + dy / distance * height * bend, y: hip.y + dy / distance * along - dx / distance * height * bend };
  return { hip, joint, foot, q, support: settle > .99 || q < stance };
}

export function WalkingPet({ species, dogAppearance, skin, distance, pixelWidth, label, settle = 0 }: {
  species: "dog" | "cat"; dogAppearance: DogAppearanceId; skin: CatSkinId; distance: number; pixelWidth: number; label: string; settle?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const rig: Rig = species === "dog" ? DOG_RIGS[dogAppearance] : CAT_RIGS[skin];
  // Match the stance stroke to actual ground travel; pausing distance freezes the exact pose.
  const phase = ((distance - 110) / (rig.stride * pixelWidth / 300 / .625) % 1 + 1) % 1;
  const legs = [legPose(rig, phase, 0, settle), legPose(rig, phase, 1, settle), legPose(rig, phase, 2, settle), legPose(rig, phase, 3, settle)] as const;
  const outline = species === "cat" ? (skin === "black" ? "#252525" : "#57514b") : "#604932";
  const asset = import.meta.env.BASE_URL + "assets/";
  const renderLeg = (index: LegIndex) => {
    const { hip: h, joint: k, foot: f, support } = legs[index];
    const width = rig.legWidth / 2, knee = width * .72, ankle = Math.max(6, width * .6);
    const path = `M${h.x - width} ${h.y - 3} Q${k.x - knee} ${k.y} ${f.x - ankle} ${f.y - 8} Q${f.x - 13} ${f.y + 2} ${f.x - 5} ${f.y + 3} Q${f.x + 7} ${f.y + 5} ${f.x + 13} ${f.y} Q${f.x + 17} ${f.y - 7} ${f.x + ankle} ${f.y - 10} Q${k.x + knee} ${k.y - 3} ${h.x + width} ${h.y - 3}Z`;
    const far = index % 2 === 1;
    const white = rig.paw !== rig.fur;
    const sock = species === "cat" && skin === "tuxedo" ? 19 : species === "dog" && dogAppearance === "husky" && index > 1 ? 24 : 11;
    return <g key={index} data-leg={index} data-foot-x={f.x.toFixed(2)} data-foot-y={f.y.toFixed(2)} data-support={support}>
      <defs><clipPath id={id + "-leg-" + index}><path d={path} /></clipPath></defs>
      <path d={path} fill={far ? rig.far : rig.fur} stroke={outline} strokeWidth="2.4" strokeLinejoin="round" />
      {white && <path d={`M${f.x - 24} ${f.y - sock} Q${f.x} ${f.y - sock + 5} ${f.x + 24} ${f.y - sock}V${f.y + 8}H${f.x - 24}Z`} clipPath={`url(#${id}-leg-${index})`} fill={far ? "#d7cbb8" : rig.paw} />}
      <path d={`M${f.x + 3} ${f.y - 2}l1 4m4-5 1 4`} stroke={outline} strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </g>;
  };
  const [cx, cy, rx, ry] = rig.torso;
  return <svg className="walk-rig" viewBox="0 0 300 300" role="img" aria-label={label} data-skin={species === "cat" ? skin : dogAppearance} data-phase={phase.toFixed(3)}>
    <defs><clipPath id={id + "-upper"}><path d={rig.cut} /></clipPath><clipPath id={id + "-torso"}><ellipse cx={cx} cy={cy} rx={rx} ry={ry} /></clipPath></defs>
    {renderLeg(1)}{renderLeg(3)}{renderLeg(0)}{renderLeg(2)}
    {species === "dog" && <>
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={rig.fur} stroke={outline} strokeWidth="2.5" />
      {rig.belly && <path d={`M${cx - rx + 16} ${cy + ry - 14}Q${cx} ${cy + ry + 7} ${cx + rx - 6} ${cy + ry - 21}L${cx + rx + 3} ${cy + ry + 12}H${cx - rx - 3}Z`} fill={rig.belly} clipPath={`url(#${id}-torso)`} />}
    </>}
    <image data-walk-art="original-side-view" href={asset + (species === "dog" ? "walk/" + dogAppearance + "-walk.webp" : "cats/" + skin + "/walk.webp")} width="300" height="300" clipPath={`url(#${id}-upper)`} />
  </svg>;
}

/** Keep both drawings loaded and turn around a shared paw position, with no jump or scale animation. */
export function TurningPet(props: Parameters<typeof WalkingPet>[0] & { turn: number; settle: number }) {
  const { turn, species, skin, dogAppearance, label } = props;
  const blend = Math.max(0, Math.min(1, (turn - .42) / .16));
  const mix = blend * blend * (3 - 2 * blend);
  const frontBottom = species === "cat" ? ({ black: 300, calico: 294, tuxedo: 300, fluffy: 299, blue: 298 } as const)[skin] : dogAppearance === "corgi" || dogAppearance === "dachshund" ? 287 : 288;
  const ground = (species === "cat" ? CAT_RIGS[skin] : DOG_RIGS[dogAppearance]).ground;
  const front = import.meta.env.BASE_URL + "assets/" + (species === "cat" ? "cats/" + skin : "dog-breeds/" + dogAppearance) + "/portrait.webp";
  return <span className="walk-turn-stage" data-facing={turn < .001 ? "side" : turn > .999 ? "front" : "turning"} data-turn={turn.toFixed(3)} data-settle={props.settle.toFixed(3)}>
    <span className="walk-turn-side" style={{ opacity: 1 - mix, transform: `perspective(500px) rotateY(${turn * 55}deg)` }} aria-hidden={turn > .58}>
      <WalkingPet {...props} />
    </span>
    <span className="walk-turn-front" style={{ opacity: mix, transform: `perspective(500px) rotateY(${-55 * (1 - turn)}deg)` }} aria-hidden={turn < .42}>
      <svg className="walk-front-facing" viewBox="0 0 300 300" role="img" aria-label={label}>
        <image href={front} y={ground - frontBottom + 3} width="300" height="300" />
      </svg>
    </span>
  </span>;
}
