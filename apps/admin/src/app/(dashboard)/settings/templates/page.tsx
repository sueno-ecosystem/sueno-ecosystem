import { getAdminSession } from "@/lib/auth";
import { getEmailConfig } from "@/lib/settings";
import { EmailTemplatesEditor } from "@/components/settings/EmailTemplatesEditor";

export const dynamic = "force-dynamic";

export default async function EmailTemplatesPage() {
  const [session, { templates, sender }] = await Promise.all([
    getAdminSession(),
    getEmailConfig(),
  ]);
  const canEdit =
    session.status === "ok" && (session.role === "owner" || session.role === "editor");

  return (
    <EmailTemplatesEditor
      initialTemplates={templates}
      initialSender={sender}
      canEdit={canEdit}
    />
  );
}
