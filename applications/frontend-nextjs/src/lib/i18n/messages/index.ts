import type { Locale } from "../locale";
import { common as commonEn } from "./en/common";
import { dashboard as dashboardEn } from "./en/dashboard";
import { login as loginEn } from "./en/login";
import { settings as settingsEn } from "./en/settings";
import { common as commonVi } from "./vi/common";
import { dashboard as dashboardVi } from "./vi/dashboard";
import { login as loginVi } from "./vi/login";
import { settings as settingsVi } from "./vi/settings";

const vi = { ...commonVi, ...loginVi, ...dashboardVi, ...settingsVi };
const en: typeof vi = { ...commonEn, ...loginEn, ...dashboardEn, ...settingsEn };

export const messages: Record<Locale, typeof vi> = { vi, en };
