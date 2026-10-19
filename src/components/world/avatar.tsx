import type { ReactNode } from "react";

/*
 * Founders avatar — a layered SVG character (no images, no external service).
 * Every category has 10 visibly different options; layers are drawn in a fixed order
 * (backpack → legs → shoes → top/arms → head → face → eyes → hair → hat → accessory)
 * so any combination lines up. Pure function of the config: cheap to render anywhere.
 */

export type AvatarConfig = {
  skin: number;
  face: number;
  hair: number;
  hairColor: number;
  eyes: number;
  top: number;
  bottom: number;
  outfitColor: number;
  hat: number; // -1 = none
  shoes: number;
  backpack: number; // -1 = none
  accessory: number; // -1 = none
};

export const DEFAULT_AVATAR: AvatarConfig = { skin: 3, face: 0, hair: 2, hairColor: 1, eyes: 1, top: 1, bottom: 0, outfitColor: 0, hat: -1, shoes: 0, backpack: 0, accessory: -1 };

export const SKIN = ["#FBE3D3", "#F6D2B8", "#EDC19F", "#E2AE86", "#D49A6E", "#C18456", "#A86E45", "#8C5734", "#6F4326", "#4E2E1A"];
export const HAIR_COLORS = ["#1C1A1A", "#3B2418", "#6B3E22", "#9A5B2E", "#C9872F", "#E8C27A", "#B8B2A6", "#C2362B", "#3E5BA8", "#D877A8"];
export const OUTFIT_COLORS = ["#ED1515", "#2457C5", "#12805C", "#F2B33D", "#7C4DDB", "#1F2023", "#F57C3A", "#1FA6A6", "#E05297", "#F4F1EA"];

export const CATEGORY_NAMES: Record<keyof AvatarConfig, string> = {
  skin: "Skin tone",
  face: "Face",
  hair: "Hairstyle",
  hairColor: "Hair colour",
  eyes: "Eyes",
  top: "Top",
  bottom: "Bottoms",
  outfitColor: "Outfit colour",
  hat: "Headwear",
  shoes: "Footwear",
  backpack: "Backpack",
  accessory: "Accessory",
};

export const OPTION_NAMES: Partial<Record<keyof AvatarConfig, string[]>> = {
  face: ["Smile", "Big grin", "Calm", "Freckles", "Rosy cheeks", "Excited", "Smirk", "Beauty mark", "Playful", "Bold brows"],
  hair: ["Crop", "Buzz", "Side part", "Curls", "Long", "Bob", "Ponytail", "Bun", "Braids", "Spikes"],
  eyes: ["Dots", "Brown", "Blue", "Green", "Hazel", "Grey", "Happy", "Sleepy", "Sparkle", "Wink"],
  top: ["T-shirt", "Hoodie", "Open jacket", "Stripes", "Polo", "Varsity", "Denim jacket", "Tank top", "Shirt", "Turtleneck"],
  bottom: ["Jeans", "Shorts", "Skirt", "Cargo", "Joggers", "Tartan skirt", "Overalls", "Leggings", "Chinos", "Long skirt"],
  hat: ["Cap", "Backwards cap", "Beanie", "Pom beanie", "Bucket hat", "Beret", "Sun hat", "Headscarf", "Headband", "Grad cap"],
  shoes: ["Sneakers", "High-tops", "Boots", "Sandals", "Loafers", "Rain boots", "Runners", "Checkered", "Hiking", "Flats"],
  backpack: ["Classic", "Navy", "Mini", "Hiking", "Sling", "Roll-top", "Patches", "Explorer", "Pink pin", "Leather"],
  accessory: ["Round glasses", "Square glasses", "Sunglasses", "Headphones", "Scarf", "Earrings", "Necklace", "Watch", "Bow tie", "Book"],
};

