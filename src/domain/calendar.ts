export function workdays(first: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(first)) return [];
  const d = new Date(first + "T00:00:00Z");
  if (
    !Number.isFinite(d.getTime()) ||
    d.toISOString().slice(0, 10) !== first ||
    d.getUTCFullYear() < 2000 ||
    d.getUTCFullYear() > 2099
  )
    return [];
  const days: string[] = [];
  while (days.length < 5) {
    if (d.getUTCDay() % 6) days.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}
// Floating local times, no identity, health data or personalized URL in calendar records.
export function calendar(
  days: { day: number; steps: unknown[]; minutes?: number }[],
  first: string,
  time: string,
  now: Date,
) {
  const dates = workdays(first);
  if (
    !dates.length ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    days.length !== 5
  )
    throw Error("请选择日期和时间");
  const stamp = now.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const clock = time.replace(":", "") + "00";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Shuzhan Studio//Workdays//ZH",
    ...days.flatMap((day, i) => {
      const start = dates[i].replaceAll("-", "") + "T" + clock;
      return [
        "BEGIN:VEVENT",
        "UID:workbreak-" + start + "@shuzhan-studio.onrender.com",
        "DTSTAMP:" + stamp,
        "DTSTART:" + start,
        "DURATION:PT" + (day.minutes ?? day.steps.length / 2) + "M",
        "SUMMARY:舒展一下 · 第 " + day.day + " 天",
        "CLASS:PRIVATE",
        "TRANSP:TRANSPARENT",
        "BEGIN:VALARM",
        "ACTION:DISPLAY",
        "DESCRIPTION:给自己一个活动间隙",
        "TRIGGER:PT0M",
        "END:VALARM",
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
