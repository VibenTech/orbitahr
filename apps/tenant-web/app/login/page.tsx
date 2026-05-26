"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { LIMITS, emailField, passwordField } from "@/lib/validation/limits"
import { useLogin, useIsLoading } from "@/lib/stores/auth-store"
import { ClientOnly } from "@/components/client-only"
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
import { toast } from "sonner"
import { FadeIn } from "@/components/motion/animate-in"
import { useTranslation } from "react-i18next"

const isDev = process.env.NODE_ENV === "development"

type LoginValues = {
  slug?: string
  email: string
  password: string
}

function LoginForm() {
  const { t } = useTranslation()
  const [showPassword, setShowPassword] = useState(false)
  const login = useLogin()
  const isLoading = useIsLoading()
  const router = useRouter()
  const loginSchema = z.object({
    slug: isDev
      ? z
          .string()
          .min(1, t("auth.login.validation.slug_required"))
          .max(LIMITS.TINY, t("auth.login.validation.slug_max", { count: LIMITS.TINY }))
          .regex(/^[a-z0-9-]+$/, t("auth.login.validation.slug_format"))
      : z.string().optional(),
    email: emailField(),
    password: passwordField(),
  })

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { slug: "", email: "", password: "" },
  })

  const onSubmit = async (values: LoginValues) => {
    try {
      const success = await login(values.email, values.password, isDev ? values.slug : undefined)
      if (success) {
        toast.success(t("auth.login.toast.success"))
        router.push("/dashboard")
      } else {
        toast.error(t("auth.login.toast.invalid_credentials"))
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("auth.login.toast.generic_error"))
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {isDev && (
          <FormField
            control={form.control}
            name="slug"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("auth.login.form.slug_label")}</FormLabel>
                <FormControl>
                  <Input
                    placeholder={t("auth.login.form.slug_placeholder")}
                    {...field}
                    onChange={(e) =>
                      field.onChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))
                    }
                  />
                </FormControl>
                <p className="text-xs text-muted-foreground">
                  {t("auth.login.form.slug_help")}
                </p>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("auth.login.form.email_label")}</FormLabel>
              <FormControl>
                <Input
                  type="email"
                  placeholder={t("auth.login.form.email_placeholder")}
                  autoComplete="email"
                  {...field}
                />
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
              <FormLabel>{t("auth.login.form.password_label")}</FormLabel>
              <FormControl>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    placeholder={t("auth.login.form.password_placeholder")}
                    autoComplete="current-password"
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
                      {showPassword ? t("auth.login.form.hide") : t("auth.login.form.show")}{" "}
                      {t("auth.login.form.password_label").toLowerCase()}
                    </span>
                  </Button>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex items-center justify-end">
          <Link href="/forgot-password" className="text-sm text-primary hover:underline">
            {t("auth.login.form.forgot_password")}
          </Link>
        </div>

        <Button type="submit" className="w-full" disabled={isLoading}>
          {isLoading ? (
            <>
              <BrandSpinner className="mr-2 h-4 w-4 text-white" />
              {t("auth.login.form.signing_in")}
            </>
          ) : (
            t("auth.login.form.sign_in")
          )}
        </Button>
      </form>
    </Form>
  )
}

export default function LoginPage() {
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
              <CardTitle className="font-serif text-2xl">{t("auth.login.title")}</CardTitle>
              <CardDescription>{t("auth.login.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ClientOnly>
                <LoginForm />
              </ClientOnly>

              <div className="mt-6 text-center">
                <p className="text-sm text-muted-foreground">
                  {t("auth.login.invite_only")}
                </p>
              </div>
            </CardContent>
          </Card>

          <div className="mt-6 text-center">
            <Link href="/" className="text-sm text-muted-foreground hover:text-primary">
              {t("auth.login.back_home")}
            </Link>
          </div>
        </FadeIn>
      </div>
    </div>
  )
}
