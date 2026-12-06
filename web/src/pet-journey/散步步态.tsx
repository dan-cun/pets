import { useId } from "react";
import type { DogAppearanceId } from "./狗狗外观";
import type { CatSkinId } from "./猫咪外观";

import { sampleWalk, STANCE, type LegIndex } from "./四足步态";
type Rig = {
  rear: number; front: number; hip: number; ground: number; stride: number;
  upper: number; lower: number; legWidth: number; fur: string; far: string; paw: string;
  pawWidth: number; cut: string;
};
const DOG_RIGS: Record<DogAppearanceId, Rig> = {
  shiba: { rear: 64, front: 174, hip: 213, ground: 278, stride: 54, upper: 39, lower: 35, legWidth: 46, pawWidth: 15, fur: "#f19331", far: "#b97738", paw: "#fff2da", cut: "M0 0H300V207L224 214 206 229 188 233 166 242Q127 249 98 223L75 218 51 216H0Z" },
  corgi: { rear: 44, front: 177, hip: 236, ground: 279, stride: 36, upper: 26, lower: 24, legWidth: 37, pawWidth: 13, fur: "#f3ab52", far: "#c48d53", paw: "#fff6e4", cut: "M0 0H300V225L225 230 210 242 194 252Q137 275 70 244L50 236H0Z" },
  husky: { rear: 56, front: 179, hip: 218, ground: 279, stride: 47, upper: 36, lower: 33, legWidth: 44, pawWidth: 15, fur: "#444444", far: "#727071", paw: "#f7f3ec", cut: "M0 0H300V211L224 214 210 229 191 235 172 241Q128 249 100 229L86 224 63 230 45 219H0Z" },
  samoyed: { rear: 84, front: 179, hip: 218, ground: 280, stride: 48, upper: 36, lower: 34, legWidth: 49, pawWidth: 17, fur: "#fcf6f1", far: "#d6e4e7", paw: "#fcf6f1", cut: "M0 0H300V211L219 214 185 222 163 236 132 231 105 217 62 220H0Z" },
  poodle: { rear: 69, front: 176, hip: 220, ground: 279, stride: 46, upper: 35, lower: 33, legWidth: 46, pawWidth: 16, fur: "#d2874f", far: "#a9663c", paw: "#d2874f", cut: "M0 0H300V209L221 207 192 215 158 220 139 235 93 225 62 222H0Z" },
  dachshund: { rear: 55, front: 181, hip: 253, ground: 280, stride: 25, upper: 18, lower: 16, legWidth: 25, pawWidth: 11, fur: "#ad5a30", far: "#7a482d", paw: "#f5d4ab", cut: "M0 0H300V246L222 249 199 257 176 263 150 268 86 264 57 255H0Z" },
};
// The supplied side-view artwork owns the whole head, coat, torso, tail and accessories.
// Body silhouette and coat come from the supplied artwork; limb thickness is calibrated per breed.
const CAT_RIGS: Record<CatSkinId, Rig> = {
  black: { rear: 86, front: 182, hip: 218, ground: 279, stride: 46, upper: 36, lower: 33, legWidth: 38, pawWidth: 13, fur: "#070707", far: "#3b3c3c", paw: "#070707", cut: "M0 0H300V206L224 206 210 213 193 220 177 230Q138 242 104 230L83 222 63 224H0Z" },
  calico: { rear: 86, front: 187, hip: 220, ground: 279, stride: 44, upper: 35, lower: 33, legWidth: 38, pawWidth: 13, fur: "#fffefa", far: "#a2a3a3", paw: "#fffefa", cut: "M0 0H300V204L225 209 210 216 193 228Q159 245 119 239L92 230 63 227H0Z" },
  tuxedo: { rear: 98, front: 193, hip: 219, ground: 279, stride: 46, upper: 35, lower: 33, legWidth: 36, pawWidth: 13, fur: "#fffffc", far: "#8b8c8e", paw: "#fffffc", cut: "M0 0H300V207L225 210 212 217 198 229Q162 242 127 237L103 226 79 228H0Z" },
  fluffy: { rear: 85, front: 187, hip: 220, ground: 279, stride: 44, upper: 35, lower: 33, legWidth: 46, pawWidth: 16, fur: "#fefdfb", far: "#c1c4cd", paw: "#fefdfb", cut: "M0 0H300V204L222 207 212 216 204 211 199 225 191 219 181 231 175 225 165 235 157 230 144 238 139 231 125 239 121 232 106 239 103 232 91 235 78 228 65 229H0Z" },
  blue: { rear: 87, front: 185, hip: 222, ground: 279, stride: 42, upper: 34, lower: 32, legWidth: 44, pawWidth: 15, fur: "#fffffd", far: "#b9b0c0", paw: "#fffffd", cut: "M0 0H300V211L227 213 214 217 203 224 197 219 190 234 182 229 172 239 165 233 150 242 146 235 133 241 128 234 115 242 111 234 99 239 91 232 76 233 63 229H0Z" },
};

