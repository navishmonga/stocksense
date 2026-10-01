# Architectural & Technical Decisions Log

This document records decisions made during the autonomous build of StockSense, per Rule #1 of the implementation plan.

| Date | Decision | Reason |
|---|---|---|
| 2026-10-01 | Used Next.js 14+ App Router with TypeScript and Tailwind CSS | Single deployable monolithic architecture required by §4; simplifies deployment and dev ergonomics. |
| 2026-10-01 | Ran `find-skills` search for charting/dashboards (`data-visualization`, `build-dashboard`) | Logged per §15.1; existing stack (shadcn, Recharts, ui-ux-pro-max, mongodb agent-skills) is already complete and self-contained. |
| 2026-10-01 | Adopted Duo-Tone Dark-Sidebar + Alabaster/Lime Design Theme from user-provided reference image | Overrode initial Victorian/academic typography in favor of modern sans-serif (Inter / Plus Jakarta Sans), dark obsidian sidebar (`#121312`), warm alabaster canvas (`#F4F5EE`), crisp white cards (`rounded-2xl`), and lime/chartreuse accent (`#B5CA49` / `#C8DC64`). |
| 2026-10-01 | Database name configured as `stocksense` | Explicitly requested by user overriding groundwork configuration. |
| 2026-10-01 | Native MongoDB Node.js driver used directly (no Mongoose) | Required by §4 and §9; allows schema validation via `$jsonSchema` inside MongoDB directly. |
| 2026-10-01 | Recharts used for data visualization | Standard React SVG chart library fitting shadcn/ui and theme custom styling. |
