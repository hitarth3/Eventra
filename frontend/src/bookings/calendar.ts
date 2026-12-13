import type { BookingRecord } from "./api";

const calendarEncoder = new TextEncoder();

function calendarText(value: string) {
  return value.replaceAll("\\", "\\\\").replace(/\r\n?|\n/g, "\\n")
    .replaceAll(",", "\\,").replaceAll(";", "\\;");
}

function calendarTime(value: string) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function foldCalendarLine(line: string) {
  let folded = "";
  let bytes = 0;
  for (const character of line) {
    const size = calendarEncoder.encode(character).length;
    if (bytes + size > 75) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += character;
    bytes += size;
  }

  return folded;
}

export function downloadCalendarEvent(booking: BookingRecord) {
  const contents = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Eventra//Booking Calendar//EN",
    "BEGIN:VEVENT",
    `UID:${booking.eventId}@eventra`,
    `DTSTAMP:${calendarTime(booking.bookedAt)}`,
    `DTSTART:${calendarTime(booking.event.startsAt)}`,
    `SUMMARY:${calendarText(booking.event.name)}`,
    `LOCATION:${calendarText(booking.event.venue)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].map(foldCalendarLine).join("\r\n") + "\r\n";

  const url = URL.createObjectURL(new Blob([contents], { type: "text/calendar;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "eventra-event.ics";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
