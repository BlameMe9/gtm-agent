---
name: react-ui-patterns
description: Next.js React patterns for loading states, error handling, data fetching, and Server/Client Components. Use when building UI components, handling async data, or managing UI states in Next.js App Router.
---

# React UI Patterns (Next.js App Router + shadcn/ui + Tailwind CSS)

## Core Principles

1. **Never show stale UI** - Loading indicators only when actually loading
2. **Always surface errors** - Users must know when something fails
3. **Server Components by default** - Only add "use client" when necessary
4. **Progressive disclosure** - Stream content as it becomes available
5. **Graceful degradation** - Partial data is better than no data

## Server vs Client Components

### Decision Tree

```
Does the component need:
- onClick, onChange, onSubmit handlers? --> "use client"
- useState, useEffect, useRef?         --> "use client"
- Browser APIs (window, localStorage)? --> "use client"
- None of the above?                   --> Server Component (default, no directive)
```

Server Components can directly `await` data. Client Components cannot.
Keep Client Components as leaf nodes. Push "use client" as far down the tree as possible.

## Next.js App Router Loading/Error Patterns

### File-Based Conventions

```
app/
├── dashboard/
│   ├── page.tsx          # Server Component (default)
│   ├── loading.tsx       # Automatic loading UI (Suspense boundary)
│   ├── error.tsx         # Automatic error UI (Error boundary)
│   └── not-found.tsx     # 404 UI
```

### loading.tsx - Automatic Suspense Boundary

```tsx
// app/dashboard/loading.tsx
import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="flex flex-col gap-4 p-6">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-64 w-full" />
    </div>
  )
}
```

### error.tsx - Automatic Error Boundary

```tsx
// app/dashboard/error.tsx
"use client"

import { Button } from "@/components/ui/button"

export default function Error({
  error,
  reset,
}: {
  error: Error
  reset: () => void
}) {
  return (
    <div className="flex flex-col items-center gap-4 p-8">
      <h2 className="text-lg font-semibold">Something went wrong</h2>
      <p className="text-muted-foreground">{error.message}</p>
      <Button onClick={reset}>Try Again</Button>
    </div>
  )
}
```

### not-found.tsx - 404 UI

```tsx
// app/dashboard/not-found.tsx
import { Button } from "@/components/ui/button"
import Link from "next/link"

export default function NotFound() {
  return (
    <div className="flex flex-col items-center gap-4 p-8">
      <h2 className="text-lg font-semibold">Not Found</h2>
      <p className="text-muted-foreground">The requested resource does not exist.</p>
      <Button asChild variant="outline">
        <Link href="/dashboard">Go Back</Link>
      </Button>
    </div>
  )
}
```

## Loading State Golden Rule

**Show loading indicator ONLY when there is no data to display.**

If data already exists, show the existing data with a subtle refresh indicator.

### Loading State Decision Tree

```
First load, no data?
  --> Show Skeleton placeholder

Refreshing, has existing data?
  --> Keep showing data, add subtle spinner/indicator

Background mutation?
  --> Optimistic update, no loading state
```

### Skeleton vs Spinner

| Use Skeleton When          | Use Spinner When        |
|----------------------------|-------------------------|
| Known content shape        | Unknown content shape   |
| List/card layouts          | Modal actions           |
| Initial page load          | Button submissions      |
| Content placeholders       | Inline operations       |

## Suspense Boundaries - Manual Streaming

Wrap independent async sections in their own `<Suspense>` to stream content progressively:

```tsx
// app/dashboard/page.tsx (Server Component - no "use client")
import { Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"

export default function Dashboard() {
  return (
    <div className="flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold">Dashboard</h1>

      <Suspense fallback={<Skeleton className="h-32 w-full" />}>
        <StatsCards />
      </Suspense>

      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <RecentActivity />
      </Suspense>
    </div>
  )
}
```

Each `<Suspense>` boundary streams independently. The shell renders immediately while async children resolve in parallel.

## Error Handling Hierarchy

```
1. Field-level   --> Inline error message (FormMessage in shadcn)
2. Action-level  --> Toast via sonner: toast.error("Failed to save")
3. Section-level --> Alert component inline
4. Page-level    --> error.tsx boundary
```

### Field-Level Error

```tsx
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"

<FormField
  control={form.control}
  name="email"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Email</FormLabel>
      <FormControl>
        <Input placeholder="you@example.com" {...field} />
      </FormControl>
      <FormMessage /> {/* Renders validation error inline */}
    </FormItem>
  )}
/>
```

### Action-Level Error (Toast)

```tsx
import { toast } from "sonner"

async function handleSave() {
  try {
    await saveItem(data)
    toast.success("Changes saved")
  } catch (error) {
    console.error("saveItem failed:", error)
    toast.error("Failed to save changes")
  }
}
```

### Section-Level Error (Inline Alert)

```tsx
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { AlertCircle } from "lucide-react"

{error && (
  <Alert variant="destructive">
    <AlertCircle className="h-4 w-4" />
    <AlertTitle>Error</AlertTitle>
    <AlertDescription>{error.message}</AlertDescription>
  </Alert>
)}
```

**CRITICAL: Never swallow errors silently. Every error must produce user-visible feedback.**

## Button State Patterns

### Async Action Button

