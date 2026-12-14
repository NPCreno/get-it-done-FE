"use client";
import { LayoutDashboard, StickyNote } from "lucide-react";
import LoadError from "@/app/components/LoadError";
import { RadioCards } from "@/app/components/ui/controls";
import type { DashboardMode } from "@/app/contracts/enums";
import type { ToastController } from "@/hooks/toastController";
import { isUserFacing } from "@/lib/apiClient";
import { useSetDashboardMode } from "@/lib/query/bulletin";
import { usePreferences } from "@/lib/query/preferences";
import { failureOf, settled } from "@/lib/query/unwrap";
import { SettingsSection } from "./SettingsSection";

/**
 * FEAT-16e "Dashboard layout": Legacy (the fixed Today page) or Bulletin (your own layout). Saves at once;
 * switching back to Bulletin brings back the layout exactly as it was saved.
 */
export default function DashboardLayoutSection({ toast }: { toast: ToastController }) {
  const prefs = usePreferences();
  const setMode = useSetDashboardMode();
  const mode: DashboardMode = prefs.data?.dashboardMode ?? "legacy";

  const onChange = async (value: string) => {
    if (value !== "legacy" && value !== "bulletin") return;
    const r = await settled(setMode.mutateAsync(value));
    if (!r.ok && isUserFacing(r.failure)) toast.failure(r.failure);
  };

  return (
    <SettingsSection
      id="settings-dashboard"
      title="Dashboard layout"
      description="Legacy keeps the fixed Today page. Bulletin lets you place, resize and decorate widgets. Your Bulletin layout stays saved when you switch."
    >
      {prefs.status === "error" ? (
        <LoadError
          widget="your dashboard layout setting"
          failure={failureOf(prefs.error)}
          onRetry={() => void prefs.refetch()}
          retrying={prefs.isFetching}
          variant="compact"
        />
      ) : (
        <RadioCards
          name="dashboard-mode"
          legend="Dashboard layout"
          value={mode}
          onValueChange={(v) => void onChange(v)}
          options={[
            { value: "legacy", label: "Legacy", icon: <LayoutDashboard /> },
            { value: "bulletin", label: "Bulletin", icon: <StickyNote /> },
          ]}
        />
      )}
    </SettingsSection>
  );
}
