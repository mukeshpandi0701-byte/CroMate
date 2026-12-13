import { notFound } from "next/navigation";
import { Auth, type actions } from "@/features/auth";
import { Workspace } from "@/components/workspace";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path: string[] }>;
  searchParams: Promise<{ expired?: string }>;
}) {
  const page = (await params).path.join("/");
  if (["login", "register", "forgot-password", "reset"].includes(page))
    return (
      <Auth
        action={page as keyof typeof actions}
        expired={!!(await searchParams).expired}
      />
    );
  if (
    ![
      "dashboard",
      "nutrition",
      "nutrition/macros",
      "nutrition/micros",
      "food",
      "diary",
      "recipes",
      "progress",
      "workouts",
      "sleep",
      "hydration",
      "profile",
      "settings",
      "onboarding",
    ].includes(page)
  )
    notFound();
  return <Workspace />;
}