export function WalkingPet({ species, dogAppearance, skin, distance, pixelWidth, label, settle = 0 }: {
  species: "dog" | "cat"; dogAppearance: DogAppearanceId; skin: CatSkinId; distance: number; pixelWidth: number; label: string; settle?: number;
}) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const rig: Rig = species === "dog" ? DOG_RIGS[dogAppearance] : CAT_RIGS[skin];
  // Match the stance stroke to actual ground travel; pausing distance freezes the exact pose.
  const phase = ((distance - 110) / (rig.stride * pixelWidth / 300 / STANCE) % 1 + 1) % 1;
  const { legs, bob, pitch, center } = sampleWalk(rig, phase, settle);
  const outline = species === "cat" ? (skin === "black" ? "#252525" : "#57514b") : "#604932";
  const asset = import.meta.env.BASE_URL + "assets/";
  const renderLeg = (index: LegIndex) => {
    const { hip: h, joint: k, foot: f, support } = legs[index]!;
    const far = index % 2 === 1;
    // The visible mesh must overlap the original shoulder/thigh, not stop at the IK pivot.
    // Move that overlap with the same body transform while keeping planted paws on the ground.
    const depth = Math.max(10, Math.min(17, (rig.ground - rig.hip) * .27));
    const angle = pitch * Math.PI / 180;
    const root = { x: h.x + Math.sin(angle) * depth, y: h.y - Math.cos(angle) * depth };
    const width = rig.legWidth * (index < 2 ? .52 : .49), knee = width * .78, ankle = width * .56;
    const paw = rig.pawWidth;
    const path = `M${root.x - width} ${root.y} Q${k.x - knee} ${k.y} ${f.x - ankle} ${f.y - 9} Q${f.x - paw - 2} ${f.y} ${f.x - paw * .48} ${f.y + 2} Q${f.x + paw * .5} ${f.y + 4} ${f.x + paw} ${f.y} Q${f.x + paw + 3} ${f.y - 7} ${f.x + ankle} ${f.y - 11} Q${k.x + knee} ${k.y - 3} ${root.x + width} ${root.y}Z`;
    const white = rig.paw !== rig.fur;
    const sock = species === "cat" && skin === "tuxedo" ? 19 : species === "dog" && dogAppearance === "husky" && index > 1 ? 24 : 11;
    return <g key={index} data-leg={index} data-depth={far ? "behind" : "front"} data-foot-x={f.x.toFixed(2)} data-foot-y={f.y.toFixed(2)} data-support={support} data-hip-x={h.x.toFixed(2)} data-hip-y={h.y.toFixed(2)} data-knee-x={k.x.toFixed(2)} data-knee-y={k.y.toFixed(2)}>
      <defs>
        <clipPath id={id + "-leg-" + index}><path d={path} /></clipPath>
        {!far && <>
          <linearGradient id={id + "-join-" + index} gradientUnits="userSpaceOnUse" x1={root.x} y1={root.y} x2={h.x} y2={h.y + 10}>
            <stop offset="0" stopColor="black" /><stop offset=".25" stopColor="black" /><stop offset=".85" stopColor="white" />
          </linearGradient>
          <mask id={id + "-blend-" + index} maskUnits="userSpaceOnUse" x="0" y="0" width="300" height="300">
            <rect width="300" height="300" fill={`url(#${id}-join-${index})`} />
          </mask>
        </>}
      </defs>
      <g mask={far ? undefined : `url(#${id}-blend-${index})`}>
      <path d={path} fill={far ? rig.far : rig.fur} stroke={outline} strokeWidth="2.4" strokeLinejoin="round" />
      {white && <path d={`M${f.x - 24} ${f.y - sock} Q${f.x} ${f.y - sock + 5} ${f.x + 24} ${f.y - sock}V${f.y + 8}H${f.x - 24}Z`} clipPath={`url(#${id}-leg-${index})`} fill={far ? "#d7cbb8" : rig.paw} />}
      <path d={`M${f.x + 3} ${f.y - 2}l1 4m4-5 1 4`} stroke={outline} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      </g>
    </g>;
  };
  return <svg className="walk-rig" viewBox="0 0 300 300" role="img" aria-label={label} data-skin={species === "cat" ? skin : dogAppearance} data-phase={phase.toFixed(3)} data-gait="lateral-four-beat">
    <defs><clipPath id={id + "-upper"}><path d={rig.cut} /></clipPath></defs>
    {renderLeg(1)}{renderLeg(3)}
    <g data-walk-body="weight-transfer" transform={`translate(0 ${bob}) rotate(${pitch} ${center} ${rig.hip})`}>
    <image data-walk-art="original-side-view" href={asset + (species === "dog" ? "walk/" + dogAppearance + "-walk.webp" : "cats/" + skin + "/walk.webp")} width="300" height="300" clipPath={`url(#${id}-upper)`} />
    </g>
    {renderLeg(0)}{renderLeg(2)}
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
