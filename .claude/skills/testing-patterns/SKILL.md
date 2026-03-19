---
name: testing-patterns
description: Testing patterns with Jest/Vitest, React Testing Library, and TDD workflow. Use when writing unit tests, creating test factories, mocking, or following TDD red-green-refactor cycle.
---

# Testing Patterns

## TDD Philosophy

1. **RED**: Write a failing test that describes the behavior you want
2. **GREEN**: Write the minimum code to make the test pass
3. **REFACTOR**: Clean up while keeping tests green

Test **behavior**, not implementation. Ask: "What should the user see?" not "What state variable changed?"

## Factory Pattern

Always create test data with factory functions:

```tsx
interface User {
  id: string
  name: string
  email: string
  role: "admin" | "user"
}

function getMockUser(overrides?: Partial<User>): User {
  return {
    id: "user-1",
    name: "Test User",
    email: "test@example.com",
    role: "user",
    ...overrides,
  }
}

// Usage
const admin = getMockUser({ role: "admin" })
const customUser = getMockUser({ name: "Alice", email: "alice@example.com" })
```

## Custom Render with Providers

```tsx
// __tests__/utils/test-utils.tsx
import { render, RenderOptions } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

function AllProviders({ children }: { children: React.ReactNode }) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return (
    <QueryClientProvider client={queryClient}>
      {children}
    </QueryClientProvider>
  )
}

export function renderWithProviders(
  ui: React.ReactElement,
  options?: Omit<RenderOptions, "wrapper">
) {
  return render(ui, { wrapper: AllProviders, ...options })
}

export { screen, waitFor, within } from "@testing-library/react"
export { default as userEvent } from "@testing-library/user-event"
```

## Test Structure

```tsx
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { LoginForm } from "@/components/login-form"

describe("LoginForm", () => {
  const mockOnSubmit = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
  })

  it("should show validation error for invalid email", async () => {
    const user = userEvent.setup()
    render(<LoginForm onSubmit={mockOnSubmit} />)

    await user.type(screen.getByLabelText(/email/i), "invalid")
    await user.click(screen.getByRole("button", { name: /login/i }))

    expect(await screen.findByText(/invalid email/i)).toBeInTheDocument()
    expect(mockOnSubmit).not.toHaveBeenCalled()
  })

  it("should submit form with valid data", async () => {
    const user = userEvent.setup()
    render(<LoginForm onSubmit={mockOnSubmit} />)

    await user.type(screen.getByLabelText(/email/i), "user@example.com")
    await user.type(screen.getByLabelText(/password/i), "password123")
    await user.click(screen.getByRole("button", { name: /login/i }))

    await waitFor(() => {
      expect(mockOnSubmit).toHaveBeenCalledWith({
        email: "user@example.com",
        password: "password123",
      })
    })
  })

  it("should disable button during submission", async () => {
    mockOnSubmit.mockImplementation(() => new Promise(() => {})) // Never resolves
    const user = userEvent.setup()
    render(<LoginForm onSubmit={mockOnSubmit} />)

    await user.type(screen.getByLabelText(/email/i), "user@example.com")
    await user.type(screen.getByLabelText(/password/i), "password123")
    await user.click(screen.getByRole("button", { name: /login/i }))

    await waitFor(() => {
      expect(screen.getByRole("button")).toBeDisabled()
    })
  })
})
```

## Query Patterns

| Query | Use When | Fails If |
|-------|----------|----------|
| `getByRole` | Preferred for buttons, inputs, headings | Not found |
| `getByLabelText` | Form fields with labels | Not found |
| `getByText` | Static text content | Not found |
| `getByPlaceholderText` | Inputs (fallback) | Not found |
| `queryByText` | Assert something is NOT present | Never fails |
| `findByText` | Waiting for async appearance | Timeout |

Priority: `getByRole` > `getByLabelText` > `getByText` > `getByPlaceholderText` > `getByTestId`

## User Interaction Patterns

Always use `userEvent` (not `fireEvent`):

```tsx
const user = userEvent.setup()

await user.type(input, "hello")                    // Type text
await user.click(button)                            // Click element
await user.clear(input)                             // Clear field
await user.selectOptions(select, "option1")         // Select option
await user.tab()                                    // Tab focus
await user.keyboard("{Enter}")                      // Press key
await user.dblClick(element)                        // Double click
```

## Mocking Patterns

### Module Mocks

```tsx
// Mock a module
jest.mock("@/lib/api", () => ({
  fetchUsers: jest.fn(),
}))

import { fetchUsers } from "@/lib/api"
const mockFetchUsers = fetchUsers as jest.MockedFunction<typeof fetchUsers>

// In test
mockFetchUsers.mockResolvedValue([getMockUser()])
```

### Next.js Router

```tsx
jest.mock("next/navigation", () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    refresh: jest.fn(),
  }),
  usePathname: () => "/dashboard",
  useSearchParams: () => new URLSearchParams(),
}))
```

### GraphQL Hooks

```tsx
jest.mock("@/lib/graphql/use-get-users", () => ({
  useGetUsers: jest.fn(),
}))

import { useGetUsers } from "@/lib/graphql/use-get-users"
const mockUseGetUsers = useGetUsers as jest.MockedFunction<typeof useGetUsers>

// Loading state
mockUseGetUsers.mockReturnValue({ data: undefined, loading: true, error: undefined })

// Success state
mockUseGetUsers.mockReturnValue({ data: { users: [getMockUser()] }, loading: false, error: undefined })

// Error state
mockUseGetUsers.mockReturnValue({ data: undefined, loading: false, error: new Error("Failed") })
```

## Testing Server Actions

```tsx
import { createItem } from "@/app/actions"

describe("createItem", () => {
  it("should validate input and return error for empty name", async () => {
    const formData = new FormData()
    formData.set("name", "")

    const result = await createItem(formData)
    expect(result.error).toBeDefined()
  })

  it("should create item with valid data", async () => {
    const formData = new FormData()
    formData.set("name", "Test Item")
    formData.set("description", "A test item")

    const result = await createItem(formData)
    expect(result.success).toBe(true)
  })
})
```

## Anti-Patterns

```tsx
// WRONG: Using React Native testing library
import { render } from '@testing-library/react-native'

// CORRECT: Web React Testing Library
import { render, screen } from '@testing-library/react'

// WRONG: Using fireEvent directly
fireEvent.change(input, { target: { value: 'text' } })
fireEvent.click(button)

// CORRECT: Using userEvent
const user = userEvent.setup()
await user.type(input, 'text')
await user.click(button)

// WRONG: Testing implementation details
expect(component.state.isOpen).toBe(true)

// CORRECT: Testing behavior
expect(screen.getByRole('dialog')).toBeInTheDocument()

// WRONG: Not awaiting async operations
user.click(button)
expect(screen.getByText('Success'))

// CORRECT: Await and use findBy/waitFor
await user.click(button)
expect(await screen.findByText('Success')).toBeInTheDocument()
```

## Running Tests

```bash
npm test                                              # Run all tests
npm test -- --watch                                   # Watch mode
npm test -- --findRelatedTests path/to/file.tsx       # Related tests only
npm test -- --coverage                                # With coverage
```

## Integration with Other Skills

- **form-patterns**: Test form validation, submission, and field interactions
- **react-ui-patterns**: Test loading/error/empty states
- **graphql-schema**: Mock GraphQL hooks for different states
