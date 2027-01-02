"use client";
import dynamic from "next/dynamic";
import LoadingPage from "@/app/components/loader";
import { PAGE_IN_CLASS } from "@/app/components/loaderClasses";
import ToastHost from "@/app/components/ToastHost";
import ApiTokensSection from "@/app/components/apiTokens/ApiTokensSection";
import { useFormState } from "@/app/context/FormProvider";
import { useToastController } from "@/hooks/useToastController";
import { useFirstLoad, usePageIn, usePresence } from "@/hooks/usePresence";
import AccountSection from "./AccountSection";
import AppearanceSection from "./AppearanceSection";
import ConnectedAccountsSection from "./ConnectedAccountsSection";
import DashboardLayoutSection from "./DashboardLayoutSection";
import DeleteAccountSection from "./DeleteAccountSection";
import NotificationPrefsSection from "./NotificationPrefsSection";
import PasswordSection from "./PasswordSection";
import RecoveryCodesSection from "./RecoveryCodesSection";
import FeedbackSection from "./FeedbackSection";
import { SETTINGS_COPY } from "./settingsCopy";

const TagsSection = dynamic(() => import("./TagsSection"), { ssr: false });
const ShortcutsSection = dynamic(() => import("./ShortcutsSection"), { ssr: false });
const StorageSection = dynamic(() => import("./StorageSection"), { ssr: false });

const TITLE = "font-head [font-weight:var(--w-head)] text-[28px] leading-[34px] tracking-[-.015em] md:text-[34px] md:leading-10";

/**
 * Board 11 (plan 55-R4b §2), at `/profileSettings` (the nav says "Settings"): Account, Appearance (board 20's
 * groups), Notifications, Password, FEAT-12's Recovery codes, FEAT-04d's Connected accounts (only when the BE has Google or Discord keys), then FEAT-07's two sections (not drawn), then Delete account. Log out lives
 * in the account menu (R1), not here. The signed-in layout wraps it in `MainLayout`.
 */
export default function SettingsView() {
  const toast = useToastController();
  const { userData } = useFormState();
  // UX-04: MainLayout owns the user fetch; the page waits only for the context user, on its first load.
  const firstLoad = useFirstLoad(!userData);
  const loader = usePresence(firstLoad);
  const pageIn = usePageIn(loader.leaving);

  return (
    <>
      <ToastHost controller={toast} />
      <div
        className={`flex flex-col gap-2 font-body text-base leading-6 ${pageIn.active ? PAGE_IN_CLASS : ""}`}
        onAnimationEnd={pageIn.onAnimationEnd}
      >
        <h1 className={`${TITLE} pb-2`}>{SETTINGS_COPY.title}</h1>
        <AccountSection />
        <AppearanceSection />
        <DashboardLayoutSection toast={toast} />
        <TagsSection toast={toast} />
        <StorageSection toast={toast} />
        <ShortcutsSection toast={toast} />
        <NotificationPrefsSection toast={toast} />
        <PasswordSection toast={toast} />
        <RecoveryCodesSection toast={toast} />
        <ConnectedAccountsSection toast={toast} />
        <ApiTokensSection toast={toast} />
        <FeedbackSection />
        <DeleteAccountSection />
      </div>

      {/* After the page, outside its root (see DashboardView). */}
      {loader.mounted && <LoadingPage leaving={loader.leaving} />}
    </>
  );
}
