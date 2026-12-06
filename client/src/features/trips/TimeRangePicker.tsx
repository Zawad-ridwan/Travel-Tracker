import { useId } from 'react';
import { Clock, Minus, Plus, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  formatClock,
  formatLength,
  formatTimeRange,
  LENGTH_PRESETS,
  minutesBetween,
  shiftTime,
  START_PRESETS,
  toMinutes,
} from './timeRange';

export interface TimeRange {
  /** "HH:MM", or "" for no set time */
  time: string;
  endTime: string;
}

interface TimeRangePickerProps extends TimeRange {
  onChange: (next: TimeRange) => void;
  errors?: { time?: string; endTime?: string };
}

/** The +/- buttons move a time by this much. */
const STEP = 15;
const DEFAULT_LENGTH = 60;

const chip = (selected: boolean) =>
  cn(
    'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-[background-color,border-color,color,scale] active:scale-[0.97] disabled:opacity-40',
    selected
      ? 'border-primary bg-primary-soft text-primary'
      : 'border-line bg-surface text-muted hover:border-primary/40 hover:text-ink',
  );

/**
 * When a plan happens: tap a part of the day or set an exact time, then tap how long it takes.
 * The −/+ buttons nudge by 15 minutes; tapping the time itself lets you type it.
 */
export function TimeRangePicker({ time, endTime, onChange, errors }: TimeRangePickerProps) {
  const labelId = useId();
  const length = minutesBetween(time, endTime);
  const start = toMinutes(time);

  /** A new start keeps the plan's length, so moving it later moves the end too. */
  const setStart = (next: string) => {
    if (!next) return onChange({ time: '', endTime: '' });
    if (!endTime || length === null) return onChange({ time: next, endTime });
    const end = shiftTime(next, length);
    onChange({ time: next, endTime: minutesBetween(next, end) ? end : '' });
  };

  const setLength = (minutes: number) => onChange({ time, endTime: shiftTime(time, minutes) });

  if (!time) {
    return (
      <div role="group" aria-labelledby={labelId} className="flex flex-col gap-1.5">
        <span id={labelId} className="text-sm font-semibold text-ink">
          When
        </span>
        <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line bg-surface-2/40 p-3">
          <p className="text-sm text-muted">Any time that day. Pick a time to keep the day in order.</p>
          <div className="flex flex-wrap gap-2">
            {START_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={chip(false)}
                onClick={() => onChange({ time: p.id, endTime: shiftTime(p.id, DEFAULT_LENGTH) })}
              >
                <span aria-hidden>{p.emoji}</span> {p.label}
                <span className="text-xs font-normal opacity-70">{formatClock(p.id)}</span>
              </button>
            ))}
            <button type="button" className={chip(false)} onClick={() => onChange({ time: '09:00', endTime: '' })}>
              <Clock className="size-4" /> Exact time
            </button>
          </div>
        </div>
        {errors?.time && <p className="text-sm text-danger">{errors.time}</p>}
      </div>
    );
  }

  return (
    <div role="group" aria-labelledby={labelId} className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span id={labelId} className="text-sm font-semibold text-ink">
          When
        </span>
        <button
          type="button"
          onClick={() => onChange({ time: '', endTime: '' })}
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-muted hover:bg-surface-2 hover:text-ink"
        >
          <X className="size-4" /> No set time
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <TimeStepper label="Starts" value={time} onChange={setStart} error={errors?.time} />
        {endTime ? (
          <TimeStepper
            label="Ends"
            value={endTime}
            min={start === null ? undefined : shiftTime(time, 5)}
            onChange={(next) => onChange({ time, endTime: next })}
            onClear={() => onChange({ time, endTime: '' })}
            error={errors?.endTime}
          />
        ) : (
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-ink">Ends</span>
            <button
              type="button"
              onClick={() => setLength(DEFAULT_LENGTH)}
              className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-dashed border-line text-sm font-semibold text-muted hover:border-primary/50 hover:text-primary"
            >
              <Plus className="size-4" /> Add an end time
            </button>
          </div>
        )}
      </div>

      <div role="radiogroup" aria-label="How long" className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-sm font-semibold text-muted">How long</span>
        {LENGTH_PRESETS.map((minutes) => (
          <button
            key={minutes}
            type="button"
            role="radio"
            aria-checked={length === minutes}
            // A plan can't run past midnight
            disabled={start === null || start + minutes > 23 * 60 + 59}
            onClick={() => setLength(minutes)}
            className={chip(length === minutes)}
          >
            {formatLength(minutes)}
          </button>
        ))}
      </div>

      <p className="flex items-center gap-2 rounded-2xl bg-primary-soft/50 px-3 py-2 text-sm font-semibold text-ink" aria-live="polite">
        <Clock className="size-4 shrink-0 text-primary" />
        {formatTimeRange(time, endTime || null)}
        {length !== null && <span className="font-normal text-muted">· {formatLength(length)}</span>}
      </p>
    </div>
  );
}

interface TimeStepperProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
  min?: string;
  error?: string;
}

function TimeStepper({ label, value, onChange, onClear, min, error }: TimeStepperProps) {
  const id = useId();
  const nudge = (by: number) => {
    const next = shiftTime(value, by);
    if (!min || next >= min) onChange(next);
  };
  const stepButton =
    'grid size-10 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-surface hover:text-ink active:scale-95';

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
        </label>
        {onClear && (
          <button type="button" onClick={onClear} className="text-xs font-semibold text-muted hover:text-ink">
            Remove
          </button>
        )}
      </div>
      <div
        className={cn(
          'flex h-12 items-center gap-1 rounded-2xl border border-line bg-surface-2/60 px-1 focus-within:border-primary focus-within:bg-surface focus-within:ring-4 focus-within:ring-primary/15',
          error && 'border-danger',
        )}
      >
        <button type="button" className={stepButton} aria-label={`${label} ${STEP} minutes earlier`} onClick={() => nudge(-STEP)}>
          <Minus className="size-4" />
        </button>
        <input
          id={id}
          type="time"
          step={300}
          value={value}
          min={min}
          aria-invalid={error ? true : undefined}
          // Clearing the box in some browsers sends "": keep the old time instead
          onChange={(e) => e.target.value && onChange(e.target.value)}
          className="h-full min-w-0 flex-1 bg-transparent text-center font-display text-lg font-semibold text-ink focus:outline-none"
        />
        <button type="button" className={stepButton} aria-label={`${label} ${STEP} minutes later`} onClick={() => nudge(STEP)}>
          <Plus className="size-4" />
        </button>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}
