import { useId, useState } from "react";
import type { ReactNode } from "react";
import { useTC } from "../lib/tc";
import { dogArtwork, readDogAppearance, type DogAppearanceId } from "./狗狗外观";
import { CAT_NAMES, useCatAppearance } from "./猫咪外观";

export type JourneyIconName =
  | "home"
  | "pet"
  | "food"
  | "travel"
  | "customs"
  | "back"
  | "arrow"
  | "sun"
  | "moon"
  | "book"
  | "check"
  | "close"
  | "spark"
  | "edit"
  | "chat"
  | "share";

const iconPaths: Record<JourneyIconName, ReactNode> = {
  home: (
    <>
      <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z" />
      <path d="M9 21v-8h6v8" />
    </>
  ),
  pet: (
    <>
      <ellipse cx="7" cy="7" rx="2" ry="3" transform="rotate(-25 7 7)" />
      <ellipse cx="17" cy="7" rx="2" ry="3" transform="rotate(25 17 7)" />
      <ellipse cx="3.5" cy="12" rx="1.5" ry="2" />
      <ellipse cx="20.5" cy="12" rx="1.5" ry="2" />
      <path d="M6 19c-2-3 1-7 6-7s8 4 6 7c-1 2-4 0-6 0s-5 2-6 0Z" />
    </>
  ),
  food: (
    <>
      <path d="M4 10h16l-2 8H6l-2-8Z" />
      <path d="M3 10h18M8 7h.01M12 6h.01M16 7h.01M8 21h8" />
    </>
  ),
  travel: (
    <>
      <rect x="5" y="7" width="14" height="14" rx="3" />
      <path d="M9 7V4h6v3M9 11v6m6-6v6M8 21v1m8-1v1" />
    </>
  ),
  customs: (
    <>
      <path d="M4 21V4h16v17M3 21h18M7 8h10M7 12h10" />
      <path d="m9 16 2 2 4-4" />
    </>
  ),
  back: <path d="m14 5-7 7 7 7M7 12h14" />,
  arrow: <path d="M3 12h18m-7-7 7 7-7 7" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" />
    </>
  ),
  moon: <path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z" />,
  book: (
    <>
      <path d="M12 5C8 2 3 3 2 4v16c3-2 7-2 10 0 3-2 7-2 10 0V4c-3-2-7-2-10 1Zm0 0v15" />
      <path d="M5 8h4m6 0h4M5 12h4m6 0h4" />
    </>
  ),
  check: <path d="m4 12 5 5L20 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  spark: (
    <>
      <path d="m12 2 3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" />
      <path d="m20 2 1 2 2 1" />
    </>
  ),
  edit: (
    <>
      <path d="m4 16-1 5 5-1L21 7l-4-4Z" />
      <path d="m14 6 4 4M4 16l4 4" />
    </>
  ),
  chat: (
    <>
      <path d="M21 11a9 9 0 0 1-9 9H5l-3 2V11a9 9 0 0 1 19 0Z" />
      <path d="M7 10h10M7 14h6" />
    </>
  ),
  share: (
    <>
      <path d="M12 16V2m-5 5 5-5 5 5M5 12H3v9h18v-9h-2" />
    </>
  ),
};

export function JourneyIcon({
  name,
  size = 24,
}: {
  name: JourneyIconName;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {iconPaths[name]}
    </svg>
  );
}

type SceneProps = {
  species: "cat" | "dog";
  mood?: "idle" | "checking" | "pass" | "alert";
  variant?: "room" | "cover";
};

