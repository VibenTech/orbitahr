"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { apiRequest } from "@/lib/api/client";
import { moduleInPlan } from "@/lib/orbita/feature-gate";
import { usePlanFeatures } from "@/hooks/use-permission";
import { useActiveWorkspaceId, useUser } from "@/lib/stores/auth-store";
import { formatDateOnly } from "@/lib/date-only";
import type { OpenSurvey } from "@/types";

const SCORES = Array.from({ length: 10 }, (_, i) => i + 1);

/** The next survey waiting for the signed-in employee's answer, one at a time so the
 *  dashboard stays in view. Renders nothing when there are none. */
export function OpenSurveysCard() {
  const workspaceId = useActiveWorkspaceId();
  const features = usePlanFeatures();
  const hasProfile = !!useUser()?.employeeId;
  const { data: surveys = [] } = useQuery({
    queryKey: ["pulse-surveys", workspaceId, "mine"],
    queryFn: async () => (await apiRequest<OpenSurvey[]>("/api/pulse-surveys/mine")).data ?? [],
    enabled: hasProfile && moduleInPlan("team-pulse", features),
  });

  const survey = surveys[0];
  return survey ? <SurveyForm key={survey.id} survey={survey} waiting={surveys.length} /> : null;
}

function SurveyForm({ survey, waiting }: { survey: OpenSurvey; waiting: number }) {
  const queryClient = useQueryClient();
  const [score, setScore] = React.useState<number | null>(null);
  const [comment, setComment] = React.useState("");

  const submit = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("/api/pulse-survey-responses", { method: "POST", body: JSON.stringify({ surveyId: survey.id, score, comment: comment.trim() }) });
      if (!res.success) throw new Error(res.error || res.message || "Could not send your answer");
    },
    onSuccess: () => {
      toast.success("Thanks, your answer was sent.");
      return queryClient.invalidateQueries({ queryKey: ["pulse-surveys"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Card className="mt-4">
      <CardContent className="space-y-3 p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info/10 text-info">
            <MessageCircle className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-foreground">{survey.name}</p>
            <p className="text-[13px] text-muted-foreground">
              Open until {formatDateOnly(survey.deadline)}. {survey.isAnonymous ? "Your name is not shown with your answer." : "Your name is shown with your answer."}
            </p>
          </div>
          {waiting > 1 && <span className="shrink-0 text-xs text-muted-foreground">1 of {waiting}</span>}
        </div>
        <div>
          <p id={`survey-${survey.id}`} className="text-[13px] text-foreground">How is work going for you? 1 is poor, 10 is excellent.</p>
          <div role="group" aria-labelledby={`survey-${survey.id}`} className="mt-2 flex flex-wrap gap-1.5">
            {SCORES.map((n) => (
              <Button key={n} type="button" size="sm" variant={score === n ? "default" : "outline"} aria-pressed={score === n} className="w-10 tabular-nums" onClick={() => setScore(n)}>
                {n}
              </Button>
            ))}
          </div>
        </div>
        {score !== null && (
          <>
            <Textarea
              aria-label="Comment (optional)"
              placeholder="Anything you want to add? (optional)"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={1000}
              rows={2}
            />
            <Button size="sm" disabled={submit.isPending} onClick={() => submit.mutate()}>
              Send answer
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}