export const PRESETS: { name: string; config: AvatarConfig }[] = [
  { name: "Explorer", config: { skin: 4, face: 1, hair: 6, hairColor: 2, eyes: 1, top: 1, bottom: 3, outfitColor: 2, hat: 0, shoes: 8, backpack: 3, accessory: -1 } },
  { name: "Scholar", config: { skin: 1, face: 2, hair: 5, hairColor: 0, eyes: 2, top: 9, bottom: 8, outfitColor: 5, hat: -1, shoes: 4, backpack: 9, accessory: 0 } },
  { name: "Sporty", config: { skin: 6, face: 5, hair: 9, hairColor: 0, eyes: 6, top: 5, bottom: 4, outfitColor: 0, hat: 1, shoes: 6, backpack: 2, accessory: 7 } },
  { name: "Artist", config: { skin: 2, face: 3, hair: 3, hairColor: 7, eyes: 3, top: 3, bottom: 7, outfitColor: 4, hat: 5, shoes: 9, backpack: 6, accessory: 5 } },
  { name: "Calm", config: { skin: 8, face: 0, hair: 4, hairColor: 1, eyes: 4, top: 0, bottom: 9, outfitColor: 7, hat: 7, shoes: 3, backpack: 8, accessory: 6 } },
  { name: "Graduate", config: { skin: 5, face: 9, hair: 7, hairColor: 5, eyes: 8, top: 8, bottom: 2, outfitColor: 1, hat: 9, shoes: 1, backpack: 0, accessory: 8 } },
];

const KEYS = Object.keys(DEFAULT_AVATAR) as (keyof AvatarConfig)[];
const NONE_OK = new Set<keyof AvatarConfig>(["hat", "backpack", "accessory"]);

/** Safe defaults for missing / outdated stored values. */
export function normalizeAvatar(v: unknown): AvatarConfig {
  const out = { ...DEFAULT_AVATAR };
  if (!v || typeof v !== "object") return out;
  for (const k of KEYS) {
    const n = Number((v as Record<string, unknown>)[k]);
    if (Number.isInteger(n) && n >= (NONE_OK.has(k) ? -1 : 0) && n <= 9) out[k] = n;
  }
  return out;
}

export function randomAvatar(): AvatarConfig {
  const r = (none = false) => Math.floor(Math.random() * (none ? 11 : 10)) - (none ? 1 : 0);
  return { skin: r(), face: r(), hair: r(), hairColor: r(), eyes: r(), top: r(), bottom: r(), outfitColor: r(), hat: Math.random() < 0.5 ? -1 : r(), shoes: r(), backpack: r(true), accessory: r(true) };
}

/* ───────────────────────── drawing ───────────────────────── */

const INK = "#1F2023";
const shade = (hex: string, amt: number) => {
  const n = parseInt(hex.slice(1), 16);
  const c = (x: number) => Math.max(0, Math.min(255, Math.round(x + amt * 255)));
  return `#${((c(n >> 16) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, "0")}`;
};

function Hair({ i, c }: { i: number; c: string }): { back?: ReactNode; front: ReactNode } {
  const d = shade(c, -0.12);
  switch (i) {
    case 0: // crop
      return { front: <path d="M30 52 Q28 20 60 19 Q92 20 90 52 Q85 33 60 32 Q37 33 30 52Z" fill={c} /> };
    case 1: // buzz
      return { front: <path d="M31 47 Q32 22 60 21 Q88 22 89 47 Q79 35 60 35 Q41 35 31 47Z" fill={c} opacity={0.8} /> };
    case 2: // side part
      return { front: <path d="M29 56 Q25 17 63 17 Q95 19 91 54 Q88 35 70 30 Q55 41 35 40 Q31 46 29 56Z" fill={c} /> };
    case 3: // curls
      return {
        back: <path d="M24 60 Q16 40 28 26 Q34 10 52 12 Q62 4 74 12 Q92 12 94 30 Q104 44 96 62 Q92 72 86 70 L34 70 Q26 72 24 60Z" fill={c} />,
        front: (
          <g fill={c}>
            {[36, 46, 56, 66, 76, 84].map((x, k) => (
              <circle key={x} cx={x} cy={k % 2 ? 30 : 27} r={7.5} />
            ))}
            <circle cx={32} cy={38} r={6} />
            <circle cx={88} cy={38} r={6} />
          </g>
        ),
      };
    case 4: // long
      return {
        back: <path d="M28 46 Q26 18 60 17 Q94 18 92 46 L95 112 Q78 118 60 116 Q42 118 25 112Z" fill={d} />,
        front: <path d="M29 58 Q27 19 60 18 Q93 19 91 58 Q86 36 72 31 Q66 42 50 40 Q36 40 33 46 Q30 51 29 58Z" fill={c} />,
      };
    case 5: // bob
      return {
        back: <path d="M27 50 Q25 18 60 17 Q95 18 93 50 L94 80 Q88 86 80 84 L40 84 Q32 86 26 80Z" fill={d} />,
        front: <path d="M29 56 Q27 18 60 18 Q93 18 91 56 Q90 40 82 37 L38 37 Q30 40 29 56Z" fill={c} />,
      };
    case 6: // ponytail
      return {
        back: <path d="M86 40 Q108 44 104 74 Q100 92 92 96 Q96 74 88 58Z" fill={d} />,
        front: <path d="M30 54 Q28 19 60 19 Q92 19 90 52 Q84 33 60 32 Q37 33 30 54Z" fill={c} />,
      };
    case 7: // bun
      return {
        back: <circle cx={60} cy={15} r={11} fill={d} />,
        front: <path d="M30 52 Q29 21 60 21 Q91 21 90 52 Q83 31 60 30 Q37 31 30 52Z" fill={c} />,
      };
    case 8: // braids
      return {
        back: (
          <g fill={d}>
            {[62, 74, 86, 98].map((y) => (
              <g key={y}>
                <ellipse cx={30} cy={y} rx={6} ry={7} />
                <ellipse cx={90} cy={y} rx={6} ry={7} />
              </g>
            ))}
          </g>
        ),
        front: (
          <g>
            <path d="M29 56 Q27 19 60 19 Q93 19 91 56 Q86 34 60 31 Q34 34 29 56Z" fill={c} />
            <path d="M60 20 L60 32" stroke={d} strokeWidth={1.6} />
          </g>
        ),
      };
    default: // spikes
      return { front: <path d="M30 52 L28 34 L38 38 L38 20 L48 30 L54 12 L62 28 L70 12 L74 30 L84 20 L84 36 L94 34 L90 52 Q84 36 60 35 Q36 36 30 52Z" fill={c} /> };
  }
}

