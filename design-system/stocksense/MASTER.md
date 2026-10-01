# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** StockSense
**Generated:** 2026-10-01
**Category:** Inventory & Stock Management (Duo-Tone Alabaster & Lime Theme)
**Design Dials:** Variance 4/10 (Balanced / Modern) | Density 8/10 (Dense / Dashboard)

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Sidebar Background | `#111211` | `--sidebar-bg` |
| Sidebar Foreground | `#8E929B` | `--sidebar-fg` |
| Sidebar Foreground Active | `#FFFFFF` | `--sidebar-fg-active` |
| Sidebar Accent / Badge | `#D4E872` | `--sidebar-badge-bg` |
| Canvas Background | `#F4F5EE` | `--color-background` |
| Card Background | `#FFFFFF` | `--color-card` |
| Foreground | `#111827` | `--color-foreground` |
| Muted Foreground | `#6B7280` | `--color-muted-foreground` |
| Border | `#E4E6DA` | `--color-border` |
| Accent Lime | `#C8DC64` | `--color-accent` |
| Chart Olive Stroke | `#9BB32E` | `--color-chart-primary` |
| Destructive (Critical) | `#E11D48` | `--color-destructive` |

### Typography
- **Heading Font:** Plus Jakarta Sans, Inter, sans-serif
- **Body Font:** Inter, sans-serif
- **Mood:** Clean, operational, modern duo-tone SaaS, high data density

### Component Specs
- **Cards:** Background `#FFFFFF`, border `1px solid #E4E6DA`, border-radius `1rem` to `1.25rem` (`rounded-2xl`), subtle drop shadow.
- **Charts:** Recharts Area chart with stroke `#9BB32E` and gradient fill `rgba(200, 220, 100, 0.35)` to `0.0`.
- **Sidebar:** Dark matte charcoal `#111211`, active state with subtle marker `#C8DC64`, user avatar pill at bottom.
