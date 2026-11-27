'use client';

import FullCalendar from '@fullcalendar/react';
import type { EventInput } from '@fullcalendar/react';
import interactionPlugin from '@fullcalendar/react/interaction';
import monarchTheme from '@fullcalendar/react/themes/monarch';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import { useMemo } from 'react';

import { scheduleRangesOverlap } from '@/features/rooms/room-calendar-range';
import type { CalendarView } from '@/features/rooms/room-calendar-range';
import type { CalendarBooking } from '@/features/rooms/rooms-api';
import { SCHEDULE_TIME_ZONE } from '@/lib/schedule-time';
import type { ScheduleRange } from '@/lib/schedule-time';

const plugins = [monarchTheme, timeGridPlugin, interactionPlugin];
const timeFormat = {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
} as const;

export function RoomCalendarGrid({
  bookings,
  date,
  view,
  canSelect,
  showRoom = false,
  selected,
  scrollTime,
  onSelect,
  onBooking,
}: {
  bookings: CalendarBooking[];
  date: string;
  view: CalendarView;
  canSelect: boolean;
  showRoom?: boolean;
  selected: ScheduleRange | null;
  scrollTime?: string;
  onSelect: (range: ScheduleRange) => void;
  onBooking: (bookingId: string, trigger: HTMLElement) => void;
}) {
  const events = useMemo(() => {
    const items: EventInput[] = bookings.map((booking) => ({
      id: booking.id,
      title: showRoom
        ? `${booking.room.name} · ${booking.title}`
        : booking.title,
      start: booking.startsAt,
      end: booking.endsAt,
      interactive: true,
    }));

    if (selected) {
      items.push({
        start: selected.startsAt,
        end: selected.endsAt,
        display: 'background',
        className: 'room-calendar-selection',
      });
    }
    return items;
  }, [bookings, selected, showRoom]);

  return (
    <div
      className="room-calendar-grid overflow-x-auto rounded-md border border-border"
      role="region"
      aria-label="Calendar time grid"
      tabIndex={0}
    >
      <div className={view === 'week' ? 'min-w-[40rem]' : undefined}>
        <FullCalendar
          key={`${view}:${date}`}
          plugins={plugins}
          initialView={view === 'week' ? 'timeGridWeek' : 'timeGridDay'}
          initialDate={date}
          firstDay={1}
          timeZone={SCHEDULE_TIME_ZONE}
          allDaySlot={false}
          headerToolbar={false}
          height={520}
          scrollTime={scrollTime ?? '08:00'}
          slotHeaderFormat={timeFormat}
          eventTimeFormat={timeFormat}
          slotEventOverlap={false}
          displayEventEnd
          nowIndicator
          selectable={canSelect}
          unselectAuto={false}
          selectAllow={({ start, end }) => {
            const range = {
              startsAt: start.toISOString(),
              endsAt: end.toISOString(),
            };
            return (
              start.getTime() > Date.now() &&
              (showRoom ||
                !bookings.some((booking) =>
                  scheduleRangesOverlap(booking, range),
                ))
            );
          }}
          select={({ start, end, view }) => {
            onSelect({
              startsAt: start.toISOString(),
              endsAt: end.toISOString(),
            });
            view.calendar.unselect();
          }}
          eventClick={({ event, el }) => onBooking(event.id, el)}
          eventClass="room-calendar-booking"
          eventDidMount={({ el, isInteractive }) => {
            if (isInteractive) {
              el.setAttribute('aria-haspopup', 'dialog');
            }
          }}
          events={events}
        />
      </div>
    </div>
  );
}