function Eyes({ i }: { i: number }) {
  const L = 48;
  const R = 72;
  const y = 55;
  const iris = ["#1F2023", "#6B3E22", "#2E6FD8", "#2E8B57", "#9A7B3A", "#7C8590"];
  if (i <= 5)
    return (
      <g>
        {[L, R].map((x) => (
          <g key={x}>
            {i === 0 ? (
              <circle cx={x} cy={y} r={3.4} fill={INK} />
            ) : (
              <>
                <ellipse cx={x} cy={y} rx={5} ry={5.6} fill="#fff" />
                <circle cx={x} cy={y + 0.6} r={3.6} fill={iris[i]} />
                <circle cx={x} cy={y + 0.6} r={1.7} fill={INK} />
                <circle cx={x + 1.4} cy={y - 1} r={1.1} fill="#fff" />
              </>
            )}
          </g>
        ))}
      </g>
    );
  if (i === 6)
    return (
      <g fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round">
        <path d={`M${L - 5} ${y + 1} Q${L} ${y - 5} ${L + 5} ${y + 1}`} />
        <path d={`M${R - 5} ${y + 1} Q${R} ${y - 5} ${R + 5} ${y + 1}`} />
      </g>
    );
  if (i === 7)
    return (
      <g>
        {[L, R].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={y + 1} rx={4.6} ry={3.2} fill="#fff" />
            <circle cx={x} cy={y + 2} r={2.4} fill={INK} />
            <path d={`M${x - 5} ${y} L${x + 5} ${y}`} stroke={INK} strokeWidth={2} strokeLinecap="round" />
          </g>
        ))}
      </g>
    );
  if (i === 8)
    return (
      <g>
        {[L, R].map((x) => (
          <g key={x}>
            <ellipse cx={x} cy={y} rx={5.6} ry={6.4} fill={INK} />
            <circle cx={x + 1.8} cy={y - 2} r={2} fill="#fff" />
            <circle cx={x - 1.6} cy={y + 2.4} r={1} fill="#fff" />
          </g>
        ))}
      </g>
    );
  return (
    <g>
      <circle cx={L} cy={y} r={3.4} fill={INK} />
      <path d={`M${R - 5} ${y} Q${R} ${y + 4} ${R + 5} ${y}`} fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />
    </g>
  );
}

