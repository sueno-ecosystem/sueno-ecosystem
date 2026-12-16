import React, { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { GaleneColors, GaleneFonts } from "@/constants/theme";

export interface DropdownOption {
  value: string;
  label: string;
}

export function FilterDropdown({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: string;
  options: DropdownOption[];
  onChange: (next: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value) ?? options[0];
  const isFiltered = value !== "all";

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        style={[styles.pill, isFiltered && styles.pillActive]}
      >
        <Text
          style={[styles.pillLabel, isFiltered && styles.pillLabelActive]}
          numberOfLines={1}
        >
          {title}: {current?.label}
        </Text>
        <Text style={[styles.chevron, isFiltered && styles.pillLabelActive]}>
          ▾
        </Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={styles.sheet} onStartShouldSetResponder={() => true}>
            <Text style={styles.sheetTitle}>{title}</Text>
            <ScrollView style={styles.menu} showsVerticalScrollIndicator={false}>
              {options.map((opt) => {
                const active = opt.value === value;
                return (
                  <Pressable
                    key={opt.value}
                    onPress={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    style={[styles.option, active && styles.optionActive]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        active && styles.optionTextActive,
                      ]}
                    >
                      {opt.label}
                    </Text>
                    {active ? <Text style={styles.check}>✓</Text> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    backgroundColor: GaleneColors.marfilCard,
  },
  pillActive: {
    borderColor: GaleneColors.noche,
    backgroundColor: GaleneColors.noche,
  },
  pillLabel: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.ink,
    fontSize: 12.5,
  },
  pillLabelActive: {
    color: GaleneColors.marfil,
  },
  chevron: {
    color: GaleneColors.marea,
    fontSize: 11,
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(31, 35, 64, 0.45)",
    justifyContent: "flex-end",
    padding: 16,
  },
  sheet: {
    backgroundColor: GaleneColors.marfilCard,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: GaleneColors.marfilLine,
    paddingVertical: 18,
    maxHeight: "65%",
  },
  sheetTitle: {
    fontFamily: GaleneFonts.sansMedium,
    color: GaleneColors.lunaDark,
    fontSize: 10.5,
    letterSpacing: 2,
    textTransform: "uppercase",
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: GaleneColors.marfilLine,
  },
  menu: {
    paddingTop: 6,
  },
  option: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  optionActive: {
    backgroundColor: GaleneColors.marfilSoft,
  },
  optionText: {
    fontFamily: GaleneFonts.sans,
    color: GaleneColors.ink,
    fontSize: 15,
  },
  optionTextActive: {
    fontFamily: GaleneFonts.sansMedium,
  },
  check: {
    color: GaleneColors.lunaDark,
    fontSize: 15,
  },
});
