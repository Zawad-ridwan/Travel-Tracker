import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';
import { LoaderCircle, MapPin, Search } from 'lucide-react';
import type { PlaceResult } from '@tt/shared';
import { cn } from '@/lib/cn';
import { countryFlag } from '@/lib/format';
import { usePlaceSearch } from './usePlaces';

interface PlaceSearchProps {
  onSelect: (place: PlaceResult) => void;
  label?: string;
  placeholder?: string;
  /** Start with this text in the box. */
  defaultValue?: string;
  /** Keep the chosen place's name in the box after choosing (for forms). */
  keepValue?: boolean;
  /** Called as the user types (for forms that also accept free text). */
  onTextChange?: (text: string) => void;
  error?: string;
  hint?: ReactNode;
  className?: string;
  inputClassName?: string;
  autoFocus?: boolean;
}

/** Type a city; pick from the suggestions with the mouse or the arrow keys and Enter. */
export function PlaceSearch({
  onSelect,
  label,
  placeholder = 'Search a city or town',
  defaultValue = '',
  keepValue = false,
  onTextChange,
  error,
  hint,
  className,
  inputClassName,
  autoFocus,
}: PlaceSearchProps) {
  const id = useId();
  const listId = `${id}-list`;
  const [text, setText] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const { data: results = [], isFetching } = usePlaceSearch(text);
  const showList = open && text.trim().length >= 2;

  const choose = (place: PlaceResult) => {
    setText(keepValue ? place.name : '');
    onTextChange?.(keepValue ? place.name : '');
    // After the text change, so a form can tell "picked from the list" from "typed"
    onSelect(place);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const current = results[active];
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setOpen(true);
      setActive((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter' && showList && current) {
      e.preventDefault();
      choose(current);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  return (
    <div className={cn('relative flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className="text-sm font-semibold text-ink">
          {label}
        </label>
      )}
      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" />
        <input
          id={id}
          role="combobox"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && results[active] ? `${listId}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          autoComplete="off"
          autoFocus={autoFocus}
          value={text}
          placeholder={placeholder}
          onChange={(e) => {
            setText(e.target.value);
            onTextChange?.(e.target.value);
            setOpen(true);
            setActive(0);
          }}
          onFocus={() => setOpen(true)}
          // Let a click on a suggestion land before the list closes
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
          className={cn(
            'h-12 w-full rounded-2xl border border-line bg-surface-2/60 pl-12 pr-10 text-ink placeholder:text-muted/70',
            'transition-[border-color,box-shadow,background-color] focus:border-primary focus:bg-surface focus:outline-none focus:ring-4 focus:ring-primary/15',
            error && 'border-danger',
            inputClassName,
          )}
        />
        {isFetching && (
          <LoaderCircle className="absolute right-4 top-1/2 size-5 -translate-y-1/2 animate-spin text-muted" />
        )}
      </div>
      {(error || hint) && <p className={cn('text-sm', error ? 'text-danger' : 'text-muted')}>{error ?? hint}</p>}

      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-40 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-lift"
        >
          {results.length === 0 ? (
            <li className="px-3 py-3 text-sm text-muted">{isFetching ? 'Searching…' : 'No places found'}</li>
          ) : (
            results.map((place, i) => (
              <li
                key={place.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(place)}
                onMouseEnter={() => setActive(i)}
                className={cn(
                  'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5',
                  i === active && 'bg-surface-2',
                )}
              >
                <span className="text-xl" aria-hidden>
                  {countryFlag(place.countryCode) || <MapPin className="size-5 text-muted" />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{place.name}</span>
                  <span className="block truncate text-sm text-muted">
                    {[place.region, place.country].filter(Boolean).join(', ')}
                  </span>
                </span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
