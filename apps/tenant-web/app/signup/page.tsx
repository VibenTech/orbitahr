"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FadeIn } from "@/components/motion/animate-in"

const PLAN_LABELS: Record<string, string> = {
  starter: "Starter",
  professional: "Professional",
  enterprise: "Enterprise",
}

function SignupContent() {
  const searchParams = useSearchParams()
  const rawPlan = (searchParams.get("plan") ?? "").toLowerCase().trim()
  const planLabel = rawPlan ? PLAN_LABELS[rawPlan] ?? rawPlan : null

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-lg">
        <FadeIn>
          <div className="mb-8 flex items-center justify-center">
            <img src="/logo.png" alt="WorkSyncPro" className="h-10 w-auto" />
          </div>

          <Card>
            <CardHeader className="text-center">
              <CardTitle className="font-serif text-2xl">Get started</CardTitle>
              <CardDescription>
                New workspaces are created by your organization. We&apos;ll help you get set up when you&apos;re ready
                to roll out WorkSyncPro.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {planLabel ? (
                <div className="rounded-lg border bg-muted/40 px-4 py-3 text-center text-sm">
                  <span className="text-muted-foreground">You selected the </span>
                  <Badge variant="secondary" className="mx-1 font-medium">
                    {planLabel}
                  </Badge>
                  <span className="text-muted-foreground">plan — mention it when you reach out.</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
                <Button asChild size="lg" className="w-full sm:w-auto">
                  <Link href={planLabel ? `/contact?plan=${encodeURIComponent(rawPlan)}` : "/contact"}>Contact us</Link>
                </Button>
                <Button variant="outline" asChild size="lg" className="w-full sm:w-auto">
                  <Link href="/login">Sign in</Link>
                </Button>
              </div>

              <p className="text-center text-xs text-muted-foreground">
                Already invited? Use <Link href="/accept-invite" className="text-primary underline-offset-4 hover:underline">accept invite</Link>{" "}
                with your link, then sign in.
              </p>
            </CardContent>
          </Card>

          <div className="mt-8 text-center">
            <Link href="/" className="text-sm text-muted-foreground hover:text-primary">
              ← Back to home
            </Link>
          </div>
        </FadeIn>
      </div>
    </div>
  )
}

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background px-4">
          <div className="text-sm text-muted-foreground">Loading…</div>
        </div>
      }
    >
      <SignupContent />
    </Suspense>
  )
}
