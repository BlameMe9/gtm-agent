---
name: core-components
description: shadcn/ui component library and Tailwind CSS design system patterns. Use when building UI, using design tokens, styling components, or working with the component library.
---

# Core Components & Design System

## Core Rule

NEVER hard-code color values or pixel sizes. Always use Tailwind theme classes and CSS variables.

## Design Tokens

### Colors (CSS Variables from shadcn/ui theme)

| CSS Variable | Tailwind Class | Use For |
|---|---|---|
| `--background` | `bg-background` | Page backgrounds |
| `--foreground` | `text-foreground` | Primary text |
| `--muted` | `bg-muted` | Subtle backgrounds |
| `--muted-foreground` | `text-muted-foreground` | Secondary text |
| `--primary` | `bg-primary` / `text-primary` | Brand/accent |
| `--primary-foreground` | `text-primary-foreground` | Text on primary |
| `--destructive` | `bg-destructive` | Error/danger |
| `--border` | `border-border` | Borders |
| `--ring` | `ring-ring` | Focus rings |
| `--card` | `bg-card` | Card backgrounds |
| `--accent` | `bg-accent` | Hover/selected |

### Spacing (Tailwind Scale)

| Class | Size | Use For |
|---|---|---|
| `p-1` / `gap-1` | 4px | Tight spacing |
| `p-2` / `gap-2` | 8px | Compact spacing |
| `p-3` / `gap-3` | 12px | Default inner spacing |
| `p-4` / `gap-4` | 16px | Standard spacing |
| `p-6` / `gap-6` | 24px | Section spacing |
| `p-8` / `gap-8` | 32px | Large spacing |

### Typography (Tailwind Scale)

| Class | Size | Use For |
|---|---|---|
| `text-xs` | 12px | Captions, labels |
| `text-sm` | 14px | Secondary text |
| `text-base` | 16px | Body text |
| `text-lg` | 18px | Subheadings |
| `text-xl` | 20px | Section headings |
| `text-2xl` | 24px | Page headings |

## `cn()` Utility

The critical helper for conditional classes:

```tsx
import { cn } from "@/lib/utils"

<div className={cn(
  "p-4 rounded-lg border",
  isActive && "bg-primary text-primary-foreground",
  isDisabled && "opacity-50 pointer-events-none"
)} />
```

## Core Components

### Button

```tsx
import { Button } from "@/components/ui/button"

// Variants: default, destructive, outline, secondary, ghost, link
<Button variant="default">Primary</Button>
<Button variant="destructive">Delete</Button>
<Button variant="outline">Cancel</Button>
<Button variant="ghost">Subtle</Button>
<Button variant="link">Link</Button>

// Sizes: default, sm, lg, icon
<Button size="sm">Small</Button>
<Button size="icon"><Trash className="h-4 w-4" /></Button>

// As link (using asChild)
<Button asChild>
  <Link href="/dashboard">Go to Dashboard</Link>
</Button>

// Loading state
import { Loader2 } from "lucide-react"
<Button disabled={loading}>
  {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
  {loading ? "Saving..." : "Save"}
</Button>
```

### Card

```tsx
import {
  Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter
} from "@/components/ui/card"

<Card>
  <CardHeader>
    <CardTitle>Card Title</CardTitle>
    <CardDescription>Card description text</CardDescription>
  </CardHeader>
  <CardContent>
    <p>Card content here</p>
  </CardContent>
  <CardFooter className="flex justify-end gap-2">
    <Button variant="outline">Cancel</Button>
    <Button>Save</Button>
  </CardFooter>
</Card>
```

### Dialog

```tsx
import {
  Dialog, DialogTrigger, DialogContent, DialogHeader,
  DialogTitle, DialogDescription, DialogFooter
} from "@/components/ui/dialog"

<Dialog>
  <DialogTrigger asChild>
    <Button variant="outline">Edit Profile</Button>
  </DialogTrigger>
  <DialogContent className="sm:max-w-md">
    <DialogHeader>
      <DialogTitle>Edit Profile</DialogTitle>
      <DialogDescription>Update your profile information.</DialogDescription>
    </DialogHeader>
    <div className="flex flex-col gap-4 py-4">
      {/* Form fields */}
    </div>
    <DialogFooter>
      <Button type="submit">Save Changes</Button>
    </DialogFooter>
  </DialogContent>
</Dialog>
```

### Input

```tsx
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

<div className="flex flex-col gap-2">
  <Label htmlFor="email">Email</Label>
  <Input id="email" type="email" placeholder="you@example.com" />
</div>
```

### Badge

```tsx
import { Badge } from "@/components/ui/badge"

// Variants: default, secondary, destructive, outline
<Badge>Active</Badge>
<Badge variant="secondary">Draft</Badge>
<Badge variant="destructive">Error</Badge>
<Badge variant="outline">Pending</Badge>
```

### Skeleton (Loading Placeholder)

```tsx
import { Skeleton } from "@/components/ui/skeleton"

<div className="flex flex-col gap-3">
  <Skeleton className="h-8 w-48" />
  <Skeleton className="h-4 w-full" />
  <Skeleton className="h-4 w-3/4" />
</div>
```

## Layout Patterns

### Vertical Stack (replaces VStack)

```tsx
<div className="flex flex-col gap-4">
  <p>Item 1</p>
  <p>Item 2</p>
</div>
```

### Horizontal Stack (replaces HStack)

```tsx
<div className="flex items-center gap-3">
  <Avatar />
  <span>Username</span>
</div>
```

### Page Layout with App Router

```tsx
// app/dashboard/layout.tsx
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <aside className="w-64 border-r border-border p-4">
        {/* Sidebar navigation */}
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  )
}
```

### Responsive Grid

```tsx
<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
  {items.map(item => <ItemCard key={item.id} item={item} />)}
</div>
```

### Centered Content

```tsx
<div className="flex min-h-screen items-center justify-center">
  <Card className="w-full max-w-md">...</Card>
</div>
```

## Adding New Components

```bash
npx shadcn@latest add button       # Add a specific component
npx shadcn@latest add dialog       # Components install to components/ui/
npx shadcn@latest diff             # Check for upstream updates
```

## Anti-Patterns

```tsx
// WRONG: Inline styles with hard-coded values
<div style={{ padding: 16, color: '#333', backgroundColor: '#f5f5f5' }}>

// CORRECT: Tailwind utility classes
<div className="p-4 text-foreground bg-muted">

// WRONG: Importing React Native components
import { View, Text } from 'react-native';

// CORRECT: Standard HTML + Tailwind
<div className="p-4"><p className="text-sm text-muted-foreground">Hello</p></div>

// WRONG: Building custom button from scratch
<button className="px-4 py-2 bg-blue-500 text-white rounded">Click</button>

// CORRECT: Using shadcn/ui Button
import { Button } from "@/components/ui/button"
<Button>Click</Button>

// WRONG: Token-prop system (Box, HStack, VStack)
<Box padding="$4"><HStack gap="$3">...</HStack></Box>

// CORRECT: Tailwind flex utilities
<div className="p-4"><div className="flex items-center gap-3">...</div></div>
```

## Integration with Other Skills

- **form-patterns**: Use shadcn/ui Form, Input, Select, Checkbox, Switch components
- **react-ui-patterns**: Loading states with Skeleton, error states with Alert, empty states with Card
- **testing-patterns**: Test components using accessible queries (getByRole, getByLabelText)
