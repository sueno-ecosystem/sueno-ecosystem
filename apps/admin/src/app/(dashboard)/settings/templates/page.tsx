import { getAdminSession } from "@/lib/auth";
import { getEmailTemplates } from "@/lib/settings";
import { EmailTemplatesEditor } from "@/components/settings/EmailTemplatesEditor";

export const dynamic = "force-dynamic";

export default async function EmailTemplatesPage() {
  const [session, templates] = await Promise.all([getAdminSession(), getEmailTemplates()]);
  const canEdit =
    session.status === "ok" && (session.role === "owner" || session.role === "editor");

  return <EmailTemplatesEditor initialTemplates={templates} canEdit={canEdit} />;
}
