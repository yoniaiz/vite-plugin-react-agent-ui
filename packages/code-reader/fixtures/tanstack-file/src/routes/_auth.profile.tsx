import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export const Route = createFileRoute("/_auth/profile")({ component: Profile });

function Profile() {
  const { t } = useTranslation();

  return (
    <div>
      <h1>{t("profile.title", "Your profile")}</h1>
      <input aria-label="Nickname" />
    </div>
  );
}
