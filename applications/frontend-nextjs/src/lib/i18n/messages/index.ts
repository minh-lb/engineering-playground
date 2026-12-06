import type { Locale } from "../locale";
import { common as commonEn } from "./en/common";
import { dashboard as dashboardEn } from "./en/dashboard";
import { login as loginEn } from "./en/login";
import { common as commonVi } from "./vi/common";
import { dashboard as dashboardVi } from "./vi/dashboard";
import { login as loginVi } from "./vi/login";

const vi = { ...commonVi, ...loginVi, ...dashboardVi };
const en: typeof vi = { ...commonEn, ...loginEn, ...dashboardEn };

export const messages: Record<Locale, typeof vi> = { vi, en };
