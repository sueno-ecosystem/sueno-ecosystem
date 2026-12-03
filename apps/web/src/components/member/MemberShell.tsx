import Link from "next/link";
import {
  MemberHeader,
  type MemberNavSection,
} from "@/components/shared/MemberHeader";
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

      <div className="flex-1">{children}</div>

      <footer className="ma-meta mt-24 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E0D6] px-[max(24px,4vw)] py-7">
        <span>
          © [LLC] · Galene acompaña, no diagnostica. Si algo te preocupa, habla con tu médica.
        </span>
        <span className="flex items-center gap-3">
          <Link href="/privacy" className="no-underline hover:underline">
            Privacidad
          </Link>
          <span>·</span>
          <span>soporte@galenesleep.com</span>
        </span>
      </footer>
    </div>
  );
}
