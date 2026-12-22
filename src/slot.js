// 게시 시간대 계산 (한국 시간 12시, 18시, 21시). 시간대마다 1개만 게시하도록 확인할 때 씀
const SLOT_HOURS = [12, 18, 21];
const KST = 9 * 3600000;
const DAY = 86400000;

/** 가장 최근에 시작된 시간대의 시작 시각 (ms) */
export function slotStart(now = Date.now()) {
  const midnight = Math.floor((now + KST) / DAY) * DAY - KST;
  const starts = [-1, 0].flatMap((d) => SLOT_HOURS.map((h) => midnight + d * DAY + h * 3600000));
  return Math.max(...starts.filter((t) => t <= now));
}

export function postedInSlot(posted, now = Date.now()) {
  const start = slotStart(now);
  return Object.values(posted?.threads ?? {}).some((p) => Date.parse(p.at) >= start);
}
