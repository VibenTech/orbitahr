"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { requiredText, passwordField, LIMITS } from "@/lib/validation/limits"
import { apiClient } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Eye, EyeOff, UserPlus, ShieldAlert, CheckCircle2 } from "lucide-react"
import Link from "next/link"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { FadeIn } from "@/components/motion/animate-in"
import { ClientOnly } from "@/components/client-only"
import { useTranslation } from "react-i18next"

const joinSchema = z
  .object({
    firstName: requiredText("First name", LIMITS.NAME),
    lastName: requiredText("Last name", LIMITS.NAME),
    newPassword: passwordField(),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

type JoinValues = z.infer<typeof joinSchema>

function JoinForm() {
  const { t } = useTranslation()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const tenant = searchParams.get("tenant") ?? ""
  
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const form = useForm<JoinValues>({
    resolver: zodResolver(joinSchema),
    defaultValues: { firstName: "", lastName: "", newPassword: "", confirmPassword: "" },
  })

  const onSubmit = async (values: JoinValues) => {
    setIsLoading(true)
    setError(null)
    try {
      // Set the tenant slug header for the request via document cookies or standard headers
      if (tenant) {
        document.cookie = `tenantSlug=${tenant}; path=/; max-age=31536000`
        localStorage.setItem("tenantSlug", tenant)
      }

      await apiClient.acceptGuestInvite(token, values.newPassword, {
        firstName: values.firstName,
        lastName: values.lastName,
      })
      setSuccess(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred during onboarding.")
    } finally {
      setIsLoading(false)
    }
  }

  if (!token) {
    return (
      <div className="space-y-4 text-center py-6">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">Invalid Invitation Link</h2>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">
          This invitation link is invalid, expired, or has already been used. Please contact the project owner to receive a new invite.
        </p>
      </div>
    )
  }

  if (success) {
    return (
      <div className="space-y-4 text-center py-6">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">Welcome Abroad!</h2>
        <p className="text-sm text-muted-foreground max-w-sm mx-auto">
          Your collaborator account has been set up successfully. You can now log in to access your project.
        </p>
        <div className="pt-2">
          <Link href={`/login?tenant=${tenant}`} className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-8 text-sm font-medium text-primary-foreground shadow transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
            Go to Login
          </Link>
        </div>
      </div>
    )
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive font-medium border border-destructive/20">
            {error}
          </p>
        )}

        {tenant && (
          <div className="rounded-md bg-accent/40 px-3 py-2 text-xs text-muted-foreground border border-accent">
            Workspace: <strong className="text-foreground">{tenant}</strong>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>First Name</FormLabel>
                <FormControl>
                  <Input placeholder="John" autoComplete="given-name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Last Name</FormLabel>
                <FormControl>
                  <Input placeholder="Doe" autoComplete="family-name" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Choose Password</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder="Minimum 8 characters"
                    autoComplete="new-password"
                    className="pr-10"
                    {...field}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowPassword((v) => !v)}
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className="sr-only">Toggle password visibility</span>
                  </Button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="confirmPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Confirm Password</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showConfirm ? "text" : "password"}
                    placeholder="Confirm your password"
                    autoComplete="new-password"
                    className="pr-10"
                    {...field}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                    onClick={() => setShowConfirm((v) => !v)}
                    tabIndex={-1}
                  >
                    {showConfirm ? (
                      <EyeOff className="h-4 w-4 text-muted-foreground" />
                    ) : (
                      <Eye className="h-4 w-4 text-muted-foreground" />
                    )}
                    <span className="sr-only">Toggle password visibility</span>
                  </Button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full mt-2" disabled={isLoading}>
          {isLoading ? (
            <>
              <BrandSpinner className="mr-2 h-4 w-4 text-white" />
              Setting up your account...
            </>
          ) : (
            "Join Project"
          )}
        </Button>
      </form>
    </Form>
  )
}

export default function JoinPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-tr from-background via-background/95 to-indigo-950/20 px-4">
      <div className="w-full max-w-md">
        <FadeIn>
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-600/20 mb-3">
              <UserPlus className="h-5 w-5" />
            </div>
            <h1 className="font-serif text-3xl font-bold tracking-tight text-foreground">WorkSyncPro</h1>
            <p className="text-sm text-muted-foreground mt-1">Collaborate securely with your team</p>
          </div>

          <Card className="border-indigo-500/10 shadow-xl shadow-indigo-950/5">
            <CardHeader className="text-center pb-2">
              <CardTitle className="text-xl">Accept Collaboration Invite</CardTitle>
              <CardDescription>Configure your profile details to join the project.</CardDescription>
            </CardHeader>
            <CardContent>
              <ClientOnly>
                <JoinForm />
              </ClientOnly>
            </CardContent>
          </Card>
        </FadeIn>
      </div>
    </div>
  )
}
