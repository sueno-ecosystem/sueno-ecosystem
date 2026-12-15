import { TRIGGER_TAGS, type TriggerTagSlug } from "@galene/shared";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { GaleneColors } from "@/constants/theme";
import { TRIGGER_TAG_LABELS, useLocale } from "@/lib/i18n";
import type { JournalMood } from "@/lib/journal";

const MOODS: { key: JournalMood; es: string; en: string }[] = [
  { key: "awake", es: "Despierta", en: "Awake" },
  { key: "restless", es: "Inquieta", en: "Restless" },
  { key: "calm", es: "En calma", en: "Calm" },
  { key: "relieved", es: "Más liviana", en: "Lighter" },
];

export function JournalComposerModal({
  visible,
  onClose,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  onSave: (input: {
    text: string;
    tags: TriggerTagSlug[];
    mood: JournalMood;
  }) => Promise<void>;
}) {
  const { isEn } = useLocale();
  const [text, setText] = useState("");
  const [mood, setMood] = useState<JournalMood>("awake");
  const [selectedTags, setSelectedTags] = useState<TriggerTagSlug[]>([]);
  const [saving, setSaving] = useState(false);

  const toggleTag = (slug: TriggerTagSlug) => {
    setSelectedTags((prev) =>
      prev.includes(slug) ? prev.filter((t) => t !== slug) : [...prev, slug]
    );
  };

  const handleSave = async () => {
    if (!text.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({ text: text.trim(), tags: selectedTags, mood });
      if (Platform.OS !== "web") {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
          () => {}
        );
      }
      setText("");
      setSelectedTags([]);
      setMood("awake");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.root}
      >
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={styles.cancelText}>
              {isEn ? "Cancel" : "Cancelar"}
            </Text>
          </Pressable>
          <Text style={styles.headerTitle}>
            {isEn ? "4am Journal" : "Diario de las 4am"}
          </Text>
          <Pressable
            onPress={handleSave}
            disabled={!text.trim() || saving}
            style={[
              styles.saveBtn,
              (!text.trim() || saving) && styles.saveBtnDisabled,
            ]}
          >
            <Text style={styles.saveText}>
              {saving
                ? isEn
                  ? "Saving…"
                  : "Guardando…"
                : isEn
                  ? "Save"
                  : "Guardar"}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.privacyBanner}>
            <Text style={styles.privacyText}>
              {isEn
                ? "Private on this device. Your words are never sent to our servers."
                : "Privado en este dispositivo. Lo que escribes nunca sale de tu teléfono."}
            </Text>
          </View>

          <Text style={styles.prompt}>
            {isEn
              ? "What are you carrying tonight?"
              : "¿Qué estás cargando esta noche?"}
          </Text>

          <TextInput
            multiline
            autoFocus
            value={text}
            onChangeText={setText}
            placeholder={
              isEn
                ? "Let it out here, without judging it…"
                : "Déjalo aquí, sin juzgarlo ni buscar soluciones ahora…"
            }
            placeholderTextColor={GaleneColors.brumaMuted}
            style={styles.input}
            textAlignVertical="top"
          />

          <Text style={styles.sectionLabel}>
            {isEn ? "HOW YOU FEEL RIGHT NOW" : "CÓMO TE SIENTES AHORA"}
          </Text>
          <View style={styles.chipRow}>
            {MOODS.map((m) => {
              const active = mood === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => setMood(m.key)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {isEn ? m.en : m.es}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>
            {isEn
              ? "OPTIONAL TRIGGERS (STAY LOCAL)"
              : "DETONANTES OPCIONALES (SE QUEDAN AQUÍ)"}
          </Text>
          <View style={styles.chipRow}>
            {TRIGGER_TAGS.map((tag) => {
              const active = selectedTags.includes(tag.slug);
              const label = TRIGGER_TAG_LABELS[tag.slug];
              return (
                <Pressable
                  key={tag.slug}
                  onPress={() => toggleTag(tag.slug)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {isEn ? label.en : label.es}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: GaleneColors.nocheDeep,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "ios" ? 18 : 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.border,
  },
  cancelText: {
    color: GaleneColors.bruma,
    fontSize: 15,
  },
  headerTitle: {
    color: GaleneColors.marfil,
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.4,
  },
  saveBtn: {
    backgroundColor: GaleneColors.luna,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  saveBtnDisabled: {
    opacity: 0.4,
  },
  saveText: {
    color: GaleneColors.nocheDeep,
    fontSize: 13,
    fontWeight: "600",
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 20,
    paddingBottom: 48,
  },
  privacyBanner: {
    backgroundColor: GaleneColors.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 20,
  },
  privacyText: {
    color: GaleneColors.bruma,
    fontSize: 12,
    lineHeight: 18,
  },
  prompt: {
    color: GaleneColors.marfil,
    fontSize: 22,
    fontWeight: "400",
    marginBottom: 12,
  },
  input: {
    minHeight: 160,
    color: GaleneColors.marfil,
    fontSize: 16,
    lineHeight: 24,
    backgroundColor: GaleneColors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: GaleneColors.border,
    padding: 16,
    marginBottom: 24,
  },
  sectionLabel: {
    color: GaleneColors.lunaSoft,
    fontSize: 11,
    fontWeight: "600",
    letterSpacing: 1.8,
    marginBottom: 10,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 20,
  },
  chip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.borderStrong,
    backgroundColor: GaleneColors.surface,
  },
  chipActive: {
    borderColor: GaleneColors.luna,
    backgroundColor: GaleneColors.lunaGlow,
  },
  chipText: {
    color: GaleneColors.bruma,
    fontSize: 13,
  },
  chipTextActive: {
    color: GaleneColors.marfil,
    fontWeight: "500",
  },
});
