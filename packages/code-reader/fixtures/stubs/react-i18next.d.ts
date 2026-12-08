import type { ReactNode } from "react";

export declare function useTranslation(): { t: (key: string, fallback?: string) => string };
export declare function Trans(props: { i18nKey?: string; children?: ReactNode }): ReactNode;