```tsx
"use client"

import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-react"

<Button onClick={handleSubmit} disabled={isSubmitting}>
  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
  {isSubmitting ? "Saving..." : "Save Changes"}
</Button>
```

### Disable During Operations

**CRITICAL: Always disable triggers during async operations.**

```tsx
// CORRECT - Button disabled and shows loading
<Button onClick={handleSubmit} disabled={isSubmitting}>
  {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
  Save
</Button>

// WRONG - User can click multiple times
<Button onClick={handleSubmit}>
  {isSubmitting ? "Saving..." : "Save"}
</Button>
```

## Empty States

**Every list/collection MUST have an empty state.**

```tsx
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"

function ItemList({ items }: { items: Item[] }) {
  if (!items.length) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-2 py-12">
          <p className="text-muted-foreground">No items yet</p>
          <Button variant="outline" onClick={onAdd}>
            Add your first item
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <ItemRow key={item.id} item={item} />
      ))}
    </ul>
  )
}
```

### Contextual Empty States

```tsx
// Search with no results
<Card>
  <CardContent className="flex flex-col items-center gap-2 py-12">
    <Search className="h-8 w-8 text-muted-foreground" />
    <p className="font-medium">No results found</p>
    <p className="text-sm text-muted-foreground">Try different search terms</p>
  </CardContent>
</Card>

// First-time user, no items created
<Card>
  <CardContent className="flex flex-col items-center gap-2 py-12">
    <PlusCircle className="h-8 w-8 text-muted-foreground" />
    <p className="font-medium">No projects yet</p>
    <p className="text-sm text-muted-foreground">Create your first project to get started</p>
    <Button className="mt-2" onClick={handleCreate}>Create Project</Button>
  </CardContent>
</Card>
```

## Data Fetching Patterns

### Server Component Fetch (Preferred)

```tsx
// app/users/page.tsx (Server Component - no "use client")
async function getUsers() {
  const res = await fetch("https://api.example.com/users", {
    next: { revalidate: 60 },
  })
  if (!res.ok) throw new Error("Failed to fetch users")
  return res.json()
}

export default async function UsersPage() {
  const users = await getUsers()
  return <UserList users={users} />
}
```

### Client-Side Fetch with Loading/Error States

```tsx
"use client"

import { useEffect, useState } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"

export function UserSearch() {
  const [users, setUsers] = useState<User[] | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    fetchUsers()
  }, [])

  async function fetchUsers() {
    try {
      setIsLoading(true)
      const res = await fetch("/api/users")
      if (!res.ok) throw new Error("Failed to fetch")
      setUsers(await res.json())
    } catch (e) {
      const err = e instanceof Error ? e : new Error("Unknown error")
      setError(err)
      toast.error(err.message)
    } finally {
      setIsLoading(false)
    }
  }

  if (error) {
    return (
      <div className="flex flex-col items-center gap-4 p-8">
        <p className="text-muted-foreground">{error.message}</p>
        <Button onClick={fetchUsers}>Try Again</Button>
      </div>
    )
  }

  if (isLoading && !users) return <Skeleton className="h-64 w-full" />
  if (!users?.length) return <p className="text-muted-foreground">No users found</p>

  return (
    <ul className="flex flex-col gap-2">
      {users.map((user) => (
        <li key={user.id}>{user.name}</li>
      ))}
    </ul>
  )
}
```

## Anti-Patterns

```tsx
// WRONG: FlatList is React Native, not web
<FlatList data={items} />
// CORRECT: Use ul with .map() or a virtualized list library
<ul>{items.map(item => <li key={item.id}>{item.name}</li>)}</ul>

// WRONG: onPress is React Native
<Button onPress={handle}>Click</Button>
// CORRECT: onClick for web
<Button onClick={handle}>Click</Button>

// WRONG: isDisabled is not standard HTML/shadcn
<Button isDisabled={loading}>Save</Button>
// CORRECT: disabled is the standard prop
<Button disabled={loading}>Save</Button>

// WRONG: Spinner when data already exists (causes flash)
if (loading) return <Spinner />
// CORRECT: Only show loading when no data
if (loading && !data) return <Skeleton className="h-64 w-full" />

// WRONG: Swallowing errors without user feedback
catch (e) { console.log(e) }
// CORRECT: Surface error to user
catch (e) { toast.error("Operation failed"); console.error(e) }

// WRONG: Making everything a Client Component
"use client" // at the top of every file
// CORRECT: Server Components by default, "use client" only when needed
```

## Checklist

Before completing any UI component, verify:

**UI States:**
- [ ] Loading state handled (skeleton or spinner)
- [ ] Error state handled (toast, inline, or boundary)
- [ ] Empty state provided for all lists/collections
- [ ] Buttons disabled during async operations
- [ ] Success feedback shown (toast or visual indicator)

**Architecture:**
- [ ] Server Component used where possible
- [ ] "use client" added only where necessary
- [ ] Suspense boundaries wrap independent async sections

**Data & Mutations:**
- [ ] Mutations have error handling with user feedback
- [ ] All user actions produce visible feedback
- [ ] Optimistic updates used where appropriate

## Integration with Other Skills

- **form-patterns**: Apply form validation and submission patterns with shadcn Form components
- **graphql-schema**: Use query/mutation patterns with proper loading and error states
- **core-components**: Reference for available shadcn/ui components and their APIs
- **testing-patterns**: Test all UI states (loading, error, empty, success) for every component
