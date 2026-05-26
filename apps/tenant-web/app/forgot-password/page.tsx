"use client"

import { useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { z } from "zod"
import { emailField } from "@/lib/validation/limits"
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
import Link from "next/link"
import { BrandSpinner } from "@/components/ui/brand-spinner"
import { FadeIn } from "@/components/motion/animate-in"
import { useTranslation } from "react-i18next"

const forgotPasswordSchema = z.object({
  email: emailField(),
})

type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>

export default function ForgotPasswordPage() {
  const { t } = useTranslation()
  const [submitted, setSubmitted] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  })

  const onSubmit = async (values: ForgotPasswordValues) => {
    setIsLoading(true)
    try {
      await apiClient.forgotPassword(values.email)
    } finally {
      setIsLoading(false)
      setSubmitted(true)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-md">
        <FadeIn>
          <div className="mb-8 flex items-center justify-center">
            <BrandSpinner showText={true} />
          </div>

          <Card>
            <CardHeader className="text-center">
              <CardTitle className="font-serif text-2xl">{t("auth.forgot_password.title")}</CardTitle>
              <CardDescription>{t("auth.forgot_password.description")}</CardDescription>
            </CardHeader>
            <CardContent>
              {submitted ? (
                <div className="space-y-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    {t("auth.forgot_password.submitted_message")}
                  </p>
                  <Link href="/login" className="text-sm text-primary hover:underline">
                    {t("auth.forgot_password.back_login")}
                  </Link>
                </div>
              ) : (
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t("auth.forgot_password.email_label")}</FormLabel>
                          <FormControl>
                            <Input
                              type="email"
                              placeholder={t("auth.forgot_password.email_placeholder")}
                              autoComplete="email"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <Button type="submit" className="w-full" disabled={isLoading}>
                      {isLoading ? (
                        <>
                          <BrandSpinner className="mr-2 h-4 w-4 text-white" />
                          {t("auth.forgot_password.sending")}
                        </>
                      ) : (
                        t("auth.forgot_password.send_reset_link")
                      )}
                    </Button>

                    <div className="text-center">
                      <Link href="/login" className="text-sm text-primary hover:underline">
                        {t("auth.forgot_password.back_login")}
                      </Link>
                    </div>
                  </form>
                </Form>
              )}
            </CardContent>
          </Card>
        </FadeIn>
      </div>
    </div>
  )
}
