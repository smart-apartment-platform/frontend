import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, space } from './theme';

/** Thay `<select>` nhiều lựa chọn của web: nhãn + các chip xuống dòng, chọn một. */
export function ChonMot<T extends string>({ label, value, options, onChange, mode = 'chips' }: {
  label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void;
  /** Dùng cho danh sách dài (vd audit actions), tránh đẩy các trường phía dưới ra khỏi màn hình. */
  mode?: 'chips' | 'dialog';
}) {
  const [mo, setMo] = useState(false);
  const selected = options.find(o => o.value === value)?.label ?? 'Chưa chọn';

  if (mode === 'dialog') return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <Pressable onPress={() => setMo(true)} style={s.selector} accessibilityRole="button" accessibilityLabel={label}>
        <Text style={[s.selectorText, !value && s.placeholder]} numberOfLines={2}>{selected}</Text>
        <Text style={s.chevron}>⌄</Text>
      </Pressable>
      <Modal visible={mo} transparent animationType="slide" onRequestClose={() => setMo(false)}>
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <View style={s.modalHead}>
              <Text style={s.modalTitle}>{label}</Text>
              <Pressable onPress={() => setMo(false)} accessibilityRole="button" accessibilityLabel="Đóng">
                <Text style={s.close}>Đóng</Text>
              </Pressable>
            </View>
            <ScrollView style={s.modalList} contentContainerStyle={s.modalListContent} keyboardShouldPersistTaps="handled">
              {options.map(o => {
                const on = o.value === value;
                return (
                  <Pressable key={o.value} onPress={() => { onChange(o.value); setMo(false); }} style={[s.option, on && s.optionOn]}>
                    <Text style={[s.optionText, on && s.optionTextOn]}>{o.label}</Text>
                    {on && <Text style={s.check}>✓</Text>}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );

  return (
    <View style={s.field}>
      <Text style={s.label}>{label}</Text>
      <View style={s.wrap}>
        {options.map(o => {
          const on = o.value === value;
          return (
            <Pressable key={o.value} onPress={() => onChange(o.value)} style={[s.chip, on && s.chipOn]}>
              <Text style={[s.chipText, on && s.chipTextOn]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  field: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  chip: { paddingHorizontal: space.md, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  chipOn: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  chipText: { fontSize: 14, color: colors.text },
  chipTextOn: { color: colors.primary, fontWeight: '600' },
  selector: { minHeight: 48, paddingHorizontal: space.md, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  selectorText: { flex: 1, fontSize: 14, color: colors.text },
  placeholder: { color: colors.textMuted },
  chevron: { fontSize: 22, color: colors.textSecondary, lineHeight: 20 },
  modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15, 23, 42, 0.45)' },
  modalCard: { maxHeight: '82%', backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.md, gap: space.sm },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border },
  modalTitle: { fontSize: 17, fontWeight: '700', color: colors.text, flex: 1 },
  close: { color: colors.primary, fontWeight: '600', padding: space.sm },
  modalList: { flexGrow: 0 },
  modalListContent: { gap: space.xs, paddingVertical: space.xs },
  option: { minHeight: 44, paddingHorizontal: space.md, paddingVertical: 10, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  optionOn: { backgroundColor: colors.primaryLight },
  optionText: { flex: 1, fontSize: 14, color: colors.text },
  optionTextOn: { color: colors.primary, fontWeight: '600' },
  check: { color: colors.primary, fontSize: 18, fontWeight: '700' },
});
