import {
  MemberHeader,
  type MemberNavSection,
} from "@/components/shared/MemberHeader";
import { FooterV3 } from "@/components/v3/FooterV3";
import "@/app/member-area.css";

export function MemberShell({
  active,
  firstName,
  storeEnabled,
  isSignedIn = true,
  children,
}: {
  active: MemberNavSection;
  firstName: string | null;
  storeEnabled: boolean;
  isSignedIn?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="ma-pg">
      <MemberHeader
        active={active}
        firstName={firstName}
        storeEnabled={storeEnabled}
        isSignedIn={isSignedIn}
      />

      <div className="flex-1 pb-20">{children}</div>

      <FooterV3 />
    </div>
  );
}