function Pet({ species, mood }: Pick<SceneProps, "species" | "mood">) {
  const alert = mood === "alert";
  const happy = mood === "pass";
  return (
    <g
      stroke="#49372C"
      strokeWidth="4.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <ellipse
        cx="358"
        cy="356"
        rx="77"
        ry="13"
        fill="#D7B786"
        stroke="none"
        opacity=".48"
      />
      <path
        d={
          species === "cat"
            ? "M396 321c54 12 58-39 31-39-15 0-13 18-6 18"
            : "M392 326c32 2 38-27 24-33"
        }
        fill="none"
        stroke="#CE9568"
        strokeWidth="14"
      />
      <path
        d="M315 288c-12 19-14 47-8 61 13 12 80 12 93-1 3-20-2-42-14-59Z"
        fill={species === "cat" ? "#FFF6DC" : "#E5B484"}
      />
      <path d="M337 312c-7 15-7 30-5 40m32-39c7 16 8 29 6 40" fill="none" />
      <path d="M319 349h18m29 0h17" fill="none" />
      {species === "cat" ? (
        <>
          <path d="m307 247 3-57 39 28m27 0 27-29 5 65" fill="#FFF6DC" />
          <path
            d="m318 221 1-15 13 12m54 1 11-13 1 17"
            fill="#EBAFA0"
            stroke="none"
          />
        </>
      ) : (
        <>
          <path
            d="M315 219c-16-12-32-4-34 19-3 27 5 51 18 47 14-4 23-36 21-53m64-13c18-13 34-2 35 22 0 26-6 48-20 43-13-4-21-36-18-52"
            fill="#A76C46"
          />
        </>
      )}
      <path
        d="M303 250c0-31 17-46 49-46s52 17 52 48c0 31-18 49-51 49-34 0-50-17-50-51Z"
        fill={species === "cat" ? "#FFF6DC" : "#E9BC8D"}
      />
      {species === "cat" && (
        <path d="m341 207 4 14m12-15v15m13-13-4 13" stroke="#C68D62" />
      )}
      <ellipse cx="323" cy="269" rx="10" ry="6" fill="#EDB5A1" stroke="none" />
      <ellipse cx="386" cy="269" rx="10" ry="6" fill="#EDB5A1" stroke="none" />
      {happy ? (
        <path d="M325 252q7-11 14 0m33 0q7-11 14 0" fill="none" />
      ) : alert ? (
        <>
          <path d="m323 246 15 4m33 0 15-4" />
          <circle cx="333" cy="257" r="3" fill="#49372C" />
          <circle cx="377" cy="257" r="3" fill="#49372C" />
        </>
      ) : (
        <>
          <ellipse
            cx="332"
            cy="254"
            rx="4"
            ry="6"
            fill="#49372C"
            stroke="none"
          />
          <ellipse
            cx="376"
            cy="254"
            rx="4"
            ry="6"
            fill="#49372C"
            stroke="none"
          />
          <circle cx="333" cy="252" r="1.3" fill="white" stroke="none" />
          <circle cx="377" cy="252" r="1.3" fill="white" stroke="none" />
        </>
      )}
      <path d="m349 267 6 4 6-4Z" fill="#A76C63" strokeWidth="2.5" />
      <path
        d={alert ? "M345 285q10-8 20 0" : "M345 277q5 8 10 1 5 7 10-1"}
        fill="none"
        strokeWidth="3"
      />
      {species === "cat" && (
        <path
          d="m309 268-16-2m17 12-17 4m106-14 17-2m-18 12 17 4"
          strokeWidth="2.5"
        />
      )}
      <path
        d="M317 296q38 15 72-1l-4 12q-31 15-64-1Z"
        fill="#E8804D"
        strokeWidth="3"
      />
      <circle cx="354" cy="308" r="7" fill="#F3CE6B" strokeWidth="2.5" />
      {mood === "checking" && (
        <g stroke="#7A9B79" strokeWidth="3">
          <path
            d="M294 232v-12h12m99 0h12v12M294 282v12h12m99 0h12v-12"
            fill="none"
          />
          <path d="M294 258h123" opacity=".5" />
        </g>
      )}
      {happy && (
        <g fill="#F0C55E" strokeWidth="2">
          <path d="m286 212 4 10 10 4-10 4-4 10-4-10-10-4 10-4Zm133-24 4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" />
        </g>
      )}
    </g>
  );
}

/** 独立狗形象用于真实房间叠加，避免用猫素材替代狗。 */
export function PetFigure({
  species,
  mood = "idle",
  dogAppearance = readDogAppearance(),
}: Pick<SceneProps, "species" | "mood"> & { dogAppearance?: DogAppearanceId }) {
  const { t } = useTC();
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const catSkin = useCatAppearance();
  const catSource = `${import.meta.env.BASE_URL}assets/cats/${catSkin}/portrait.webp`;
  if (species === "cat" && !failedImages[catSource]) return <img className="journey-cat-figure" src={catSource}
    alt={t(CAT_NAMES[catSkin])} data-skin={catSkin} width={300} height={300} draggable={false}
    onError={() => setFailedImages(current => ({ ...current, [catSource]: true }))} />;
  const artwork = dogArtwork(dogAppearance, mood);
  const portrait = dogArtwork(dogAppearance, "idle");
  const image = [artwork, portrait].find(candidate => !failedImages[candidate.source]);
  if (species === "dog" && image) {
    const label = { idle: "安静陪伴", checking: "陪你核对记录", pass: "准备记录齐备", alert: "还有事项需要确认" }[mood];
    return <img className="journey-dog-figure" src={image.source} alt={`${t(image.name)} · ${t(label)}`}
      data-appearance={dogAppearance} data-pose={image.pose}
      width={300} height={300} draggable={false}
      onError={() => setFailedImages(current => ({ ...current, [image.source]: true }))} />;
  }
  return (
    <svg
      viewBox="270 190 190 180"
      role="img"
      aria-label={species === "dog" ? "狗狗" : "猫咪"}
    >
      <Pet species={species} mood={mood} />
    </svg>
  );
}

