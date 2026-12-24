"use client";
import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { Bug, Lightbulb, MessageSquare } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Card, InlineAlert } from "@/app/components/ui/display";
import { RadioCards } from "@/app/components/ui/controls";
import { controlClasses, fieldLabelClasses, FieldHint } from "@/app/components/ui/field";
import { postFeedback } from "@/app/api/feedbackRequests";
import { FEEDBACK_CATEGORIES, FEEDBACK_RULES, type FeedbackCategory } from "@/app/contracts/feedback";
import {
  FEEDBACK_COPY as C,
  canSendFeedback,
  counterText,
  feedbackErrorText,
  feedbackFrom,
  trimmedLength,
} from "@/lib/feedback";
import { cn } from "@/lib/utils";

const TITLE = "font-head [font-weight:var(--w-head)] text-[28px] leading-[34px] tracking-[-.015em] md:text-[34px] md:leading-10";

const ICONS: Record<FeedbackCategory, React.ReactNode> = {
  bug: <Bug strokeWidth={2} />,
  idea: <Lightbulb strokeWidth={2} />,
  other: <MessageSquare strokeWidth={2} />,
};

/**
 * FEAT-06, at `/feedback` (the account menu's "Send feedback"). A category, a message (3 to 2,000 characters
 * after trimming) and the page it came from (`?from=`, checked by `feedbackFrom`) go to `POST /feedback`.
 * A 404 (a backend from before FEAT-06) says it isn't available yet. The signed-in layout wraps it in `MainLayout`.
 */
export default function FeedbackView() {
  const params = useSearchParams();
  const from = feedbackFrom(params.get("from"));
  const [category, setCategory] = React.useState<FeedbackCategory>("idea");
  const [message, setMessage] = React.useState("");
  const [touched, setTouched] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<string | null>(null);
  const alertRef = React.useRef<HTMLDivElement>(null);
  const doneRef = React.useRef<HTMLDivElement>(null);
  const msgId = React.useId();
  const hintId = React.useId();

  const send = useMutation({
    mutationFn: () => postFeedback({ category, message: message.trim(), ...(from ? { page: from } : {}) }),
    onSuccess: (res) => {
      if (res.ok) {
        setSent(res.message || C.sent);
        setMessage("");
        setTouched(false);
        setError(null);
      } else {
        setError(feedbackErrorText(res));
      }
    },
    onError: () => setError(C.failed),
  });

  React.useEffect(() => {
    if (error) alertRef.current?.focus();
  }, [error]);
  React.useEffect(() => {
    if (sent) doneRef.current?.focus();
  }, [sent]);

  const tooShort = touched && trimmedLength(message) < FEEDBACK_RULES.messageMin;
  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!canSendFeedback(message) || send.isPending) return;
    setError(null);
    send.mutate();
  };

  return (
    <div className="flex max-w-[640px] flex-col gap-4 font-body text-base leading-6">
      <div className="flex flex-col gap-1">
        <h1 className={TITLE}>{C.title}</h1>
        <p className="text-secondary">{C.intro}</p>
      </div>
      <Card className="p-5 md:p-6">
        {sent ? (
          <div className="flex flex-col gap-4">
            <InlineAlert tone="success" ref={doneRef} tabIndex={-1}>
              {sent}
            </InlineAlert>
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => setSent(null)}>
                {C.sendAnother}
              </Button>
              {from ? (
                <Button asChild variant="secondary">
                  <Link href={from}>{C.back}</Link>
                </Button>
              ) : null}
            </div>
          </div>
        ) : (
          <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
            <div className="flex flex-col gap-2">
              <span className={fieldLabelClasses} aria-hidden="true">
                {C.categoryLegend}
              </span>
              <RadioCards
                name="feedback-category"
                legend={C.categoryLegend}
                value={category}
                onValueChange={(v) => setCategory(v as FeedbackCategory)}
                options={FEEDBACK_CATEGORIES.map((c) => ({ value: c, label: C.categories[c], icon: ICONS[c] }))}
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor={msgId} className={fieldLabelClasses}>
                {C.messageLabel}
              </label>
              <textarea
                id={msgId}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onBlur={() => setTouched(true)}
                placeholder={C.placeholders[category]}
                maxLength={FEEDBACK_RULES.messageMax}
                rows={6}
                aria-invalid={tooShort || undefined}
                aria-describedby={hintId}
                className={cn(controlClasses(tooShort), "min-h-[140px] resize-y py-3")}
              />
              <div className="flex items-start justify-between gap-3">
                <FieldHint id={hintId} tone={tooShort ? "error" : "neutral"}>
                  {tooShort ? C.tooShort : " "}
                </FieldHint>
                <span className="shrink-0 font-body text-sm leading-5 text-secondary" aria-live="polite">
                  {counterText(message)}
                </span>
              </div>
            </div>
            {error ? (
              <InlineAlert tone="error" ref={alertRef} tabIndex={-1}>
                {error}
              </InlineAlert>
            ) : null}
            <div>
              <Button type="submit" disabled={send.isPending}>
                {send.isPending ? C.sending : C.send}
              </Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