function Face({ i, skin }: { i: number; skin: string }) {
  const cheek = <g fill="#F28B82" opacity={0.45}><ellipse cx={40} cy={64} rx={5} ry={3} /><ellipse cx={80} cy={64} rx={5} ry={3} /></g>;
  const brows = (thick = false) => (
    <g stroke={shade(skin, -0.45)} strokeWidth={thick ? 3.2 : 1.8} strokeLinecap="round">
      <path d="M42 45 L53 44" />
      <path d="M67 44 L78 45" />
    </g>
  );
  const smile = <path d="M52 68 Q60 75 68 68" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" />;
  switch (i) {
    case 0:
      return <g>{brows()}{smile}</g>;
    case 1:
      return <g>{brows()}<path d="M50 66 Q60 80 70 66Z" fill={INK} /><path d="M53 67 Q60 70 67 67" fill="#fff" /></g>;
    case 2:
      return <g>{brows()}<path d="M54 70 L66 70" stroke={INK} strokeWidth={2.2} strokeLinecap="round" /></g>;
    case 3:
      return (
        <g>
          {brows()}
          {smile}
          <g fill={shade(skin, -0.25)}>{[[40, 62], [44, 65], [37, 66], [80, 62], [76, 65], [83, 66]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r={1.1} />)}</g>
        </g>
      );
    case 4:
      return <g>{brows()}{cheek}<path d="M51 66 Q60 77 69 66" fill="none" stroke={INK} strokeWidth={2.6} strokeLinecap="round" /></g>;
    case 5:
      return <g>{brows()}{cheek}<ellipse cx={60} cy={70} rx={4.5} ry={5} fill={INK} /></g>;
    case 6:
      return <g>{brows()}<path d="M53 70 Q62 72 68 66" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" /></g>;
    case 7:
      return <g>{brows()}{smile}<circle cx={72} cy={66} r={1.4} fill={INK} /></g>;
    case 8:
      return <g>{brows()}<path d="M51 67 Q60 75 69 67" fill="none" stroke={INK} strokeWidth={2.4} strokeLinecap="round" /><path d="M57 71 Q60 78 63 71Z" fill="#E8555A" /></g>;
    default:
      return <g>{brows(true)}{cheek}{smile}</g>;
  }
}

function Top({ i, c, skin }: { i: number; c: string; skin: string }) {
  const torso = "M38 84 Q60 78 82 84 L86 124 L34 124Z";
  const dark = shade(c, -0.15);
  const sleeve = i === 7 ? skin : i === 5 ? "#F4F1EA" : i === 6 ? "#4F74B8" : c;
  const arms = (
    <g strokeLinecap="round">
      <path d="M40 88 L29 112" stroke={sleeve} strokeWidth={11} />
      <path d="M80 88 L91 112" stroke={sleeve} strokeWidth={11} />
      <circle cx={28} cy={116} r={5.5} fill={skin} />
      <circle cx={92} cy={116} r={5.5} fill={skin} />
    </g>
  );
  const body = (fill: string) => <path d={torso} fill={fill} />;
  let detail: ReactNode = null;
  let base = c;
  switch (i) {
    case 1: // hoodie
      detail = (
        <g>
          <path d="M44 82 Q60 96 76 82" fill="none" stroke={dark} strokeWidth={5} />
          <rect x={48} y={104} width={24} height={11} rx={4} fill={dark} />
          <path d="M56 88 L55 98 M64 88 L65 98" stroke="#fff" strokeWidth={1.4} />
        </g>
      );
      break;
    case 2: // open jacket over white tee
      detail = (
        <g>
          <path d="M52 81 L68 81 L66 124 L54 124Z" fill="#F7F5F0" />
          <path d="M52 81 L58 96 M68 81 L62 96" stroke={dark} strokeWidth={2} />
        </g>
      );
      break;
    case 3: // stripes
      detail = <g stroke="#F7F5F0" strokeWidth={3.4}>{[92, 101, 110, 119].map((y) => <path key={y} d={`M35 ${y} L85 ${y}`} />)}</g>;
      break;
    case 4: // polo
      detail = (
        <g>
          <path d="M50 81 L60 90 L70 81 L66 79 L60 84 L54 79Z" fill="#F7F5F0" />
          <circle cx={60} cy={95} r={1.3} fill={dark} />
          <circle cx={60} cy={101} r={1.3} fill={dark} />
        </g>
      );
      break;
    case 5: // varsity
      detail = (
        <g>
          <path d="M51 81 L60 92 L69 81" fill="none" stroke="#F7F5F0" strokeWidth={3} />
          <text x={60} y={113} textAnchor="middle" fontSize={14} fontWeight={800} fill="#F7F5F0" fontFamily="Arial">F</text>
        </g>
      );
      break;
    case 6: // denim jacket over coloured tee
      base = "#4F74B8";
      detail = (
        <g>
          <path d="M53 81 L67 81 L66 124 L54 124Z" fill={c} />
          <path d="M40 98 L50 98 M70 98 L80 98" stroke="#3A5C99" strokeWidth={2} />
        </g>
      );
      break;
    case 7: // tank
      detail = <path d="M46 82 L44 90 M74 82 L76 90" stroke={skin} strokeWidth={5} />;
      break;
    case 8: // button shirt
      detail = (
        <g>
          <path d="M60 82 L60 124" stroke={dark} strokeWidth={1.4} />
          {[90, 99, 108, 117].map((y) => <circle key={y} cx={60} cy={y} r={1.3} fill="#fff" />)}
          <path d="M50 81 L60 88 L70 81" fill="none" stroke={dark} strokeWidth={2} />
        </g>
      );
      break;
    case 9: // turtleneck
      detail = <rect x={49} y={76} width={22} height={9} rx={3} fill={dark} />;
      break;
    default: // t-shirt
      detail = <path d="M52 81 Q60 88 68 81" fill="none" stroke={dark} strokeWidth={2} />;
  }
  return (
    <g>
      {arms}
      {body(base)}
      {detail}
    </g>
  );
}

