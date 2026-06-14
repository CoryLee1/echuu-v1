import { useState } from 'react';
import { X } from 'lucide-react';
import { calendarMemory, streamMonitors, type MonitorField } from '../../data/streamRoom';

/** 与 calendarMemory 对齐的种子月份（2023 年 5 月）。 */
const CALENDAR_SEED = new Date(2023, 4, 1);

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function MonitorFieldRow({ field }: { field: MonitorField }) {
  return (
    <label className="stream-monitor__field">
      <span>{field.label}</span>
      {field.type === 'select' ? (
        <select defaultValue={field.defaultValue ?? field.options?.[0]}>
          {field.options?.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      ) : field.type === 'textarea' ? (
        <textarea rows={field.rows ?? 3} defaultValue={field.defaultValue} placeholder={field.placeholder} />
      ) : (
        <input defaultValue={field.defaultValue} placeholder={field.placeholder} />
      )}
    </label>
  );
}

function MemoryCalendar() {
  const [viewDate, setViewDate] = useState(CALENDAR_SEED);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // 高亮日仅在种子月份（与 calendarMemory 对齐）显示。
  const isSeedMonth = year === CALENDAR_SEED.getFullYear() && month === CALENDAR_SEED.getMonth();
  const highlightDay = isSeedMonth ? calendarMemory.highlightDay : -1;

  const shiftMonth = (delta: number) =>
    setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));

  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  return (
    <div className="stream-monitor__panel stream-monitor__panel--calendar">
      <div className="stream-cal">
        <div className="stream-cal__head">
          <button type="button" aria-label="Previous month" onClick={() => shiftMonth(-1)}>‹</button>
          <strong>{monthLabel}</strong>
          <button type="button" aria-label="Next month" onClick={() => shiftMonth(1)}>›</button>
        </div>
        <div className="stream-cal__grid">
          {WEEKDAYS.map((day) => (
            <span key={day} className="dow">
              {day}
            </span>
          ))}
          {cells.map((day, index) => (
            <span key={index} className={day === highlightDay ? 'today' : day ? '' : 'empty'}>
              {day ?? ''}
            </span>
          ))}
        </div>
      </div>
      <label className="stream-monitor__field stream-monitor__note">
        <span>Message</span>
        <textarea rows={3} placeholder="Write a memory for this day…" />
      </label>
    </div>
  );
}

/** 主播工具的左侧设置面板。tool 为当前激活的工具 id。 */
export function StreamMonitor({ tool, onClose }: { tool: string; onClose: () => void }) {
  const config = streamMonitors[tool];

  return (
    <aside className="stream-monitor" aria-label="Streamer setting panel">
      <button type="button" className="stream-monitor__close" onClick={onClose} aria-label="Close panel">
        <X size={18} />
      </button>
      {tool === 'calendar' ? (
        <MemoryCalendar />
      ) : config ? (
        <div className="stream-monitor__panel">
          {config.fields.map((field) => (
            <MonitorFieldRow key={field.label} field={field} />
          ))}
          <button type="button" className="stream-monitor__submit" onClick={onClose}>
            {config.submit}
          </button>
        </div>
      ) : null}
    </aside>
  );
}
