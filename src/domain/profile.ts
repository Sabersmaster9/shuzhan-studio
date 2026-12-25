import type { Answers } from "./assessment";
export function summarizeProfile(a: Answers) {
  const {
    moderateMinutes: m,
    vigorousMinutes: v,
    strengthDays: strength,
    sittingHours: sit,
    sleepHours: sleep,
    waistCm: waist,
  } = a;
  const recorded = [m, v, strength, sit, sleep, waist].filter(
    (n) => n != null,
  ).length;
  if (!recorded) return undefined;
  const ratio = waist == null ? null : waist / a.heightCm;
  const equivalent = m == null || v == null ? null : m + 2 * v;
  const bmi = a.weightKg / (a.heightCm / 100) ** 2;
  const sleepRange =
    a.age <= 60 ? "至少 7 小时" : a.age <= 64 ? "7–9 小时" : "7–8 小时";
  const waistBand =
    ratio === null || bmi >= 35 || ratio < 0.4
      ? null
      : ratio >= 0.6
        ? "较高"
        : ratio >= 0.5
          ? "偏高"
          : "一般";
  const items = [
    {
      key: "waist",
      name: "腰高比",
      value: ratio === null ? "未测量" : ratio.toFixed(3),
      note:
        waist == null
          ? "下次记录腰围后，可结合身高估算。"
          : `${waist} cm ÷ ${a.heightCm} cm。` +
            (waistBand
              ? "按 NICE 参考，中心性脂肪堆积指标处于" + waistBand + "区间。"
              : "超出本页参考分区的适用范围，仅展示比值。"),
    },
    {
      key: "aerobic",
      name: "每周有氧活动",
      value: equivalent === null ? "记录不全" : equivalent + " 分钟",
      note:
        `中等强度 ${m ?? "未填"}${m == null ? "" : " 分钟"}，高强度 ${v ?? "未填"}${v == null ? "" : " 分钟"}。` +
        (equivalent == null
          ? "两项齐全才折算总量。"
          : `按 1∶2 折合为中等强度时间，${equivalent >= 150 ? "已达到每周 150 分钟的参考起点。" : "与每周 150 分钟的参考起点相差 " + (150 - equivalent) + " 分钟。"}`),
    },
    {
      key: "strength",
      name: "每周力量训练",
      value: strength == null ? "未记录" : strength + " 天",
      note:
        strength == null
          ? "未记录天数，不判断训练频率。"
          : (strength >= 2
              ? "已达到每周至少 2 天的频率参考。"
              : "可从熟悉的轻量动作开始，逐步靠近每周 2 天。") +
            "天数不能反映强度和肌群覆盖。",
    },
    {
      key: "sitting",
      name: "日均坐姿时间",
      value: sit == null ? "未记录" : sit + " 小时",
      note:
        sit == null
          ? "可从记录通勤和办公时间开始。"
          : sit === 0
            ? "你记录了 0 小时，确认是否已算入乘车、用餐和看屏幕的时间。"
            : "约占全天 " +
              Math.round((sit / 24) * 100) +
              "%。下次结束一段久坐时，可起身走动片刻。",
    },
    {
      key: "sleep",
      name: "日均睡眠",
      value: sleep == null ? "未记录" : sleep + " 小时",
      note:
        "按 CDC 年龄段参考，每天" +
        sleepRange +
        "。" +
        (sleep == null
          ? "未记录时长，暂不比较。"
          : sleep < 7
            ? "本次记录低于参考下限，可先连续记录一周作息。"
            : "睡眠时长不能反映睡眠质量。"),
    },
  ];
  const focus =
    sleep != null && sleep < 7
      ? "先留出稳定的睡眠时间，观察醒来后的精神状态。"
      : equivalent != null && equivalent < 150
        ? "先选一天，把一小段通勤换成能说话但不易唱歌的快走。"
        : strength != null && strength < 2
          ? "从一次轻量抗阻练习开始，记录第二天的身体感受。"
          : sit != null && sit > 0
            ? "给久坐安排一次自然的间歇，例如开完会后走一走。"
            : "保留一项容易坚持的习惯，下周再回顾自己的记录。";
  return { recorded, items, focus, version: "habits-v1" as const };
}
