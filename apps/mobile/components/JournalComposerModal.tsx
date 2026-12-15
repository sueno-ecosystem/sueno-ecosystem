import { TRIGGER_TAGS, type Pillar, type TriggerTagSlug } from "@galene/shared";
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

const PILLAR_GROUPS: { pillar: Pillar; es: string; en: string }[] = [
  { pillar: "mind", es: "Mente", en: "Mind" },
  { pillar: "environment", es: "Entorno", en: "Environment" },
  { pillar: "knowledge", es: "Hábitos", en: "Habits" },
  { pillar: "clothes", es: "Ropa y cuerpo", en: "Sleepwear" },
  { pillar: "wearables", es: "Reloj y trackers", en: "Trackers" },
  { pillar: "medications", es: "Medicación", en: "Medication" },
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
  const [moodOpen, setMoodOpen] = useState(false);
  const [triggersOpen, setTriggersOpen] = useState(false);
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
      setMoodOpen(false);
      setTriggersOpen(false);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const currentMood = MOODS.find((m) => m.key === mood) ?? MOODS[0];
  const triggerSummary =
    selectedTags.length === 0
      ? isEn
        ? "None selected"
        : "Ninguno"
      : selectedTags.length === 1
        ? isEn
          ? TRIGGER_TAG_LABELS[selectedTags[0]].en
          : TRIGGER_TAG_LABELS[selectedTags[0]].es
        : isEn
          ? `${selectedTags.length} selected`
          : `${selectedTags.length} seleccionados`;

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

          {/* Dropdown 1: Mood */}
          <View style={styles.dropdownBlock}>
            <Pressable
              onPress={() => {
                setMoodOpen((v) => !v);
                setTriggersOpen(false);
              }}
              style={styles.dropdownTrigger}
            >
              <View>
                <Text style={styles.dropdownLabel}>
                  {isEn ? "HOW YOU FEEL" : "CÓMO TE SIENTES"}
                </Text>
                <Text style={styles.dropdownValue}>
                  {isEn ? currentMood.en : currentMood.es}
                </Text>
              </View>
              <Text style={styles.chevron}>{moodOpen ? "▴" : "▾"}</Text>
            </Pressable>

            {moodOpen && (
              <View style={styles.dropdownMenu}>
                {MOODS.map((m) => {
                  const active = mood === m.key;
                  return (
                    <Pressable
                      key={m.key}
                      onPress={() => {
                        setMood(m.key);
                        setMoodOpen(false);
                      }}
                      style={[
                        styles.dropdownOption,
                        active && styles.dropdownOptionActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.dropdownOptionText,
                          active && styles.dropdownOptionTextActive,
                        ]}
                      >
                        {isEn ? m.en : m.es}
                      </Text>
                      {active ? <Text style={styles.check}>✓</Text> : null}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Dropdown 2: Optional Triggers grouped by category */}
          <View style={styles.dropdownBlock}>
            <Pressable
              onPress={() => {
                setTriggersOpen((v) => !v);
                setMoodOpen(false);
              }}
              style={styles.dropdownTrigger}
            >
              <View style={styles.dropdownTriggerCopy}>
                <Text style={styles.dropdownLabel}>
                  {isEn ? "OPTIONAL TRIGGERS" : "DETONANTES OPCIONALES"}
                </Text>
                <Text style={styles.dropdownValue} numberOfLines={1}>
                  {triggerSummary}
                </Text>
              </View>
              <Text style={styles.chevron}>{triggersOpen ? "▴" : "▾"}</Text>
            </Pressable>

            {triggersOpen && (
              <View style={styles.dropdownMenu}>
                {PILLAR_GROUPS.map((group) => {
                  const groupTags = TRIGGER_TAGS.filter(
                    (t) => t.pillar === group.pillar
                  );
                  if (groupTags.length === 0) return null;
                  return (
                    <View key={group.pillar} style={styles.groupBlock}>
                      <Text style={styles.groupTitle}>
                        {isEn ? group.en : group.es}
                      </Text>
                      {groupTags.map((tag) => {
                        const active = selectedTags.includes(tag.slug);
                        const label = TRIGGER_TAG_LABELS[tag.slug];
                        return (
                          <Pressable
                            key={tag.slug}
                            onPress={() => toggleTag(tag.slug)}
                            style={[
                              styles.dropdownOption,
                              active && styles.dropdownOptionActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.dropdownOptionText,
                                active && styles.dropdownOptionTextActive,
                              ]}
                            >
                              {isEn ? label.en : label.es}
                            </Text>
                            {active ? <Text style={styles.check}>✓</Text> : null}
                          </Pressable>
                        );
                      })}
                    </View>
                  );
                })}
              </View>
            )}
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
    minHeight: 200,
    marginBottom: 24,
  },
  paperWrapFocused: {
    borderColor: GaleneColors.lunaBorder,
  },
  input: {
    minHeight: 164,
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marfil,
    fontSize: 16,
    lineHeight: 26,
  },
  dropdownBlock: {
    marginBottom: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: GaleneColors.hairline,
    backgroundColor: GaleneColors.nocheDeep,
    overflow: "hidden",
  },
  dropdownTrigger: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  dropdownTriggerCopy: {
    flex: 1,
    paddingRight: 12,
  },
  dropdownLabel: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaSoft,
    fontSize: 9.5,
    letterSpacing: 2,
    marginBottom: 3,
  },
  dropdownValue: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.marfil,
    fontSize: 14.5,
  },
  chevron: {
    color: GaleneColors.brumaMuted,
    fontSize: 14,
  },
  dropdownMenu: {
    borderTopWidth: 1,
    borderTopColor: GaleneColors.hairline,
    paddingVertical: 6,
  },
  groupBlock: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  groupTitle: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.brumaMuted,
    fontSize: 10,
    letterSpacing: 1.8,
    textTransform: "uppercase",
    paddingHorizontal: 18,
    paddingBottom: 4,
  },
  dropdownOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 11,
  },
  dropdownOptionActive: {
    backgroundColor: GaleneColors.lunaWash,
  },
  dropdownOptionText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.bruma,
    fontSize: 14,
  },
  dropdownOptionTextActive: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.marfil,
  },
  check: {
    color: GaleneColors.lunaSoft,
    fontSize: 14,
  },
});
