"use client";
import { useId } from "react";
import { Switch } from "@/app/components/ui/controls";
import LoadError from "@/app/components/LoadError";
import { useFormState } from "@/app/context/FormProvider";
import type { ToastController } from "@/hooks/toastController";
import { isUserFacing } from "@/lib/apiClient";
import { useUpdateProfile } from "@/lib/query/mutations";
import { usePreferences, useSetPreference, type PreferenceSwitch } from "@/lib/query/preferences";
import { failureOf, settled } from "@/lib/query/unwrap";
import { PREFERENCE_ROWS, SETTINGS_COPY, TIMER_SOUND_ROW, soundOn } from "./settingsCopy";
import { SettingsSection } from "./SettingsSection";

const COPY = SETTINGS_COPY.notifications;
const CHANNEL = "font-btn [font-weight:var(--w-btn)] text-sm leading-5 text-secondary";

/**
 * Board 11 "Notifications": "In the app" and its switches, each saving on its own (optimistic, rolled back with
 * an error toast). "Timer sound" (kept, not drawn) is today's `soundFx`. "By email · Weekly recap" is hidden
 * until email works.
 */
export default function NotificationPrefsSection({ toast }: { toast: ToastController }) {
  const prefs = usePreferences();
  const setPref = useSetPreference();
  const { userData, setUserData } = useFormState();
  const updateProfile = useUpdateProfile();
  const base = useId();

  const onSwitch = async (key: PreferenceSwitch, value: boolean) => {
    const r = await settled(setPref.mutateAsync({ key, value }));
    if (!r.ok && isUserFacing(r.failure)) toast.failure(r.failure);
  };

  // `soundFx` lives on the user: shown at once in the context user, put back if the save fails (and only if
  // nothing newer was picked since).
  const onSound = async (on: boolean) => {
    if (!userData) return;
    const previous = userData.soundFx;
    const mine = on ? "true" : "false";
    setUserData((u) => (u ? { ...u, soundFx: mine } : u));
    const r = await settled(updateProfile.mutateAsync({ userId: userData.user_id, body: { soundFx: mine } }));
    if (!r.ok) {
      setUserData((u) => (u && u.soundFx === mine ? { ...u, soundFx: previous } : u));
      if (isUserFacing(r.failure)) toast.failure(r.failure);
    }
  };

  return (
    <SettingsSection id="settings-notifications" title={COPY.title} description={COPY.description} bodyClassName="gap-0">
      <p className={`${CHANNEL} mb-2`}>{COPY.inApp}</p>
      {prefs.status === "error" ? (
        <LoadError
          widget="your notification settings"
          failure={failureOf(prefs.error)}
          onRetry={() => void prefs.refetch()}
          retrying={prefs.isFetching}
          variant="compact"
        />
      ) : null}
      {PREFERENCE_ROWS.map((row) => (
        <PrefRow
          key={row.key}
          id={`${base}-${row.key}`}
          title={row.title}
          description={row.description}
          checked={prefs.data?.[row.key] ?? false}
          disabled={!prefs.data}
          onChange={(v) => void onSwitch(row.key, v)}
        />
      ))}
      <PrefRow
        id={`${base}-sound`}
        title={TIMER_SOUND_ROW.title}
        description={TIMER_SOUND_ROW.description}
        checked={soundOn(userData?.soundFx)}
        disabled={!userData}
        onChange={(v) => void onSound(v)}
      />
    </SettingsSection>
  );
}

/** Board 11's `.pref` row: the title (700) and a muted line, the switch on the right, a 14 px row border. */
function PrefRow({ id, title, description, checked, disabled, onChange }: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-border py-3.5">
      <div>
        <p id={`${id}-t`} className="font-bold">
          {title}
        </p>
        <p id={`${id}-d`} className="text-sm leading-5 text-secondary">
          {description}
        </p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} labelledBy={`${id}-t`} disabled={disabled} />
    </div>
  );
}
