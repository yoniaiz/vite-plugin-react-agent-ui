import { Trans, useTranslation } from "react-i18next";

export function Notifications() {
  const { t } = useTranslation();

  return (
    <section>
      <h3>
        <Trans i18nKey="notifications.title">Notifications</Trans>
      </h3>
      <label>
        <input type="checkbox" name="weeklyDigest" /> Weekly digest
      </label>
      <button>{t("notifications.save")}</button>
    </section>
  );
}
