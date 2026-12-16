import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createServiceClient, isServiceRoleConfigured, logAdminAudit } from "@/lib/supabase/service";
import { deleteVideoMediaObjects } from "@/lib/media/r2";

const NO_STORE = { "Cache-Control": "private, no-store" };
const UuidSchema = z.string().uuid();

/**
 * Owner-only video deletion endpoint.
 * Raw client DELETE on public.videos is revoked; this route verifies owner role,
 * removes R2 objects (video in members/public bucket + poster & captions in public bucket),
 * deletes the DB row, and logs to audit_log.
 */
export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return Response.json(
      { error: "Server storage or database is not configured." },
      { status: 503, headers: NO_STORE }
    );
  }

  const { id } = await context.params;
  const parsedId = UuidSchema.safeParse(id);
  if (!parsedId.success) {
    return Response.json({ error: "Invalid video ID." }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();
  if (authErr || !user) {
    return Response.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
  }

  const { data: adminRow } = await supabase
    .from("admins")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (adminRow?.role !== "owner") {
    return Response.json(
      { error: "Only owners can delete videos." },
      { status: 403, headers: NO_STORE }
    );
  }

  const service = createServiceClient();
  const { data: video, error: loadErr } = await service
    .from("videos")
    .select("*")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (loadErr) {
    return Response.json({ error: "Failed to load video." }, { status: 500, headers: NO_STORE });
  }
  if (!video) {
    return Response.json({ error: "Video not found." }, { status: 404, headers: NO_STORE });
  }

  const r2Result = await deleteVideoMediaObjects({
    videoKey: video.video_key,
    access: video.access === "free" ? "free" : "members",
    posterKey: video.poster_key,
    captionsKey: video.captions_key,
    captionsEsKey: video.captions_es_key,
  });

  const { error: delErr } = await service
    .from("videos")
    .delete()
    .eq("id", video.id);

  if (delErr) {
    console.error(JSON.stringify({ event: "video_delete_db_error", code: delErr.code ?? "unknown" }));
    return Response.json(
      { error: "Failed to delete video record." },
      { status: 500, headers: NO_STORE }
    );
  }

  await logAdminAudit({
    actor: user.id,
    tableName: "videos",
    rowId: video.id,
    action: "DELETE_VIDEO",
    oldData: video,
    newData: { r2_deleted: r2Result.deleted, r2_failed: r2Result.failed },
  });

  console.info(
    JSON.stringify({
      event: "video_deleted",
      video_id: video.id,
      r2_deleted_count: r2Result.deleted.length,
      r2_failed_count: r2Result.failed.length,
    })
  );

  return Response.json(
    { ok: true, r2Deleted: r2Result.deleted.length, r2Failed: r2Result.failed.length },
    { headers: NO_STORE }
  );
}
