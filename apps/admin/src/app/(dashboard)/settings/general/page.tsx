import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { getMembershipEnabled } from "@/lib/settings";
import { MembershipSwitchPanel } from "@/components/settings/MembershipSwitchPanel";

export const dynamic = "force-dynamic";

export default async function GeneralSettingsPage() {
  const [session, membershipEnabled] = await Promise.all([
    getAdminSession(),
    getMembershipEnabled(),
  ]);

  if (session.status !== "ok" || session.role !== "owner") {
    redirect("/");
  }

  return (
    <MembershipSwitchPanel
      initialEnabled={membershipEnabled}
      isOwner={session.role === "owner"}
    />
  );
}
