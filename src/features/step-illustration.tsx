import type { ReactNode } from "react";
import type { StepKey } from "@/domain/assessment";

type Scene = StepKey | "review" | "report" | "checkout" | "about";
type Character = "male" | "female";
type Pose = "stand" | "reach" | "walk" | "stretch" | "hold";

function Person({
  sex,
  pose = "stand",
  x = 100,
  y = 38,
  scale = 1,
}: {
  sex?: Character;
  pose?: Pose;
  x?: number;
  y?: number;
  scale?: number;
}) {
  const arms: Record<Pose, string> = {
    stand: "M-10 29-22 52M10 29l17 19",
    reach: "M-10 28-24 8M10 28 25 9",
    walk: "M-10 29-25 40M10 29 26 17",
    stretch: "M-10 29-27 17M10 29 27 17",
    hold: "M-10 29-22 42-7 47M10 29l22 13-14 5",
  };
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {sex === "female" && <path d="M-8 1q-19 0-17 21l12-8" fill="#465442" />}
      <circle r="11" fill="#C99F83" />
      <path
        d={
          sex === "female"
            ? "M-11 0q-3-17 13-14Q16-14 13 3L4-7-3-3Z"
            : sex === "male"
              ? "M-11-2-9-12 10-13 13 1 5-5-4-3Z"
              : "M-11-1q-2-15 12-13 14 1 12 15L3-6-4-2Z"
        }
        fill="#465442"
      />
      <path d="M-9 17q9-5 18 0l7 33h-32Z" fill="#839775" />
      <path
        d={arms[pose]}
        stroke="#C99F83"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={
          pose === "walk"
            ? "M-7 51-19 74-11 86M7 51 16 72 29 79"
            : pose === "stretch"
              ? "M-7 51-24 74-41 74M7 51l22 23h21"
              : "M-7 51-12 83M7 51l12 32"
        }
        stroke="#56694B"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={
          pose === "walk"
            ? "M-15 88h12M25 82h13"
            : pose === "stretch"
              ? "M-47 77h13M45 77h12"
              : "M-18 87h13M14 87h13"
        }
        stroke="#A7896E"
        strokeWidth="5"
        strokeLinecap="round"
      />
    </g>
  );
}

