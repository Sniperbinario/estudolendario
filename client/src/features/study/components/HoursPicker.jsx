import { MAX_HOURS, STEP, clampHours, formatHours } from "../services/hoursFormat";

const WEEKDAYS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"];
const WEEKEND = ["Sábado", "Domingo"];

function Stepper({ label, value, onChange, compact = false }) {
  const hours = clampHours(value);
  return (
    <div className={`hours-picker__stepper${compact ? " is-compact" : ""}`}>
      <button type="button" aria-label={`Diminuir horas: ${label}`} disabled={hours <= 0} onClick={() => onChange(clampHours(hours - STEP))}>−</button>
      <output aria-live="polite" className={hours <= 0 ? "is-off" : ""}>{formatHours(hours)}</output>
      <button type="button" aria-label={`Aumentar horas: ${label}`} disabled={hours >= MAX_HOURS} onClick={() => onChange(clampHours(hours + STEP))}>+</button>
    </div>
  );
}

/**
 * Weekly availability picker. Touch-friendly: no keyboard, no decimal commas, 30 minute steps.
 * days: [{ key, label, sub? }]; hours: { [key]: number }; onChange(key, number).
 */
export default function HoursPicker({ days, hours, onChange }) {
  const keys = days.map((day) => day.key);
  const groups = [["Seg a sex", WEEKDAYS], ["Sáb e dom", WEEKEND]]
    .map(([label, members]) => [label, members.filter((key) => keys.includes(key))])
    .filter(([, members]) => members.length);
  const total = keys.reduce((sum, key) => sum + clampHours(hours[key]), 0);
  const setGroup = (members, value) => members.forEach((key) => onChange(key, value));

  return (
    <div className="hours-picker">
      <div className="hours-picker__groups">
        {groups.map(([label, members]) => (
          <div key={label}>
            <span>{label}<small>todos de uma vez</small></span>
            <Stepper label={label} value={hours[members[0]]} onChange={(value) => setGroup(members, value)} />
          </div>
        ))}
      </div>
      <div className="hours-picker__days">
        {days.map((day) => (
          <div key={day.key} className={clampHours(hours[day.key]) > 0 ? "" : "is-off"}>
            <span>{day.label}{day.sub && <small>{day.sub}</small>}</span>
            <Stepper compact label={day.label} value={hours[day.key]} onChange={(value) => onChange(day.key, value)} />
          </div>
        ))}
      </div>
      <p className="hours-picker__total">Total: <strong>{formatHours(total).replace("Folga", "0h")}</strong> por semana</p>
    </div>
  );
}
