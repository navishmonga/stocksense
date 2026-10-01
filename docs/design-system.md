# StockSense Design System Specification

> Extracted from the user's reference design theme (Duo-tone Dark Sidebar + Alabaster/Lime Canvas) & tuned for high-density inventory analytics.

---

## 1. Palette & Surface Tokens

### Canvas & Surfaces
| Token | Hex | Role / Usage |
|---|---|---|
| `--sidebar-bg` | `#111211` | Deep matte charcoal / soft obsidian sidebar |
| `--sidebar-fg` | `#8E929B` | Inactive nav links, section headers |
| `--sidebar-fg-active` | `#FFFFFF` | Active nav link text & icon |
| `--sidebar-border` | `#1F2120` | Subtle sidebar dividers |
| `--sidebar-badge-bg` | `#D4E872` | Notification / alert pill in sidebar |
| `--sidebar-badge-fg` | `#111211` | Text inside sidebar notification badge |
| `--canvas-bg` | `#F4F5EE` | Warm organic alabaster/ivory page canvas |
| `--card-bg` | `#FFFFFF` | High-contrast white card container |
| `--card-border` | `#E4E6DA` | Fine hairline border for cards & segment controls |
| `--card-fg` | `#111827` | Headings & primary metric values |
| `--muted-fg` | `#6B7280` | Subtitles, helper text, table column headers |

### Accent & Chart Tokens
| Token | Hex | Role / Usage |
|---|---|---|
| `--accent-lime` | `#C8DC64` | Primary brand accent / user avatar / highlights |
| `--accent-olive` | `#9BB32E` | Chart stroke & primary action hover |
| `--chart-fill-top` | `rgba(200, 220, 100, 0.35)` | Recharts Area gradient top |
| `--chart-fill-bottom` | `rgba(200, 220, 100, 0.0)` | Recharts Area gradient bottom |

### Urgency & Status Tokens
| Status | Background | Text | Border |
|---|---|---|---|
| `critical` | `#FEE2E2` | `#991B1B` | `#FCA5A5` |
| `warning` | `#FEF3C7` | `#92400E` | `#FCD34D` |
| `watch` | `#DBEAFE` | `#1E40AF` | `#93C5FD` |
| `healthy` | `#DCFCE7` | `#166534` | `#86EFAC` |

---

## 2. Typography
- **Primary Sans:** Plus Jakarta Sans / Inter, system sans-serif fallback
- **Headings:**
  - Page greeting: `text-2xl font-bold tracking-tight text-neutral-900` ("Hi, here's what's happening in your stores")
  - Metric headline: `text-3xl font-extrabold tracking-tight text-neutral-900`
  - Card title: `text-sm font-semibold tracking-normal text-neutral-800`
  - Subtext / Delta: `text-xs font-medium text-neutral-500`

---

## 3. Shape & Density
- **Card Radius:** `rounded-2xl` (16px–20px)
- **Segmented Control:** `rounded-lg` pill buttons with border `#E4E6DA`
- **Data Table:** Compact spacing (Density 8/10), clean horizontal borders, hover state `#F9FAF6`
- **Buttons:**
  - Primary button: Dark obsidian `#121312` with text `#FFFFFF` and hover `#232523`, or Lime `#C8DC64` with dark text `#121312`.
  - Secondary button: White `#FFFFFF` with border `#E4E6DA` and subtle hover `#F4F5EE`.
