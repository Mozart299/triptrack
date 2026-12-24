'use client';

import { useState } from 'react';
import { format, isValid, parse } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

const VALUE_FORMAT = 'yyyy-MM-dd';

/** Parses a `yyyy-MM-dd` string as a local calendar date. */
export function parseDateValue(value: string | null | undefined) {
  if (!value) return undefined;
  const date = parse(value.slice(0, 10), VALUE_FORMAT, new Date());
  return isValid(date) ? date : undefined;
}

interface DatePickerProps {
  id?: string;
  /** Selected date as `yyyy-MM-dd`, or '' for none. */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Earliest selectable date, as `yyyy-MM-dd`. */
  min?: string;
  /** Latest selectable date, as `yyyy-MM-dd`. */
  max?: string;
  clearable?: boolean;
  invalid?: boolean;
}

export default function DatePicker({
  id,
  value,
  onChange,
  placeholder = 'Pick a date',
  min,
  max,
  clearable = false,
  invalid = false,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseDateValue(value);
  const minDate = parseDateValue(min);
  const maxDate = parseDateValue(max);

  const disabled = [
    ...(minDate ? [{ before: minDate }] : []),
    ...(maxDate ? [{ after: maxDate }] : []),
  ];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          aria-invalid={invalid || undefined}
          className={cn(
            'w-full justify-start font-normal',
            !selected && 'text-muted-foreground',
          )}
        >
          <CalendarIcon className="size-4" />
          {selected ? format(selected, 'EEE, d MMM yyyy') : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected ?? minDate}
          disabled={disabled}
          onSelect={(date) => {
            onChange(date ? format(date, VALUE_FORMAT) : '');
            setOpen(false);
          }}
        />
        {clearable && selected && (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
            >
              Clear date
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
