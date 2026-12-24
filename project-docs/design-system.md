# Design system inventory

## Theme
Tokens in `src/app/globals.css` (`@theme`), used as Tailwind colours: navy, navy-hover, link, accent, sky,
sky-hover, on-navy, muted, surface, line, line-soft, field, dash, band, urgent (-hover, -dark, -soft, -line),
review (-soft, -line), gap, ok (-dark, -soft), info-soft, info-dark. Font: Hanken Grotesk (`font-sans`).
No UI library. Class merging: `cn` in `src/utils/class-names.ts`. Icons: inline SVG (lucide is not installed).
Existing screens use some arbitrary px values from the design (e.g. `text-[15px]`); reuse those, add no new ones.

## Components (read the file for props)
- `components/ui/`: app-nav, brand, button (`Button`, `ButtonLink`, `TextButton`), card, chip, choice-row,
  data-table, form-field (`TextField`, `SelectField`, `TextAreaField`, `InlineSelect`, `InlineInput`),
  key-value-list, notice, option-card, page-header, stat-tile, status-icon, trend-chart
- `components/hoc/`: header, footer (emergency notice), staff-shell, main-layout (providers)
- `components/patient/ui/`: patient-page, step-progress, step-actions, field-group, checkin-calendar,
  profile-row, watch-icon
- `components/staff/ui/`: queue-row, timeline, alert-layout, resolve-fields
- `components/platform-admin/ui/`: service-card
- None: modal, confirm dialog, loader, pagination, empty state.

## Reference files to mirror
- Form: `components/patient/details.tsx`; question form: `components/patient/check-in.tsx`
- List or table: `components/staff/patients.tsx`; queue: `components/nurse/today.tsx`
- Detail: `components/nurse/alert.tsx`
- Empty and error states: none yet, ASK.