function Bridge() {
  return (
    <g stroke="#91AAA3" strokeWidth="3" fill="none">
      <path d="M111 137h165M135 137v-44m105 44V93M115 127q20 0 20-31 50 60 105 0 3 27 24 31" />
      <path
        d="M146 110v27m16-16v16m17-8v8m18-7v7m18-13v13m14-25v25"
        strokeWidth="1.5"
      />
    </g>
  );
}

function Plant({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g
      transform={`translate(${x} ${y}) scale(${scale})`}
      stroke="#49372C"
      strokeWidth="3"
      strokeLinejoin="round"
    >
      <path d="M-23 0h46l-7 37h-32Z" fill="#CF8566" />
      <path d="M0 1v-56" fill="none" />
      <path
        d="M0-24c-28 2-34-20-26-25 22-2 28 14 26 25Zm0-13c26 2 35-18 27-25-21-3-29 13-27 25Zm0-18c-19-12-17-31-7-33 16 9 15 27 7 33Z"
        fill="#8FAE77"
      />
    </g>
  );
}

function Room() {
  return (
    <>
      <rect width="700" height="430" rx="28" fill="#FAEDCE" />
      <g fill="#EAD8B6" opacity=".55">
        {[80, 190, 320, 465, 585, 650].map((x, i) => (
          <path
            key={x}
            d={`m${x} ${30 + (i % 2) * 90} 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z`}
          />
        ))}
      </g>
      <path d="M0 284h700v118q0 28-28 28H28q-28 0-28-28Z" fill="#EAD1A6" />
      <path d="M0 284h700" stroke="#C8A978" strokeWidth="6" />
      <g stroke="#D3B68A" strokeWidth="2" opacity=".65">
        <path d="M0 326h700M0 376h700M86 284 17 430m185-146-28 146m180-146 11 146m135-146 55 146m91-146 86 146" />
      </g>
      <rect
        x="81"
        y="50"
        width="218"
        height="174"
        rx="12"
        fill="#FDF7E7"
        stroke="#71543B"
        strokeWidth="5"
      />
      <rect x="96" y="65" width="188" height="141" rx="4" fill="#DCE9DF" />
      <circle cx="245" cy="88" r="17" fill="#F4CF78" />
      <path d="M96 151q43-23 83-3t105-4v62H96Z" fill="#C7D7BB" />
      <Bridge />
      <path d="M96 178q55-12 106 1t82-1v28H96Z" fill="#B5D3CB" />
      <path d="M189 61v146M94 211h193" stroke="#8E6A46" strokeWidth="6" />
      <path
        d="M62 47h258"
        stroke="#735039"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M67 49h62q2 68-40 97l-21 76-15-6 14-89Z"
        fill="#EAB48B"
        stroke="#8D6547"
        strokeWidth="3"
      />
      <path
        d="M251 49h61l15 167-15 6-19-76q-44-27-42-97Z"
        fill="#EAB48B"
        stroke="#8D6547"
        strokeWidth="3"
      />
      <path
        d="M68 145h29m205 0h17M83 61l-7 64m198-64 21 64"
        stroke="#C88F6B"
        strokeWidth="4"
      />
      <rect
        x="445"
        y="60"
        width="70"
        height="77"
        rx="6"
        fill="#FDF8E9"
        stroke="#9B7655"
        strokeWidth="4"
      />
      <path d="m457 111 17-22 15 15 14-11v32h-46Z" fill="#AFC39E" />
      <circle cx="492" cy="80" r="7" fill="#F0CC7A" />
      <rect
        x="535"
        y="87"
        width="50"
        height="51"
        rx="5"
        fill="#FDF8E9"
        stroke="#9B7655"
        strokeWidth="4"
      />
      <path
        d="m548 119 10-17 14 17"
        fill="#E2B78E"
        stroke="#9B7655"
        strokeWidth="2"
      />
      <path
        d="M428 148h172"
        stroke="#8B6548"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M0 267h132l-8-88H7Z"
        fill="#E9BB8B"
        stroke="#8D6547"
        strokeWidth="4"
      />
      <path
        d="M12 267v23m104-23v23M11 215h112"
        stroke="#8D6547"
        strokeWidth="4"
      />
      <path
        d="M24 233h25m21 0h27"
        stroke="#9D7650"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <Plant x={54} y={179} scale={0.64} />
      <ellipse
        cx="356"
        cy="354"
        rx="171"
        ry="43"
        fill="#F8E5B7"
        stroke="#BDA276"
        strokeWidth="4"
      />
      <ellipse
        cx="356"
        cy="354"
        rx="145"
        ry="30"
        fill="none"
        stroke="#E1C58D"
        strokeWidth="3"
        strokeDasharray="3 8"
      />
      <g stroke="#674A36" strokeWidth="4">
        <path d="M537 286v-38h42v38" fill="none" />
        <rect x="511" y="277" width="92" height="81" rx="13" fill="#D98B53" />
        <path d="M533 278v80m47-80v80" stroke="#AC683B" />
        <rect
          x="549"
          y="301"
          width="20"
          height="14"
          rx="3"
          fill="#F5DC9F"
          strokeWidth="2"
        />
        <path d="M525 358v9m64-9v9" strokeLinecap="round" />
      </g>
      <Plant x={650} y={276} scale={1.03} />
      <path
        d="m125 311 30-10 35 17-30 11Z"
        fill="#E8804D"
        stroke="#8D6547"
        strokeWidth="3"
      />
      <path
        d="m125 311 1 10 34 13 30-12v-4m-30 11v5"
        fill="#FFF6DC"
        stroke="#8D6547"
        strokeWidth="3"
      />
      <path d="m593 391 9-13 9 13-9 5Z" fill="#D7AF73" />
    </>
  );
}