function Bottom({ i, skin }: { i: number; skin: string }) {
  const legs = (fill: string, to = 150) => (
    <g fill={fill}>
      <rect x={43} y={122} width={15} height={to - 122} rx={4} />
      <rect x={62} y={122} width={15} height={to - 122} rx={4} />
    </g>
  );
  const skinLegs = legs(skin);
  switch (i) {
    case 1:
      return <g>{skinLegs}<path d="M36 120 L84 120 L82 136 L62 136 L60 128 L58 136 L38 136Z" fill="#C8A86B" /></g>;
    case 2:
      return <g>{skinLegs}<path d="M36 120 L84 120 L90 140 L30 140Z" fill="#2B2D33" /></g>;
    case 3:
      return <g>{legs("#6E7A4A")}<rect x={40} y={132} width={8} height={7} rx={1} fill="#5A6440" /><rect x={72} y={132} width={8} height={7} rx={1} fill="#5A6440" /></g>;
    case 4:
      return <g>{legs("#8C8F97")}<rect x={43} y={144} width={15} height={5} fill="#6E7178" /><rect x={62} y={144} width={15} height={5} fill="#6E7178" /></g>;
    case 5:
      return (
        <g>
          {skinLegs}
          <path d="M36 120 L84 120 L89 140 L31 140Z" fill="#B23A3A" />
          <g stroke="#2B2D33" strokeWidth={1.4} opacity={0.7}>
            <path d="M48 120 L46 140 M60 120 L60 140 M72 120 L74 140 M34 130 L86 130" />
          </g>
        </g>
      );
    case 6: // overalls (straps drawn over the top)
      return (
        <g>
          {legs("#3E5F95")}
          <rect x={44} y={98} width={32} height={26} rx={3} fill="#3E5F95" />
          <path d="M46 98 L44 84 M74 98 L76 84" stroke="#3E5F95" strokeWidth={4} />
          <circle cx={47} cy={100} r={1.6} fill="#E8C27A" />
          <circle cx={73} cy={100} r={1.6} fill="#E8C27A" />
        </g>
      );
    case 7:
      return legs("#22242A");
    case 8:
      return <g>{legs("#D9C29A")}<rect x={43} y={145} width={15} height={4} fill="#C7AE84" /><rect x={62} y={145} width={15} height={4} fill="#C7AE84" /></g>;
    case 9:
      return <g>{legs(skin)}<path d="M36 120 L84 120 L92 150 L28 150Z" fill="#7C4DDB" /></g>;
    default:
      return <g>{legs("#3B5B8C")}<path d="M60 122 L60 132" stroke="#2D4770" strokeWidth={1.4} /></g>;
  }
}

