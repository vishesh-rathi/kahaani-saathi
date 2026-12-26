"use client";

import type { ReactNode } from "react";

const ICONS = {
  play: <path d="M8 5v14l11-7z" />,
  yes: <path d="M9.2 18.6 3 12.4l2.3-2.3 3.9 3.9L18.7 4.5 21 6.8z" />,
  again: <path d="M12 5V1L6 6.5 12 12V8a5 5 0 1 1-5 5H4a8 8 0 1 0 8-8z" />,
  mic: <path d="M12 15a4 4 0 0 0 4-4V6a4 4 0 0 0-8 0v5a4 4 0 0 0 4 4zm7-4h-2a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V22h2v-4.1A7 7 0 0 0 19 11z" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  next: <path d="m12 4-1.8 1.8 5 5H4v2.5h11.2l-5 5L12 20l8-8z" />,
  ear: <path d="M17 20a4 4 0 0 1-3.8-2.7c-.5-1.5-1.1-2-2.2-2.9-1.6-1.2-3-2.700-3-5.400a6.500 6.500 0 1 1 13 0h-2.400a4.100 4.100 0 1 0-8.200 0c0 1.800.8 2.600 2.100 3.600 1.200.9 2.300 1.800 3 3.900.3.700.8 1.100 1.500 1.100 1 0 1.700-.8 1.700-1.700H21A4 4 0 0 1 17 20zM7.600 2.600 5.900 1a11.400 11.400 0 0 0 0 16l1.700-1.700a9 9 0 0 1 0-12.700zM11.500 9a3 3 0 1 0 6 0 3 3 0 0 0-6 0z" />,
  speaker: <path d="M3 9v6h4l5 5V4L7 9H3zm13.500 3A4.500 4.500 0 0 0 14 8v8a4.500 4.500 0 0 0 2.500-4zM14 3.200v2.100a7 7 0 0 1 0 13.400v2.100a9 9 0 0 0 0-17.600z" />,
  home: <path d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3z" />,
  pencil: <path d="M3 17.200V21h3.800L17.800 9.900l-3.800-3.700L3 17.200zM20.700 7a1 1 0 0 0 0-1.400l-2.300-2.300a1 1 0 0 0-1.400 0l-1.800 1.800 3.700 3.700L20.700 7z" />,
  globe: <path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm6.900 6h-3a15.700 15.700 0 0 0-1.300-3.600A8 8 0 0 1 18.900 8zM12 4c.8 1.200 1.500 2.500 1.900 4h-3.800c.4-1.500 1.100-2.800 1.900-4zM4.300 14a8 8 0 0 1 0-4h3.300a16.500 16.500 0 0 0 0 4H4.300zm.8 2h3c.3 1.300.7 2.500 1.300 3.600A8 8 0 0 1 5.100 16zm3-8h-3a8 8 0 0 1 4.300-3.600A15.700 15.700 0 0 0 8.100 8zM12 20c-.8-1.200-1.500-2.500-1.900-4h3.800c-.4 1.500-1.100 2.800-1.900 4zm2.300-6H9.700a14.700 14.700 0 0 1 0-4h4.600a14.600 14.600 0 0 1 0 4zm.3 5.600c.6-1.100 1-2.300 1.300-3.600h3a8 8 0 0 1-4.300 3.600zm1.800-5.600a16.500 16.500 0 0 0 0-4h3.300a8 8 0 0 1 0 4h-3.300z" />,
  camera: <path d="M9 3 7.200 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-3.200L15 3H9zm3 15a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-2a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" />,
  book: <path d="M12 6.200C10 4.700 7 4 3 4v14c4 0 7 .7 9 2.200 2-1.500 5-2.200 9-2.200V4c-4 0-7 .7-9 2.200zM11 17c-1.700-.7-3.700-1-6-1.100V6.100c2.500.2 4.500.700 6 1.600V17zm8-1.100c-2.300.1-4.300.4-6 1.100V7.700c1.500-.9 3.500-1.400 6-1.600v9.800z" />,
  books: <path d="M3 4h4v16H3V4zm6 0h4v16H9V4zm5.600 1.100 3.900-1 4.100 15.400-3.900 1-4.100-15.400z" />,
  shield: <path d="M12 2 4 5v6c0 5 3.400 9.600 8 11 4.600-1.400 8-6 8-11V5l-8-3zm-1.300 14.500-3.900-3.900 1.600-1.600 2.300 2.300 4.900-4.900 1.600 1.600-6.500 6.500z" />,
  open: <path d="M10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8l-2-2zm3 9v4h-2v-4H8l4-4 4 4h-3z" />,
  phone: <path d="M16 1H8a2.500 2.500 0 0 0-2.500 2.500v17A2.500 2.500 0 0 0 8 23h8a2.500 2.500 0 0 0 2.500-2.500v-17A2.500 2.500 0 0 0 16 1zm-3 15h-2v-3H8v-2h3V8h2v3h3v2h-3v3z" />,
  star: <path d="M12 17.300 18.200 21l-1.600-7L22 9.200l-7.200-.6L12 2 9.200 8.600 2 9.200 7.500 14l-1.700 7z" />,
  bin: <path d="M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12zM19 4h-3.500l-1-1h-5l-1 1H5v2h14V4z" />,
};

