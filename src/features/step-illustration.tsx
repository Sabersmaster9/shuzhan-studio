import Image from "next/image";
import type { StepKey } from "@/domain/assessment";
type Scene = "office" | StepKey | "review" | "checkout" | "about" | "report";
export function StepIllustration({
  scene,
  sex,
}: {
  scene: Scene;
  sex?: "male" | "female";
}) {
  const variant = sex === "male" ? "m" : "f";
  const sources: Record<Scene, string> = {
    office: "office",
    goal: "goal",
    sex: "sex",
    age: "tea-" + variant,
    height: "height",
    weight: "weight",
    target: "target",
    exercise: "shoes",
    activity: "studio",
    waist: "waist",
    moderate: "bike",
    vigorous: "run-" + variant,
    strength: "lift-" + variant,
    sitting: "sitting",
    sleep: "sleep",
    review: "target",
    report: "target",
    checkout: "shoes",
    about: "target",
  };
  return (
    <div
      className="step-illustration"
      data-character={sex}
      data-scene={scene}
      aria-hidden="true"
    >
      <Image
        className={scene === "sex" && sex ? "portrait-" + variant : undefined}
        src={
          scene === "activity"
            ? "/studio.webp"
            : "/quiz/" + sources[scene] + ".webp"
        }
        alt=""
        width={617}
        height={617}
        unoptimized
        priority
      />
    </div>
  );
}
