import type { Locale } from "../locale";
import { common as commonEn } from "./en/common";
import { login as loginEn } from "./en/login";
import { dashboard as dashboardEn } from "./en/dashboard";
import { settings as settingsEn } from "./en/settings";
import { common as commonVi } from "./vi/common";
import { login as loginVi } from "./vi/login";
import { dashboard as dashboardVi } from "./vi/dashboard";
import { settings as settingsVi } from "./vi/settings";

const vi = { common: commonVi, login: loginVi, dashboard: dashboardVi, settings: settingsVi };
const en: typeof vi = { common: commonEn, login: loginEn, dashboard: dashboardEn, settings: settingsEn };

export const messages: Record<Locale, typeof vi> = { vi, en };
