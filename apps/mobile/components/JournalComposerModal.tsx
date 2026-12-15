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
import { GaleneColors, GaleneFonts, webNoOutline } from "@/constants/theme";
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
  const [focused, setFocused] = useState(false);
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
        {/* Hairline editorial header */}
        <View style={styles.header}>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={styles.cancelText}>
              {isEn ? "Close" : "Cerrar"}
            </Text>
          </Pressable>
          <Text style={styles.headerBrand}>
            {isEn ? "THE 4AM JOURNAL" : "DIARIO DE LAS 4AM"}
          </Text>
          <Pressable
            onPress={handleSave}
            disabled={!text.trim() || saving}
            style={({ pressed }) => [
              styles.saveBtn,
              (!text.trim() || saving) && styles.saveBtnDisabled,
              pressed && styles.pressed,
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
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.prompt}>
            {isEn
              ? "What are you carrying tonight?"
              : "¿Qué estás cargando esta noche?"}
          </Text>

          <Text style={styles.privacyCaption}>
            {isEn
              ? "Stays only on this device · never uploaded"
              : "Se queda solo en este teléfono · nunca se sube"}
          </Text>

          <View
            style={[
              styles.paperWrap,
              focused && styles.paperWrapFocused,
            ]}
          >
            <TextInput
              multiline
              autoFocus
              value={text}
              onChangeText={setText}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder={
                isEn
                  ? "Write it down without trying to solve it right now…"
                  : "Déjalo aquí, sin juzgarlo ni buscar soluciones ahora…"
              }
              placeholderTextColor={GaleneColors.brumaMuted}
              selectionColor={GaleneColors.lunaSoft}
              style={[styles.input, webNoOutline]}
              textAlignVertical="top"
            />
          </View>

          <View style={styles.divider} />

          <Text style={styles.sectionLabel}>
            {isEn ? "HOW YOU FEEL" : "CÓMO TE SIENTES"}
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
            {isEn ? "OPTIONAL TRIGGERS" : "DETONANTES OPCIONALES"}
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
    backgroundColor: GaleneColors.noche,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 22,
    paddingTop: Platform.OS === "ios" ? 18 : 16,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.hairline,
  },
  cancelText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 14,
  },
  headerBrand: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 10,
    letterSpacing: 2.4,
  },
  saveBtn: {
    borderWidth: 1,
    borderColor: GaleneColors.luna,
    backgroundColor: GaleneColors.lunaWash,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
  },
  saveBtnDisabled: {
    opacity: 0.35,
  },
  saveText: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  pressed: {
    opacity: 0.72,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 56,
  },
  prompt: {
    fontFamily: GaleneFonts.serifItalic,
    color: GaleneColors.marfil,
    fontSize: 31,
    lineHeight: 37,
  },
  privacyCaption: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.brumaMuted,
    fontSize: 12,
    marginTop: 6,
    marginBottom: 22,
  },
  paperWrap: {
    backgroundColor: GaleneColors.nocheDeep,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: GaleneColors.hairline,
    padding: 18,
    minHeight: 190,
  },
  paperWrapFocused: {
    borderColor: GaleneColors.lunaBorder,
  },
  input: {
    minHeight: 154,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marfil,
    fontSize: 16,
    lineHeight: 26,
  },
  divider: {
    height: 1,
    backgroundColor: GaleneColors.hairline,
    marginVertical: 26,
  },
  sectionLabel: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.brumaMuted,
    fontSize: 10,
    letterSpacing: 2.2,
    marginBottom: 12,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 24,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.hairlineStrong,
    backgroundColor: "transparent",
  },
  chipActive: {
    borderColor: GaleneColors.luna,
    backgroundColor: GaleneColors.lunaWash,
  },
  chipText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 13,
  },
  chipTextActive: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
  },
});
