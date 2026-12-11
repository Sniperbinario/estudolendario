export const STEP = 0.5;
export const MAX_HOURS = 12;

export function formatHours(value) {
  const hours = Number(value) || 0;
  if (hours <= 0) return "Folga";
  const whole = Math.floor(hours);
  const minutes = Math.round((hours - whole) * 60);
  if (!minutes) return `${whole}h`;
  return whole ? `${whole}h${String(minutes).padStart(2, "0")}` : `${minutes}min`;
}

export const clampHours = (value) => Math.min(MAX_HOURS, Math.max(0, Math.round((Number(String(value).replace(",", ".")) || 0) / STEP) * STEP));