function Cover() {
  return (
    <>
      <rect width="700" height="430" rx="28" fill="#F9EED5" />
      <circle cx="574" cy="78" r="36" fill="#F0CD76" />
      <g fill="#FFFCF2">
        <path d="M81 95c-7-25 20-40 39-26 5-31 49-32 57 0 28-9 42 26 18 32H81Z" />
        <path d="M437 54c-7-13 7-27 20-19 6-21 33-19 38 2 19-5 30 17 13 21h-71Z" />
      </g>
      <path
        d="M0 297q83-56 164-11 85-54 162-14 82-39 151-2 104-35 223 7v125q0 28-28 28H28q-28 0-28-28Z"
        fill="#C9D5AE"
      />
      <path
        d="M0 339q166-50 318 11 198-45 382-8v60q0 28-28 28H28q-28 0-28-28Z"
        fill="#B2C39B"
      />
      <path d="M278 310h135l50 120H220Z" fill="#E8D5B2" />
      <g stroke="#634633" strokeWidth="5" strokeLinejoin="round">
        <path d="M187 156h322v159H187Z" fill="#F9DCA5" />
        <path
          d="m153 168 194-125 196 125-16 21L347 76 170 188Z"
          fill="#CC805A"
        />
        <path d="M473 117V58h-32v39" fill="#C28A6B" />
        <path d="M318 315V211a31 31 0 0 1 62 0v104" fill="#B07B53" />
        <circle cx="365" cy="258" r="4" fill="#F5D076" strokeWidth="2" />
        <rect x="214" y="195" width="65" height="64" rx="5" fill="#C6DDD3" />
        <path d="M246 195v64m-32-32h65" fill="none" strokeWidth="3" />
        <rect x="418" y="195" width="65" height="64" rx="5" fill="#C6DDD3" />
        <path d="M450 195v64m-32-32h65" fill="none" strokeWidth="3" />
        <path d="M206 268h80m125 0h80M303 316h92" strokeLinecap="round" />
        <ellipse cx="348" cy="124" rx="25" ry="19" fill="#F8E7BF" />
        <path d="M340 128q8-11 16 0" strokeWidth="3" fill="none" />
      </g>
      <Plant x={177} y={302} scale={0.63} />
      <Plant x={515} y={301} scale={0.78} />
      <path
        d="m98 345 17-22 18 22m450-10 15-23 18 23"
        fill="none"
        stroke="#7F9B69"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <g transform="translate(175 145) scale(.52)">
        <Bridge />
      </g>
    </>
  );
}

/** Original, code-native artwork; no third-party bitmap or font assets. */
export function SceneArt({
  species,
  mood = "idle",
  variant = "room",
}: SceneProps) {
  const clipId = `journey-scene-${useId().replace(/:/g, "")}`;
  return (
    <svg
      viewBox="0 0 700 430"
      width="100%"
      role="img"
      aria-label={
        variant === "cover"
          ? "阳光下的宠物小屋与门前的毛孩子"
          : `${species === "cat" ? "猫咪" : "狗狗"}在温暖的小屋里准备旅行`
      }
      style={{ display: "block", width: "100%", height: "auto" }}
    >
      <defs>
        <clipPath id={clipId}>
          <rect width="700" height="430" rx="28" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {variant === "cover" ? <Cover /> : <Room />}
        {variant === "cover" ? (
          <g transform="translate(116 183) scale(.58)">
            <Pet species={species} mood={mood} />
          </g>
        ) : (
          <Pet species={species} mood={mood} />
        )}
      </g>
    </svg>
  );
}