export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {ICONS[name]}
    </svg>
  );
}

export function RoundButton(props: {
  icon: IconName;
  label: string;
  tone?: "green" | "yellow" | "red" | "blue" | "plain";
  size?: "small" | "big";
  hideLabel?: boolean;
  disabled?: boolean;
  className?: string;
  onClick: () => void;
}) {
  const { icon, label, tone = "plain", size = "", hideLabel, disabled, className = "", onClick } = props;
  return (
    <button className={`round ${tone} ${size} ${className}`} onClick={onClick} disabled={disabled} aria-label={label}>
      <span className="disc">
        <Icon name={icon} />
      </span>
      {!hideLabel && <span className="label">{label}</span>}
    </button>
  );
}

export function Screen({ top, children, foot }: { top?: ReactNode; children: ReactNode; foot?: ReactNode }) {
  return (
    <main className="screen">
      <header>{top}</header>
      <section>{children}</section>
      <footer>{foot}</footer>
    </main>
  );
}

export function Dots({ count, at }: { count: number; at: number }) {
  return (
    <div className="dots" role="img" aria-label={`${at + 1} / ${count}`}>
      {Array.from({ length: count }, (_, i) => (
        <i key={i} className={i < at ? "done" : i === at ? "now" : ""} />
      ))}
    </div>
  );
}

export type ElephantMood = "awake" | "asleep" | "confused" | "happy";

/** Jumbo, the elephant who forgets. */
export function Jumbo({ mood, size = 220 }: { mood: ElephantMood; size?: number }) {
  const shut = mood === "asleep" || mood === "happy";
  return (
    <svg className={`elephant ${mood}`} viewBox="0 0 220 210" width={size} height={(size * 210) / 220} role="img" aria-label="Jumbo">
      <ellipse cx="110" cy="200" rx="72" ry="7" fill="#3b2a1a" opacity=".12" />
      <g className="body">
        <rect x="66" y="160" width="26" height="38" rx="12" fill="#7187a8" />
        <rect x="128" y="160" width="26" height="38" rx="12" fill="#7187a8" />
        <ellipse cx="110" cy="150" rx="56" ry="40" fill="#8ea3c2" />
        <path d="M76 140c14 22 54 22 68 0l4 20c-18 20-58 20-76 0z" fill="#c8502b" />
        <path d="M80 158c16 12 44 12 60 0" fill="none" stroke="#f2c04c" strokeWidth="4" strokeDasharray="2 8" strokeLinecap="round" />
      </g>
      <g className="head">
        <path className="ear-l" d="M66 52C26 34 4 62 14 96c8 28 40 30 58 8z" fill="#7187a8" />
        <path className="ear-r" d="M154 52c40-18 62 10 52 44-8 28-40 30-58 8z" fill="#7187a8" />
        <path d="M58 62c-22-8-34 8-28 28 5 16 22 16 32 4z" fill="#f0b7a8" />
        <path d="M162 62c22-8 34 8 28 28-5 16-22 16-32 4z" fill="#f0b7a8" />
        <ellipse cx="110" cy="78" rx="52" ry="48" fill="#8ea3c2" />
        <path d="M98 32c4-14 10-18 12-22 2 8 6 8 14 6-6 6-8 10-10 16z" fill="#5d7192" />
        {shut ? (
          <g fill="none" stroke="#2c2018" strokeWidth="5" strokeLinecap="round">
            <path d={mood === "happy" ? "M78 78q9-12 18 0" : "M78 74q9 10 18 0"} />
            <path d={mood === "happy" ? "M124 78q9-12 18 0" : "M124 74q9 10 18 0"} />
          </g>
        ) : (
          <g fill="#2c2018">
            <circle cx="87" cy={mood === "confused" ? 70 : 75} r="7" />
            <circle cx="133" cy={mood === "confused" ? 70 : 75} r="7" />
            <circle cx="89" cy={mood === "confused" ? 67 : 72} r="2.400" fill="#fff" />
            <circle cx="135" cy={mood === "confused" ? 67 : 72} r="2.400" fill="#fff" />
          </g>
        )}
        {mood === "confused" && (
          <g fill="none" stroke="#5d7192" strokeWidth="5" strokeLinecap="round">
            <path d="M76 56l18-6" />
            <path d="M126 54l18 2" />
          </g>
        )}
        <circle cx="74" cy="96" r="8" fill="#f0a08c" opacity=".7" />
        <circle cx="146" cy="96" r="8" fill="#f0a08c" opacity=".7" />
        <path
          className="trunk"
          d={mood === "confused" ? "M110 92c0 26-4 46 14 50 16 4 24-10 18-22" : mood === "asleep" ? "M110 92c0 30-2 56-8 74" : "M110 92c0 28 2 44-14 50-14 5-24-6-20-18"}
          fill="none"
          stroke="#7f95b6"
          strokeWidth="22"
          strokeLinecap="round"
        />
      </g>
      {mood === "asleep" && (
        <g className="zzz" fill="#5d7192" fontFamily="system-ui" fontWeight="800">
          <text x="166" y="40" fontSize="26">z</text>
          <text x="186" y="22" fontSize="18">z</text>
        </g>
      )}
      {mood === "confused" && <text x="170" y="38" fontSize="44" fontWeight="800" fill="#c8502b" fontFamily="system-ui">?</text>}
    </svg>
  );
}