function Shoes({ i, skin }: { i: number; skin: string }) {
  const pair = (fill: string, h = 7, extra?: ReactNode) => (
    <g>
      <rect x={41} y={150 - (h - 7)} width={19} height={h} rx={3.5} fill={fill} />
      <rect x={60} y={150 - (h - 7)} width={19} height={h} rx={3.5} fill={fill} />
      {extra}
    </g>
  );
  switch (i) {
    case 1:
      return pair("#D9342B", 11, <g fill="#fff"><rect x={41} y={154} width={19} height={2.5} /><rect x={60} y={154} width={19} height={2.5} /></g>);
    case 2:
      return pair("#2B2D33", 13);
    case 3:
      return (
        <g>
          <rect x={41} y={152} width={19} height={4} rx={2} fill={skin} />
          <rect x={60} y={152} width={19} height={4} rx={2} fill={skin} />
          <g stroke="#8B5A2B" strokeWidth={2.4}><path d="M42 151 L58 151 M61 151 L77 151" /></g>
          <g fill="#8B5A2B"><rect x={41} y={155} width={19} height={2.4} /><rect x={60} y={155} width={19} height={2.4} /></g>
        </g>
      );
    case 4:
      return pair("#7A4A2A", 7, <g fill="#F2B33D"><rect x={47} y={151} width={6} height={1.6} /><rect x={66} y={151} width={6} height={1.6} /></g>);
    case 5:
      return pair("#F2C230", 15);
    case 6:
      return pair("#2BC2A0", 8, <g stroke="#fff" strokeWidth={1.4}><path d="M44 153 L56 153 M63 153 L75 153" /></g>);
    case 7:
      return pair("#E9E6E0", 7, <g fill="#2B2D33">{[43, 49, 55, 62, 68, 74].map((x) => <rect key={x} x={x} y={151} width={3} height={3} />)}</g>);
    case 8:
      return pair("#B88A55", 12, <g stroke="#7A5530" strokeWidth={1.2}><path d="M44 147 L56 147 M63 147 L75 147" /></g>);
    case 9:
      return pair("#F3A5C0", 5);
    default:
      return pair("#FFFFFF", 8, <g fill="#D7D3CC"><rect x={41} y={155} width={19} height={2} /><rect x={60} y={155} width={19} height={2} /></g>);
  }
}

function Backpack({ i, front }: { i: number; front: boolean }) {
  const colors = ["#ED1515", "#1F3A6B", "#F2B33D", "#4F7A3A", "#2B2D33", "#1FA6A6", "#8C6BC8", "#C26A2B", "#F08DB0", "#6B4226"];
  const c = colors[i];
  if (front) {
    if (i === 4) return <path d="M42 84 L80 120" stroke={c} strokeWidth={5} strokeLinecap="round" />;
    return (
      <g stroke={shade(c, -0.18)} strokeWidth={4.5} strokeLinecap="round">
        <path d="M45 84 L44 108" />
        <path d="M75 84 L76 108" />
      </g>
    );
  }
  const w = i === 2 ? 40 : i === 3 || i === 7 ? 54 : 48;
  const h = i === 2 ? 30 : i === 3 ? 52 : 42;
  const x = 60 - w / 2;
  const y = 84;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={i === 9 ? 6 : 10} fill={c} />
      {i === 3 ? <rect x={x - 2} y={y - 8} width={w + 4} height={10} rx={5} fill="#C9A66B" /> : null}
      {i === 5 ? <rect x={x + 6} y={y - 6} width={w - 12} height={8} rx={3} fill={shade(c, -0.15)} /> : null}
      {i === 7 ? <rect x={x - 5} y={y + 18} width={6} height={20} rx={3} fill={shade(c, -0.2)} /> : null}
    </g>
  );
}

