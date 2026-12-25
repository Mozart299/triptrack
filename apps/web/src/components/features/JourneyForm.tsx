'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { CURRENCIES } from '@/lib/currency';
import DatePicker from '@/components/features/DatePicker';
import { toast } from 'sonner';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { friendlyError } from '@/lib/errors';
import { browserTimezone, listTimezones, timezoneLabel } from '@/lib/trip-time';

interface JourneyFormData {
  title: string;
  description: string;
  destination: string;
  start_date: string;
  end_date: string;
  currency: string;
  timezone: string | null;
}

interface JourneyFormProps {
  initialData?: JourneyFormData;
  journeyId?: string;
}

// Nothing to subscribe to: only the server/browser snapshot difference matters.
const subscribeNoop = () => () => undefined;

export default function JourneyForm({
  initialData,
  journeyId,
}: JourneyFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState<JourneyFormData>({
    title: initialData?.title || '',
    description: initialData?.description || '',
    destination: initialData?.destination || '',
    currency: initialData?.currency || 'USD',
    timezone: initialData?.timezone || null,
    start_date: initialData?.start_date
      ? new Date(initialData.start_date).toISOString().split('T')[0]
      : '',
    end_date: initialData?.end_date
      ? new Date(initialData.end_date).toISOString().split('T')[0]
      : '',
  });

  const isEditMode = !!initialData;
  // Server and browser can know different timezones, so list them in the
  // browser only. The saved one is always there.
  const isBrowser = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const savedTimezone = initialData?.timezone ?? undefined;
  const timezones = useMemo(() => {
    if (isBrowser) return listTimezones(savedTimezone);
    return savedTimezone ? [savedTimezone] : [];
  }, [isBrowser, savedTimezone]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!formData.start_date || !formData.end_date) {
      setError('Please choose a start date and an end date.');
      setLoading(false);
      return;
    }

    if (!isEditMode && !formData.timezone) {
      setError("Please choose the destination's timezone.");
      setLoading(false);
      return;
    }

    if (formData.start_date && formData.end_date) {
      const startDate = new Date(formData.start_date);
      const endDate = new Date(formData.end_date);

      if (endDate < startDate) {
        setError('End date must be the same as or after the start date.');
        setLoading(false);
        return;
      }
    }

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setError('You must be logged in.');
      setLoading(false);
      return;
    }

    try {
      if (isEditMode && journeyId) {
        // --- EDIT MODE ---
        const { error: updateError } = await supabase
          .from('journeys')
          .update({
            title: formData.title,
            description: formData.description,
            destination: formData.destination,
            start_date: formData.start_date,
            end_date: formData.end_date,
            currency: formData.currency,
          })
          .eq('id', journeyId);

        if (updateError) throw updateError;

        if (
          formData.timezone &&
          formData.timezone !== (initialData.timezone ?? null)
        ) {
          // Also moves the activities, so their clock times stay the same.
          const { error: timezoneError } = await supabase.rpc(
            'set_journey_timezone',
            {
              p_journey_id: journeyId,
              p_timezone: formData.timezone,
              p_previous_timezone: browserTimezone(),
            },
          );
          if (timezoneError) throw timezoneError;
        }

        toast.success('Trip updated');
        router.push(`/journeys/${journeyId}`);
      } else {
        const { data: journey, error: createError } = await supabase
          .from('journeys')
          .insert({
            user_id: user.id,
            title: formData.title,
            description: formData.description,
            destination: formData.destination,
            start_date: formData.start_date,
            end_date: formData.end_date,
            currency: formData.currency,
            timezone: formData.timezone,
            status: 'planning',
          })
          .select()
          .single();

        if (createError) throw createError;

        const { error: participantError } = await supabase
          .from('journey_participants')
          .insert({
            journey_id: journey.id,
            user_id: user.id,
            role: 'owner',
          });

        if (participantError) throw participantError;

        toast.success('Trip created');
        router.push(`/journeys/${journey.id}`);
      }

      router.refresh();
    } catch (err: unknown) {
      setError(
        friendlyError(err, "We couldn't save this trip. Please try again."),
      );
      setLoading(false);
    }
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFormData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value,
    }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-2">
        <Label htmlFor="title">Trip Name *</Label>
        <Input
          type="text"
          id="title"
          name="title"
          value={formData.title}
          onChange={handleChange}
          placeholder="Summer in Lisbon"
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="destination">Destination *</Label>
        <Input
          type="text"
          id="destination"
          name="destination"
          value={formData.destination}
          onChange={handleChange}
          placeholder="Lisbon, Portugal"
          required
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="start_date">Start Date *</Label>
          <DatePicker
            id="start_date"
            value={formData.start_date}
            onChange={(value) =>
              setFormData((prev) => ({
                ...prev,
                start_date: value,
                // Keep the end date valid when the start moves past it.
                end_date:
                  prev.end_date && prev.end_date < value
                    ? value
                    : prev.end_date,
              }))
            }
            placeholder="Choose start date"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="end_date">End Date *</Label>
          <DatePicker
            id="end_date"
            value={formData.end_date}
            onChange={(value) =>
              setFormData((prev) => ({ ...prev, end_date: value }))
            }
            min={formData.start_date || undefined}
            placeholder="Choose end date"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="timezone">Destination Timezone *</Label>
        {/* Native: typing a city to jump to it stays reliable with 400+ options. */}
        <select
          id="timezone"
          value={formData.timezone ?? ''}
          onChange={(e) =>
            setFormData((prev) => ({
              ...prev,
              timezone: e.target.value || null,
            }))
          }
          required={!isEditMode}
          className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm"
        >
          <option value="" disabled>
            Choose the nearest city
          </option>
          {timezones.map((timezone) => (
            <option key={timezone} value={timezone}>
              {timezoneLabel(timezone)}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          {isEditMode
            ? 'Activities keep their clock times: 9:00 stays 9:00.'
            : 'Activity times are shown in this timezone for everyone.'}
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="currency">Currency *</Label>
        <Select
          value={formData.currency}
          onValueChange={(value) =>
            setFormData((prev) => ({ ...prev, currency: value }))
          }
          required
        >
          <SelectTrigger id="currency">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CURRENCIES.map((currency) => (
              <SelectItem key={currency.code} value={currency.code}>
                {currency.symbol} - {currency.name} ({currency.code})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {isEditMode && formData.currency !== initialData.currency && (
          <p className="text-xs text-amber-700">
            Existing amounts won&apos;t be converted. They&apos;ll keep the same
            numbers in {formData.currency}.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description (Optional)</Label>
        <Textarea
          id="description"
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows={4}
          placeholder="Tell us about your trip..."
        />
      </div>

      <div className="flex gap-4">
        <Button type="submit" disabled={loading} className="flex-1" size="lg">
          {loading ? 'Saving...' : isEditMode ? 'Save Changes' : 'Create trip'}
        </Button>
        <Button asChild variant="secondary" className="flex-1" size="lg">
          <Link href={isEditMode ? `/journeys/${journeyId}` : '/dashboard'}>
            Cancel
          </Link>
        </Button>
      </div>
    </form>
  );
}
