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
import { Eye, EyeOff } from "lucide-react"
import Link from "next/link"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { FadeIn } from "@/components/motion/animate-in"
import { ClientOnly } from "@/components/client-only"
import { useTranslation } from "react-i18next"

const acceptInviteSchema = z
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

type AcceptInviteValues = z.infer<typeof acceptInviteSchema>

function AcceptInviteForm() {
  const { t } = useTranslation()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const form = useForm<AcceptInviteValues>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: { firstName: "", lastName: "", newPassword: "", confirmPassword: "" },
  })

  const onSubmit = async (values: AcceptInviteValues) => {
    setIsLoading(true)
    setError(null)
    try {
      await apiClient.acceptInvite(token, values.newPassword, {
        firstName: values.firstName,
        lastName: values.lastName,
      })
      setSuccess(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.accept_invite.generic_error"))
    } finally {
      setIsLoading(false)
    }
  }

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-destructive">{t("auth.accept_invite.invalid_token")}</p>
        <p className="text-sm text-muted-foreground">
          {t("auth.accept_invite.invalid_token_help")}
        </p>
      </div>
    )
  }

  if (success) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-muted-foreground">
          {t("auth.accept_invite.success_message")}
        </p>
        <Link href="/login" className="text-sm text-primary hover:underline">
          {t("auth.accept_invite.go_to_login")}
        </Link>
      </div>
    )
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {error && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("auth.accept_invite.first_name_label")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("auth.accept_invite.first_name_placeholder")} autoComplete="given-name" {...field} />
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
                <FormLabel>{t("auth.accept_invite.last_name_label")}</FormLabel>
                <FormControl>
                  <Input placeholder={t("auth.accept_invite.last_name_placeholder")} autoComplete="family-name" {...field} />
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
              <FormLabel>{t("auth.accept_invite.new_password_label")}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder={t("auth.accept_invite.new_password_placeholder")}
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
                    <span className="sr-only">
                      {showPassword ? t("auth.common.hide") : t("auth.common.show")}{" "}
                      {t("auth.accept_invite.new_password_label").toLowerCase()}
                    </span>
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
              <FormLabel>{t("auth.accept_invite.confirm_password_label")}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showConfirm ? "text" : "password"}
                    placeholder={t("auth.accept_invite.confirm_password_placeholder")}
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
                    <span className="sr-only">
                      {showConfirm ? t("auth.common.hide") : t("auth.common.show")}{" "}
                      {t("auth.accept_invite.confirm_password_label").toLowerCase()}
                    </span>
                  </Button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? (
            <>
              <BrandSpinner className="mr-2 h-4 w-4 text-white" />
              {t("auth.accept_invite.setting_up")}
            </>
          ) : (
            t("auth.accept_invite.submit_button")
          )}
        </Button>
      </form>
    </Form>
  )
}

export default function AcceptInvitePage() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <FadeIn>
          <div className="mb-8 flex items-center justify-center">
            <BrandSpinner showText={true} />
          </div>

          <Card>
            <CardHeader className="text-center">
              <CardTitle className="font-serif text-2xl">{t("auth.accept_invite.title")}</CardTitle>
              <CardDescription>{t("auth.accept_invite.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ClientOnly>
                <AcceptInviteForm />
              </ClientOnly>
            </CardContent>
          </Card>
        </FadeIn>
      </div>
    </div>
  )
}