function Hat({ i, c }: { i: number; c: string }) {
  const dark = shade(c, -0.18);
  switch (i) {
    case 0:
      return <g><path d="M28 40 Q30 14 60 14 Q90 14 92 40Z" fill={c} /><path d="M28 40 Q50 34 104 42 Q100 47 84 45 L28 45Z" fill={dark} /></g>;
    case 1:
      return <g><path d="M28 40 Q30 14 60 14 Q90 14 92 40Z" fill={c} /><path d="M16 42 Q30 38 40 41 L36 46 Q24 46 16 42Z" fill={dark} /></g>;
    case 2:
      return <g><path d="M28 42 Q28 12 60 12 Q92 12 92 42Z" fill={c} /><rect x={27} y={36} width={66} height={9} rx={4} fill={dark} /></g>;
    case 3:
      return <g><path d="M28 42 Q28 12 60 12 Q92 12 92 42Z" fill={c} /><rect x={27} y={36} width={66} height={9} rx={4} fill="#F4F1EA" /><circle cx={60} cy={9} r={7} fill="#F4F1EA" /></g>;
    case 4:
      return <g><path d="M36 34 Q38 14 60 14 Q82 14 84 34Z" fill={c} /><path d="M22 40 Q60 26 98 40 L92 44 Q60 34 28 44Z" fill={dark} /></g>;
    case 5:
      return <g><ellipse cx={56} cy={26} rx={32} ry={12} fill={c} transform="rotate(-8 56 26)" /><circle cx={56} cy={14} r={2.4} fill={dark} /></g>;
    case 6:
      return <g><ellipse cx={60} cy={36} rx={48} ry={9} fill="#E8C98A" /><path d="M36 34 Q38 12 60 12 Q82 12 84 34Z" fill="#E8C98A" /><rect x={36} y={28} width={48} height={6} fill={c} /></g>;
    case 7: // headscarf: wraps the head and the hair
      return <path d="M26 58 Q22 14 60 12 Q98 14 94 58 L96 96 Q78 90 74 78 Q86 66 84 52 Q78 34 60 33 Q42 34 36 52 Q34 66 46 78 Q42 90 24 96Z" fill={c} />;
    case 8:
      return <path d="M30 40 Q60 22 90 40 L90 46 Q60 29 30 46Z" fill={c} />;
    default:
      return (
        <g>
          <path d="M34 34 Q60 26 86 34 L86 42 Q60 36 34 42Z" fill="#1F2023" />
          <path d="M20 26 L60 12 L100 26 L60 38Z" fill="#2B2D33" />
          <path d="M92 28 L94 46" stroke="#F2B33D" strokeWidth={2} />
          <circle cx={94} cy={47} r={2.6} fill="#F2B33D" />
        </g>
      );
  }
}

function Accessory({ i, c }: { i: number; c: string }) {
  switch (i) {
    case 0:
      return <g fill="none" stroke={INK} strokeWidth={2}><circle cx={48} cy={55} r={8} /><circle cx={72} cy={55} r={8} /><path d="M56 55 L64 55" /></g>;
    case 1:
      return <g fill="none" stroke={INK} strokeWidth={2.4}><rect x={39} y={49} width={18} height={12} rx={2} /><rect x={63} y={49} width={18} height={12} rx={2} /><path d="M57 54 L63 54" /></g>;
    case 2:
      return <g><rect x={38} y={49} width={19} height={11} rx={4} fill={INK} /><rect x={63} y={49} width={19} height={11} rx={4} fill={INK} /><path d="M57 53 L63 53" stroke={INK} strokeWidth={2} /></g>;
    case 3:
      return <g><path d="M27 54 Q26 14 60 14 Q94 14 93 54" fill="none" stroke={INK} strokeWidth={4} /><rect x={22} y={48} width={10} height={16} rx={4} fill={c} /><rect x={88} y={48} width={10} height={16} rx={4} fill={c} /></g>;
    case 4:
      return <g><path d="M42 80 Q60 92 78 80 L80 88 Q60 100 40 88Z" fill={c} /><rect x={66} y={86} width={8} height={20} rx={3} fill={shade(c, -0.15)} /></g>;
    case 5:
      return <g fill="#F2B33D"><circle cx={30} cy={66} r={2.6} /><circle cx={90} cy={66} r={2.6} /></g>;
    case 6:
      return <g><path d="M50 82 Q60 94 70 82" fill="none" stroke="#F2B33D" strokeWidth={1.6} /><circle cx={60} cy={92} r={2.6} fill="#F2B33D" /></g>;
    case 7:
      return <rect x={86} y={106} width={9} height={6} rx={2} fill={INK} />;
    case 8:
      return <g fill={c}><path d="M60 86 L50 81 L50 91Z" /><path d="M60 86 L70 81 L70 91Z" /><circle cx={60} cy={86} r={2.2} /></g>;
    default:
      return <g><rect x={84} y={104} width={18} height={22} rx={2} fill="#ED1515" /><rect x={86} y={106} width={14} height={18} fill="#F7F5F0" /><path d="M93 106 L93 124" stroke="#ED1515" strokeWidth={1.2} /></g>;
  }
}

