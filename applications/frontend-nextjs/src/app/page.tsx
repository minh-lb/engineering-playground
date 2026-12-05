import { redirect } from "next/navigation";

import { authRoutes } from "@/modules/auth";

export default function HomePage() {
  redirect(authRoutes.dashboard);
}
