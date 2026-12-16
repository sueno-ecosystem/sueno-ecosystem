"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@galene/shared";

type TestimonialRow = Database["public"]["Tables"]["testimonials"]["Row"];

const UuidSchema = z.string().uuid();

const safeTestimonialImageKey = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) =>
      v === "" ||
      (!v.includes("..") &&
        /^testimonials\/[a-zA-Z0-9_-]+\/[a-zA-Z0-9_.-]+\.(?:jpg|jpeg|png|webp|avif|gif|heic)$/i.test(
          v
        )),
    "Clave de imagen no válida."
  );

const TestimonialToneSchema = z.enum(["noche", "bruma", "alba", "piedra", "pizarra"]);
const TestimonialStatusSchema = z.enum(["draft", "published", "archived"]);

const TestimonialPayloadSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre es obligatorio.").max(80),
    quote_es: z.string().trim().min(1, "El testimonio en español es obligatorio.").max(400),
    quote_en: z.string().trim().max(400).optional().default(""),
    context_es: z.string().trim().max(120).optional().default(""),
    context_en: z.string().trim().max(120).optional().default(""),
    tone: TestimonialToneSchema.optional().default("noche"),
    image_key: safeTestimonialImageKey.nullable().optional(),
    status: TestimonialStatusSchema.optional().default("draft"),
  })
  .strict();

const ReorderTestimonialsSchema = z
  .object({
    orderedIds: z.array(UuidSchema).min(1).max(100),
  })
  .strict();

async function requireEditor() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado.");
  const { data: canEdit } = await supabase.rpc("can_edit");
  if (!canEdit) throw new Error("Sin permisos de edición.");
  return { supabase, user };
}

async function requireOwner() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("No autenticado.");
  const { data: role } = await supabase.rpc("admin_role");
  if (role !== "owner") throw new Error("Solo el propietario puede eliminar testimonios.");
  return { supabase, user };
}

export async function createTestimonialAction(
  input: z.input<typeof TestimonialPayloadSchema>
): Promise<{ ok: true; testimonial: TestimonialRow } | { ok: false; error: string }> {
  try {
    const { supabase, user } = await requireEditor();
    const parsed = TestimonialPayloadSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
    }

    const { data: lastRow } = await supabase
      .from("testimonials")
      .select("position")
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();

    const nextPosition = typeof lastRow?.position === "number" ? lastRow.position + 1 : 0;
    const d = parsed.data;

    const { data, error } = await supabase
      .from("testimonials")
      .insert({
        name: d.name,
        quote_es: d.quote_es,
        quote_en: d.quote_en,
        context_es: d.context_es,
        context_en: d.context_en,
        tone: d.tone,
        image_key: d.image_key ? d.image_key : null,
        status: d.status,
        position: nextPosition,
        updated_by: user.id,
      })
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "No se pudo crear el testimonio." };
    }

    revalidatePath("/testimonials");
    return { ok: true, testimonial: data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Error inesperado." };
  }
}

export async function updateTestimonialAction(
  id: string,
  input: z.input<typeof TestimonialPayloadSchema>
): Promise<{ ok: true; testimonial: TestimonialRow } | { ok: false; error: string }> {
  try {
    const { supabase, user } = await requireEditor();
    const idParsed = UuidSchema.safeParse(id);
    if (!idParsed.success) return { ok: false, error: "ID inválido." };

    const parsed = TestimonialPayloadSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos." };
    }

    const d = parsed.data;
    const { data, error } = await supabase
      .from("testimonials")
      .update({
        name: d.name,
        quote_es: d.quote_es,
        quote_en: d.quote_en,
        context_es: d.context_es,
        context_en: d.context_en,
        tone: d.tone,
        image_key: d.image_key ? d.image_key : null,
        status: d.status,
        updated_by: user.id,
      })
      .eq("id", idParsed.data)
      .select("*")
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? "No se pudo guardar el testimonio." };
    }

    revalidatePath("/testimonials");
    return { ok: true, testimonial: data };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Error inesperado." };
  }
}

export async function reorderTestimonialsAction(
  input: z.input<typeof ReorderTestimonialsSchema>
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase, user } = await requireEditor();
    const parsed = ReorderTestimonialsSchema.safeParse(input);
    if (!parsed.success) {
      return { ok: false, error: "Orden inválido." };
    }

    const results = await Promise.all(
      parsed.data.orderedIds.map((id, idx) =>
        supabase
          .from("testimonials")
          .update({ position: idx, updated_by: user.id })
          .eq("id", id)
      )
    );

    const failed = results.find((r) => r.error);
    if (failed?.error) {
      return { ok: false, error: failed.error.message };
    }

    revalidatePath("/testimonials");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Error inesperado." };
  }
}

export async function deleteTestimonialAction(
  id: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { supabase } = await requireOwner();
    const idParsed = UuidSchema.safeParse(id);
    if (!idParsed.success) return { ok: false, error: "ID inválido." };

    const { error } = await supabase
      .from("testimonials")
      .delete()
      .eq("id", idParsed.data);

    if (error) {
      return { ok: false, error: error.message };
    }

    revalidatePath("/testimonials");
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Error inesperado." };
  }
}