// Original, inline SVG scenes: no image requests or body-shape promises.
export function StepIllustration({
  scene,
  sex,
  answered = false,
  value,
}: {
  scene: Scene;
  sex?: Character;
  answered?: boolean;
  value?: unknown;
}) {
  const ink = "#839775";
  const paper = "#FFFEF7";
  const number =
    typeof value === "number" && Number.isFinite(value) ? String(value) : "—";
  const label = (x: number, y: number, text: string) => (
    <text x={x} y={y} fill="#56694B" fontSize="12" textAnchor="middle">
      {text}
    </text>
  );
  let detail: ReactNode;
  switch (scene) {
    case "goal":
      detail = (
        <>
          <path
            d="M39 130q15-36 47-31t36-21"
            stroke="#B8C2A3"
            strokeWidth="3"
            strokeDasharray="4 5"
          />
          <path
            d="M148 91V35m0 0 30 8-30 11"
            fill="#D3B47D"
            stroke="#A38F6C"
            strokeWidth="2"
          />
          <Person
            sex={sex}
            pose={answered ? "reach" : "stand"}
            x={104}
            y={48}
            scale={0.86}
          />
          <circle cx="51" cy="65" r="15" fill={paper} stroke="#B7BEA7" />
          <path d="m48 69 3-13 4 13-4-3Z" fill={ink} />
        </>
      );
      break;
    case "sex":
      detail = (
        <>
          <rect
            x="65"
            y="22"
            width="92"
            height="112"
            rx="40"
            fill={paper}
            stroke="#B7BEA7"
          />
          <Person
            sex={sex}
            pose={answered ? "hold" : "stand"}
            x={110}
            y={51}
            scale={0.83}
          />
          <path
            d="m51 58-5 5 5 5m118-10 5 5-5 5"
            stroke="#A4B18F"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      );
      break;
    case "age":
      detail = (
        <>
          <rect
            x="32"
            y="55"
            width="68"
            height="64"
            rx="7"
            fill={paper}
            stroke="#B7BEA7"
          />
          <path
            d="M32 73h68M48 49v12m36-12v12"
            stroke={ink}
            strokeWidth="4"
            strokeLinecap="round"
          />
          {label(66, 101, number === "—" ? "365" : `${number} 岁`)}
          <Person sex={sex} pose="hold" x={139} y={44} scale={0.94} />
          <path d="M114 94h31v11h-31Z" fill="#D3B47D" />
          <path d="M129 85v9" stroke="#A38F6C" strokeWidth="2" />
          <path d="M129 80q6 5 0 5-6 0 0-5" fill="#D3B47D" />
        </>
      );
      break;
    case "height":
      detail = (
        <>
          <rect
            x="44"
            y="26"
            width="28"
            height="108"
            rx="4"
            fill={paper}
            stroke="#A6AF96"
          />
          {[40, 55, 70, 85, 100, 115].map((y, i) => (
            <path
              key={y}
              d={`M44 ${y}h${i % 2 ? 9 : 17}`}
              stroke={ink}
              strokeWidth="2"
            />
          ))}
          <path
            d="M79 38h62"
            stroke="#D3B47D"
            strokeWidth="3"
            strokeDasharray="3 4"
          />
          <Person sex={sex} x={112} y={45} />
          {label(165, 84, number === "—" ? "cm" : `${number} cm`)}
        </>
      );
      break;
    case "weight":
      detail = (
        <>
          <rect x="70" y="122" width="83" height="17" rx="6" fill="#D3B47D" />
          <Person sex={sex} pose={answered ? "hold" : "stand"} x={110} y={36} />
          <rect
            x="27"
            y="61"
            width="47"
            height="38"
            rx="6"
            fill={paper}
            stroke="#B7BEA7"
          />
          <path d="M50 99v24m0-62V48" stroke="#B7BEA7" strokeWidth="2" />
          {label(50, 85, number === "—" ? "kg" : number)}
        </>
      );
      break;
    case "target":
      detail = (
        <>
          <path
            d="M27 134q9-27 38-25t29-28 34-18 46-30"
            stroke="#BBC5AB"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M174 67V25l25 8-25 10"
            fill="#D3B47D"
            stroke="#A38F6C"
            strokeWidth="2"
          />
          <Person sex={sex} pose="walk" x={91} y={53} scale={0.8} />
          <rect
            x="133"
            y="99"
            width="65"
            height="28"
            rx="14"
            fill={paper}
            stroke="#B7BEA7"
          />
          {label(165, 118, number === "—" ? "kg" : `${number} kg`)}
        </>
      );
      break;
    case "exercise":
      detail = (
        <>
          <path
            d="M33 128h149"
            stroke="#C8B292"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <Person
            sex={sex}
            pose={value === "often" ? "reach" : "stretch"}
            x={105}
            y={44}
            scale={0.94}
          />
          <rect x="29" y="89" width="13" height="30" rx="5" fill="#A9B79A" />
          <path d="M33 86h5" stroke={ink} strokeWidth="4" />
          <circle cx="168" cy="67" r="13" fill={paper} stroke="#B7BEA7" />
          <path
            d="M168 59v9h6"
            stroke={ink}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </>
      );
      break;
    case "activity":
      detail = (
        <>
          <path
            d="M27 136h156M149 132v-18h20v-19h18"
            stroke="#B1BCA2"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <Person
            sex={sex}
            pose={value === "sedentary" ? "stand" : "walk"}
            x={96}
            y={43}
          />
          <path
            d="M44 82V59h23v23m-18-17h4m4 0h4m-12 8h4m4 0h4"
            stroke="#B5BDA8"
            strokeWidth="2"
          />
          <path
            d="M142 72h23m-8-7 8 7-8 7"
            stroke="#D3B47D"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
      break;
    default:
      detail = (
        <>
          <rect
            x="43"
            y="34"
            width="80"
            height="98"
            rx="8"
            fill={paper}
            stroke="#BCC4AC"
          />
          <path
            d="M57 53h45m-45 12h27"
            stroke="#C8CEBB"
            strokeWidth="3"
            strokeLinecap="round"
          />
          {scene === "checkout" ? (
            <>
              <rect
                x="58"
                y="83"
                width="47"
                height="31"
                rx="5"
                fill="#E9EBDD"
                stroke={ink}
              />
              <path
                d="M68 84v-6a13 13 0 0 1 26 0"
                stroke={ink}
                strokeWidth="3"
              />
            </>
          ) : (
            <>
              <path
                d="M57 103q15-27 28-11t27-12"
                stroke={ink}
                strokeWidth="3"
              />
              <path d="M57 119h48" stroke="#DFE3D5" strokeWidth="3" />
            </>
          )}
          <Person sex={sex} pose="hold" x={151} y={55} scale={0.87} />
        </>
      );
  }
  return (
    <svg
      className="step-illustration"
      viewBox="0 0 220 155"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-scene={scene}
      data-character={sex ?? "neutral"}
      data-answered={answered}
    >
      <path d="M34 139V67a65 65 0 0 1 130 0v72" fill="#E9EBDD" />
      <path d="m45 86 65-70h27l-92 100Z" fill="#F8F4DC" opacity=".8" />
      <circle cx="179" cy="30" r="14" fill="#E7D7AE" />
      <path d="M16 140h190" stroke="#B7BEA7" strokeLinecap="round" />
      {detail}
      {answered && (
        <g>
          <circle cx="189" cy="126" r="10" fill="#71885D" />
          <path
            d="m184 126 3 3 6-7"
            stroke={paper}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}