/** The character. `pose` drives the small CSS animations (see globals.css .av-*). */
export function Avatar({ config, size = 120, pose = "idle", className, flag }: { config: AvatarConfig; size?: number; pose?: "idle" | "walk" | "cheer" | "still"; className?: string; flag?: string }) {
  const c = normalizeAvatar(config);
  const skin = SKIN[c.skin];
  const hairC = HAIR_COLORS[c.hairColor];
  const outfit = OUTFIT_COLORS[c.outfitColor];
  const hair = Hair({ i: c.hair, c: hairC });
  const scarf = c.hat === 7; // the headscarf covers the hair
  return (
    <svg viewBox="0 0 120 165" width={size} height={(size * 165) / 120} className={`av av-${pose} ${className ?? ""}`} aria-hidden="true">
      <defs>
        <radialGradient id="av-head-3d" cx="0.36" cy="0.3" r="0.78">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.42" />
          <stop offset="0.42" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.78" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.24" />
        </radialGradient>
        <linearGradient id="av-side-3d" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.22" />
          <stop offset="0.45" stopColor="#FFFFFF" stopOpacity="0" />
          <stop offset="0.7" stopColor="#000000" stopOpacity="0" />
          <stop offset="1" stopColor="#000000" stopOpacity="0.22" />
        </linearGradient>
        <radialGradient id="av-ground" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.28" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={60} cy={160} rx={34} ry={6} fill="url(#av-ground)" />
      <g className="av-body">
        {c.backpack >= 0 ? <Backpack i={c.backpack} front={false} /> : null}
        <g className="av-legs">
          <Bottom i={c.bottom} skin={skin} />
          <Shoes i={c.shoes} skin={skin} />
          <g fill="url(#av-side-3d)">
            <rect x={43} y={122} width={15} height={30} rx={4} />
            <rect x={62} y={122} width={15} height={30} rx={4} />
          </g>
        </g>
        <g className="av-top">
          <Top i={c.top} c={outfit} skin={skin} />
          <path d="M38 84 Q60 78 82 84 L86 124 L34 124Z" fill="url(#av-side-3d)" />
          {c.bottom === 6 ? <g><rect x={44} y={98} width={32} height={10} fill="#3E5F95" /><path d="M46 98 L44 84 M74 98 L76 84" stroke="#3E5F95" strokeWidth={4} /></g> : null}
          {c.backpack >= 0 ? <Backpack i={c.backpack} front /> : null}
        </g>
        <g className="av-head">
          {!scarf && hair.back}
          <rect x={53} y={72} width={14} height={12} rx={4} fill={skin} />
          <circle cx={60} cy={53} r={30} fill={skin} />
          <ellipse cx={31} cy={57} rx={4} ry={6} fill={skin} />
          <ellipse cx={89} cy={57} rx={4} ry={6} fill={skin} />
          <circle cx={60} cy={53} r={30} fill="url(#av-head-3d)" />
          <Face i={c.face} skin={skin} />
          <Eyes i={c.eyes} />
          {!scarf && hair.front}
          {c.hat >= 0 ? <Hat i={c.hat} c={outfit === "#F4F1EA" ? "#ED1515" : outfit} /> : null}
          {c.accessory >= 0 && c.accessory !== 4 && c.accessory !== 6 && c.accessory !== 7 && c.accessory !== 8 && c.accessory !== 9 ? <Accessory i={c.accessory} c={outfit} /> : null}
        </g>
        {[4, 6, 7, 8, 9].includes(c.accessory) ? <Accessory i={c.accessory} c={c.accessory === 4 ? OUTFIT_COLORS[(c.outfitColor + 3) % 10] : outfit} /> : null}
      </g>
      {flag ? (
        <g className="av-flag">
          <path d="M98 160 L98 88" stroke="#6B4226" strokeWidth={2.4} strokeLinecap="round" />
          <path d="M98 90 L120 90 L114 101 L120 112 L98 112Z" fill="#ED1515" />
          <text x={107} y={105} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#fff" fontFamily="Arial">
            {flag}
          </text>
        </g>
      ) : null}
    </svg>
  );
}
