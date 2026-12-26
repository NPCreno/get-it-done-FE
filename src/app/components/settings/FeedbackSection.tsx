"use client";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { feedbackHref } from "@/lib/feedback";
import { SETTINGS_COPY } from "./settingsCopy";
import { SettingsSection } from "./SettingsSection";

const COPY = SETTINGS_COPY.feedback;
/** The Feedback page, told it was opened from Settings ("Back to where I was" returns here). */
export const SETTINGS_FEEDBACK_HREF = feedbackHref("/profileSettings");

/** FEAT-06: Settings → "Feedback", just above Delete account: one line and a link to `/feedback`. */
export default function FeedbackSection() {
  return (
    <SettingsSection id="settings-feedback" title={COPY.title} description={COPY.description}>
      <p className="max-w-[56ch] text-sm leading-5 text-secondary">{COPY.body}</p>
      <Button asChild variant="secondary" className="self-start">
        <Link href={SETTINGS_FEEDBACK_HREF}>
          <MessageSquare aria-hidden="true" strokeWidth={2} className="size-4" />
          {COPY.button}
        </Link>
      </Button>
    </SettingsSection>
  );
}
