import { useIsPanel } from "../../../app/LayoutContext.js";
import { Routes } from "../../../app/Routes.js";
import { useLentBackLink } from "../../../app/useLentBackLink.js";
import { useWayBack } from "../../../app/useWayBack.js";
import { useHomeName } from "../../../app/useHomeName.js";
import { StrokeIcon } from "../../../components/shared/StrokeIcon/StrokeIcon.js";
import { useIsPhone } from "../../../util/useIsPhone.js";
import { APPEARANCE_STANDFIRST, AppearanceSection } from "../../appearance/components/AppearanceSection/AppearanceSection.js";
import { ConnectionsSection } from "../../connections/components/ConnectionsSection/ConnectionsSection.js";
import { FollowingSection } from "../../feeds/components/FollowingSection/FollowingSection.js";
import { PlusPlanPanel } from "../../plus/components/PlusPlanPanel/PlusPlanPanel.js";
import { UsagePanel } from "../../plus/components/UsagePanel/UsagePanel.js";
import { SHARED_LINKS_STANDFIRST, SharedLinksPanel } from "../../shares/components/SharedLinksPanel/SharedLinksPanel.js";
import { SyncPanel } from "../../sync/components/SyncPanel/SyncPanel.js";
import { MILESTONES_STANDFIRST, MilestonesSection } from "../../timeSaved/components/MilestonesSection/MilestonesSection.js";
import { ApiKeysSection } from "../components/ApiKeysSection/ApiKeysSection.js";
import { BuildLine } from "../components/BuildLine/BuildLine.js";
import { NARRATION_VOICE_STANDFIRST, NarrationVoicePicker } from "../components/NarrationVoicePicker/NarrationVoicePicker.js";
import { PERSONALISATION_STANDFIRST, PersonalisationSection } from "../components/PersonalisationSection/PersonalisationSection.js";
import { ReadStepsAloudSwitch } from "../components/ReadStepsAloudSwitch/ReadStepsAloudSwitch.js";
import { COOKING_STANDFIRST, TimerSoundPicker } from "../components/TimerSoundPicker/TimerSoundPicker.js";
import { SettingsSection, settingsSectionHeadingId } from "../components/SettingsSection/SettingsSection.js";
import { SettingsSectionList } from "../components/SettingsSectionList/SettingsSectionList.js";
import type { SettingsSectionId } from "../SettingsSectionId.js";
import { useSettingsSections, type SettingsSectionSummary } from "../useSettingsSections.js";
import { PrivacySection } from "../../analyticsConsent/components/PrivacySection/PrivacySection.js";
import { PolicyLinks } from "../components/PolicyLinks/PolicyLinks.js";
import styles from "./SettingsPage.module.scss";
import { settingsPageTestIds } from "./SettingsPageTestIds.js";
import { useAnalytics } from "../../analytics/AnalyticsContext.js";
import { PageLink } from "../../../components/shared/PageLink/PageLink.js";

export interface SettingsPageProps {
  section?: SettingsSectionId;
}

const INTROS: Record<SettingsSectionId, string | null> = {
  account: "Who is signed in, and whether this device is in step.",
  voice: NARRATION_VOICE_STANDFIRST,
  cooking: COOKING_STANDFIRST,
  personalisation: PERSONALISATION_STANDFIRST,
  appearance: APPEARANCE_STANDFIRST,
  // The note sits at the panel's foot instead, so the list and choice land above the fold.
  keys: null,
  connections: null,
  following: null,
  milestones: MILESTONES_STANDFIRST,
  shared: SHARED_LINKS_STANDFIRST,
  plan: null,
  usage: null,
  privacy: null,
  about: null,
};

const SectionBody = ({ id }: { id: SettingsSectionId }) => {
  switch (id) {
    case "account":
      return <SyncPanel />;
    case "voice":
      return <NarrationVoicePicker scrollToChosen labelledBy={settingsSectionHeadingId("voice")} />;
    case "cooking":
      return (
        <div className={styles.cooking}>
          <ReadStepsAloudSwitch />
          <TimerSoundPicker />
        </div>
      );
    case "personalisation":
      return <PersonalisationSection />;
    case "appearance":
      return <AppearanceSection />;
    case "keys":
      return <ApiKeysSection />;
    case "connections":
      return <ConnectionsSection />;
    case "following":
      return <FollowingSection />;
    case "milestones":
      return <MilestonesSection />;
    case "shared":
      return <SharedLinksPanel />;
    case "plan":
      return <PlusPlanPanel />;
    case "usage":
      return <UsagePanel />;
    case "privacy":
      return <PrivacySection />;
    case "about":
      return (
        <>
          <BuildLine />
          <PolicyLinks />
        </>
      );
  }
};

