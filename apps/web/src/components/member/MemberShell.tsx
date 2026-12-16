import {
  MemberHeader,
  type MemberNavSection,
} from "@/components/shared/MemberHeader";
import { FooterV3 } from "@/components/v3/FooterV3";
import { getRequestLocale } from "@/lib/i18n-server";
import "@/app/member-area.css";

export async function MemberShell({
  active,
  firstName,
  avatarUrl = null,
  storeEnabled,
  isSignedIn = true,
  children,
}: {
  active: MemberNavSection;
  firstName: string | null;
  avatarUrl?: string | null;
  storeEnabled: boolean;
  isSignedIn?: boolean;
  children: React.ReactNode;
}) {
  const locale = await getRequestLocale();

  return (
    <div className="ma-pg">
      <MemberHeader
        active={active}
        firstName={firstName}
        avatarUrl={avatarUrl}
        storeEnabled={storeEnabled}
        isSignedIn={isSignedIn}
        locale={locale}
      />

      <div className="flex-1 pb-20">{children}</div>

      <FooterV3 locale={locale} />
    </div>
  );
}
