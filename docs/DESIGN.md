# Eventra design

Vintage Ticket is the chosen direction. Use warm paper surfaces, Fraunces headings, Manrope body and controls, and thin rules to separate editorial event listings. Keep event name, date, venue, price, availability, and the booking action easy to scan. Use 6px radii for inputs and buttons, 8px for cards and dialogs, subtle shadows only on raised surfaces, and no gradients. Forest & Citron remains an alternative direction.

## Color and type

| Role | Background | Foreground | Application |
| --- | --- | --- | --- |
| Paper, proposed | #FAF6EE | #24231F | Page and typical text |
| Available | #DCDDD3 | #24231F | Available ticket count with a text label |
| Selected | #B93F29 | #FFFFFF | Primary action and selected filter indicator |
| Premium accent | #D9B66F | #24231F | Optional editorial accent, with no inventory or price semantics |
| Booked | #686D69 | #FFFFFF | Confirmed booking indicator with a text label |
| Unavailable, proposed | #B8B8B8 | #24231F | Sold out or started, with an explicit reason |

Use Manrope 16px with 1.5 line height for body. Use Fraunces at 28–40px for page headings and 20–24px for event headings. Use a 4px spacing base and 16–24px page gutters. Use the listed foreground/background pairings for text. For light surfaces, use a dark visible focus outline. On rust and booked gray, include a white inner and dark outer outline. Check contrast on rendered focus, hover, and error states. Pair color cues with text or semantic state.

## Journeys and layouts

- **Sign in and register** · Visible field labels, password-manager support, keyboard submission, inline validation, and a clear path between forms. Return the user to their intended protected route after login.
- **Explore events** · Put search and filters above results on desktop and behind an accessible disclosure on mobile. Render a single column on narrow viewports, with multiple columns only when content fits. Show filter reset, loading, retry and distinct empty-catalog and no-match messages.
- **Book** · Show the remaining count, quantity input, INR estimate, and final confirmation action. The estimate updates with quantity. Block repeat clicks while pending. Show the returned booking price after success. On stale availability refresh the event, retain the entered quantity, and explain the limit. When the outcome is unknown, direct the user to My Bookings before a new attempt. Disable booking with nearby “Sold out” or “Event started” text.
- **My Bookings** · Show date, venue, quantity, recorded total, and Confirmed or Cancelled status. Show cancel only for an eligible confirmed booking. Confirm intent, restore focus when the dialog closes, and announce the result. Archived events can still appear in booking history.
- **Admin** · Show Create, Edit, Delete, and Add seats controls for admins. Keep availability changes in the Add seats form after creation. Preview the current selected event and clearly explain the archival effect before deletion. On mobile, use stacked forms and cards instead of a wide table.

Use real buttons and labels, a clear focus order, 44px touch targets where feasible, field-associated errors, and live announcements for asynchronous outcomes. Verify keyboard navigation, 320px reflow, text zoom, and reduced motion. For screenshots, capture final catalog, quantity booking, bookings history, and admin on representative viewports.