const backLabel = (sectionPage: boolean, isPanel: boolean, homeName: string): string => {
  if (sectionPage) {
    return "Settings";
  }
  return isPanel ? homeName : "All overviews";
};

export const SettingsPage = ({ section }: SettingsPageProps) => {
  const analytics = useAnalytics();
  const sections = useSettingsSections();
  const isPanel = useIsPanel();
  const homeName = useHomeName();
  const isPhone = useIsPhone();
  const stacked = isPanel || isPhone;
  const requested = sections.find((summary) => summary.id === section);
  const current = requested ?? (stacked ? undefined : sections[0]);
  const sectionPage = stacked && current !== undefined;
  const rootClass = [styles.root, stacked && styles.rootStacked, !stacked && current?.id === "plan" && styles.rootWide]
    .filter(Boolean)
    .join(" ");
  const homeLabel = backLabel(false, isPanel, homeName);
  const wayBack = useWayBack({
    to: sectionPage ? Routes.settings() : Routes.home(),
    label: backLabel(sectionPage, isPanel, homeName),
    libraryLabel: homeLabel,
    passOver: (place) => place.kind === "settingsSection" || (!sectionPage && place.kind === "settings"),
    toOverview: true,
  });
  const chooseBack = (from: "bar" | "head") => {
    if (sectionPage) {
      analytics.settings.page.backToSettingsChosen({ from });
    } else {
      analytics.settings.page.overviewsChosen({ from });
    }
  };
  const backLink = useLentBackLink({
    to: wayBack.to,
    label: wayBack.label,
    // In the panel the page draws no link of its own, so the bar holds it throughout.
    inPage: !isPanel,
    follow: (event) => {
      chooseBack("bar");
      wayBack.follow(event);
    },
  });

  const renderSection = (summary: SettingsSectionSummary) => (
    <SettingsSection
      key={summary.id}
      id={summary.id}
      title={summary.title}
      intro={isPanel && summary.id === "appearance" ? null : INTROS[summary.id]}
      focusOnArrival={requested !== undefined}
      wide={summary.id === "plan"}
    >
      <SectionBody id={summary.id} />
    </SettingsSection>
  );

  if (sectionPage) {
    return (
      <div className={`${styles.root} ${styles.rootStacked}`} data-testid={settingsPageTestIds.root}>
        {!isPanel && (
          <PageLink
            ref={backLink}
            className={styles.backLink}
            to={wayBack.to}
            onClick={(event) => {
              chooseBack("head");
              wayBack.follow(event);
            }}
            data-testid={settingsPageTestIds.settingsLink}
          >
            <StrokeIcon name="arrowLeft" />
            <span className={styles.backLabel}>{wayBack.label}</span>
          </PageLink>
        )}
        {renderSection(current)}
      </div>
    );
  }

  return (
    <div className={rootClass} data-testid={settingsPageTestIds.root}>
      {!isPanel && (
        <PageLink
          ref={backLink}
          className={styles.backLink}
          to={wayBack.to}
          onClick={(event) => {
            chooseBack("head");
            wayBack.follow(event);
          }}
          data-testid={settingsPageTestIds.overviewsLink}
        >
          <StrokeIcon name="arrowLeft" />
          <span className={styles.backLabel}>{wayBack.label}</span>
        </PageLink>
      )}
      <h1 className={styles.title}>Settings</h1>
      {stacked ? (
        <SettingsSectionList sections={sections} current={null} stacked />
      ) : (
        <div className={styles.panes}>
          <SettingsSectionList sections={sections} current={current?.id ?? null} stacked={false} />
          {current !== undefined && renderSection(current)}
        </div>
      )}
    </div>
  );
};
