import type { Locale } from "../locale";
import { common as commonEn } from "./en/common";
import { login as loginEn } from "./en/login";
import { dashboard as dashboardEn } from "./en/dashboard";
import { common as commonVi } from "./vi/common";
import { login as loginVi } from "./vi/login";
import { dashboard as dashboardVi } from "./vi/dashboard";

const vi = { common: commonVi, login: loginVi, dashboard: dashboardVi };
const en: typeof vi = { common: commonEn, login: loginEn, dashboard: dashboardEn };

export const messages: Record<Locale, typeof vi> = { vi, en };
