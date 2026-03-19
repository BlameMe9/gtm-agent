---
name: form-patterns
description: React Hook Form with Zod validation and shadcn/ui form components. Use when building forms, implementing validation, handling form submission, or working with form fields.
---

# Form Patterns

## Basic Form Setup

```tsx
"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { toast } from "sonner"
import * as z from "zod"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2 } from "lucide-react"

const loginSchema = z.object({
  email: z.string().email("Invalid email").min(1, "Email is required"),
  password: z.string().min(8, "Min 8 characters"),
})

type LoginValues = z.infer<typeof loginSchema>

export function LoginForm() {
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  })

  async function onSubmit(values: LoginValues) {
    try {
      await loginUser(values)
      toast.success("Logged in successfully")
    } catch (error) {
      toast.error("Login failed. Please try again.")
    }
  }

  return (
    <Card className="w-full sm:max-w-md">
      <CardHeader>
        <CardTitle>Login</CardTitle>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="you@example.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input type="password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={form.formState.isSubmitting} className="w-full">
              {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {form.formState.isSubmitting ? "Logging in..." : "Login"}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  )
}
```

## Zod Validation Schemas

### Common Patterns

```tsx
import * as z from "zod"

// Email
email: z.string().email("Invalid email address").min(1, "Email is required")

// Password with requirements
password: z.string()
  .min(8, "At least 8 characters")
  .regex(/[A-Z]/, "Must contain uppercase letter")
  .regex(/[0-9]/, "Must contain a number")

// Confirm password (use .refine on the full schema)
const schema = z.object({
  password: z.string().min(8),
  confirmPassword: z.string(),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords must match",
  path: ["confirmPassword"],
})

// Phone number
phone: z.string().regex(/^\+?[\d\s-()]{10,}$/, "Invalid phone number")

// Optional URL
website: z.string().url("Invalid URL").optional().or(z.literal(""))

// Number range
quantity: z.coerce.number().min(1, "At least 1").max(100, "Max 100")

// Array minimum
tags: z.array(z.string()).min(1, "Select at least one")
```

### Conditional Validation

```tsx
const schema = z.object({
  hasCompany: z.boolean(),
  companyName: z.string().optional(),
}).superRefine((data, ctx) => {
  if (data.hasCompany && (!data.companyName || data.companyName.length === 0)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Company name is required",
      path: ["companyName"],
    })
  }
})
```

## Server Action Form Submission

```tsx
// app/actions.ts
"use server"

import { z } from "zod"
import { revalidatePath } from "next/cache"

const createItemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().optional(),
})

export async function createItem(formData: FormData) {
  const parsed = createItemSchema.safeParse(Object.fromEntries(formData))

  if (!parsed.success) {
    return { error: parsed.error.flatten() }
  }

  // Database operation here
  await db.items.create({ data: parsed.data })
  revalidatePath("/items")
  return { success: true }
}
```

## Edit Form with Initial Values

```tsx
"use client"

export function EditProfileForm({ user }: { user: User }) {
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
      email: user.email,
      bio: user.bio ?? "",
    },
  })

  // Reset when user data changes
  useEffect(() => {
    form.reset({ name: user.name, email: user.email, bio: user.bio ?? "" })
  }, [user, form])

  const hasChanges = form.formState.isDirty

  return (
    <form onSubmit={form.handleSubmit(onSubmit)}>
      {/* FormField components here */}
      <Button type="submit" disabled={!hasChanges || form.formState.isSubmitting}>
        {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        Save Changes
      </Button>
    </form>
  )
}
```

## Multi-Step Forms

```tsx
"use client"

function MultiStepForm() {
  const [step, setStep] = useState(0)
  const form = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { name: "", address: "", card: "" },
  })

  const stepFields: Record<number, (keyof CheckoutValues)[]> = {
    0: ["name", "email"],
    1: ["address", "city", "zip"],
    2: ["card"],
  }

  async function handleNext() {
    const valid = await form.trigger(stepFields[step])
    if (valid) setStep(step + 1)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        {step === 0 && <PersonalInfoStep form={form} />}
        {step === 1 && <AddressStep form={form} />}
        {step === 2 && <PaymentStep form={form} />}

        <div className="flex items-center gap-4 mt-6">
          {step > 0 && (
            <Button type="button" variant="outline" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          )}
          {step < 2 ? (
            <Button type="button" onClick={handleNext}>Next</Button>
          ) : (
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Submit
            </Button>
          )}
        </div>
      </form>
    </Form>
  )
}
```

## Select and Combobox

```tsx
<FormField
  control={form.control}
  name="country"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Country</FormLabel>
      <Select onValueChange={field.onChange} defaultValue={field.value}>
        <FormControl>
          <SelectTrigger>
            <SelectValue placeholder="Select a country" />
          </SelectTrigger>
        </FormControl>
        <SelectContent>
          <SelectItem value="us">United States</SelectItem>
          <SelectItem value="uk">United Kingdom</SelectItem>
          <SelectItem value="ca">Canada</SelectItem>
        </SelectContent>
      </Select>
      <FormMessage />
    </FormItem>
  )}
/>
```

## Textarea, Checkbox, Switch

```tsx
// Textarea
<FormField
  control={form.control}
  name="bio"
  render={({ field }) => (
    <FormItem>
      <FormLabel>Bio</FormLabel>
      <FormControl>
        <Textarea placeholder="Tell us about yourself" {...field} />
      </FormControl>
      <FormMessage />
    </FormItem>
  )}
/>

// Checkbox
<FormField
  control={form.control}
  name="terms"
  render={({ field }) => (
    <FormItem className="flex items-center gap-2">
      <FormControl>
        <Checkbox checked={field.value} onCheckedChange={field.onChange} />
      </FormControl>
      <FormLabel className="!mt-0">I accept the terms</FormLabel>
    </FormItem>
  )}
/>

// Switch
<FormField
  control={form.control}
  name="notifications"
  render={({ field }) => (
    <FormItem className="flex items-center justify-between rounded-lg border p-4">
      <FormLabel>Enable notifications</FormLabel>
      <FormControl>
        <Switch checked={field.value} onCheckedChange={field.onChange} />
      </FormControl>
    </FormItem>
  )}
/>
```

## Form State Reference

| Property | Type | Description |
|----------|------|-------------|
| `isSubmitting` | boolean | Form is being submitted |
| `isDirty` | boolean | Any field changed from default |
| `isValid` | boolean | No validation errors |
| `errors` | object | Field-level error messages |
| `dirtyFields` | object | Which fields have changed |
| `touchedFields` | object | Which fields have been interacted with |

## Anti-Patterns

```tsx
// WRONG: Using Formik (use React Hook Form instead)
import { useFormik } from 'formik'

// CORRECT: React Hook Form + Zod
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'

// WRONG: Not disabling submit during submission
<Button type="submit">Submit</Button>

// CORRECT: Disabled with loading indicator
<Button type="submit" disabled={form.formState.isSubmitting}>
  {form.formState.isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
  Submit
</Button>

// WRONG: No field-level errors shown
<Input {...field} />

// CORRECT: Using FormMessage for errors
<FormControl><Input {...field} /></FormControl>
<FormMessage />
```

## Integration with Other Skills

- **graphql-schema**: Use mutations for form submission with `onCompleted` and `onError`
- **react-ui-patterns**: Loading/error states during submission, toast feedback
- **testing-patterns**: Test form validation and submission behavior
- **core-components**: Use shadcn/ui form components consistently
