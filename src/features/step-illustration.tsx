import type { StepKey } from "@/domain/assessment";

type Scene = StepKey | "review" | "report" | "checkout" | "about";

// A small original SVG series, using the homepage's sage, clay and sunlit arches.
export function StepIllustration({ scene }: { scene: Scene }) {
  const measurement = ["age", "height", "weight", "target"].includes(scene);
  const report = ["review", "report", "checkout", "about"].includes(scene);
  return (
    <svg
      className="step-illustration"
      viewBox="0 0 220 150"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M35 135V66a63 63 0 0 1 126 0v69" fill="#E9EBDD" />
      <path d="m48 85 65-70h27l-92 99Z" fill="#F8F4DC" opacity=".8" />
      <circle cx="170" cy="32" r="15" fill="#E7D7AE" />
      <path d="M15 136h188" stroke="#B7BEA7" strokeLinecap="round" />
      <path
        d="M178 135v-35m0 17c-17-1-21-14-19-21 14 1 21 10 19 21Zm0-10c0-14 8-22 18-22 2 12-7 23-18 22Z"
        fill="#B6C2A2"
        stroke="#879773"
        strokeWidth="1.5"
      />
      {measurement ? (
        <>
          <rect
            x="56"
            y="53"
            width="30"
            height="82"
            rx="5"
            fill="#FAF9F1"
            stroke="#A6AF96"
          />
          {[64, 78, 92, 106, 120].map((y, i) => (
            <path
              key={y}
              d={`M56 ${y}h${i % 2 ? 9 : 16}`}
              stroke="#9AA58A"
              strokeWidth="2"
            />
          ))}
          <path
            d="M94 132h62"
            stroke="#AFA990"
            strokeWidth="6"
            strokeLinecap="round"
          />
          <circle cx="123" cy="48" r="12" fill="#C99F83" />
          <path d="M113 61q11-5 20 0l4 38-29 1Z" fill="#819573" />
          <path
            d="m114 100-3 27m19-27 7 27m-24-59-17 21m36-22 15 17"
            stroke="#C99F83"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path d="M112 41q12-14 24 4l-4-13-15 1Z" fill="#485640" />
        </>
      ) : report ? (
        <>
          <rect
            x="55"
            y="42"
            width="86"
            height="92"
            rx="9"
            fill="#FFFEF7"
            stroke="#BCC4AC"
          />
          <path
            d="M70 62h38m-38 12h22"
            stroke="#C8CEBB"
            strokeWidth="4"
            strokeLinecap="round"
          />
          <path
            d="M70 94q16-13 28-2t29-5"
            stroke="#8A9C72"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M72 118h52"
            stroke="#DFE3D5"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <circle cx="142" cy="55" r="18" fill="#8C9E79" />
          <path
            d="m134 55 6 6 11-12"
            stroke="#FFFDF5"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <>
          <path
            d="M43 131h113"
            stroke="#C8B292"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="101" cy="43" r="12" fill="#C99F83" />
          <path d="M91 57q11-5 20 0l10 38-33 1Z" fill="#829574" />
          <path
            d={
              scene === "exercise" || scene === "activity"
                ? "m93 64-20 16m35-16 25 8m-38 26-16 30m32-31 28 26"
                : "m93 63-18-18-8-18m41 36 17-19 7-18m-38 70-15 28m30-28 23 28"
            }
            stroke="#C99F83"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M89 40q4-23 23-10l3 13q-11-4-14-12l-8 10Z" fill="#485640" />
          <path d="m89 95 22 1 10 16-12 6-9-12-10 12-13-5Z" fill="#56694B" />
        </>
      )}
    </svg>
  );
}
