"use client"

import { useState } from "react"
import { useSearchParams } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { passwordField } from "@/lib/validation/limits"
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

const resetPasswordSchema = z
  .object({
    newPassword: passwordField(),
    confirmPassword: z.string().min(1, "Please confirm your password"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })

type ResetPasswordValues = z.infer<typeof resetPasswordSchema>

function ResetPasswordForm() {
  const { t } = useTranslation()
  const searchParams = useSearchParams()
  const token = searchParams.get("token") ?? ""
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  })

  const onSubmit = async (values: ResetPasswordValues) => {
    setIsLoading(true)
    setError(null)
    try {
      await apiClient.resetPassword(token, values.newPassword)
      setSuccess(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : t("auth.reset_password.generic_error"))
    } finally {
      setIsLoading(false)
    }
  }

  if (!token) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-destructive">{t("auth.reset_password.invalid_token")}</p>
        <Link href="/forgot-password" className="text-sm text-primary hover:underline">
          {t("auth.reset_password.request_new_link")}
        </Link>
      </div>
    )
  }

  if (success) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm text-muted-foreground">
          {t("auth.reset_password.success_message")}
        </p>
        <Link href="/login" className="text-sm text-primary hover:underline">
          {t("auth.reset_password.back_login")}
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

        <FormField
          control={form.control}
          name="newPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("auth.reset_password.new_password_label")}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder={t("auth.reset_password.new_password_placeholder")}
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
                      {t("auth.reset_password.new_password_label").toLowerCase()}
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
              <FormLabel>{t("auth.reset_password.confirm_password_label")}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showConfirm ? "text" : "password"}
                    placeholder={t("auth.reset_password.confirm_password_placeholder")}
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
                      {t("auth.reset_password.confirm_password_label").toLowerCase()}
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
              {t("auth.reset_password.resetting")}
            </>
          ) : (
            t("auth.reset_password.reset_button")
          )}
        </Button>

        <div className="text-center">
          <Link href="/login" className="text-sm text-primary hover:underline">
            {t("auth.reset_password.back_login")}
          </Link>
        </div>
      </form>
    </Form>
  )
}

export default function ResetPasswordPage() {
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
              <CardTitle className="font-serif text-2xl">{t("auth.reset_password.title")}</CardTitle>
              <CardDescription>{t("auth.reset_password.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ClientOnly>
                <ResetPasswordForm />
              </ClientOnly>
            </CardContent>
          </Card>
        </FadeIn>
      </div>
    </div>
  )
}