export type StarterName = "Trouble" | "Friend" | "Journey" | "Festival";

const PICTURES: Record<StarterName, ReactNode> = {
  // A child up a mango tree.
  Trouble: (
    <>
      <path d="M54 112V64h12v48z" fill="#8a5a34" />
      <circle cx="60" cy="44" r="32" fill="#4f8f56" />
      <circle cx="36" cy="58" r="16" fill="#5da265" />
      <circle cx="84" cy="58" r="16" fill="#5da265" />
      <g fill="#f2a93b">
        <ellipse cx="38" cy="62" rx="5" ry="7" />
        <ellipse cx="80" cy="36" rx="5" ry="7" />
        <ellipse cx="88" cy="62" rx="5" ry="7" />
      </g>
      <circle cx="58" cy="40" r="10" fill="#c98a5e" />
      <path d="M48 38a10 10 0 0 1 20 0z" fill="#2c2018" />
      <path d="M48 62c0-14 20-14 20 0z" fill="#c8502b" />
    </>
  ),
  // Two children side by side.
  Friend: (
    <>
      <path d="M20 112c0-46 36-46 36 0z" fill="#c8502b" />
      <path d="M64 112c0-46 36-46 36 0z" fill="#3f73a6" />
      <path d="M50 88h20" stroke="#c98a5e" strokeWidth="8" strokeLinecap="round" />
      <circle cx="38" cy="54" r="18" fill="#c98a5e" />
      <circle cx="82" cy="54" r="18" fill="#a86c44" />
      <path d="M20 52a18 18 0 0 1 36 0c-10-8-26-8-36 0z" fill="#2c2018" />
      <path d="M64 52a18 18 0 0 1 36 0c-10-8-26-8-36 0z" fill="#2c2018" />
      <path d="M31 60q7 7 14 0M75 60q7 7 14 0" fill="none" stroke="#2c2018" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  // A steam train.
  Journey: (
    <>
      <path d="M8 104h104" stroke="#8a5a34" strokeWidth="6" strokeLinecap="round" />
      <rect x="16" y="44" width="34" height="44" rx="4" fill="#c8502b" />
      <rect x="24" y="52" width="18" height="14" rx="2" fill="#fbe7b8" />
      <rect x="48" y="58" width="48" height="30" rx="8" fill="#3f73a6" />
      <rect x="76" y="40" width="12" height="20" fill="#2c2018" />
      <circle cx="90" cy="28" r="8" fill="#cbbfa8" />
      <circle cx="104" cy="18" r="6" fill="#dcd2be" />
      <g fill="#2c2018">
        <circle cx="32" cy="94" r="10" />
        <circle cx="62" cy="94" r="10" />
        <circle cx="86" cy="94" r="10" />
      </g>
    </>
  ),
  // A lit clay lamp.
  Festival: (
    <>
      <circle cx="60" cy="46" r="34" fill="#f7d479" opacity=".6" />
      <path d="M60 14c18 22 16 44 0 50-16-6-18-28 0-50z" fill="#f2a93b" />
      <path d="M60 34c8 12 7 24 0 28-7-4-8-16 0-28z" fill="#fff0c2" />
      <path d="M14 66h92c-4 28-22 40-46 40S18 94 14 66z" fill="#b5542f" />
      <path d="M26 78h68" stroke="#f2c04c" strokeWidth="5" strokeDasharray="1 11" strokeLinecap="round" />
    </>
  ),
};

export function Picture({ name }: { name: StarterName }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true">
      {PICTURES[name]}
    </svg>
  );
}
