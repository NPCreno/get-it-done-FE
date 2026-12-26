"use client";
import { useState } from "react";
import { useFocusOnFailure } from "@/app/components/auth/authHooks";
import { useFormik } from "formik";
import { Check } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { Avatar, InlineAlert } from "@/app/components/ui/display";
import { TextField } from "@/app/components/ui/field";
import { toProfileUpdateRequest } from "@/app/contracts/mappers";
import type { ProfileFormValues } from "@/app/contracts/forms";
import { useFormState } from "@/app/context/FormProvider";
import { updateUserSchema } from "@/app/schemas/updateUserSchema";
import { describeFailure } from "@/lib/apiClient";
import { useUpdateProfile } from "@/lib/query/mutations";
import { settled } from "@/lib/query/unwrap";
import { SETTINGS_COPY, savedAtText } from "./settingsCopy";
import { SettingsSection } from "./SettingsSection";
import EmailVerifyRow from "@/app/components/verify/EmailVerifyRow";

const COPY = SETTINGS_COPY.account;

/** What the server said, as one sentence for the inline alert (the six-month rule comes through here). */
export function accountErrorText(failure: Parameters<typeof describeFailure>[0]): string {
  const d = describeFailure(failure);
  return d.description || d.title;
}

/**
 * Board 11 "Account": the 64 px avatar (no "Change photo" until uploads exist), Name, Username (kept, not
 * drawn), the read-only Email (no hint until email changes work), and "Save changes" with "Saved at 10:42" in
 * a status line; FEAT-13 adds the email's confirmed state and "Send confirmation link" under Email. Sends only a changed name or username; a server error (the six-month rule, a taken
 * username) shows in an inline alert.
 */
export default function AccountSection() {
  const { userData } = useFormState();
  const update = useUpdateProfile();
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  // Focus the alert after each failure (an effect: it also runs while the tab is in the background).
  const [failures, setFailures] = useState(0);
  const alertRef = useFocusOnFailure(failures);

  const form = useFormik<ProfileFormValues>({
    initialValues: { fullname: userData?.fullname ?? "", username: userData?.username ?? "" },
    enableReinitialize: true,
    validationSchema: updateUserSchema,
    validateOnChange: false,
    validateOnBlur: false,
    onSubmit: async (values) => {
      if (!userData) return;
      setServerError(null);
      setSavedAt(null);
      const body = toProfileUpdateRequest(values, userData);
      if (Object.keys(body).length === 0) {
        setSavedAt(new Date());
        return;
      }
      const r = await settled(update.mutateAsync({ userId: userData.user_id, body }));
      if (r.ok) {
        setSavedAt(new Date());
      } else {
        setServerError(accountErrorText(r.failure));
        setFailures((n) => n + 1);
      }
    },
  });

  const edited = () => {
    if (savedAt) setSavedAt(null);
  };

  return (
    <SettingsSection id="settings-account" title={COPY.title} description={SETTINGS_COPY.account.description}>
      <form className="flex flex-col gap-4" noValidate onSubmit={form.handleSubmit}>
        <div className="flex items-center gap-4">
          <Avatar name={userData?.fullname || userData?.username} className="size-16 text-[22px] leading-none" />
        </div>
        <TextField
          label={COPY.name}
          name="fullname"
          autoComplete="name"
          value={form.values.fullname}
          onChange={(e) => {
            edited();
            form.handleChange(e);
          }}
          error={form.errors.fullname}
        />
        <TextField
          label={COPY.username}
          name="username"
          autoComplete="username"
          value={form.values.username}
          onChange={(e) => {
            edited();
            form.handleChange(e);
          }}
          error={form.errors.username}
        />
        <TextField
          label={COPY.email}
          name="email"
          type="email"
          autoComplete="email"
          value={userData?.email ?? ""}
          readOnly
          aria-readonly="true"
        />
        {/* FEAT-13: whether the email is confirmed, and a way to ask for the link. */}
        <EmailVerifyRow />
        {serverError ? (
          <InlineAlert ref={alertRef} tone="error" tabIndex={-1}>
            {serverError}
          </InlineAlert>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={form.isSubmitting || !userData}>
            {COPY.save}
          </Button>
          <p role="status" className="flex items-start gap-1.5 font-body text-sm font-bold leading-5 text-success">
            {savedAt ? (
              <>
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
                {savedAtText(savedAt)}
              </>
            ) : null}
          </p>
        </div>
      </form>
    </SettingsSection>
  );
}
