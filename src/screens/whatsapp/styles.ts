import { StyleSheet } from 'react-native';
import { theme, borderRadius } from '../../constants/theme';
import { workspaceUi } from '../../constants/layout';

const gap = theme.spacing;
export const styles = StyleSheet.create({
  page: {
    width: '100%',
    maxWidth: 1512,
    alignSelf: 'center',
    padding: workspaceUi.pageGutter,
    paddingBottom: gap['4xl'],
  },
  phone: { padding: workspaceUi.phoneGutter },
  stack: { gap: gap.md },
  group: { gap: gap.xs },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: gap.sm },
  spread: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: gap.sm,
  },
  field: { flexGrow: 1, flexBasis: 140 },
  multiline: { minHeight: 108, textAlignVertical: 'top' },
  bubble: { gap: gap.sm, borderWidth: 1, borderRadius: borderRadius.lg, padding: gap.md, maxWidth: '92%' },
  caption: { ...theme.typography.caption, fontSize: 13, lineHeight: 18 },
  body: { ...theme.typography.bodySmall, fontSize: 15, lineHeight: 21 },
  name: { ...theme.typography.label, fontWeight: '700', fontSize: 15 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: borderRadius.md,
    padding: gap.md,
    gap: gap.sm,
  },
  qr: { width: 244, height: 244, maxWidth: '100%', alignSelf: 'center', borderRadius: borderRadius.md },
  cell: { flex: 1, minWidth: 0, gap: gap.xs },
  contact: { flex: 1.45, minWidth: 0, gap: gap.xs },
  actions: {
    width: 280,
    flexDirection: 'row',
    gap: gap.xs,
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  line: { borderBottomWidth: 1, paddingVertical: gap.md, paddingHorizontal: gap.md, gap: gap.sm },
  columns: { flexDirection: 'row', alignItems: 'center' },
  empty: { padding: gap.xl, alignItems: 'center', gap: gap.sm },
  label: { minWidth: 74, fontWeight: '600' },
  foot: { paddingTop: gap.md },
});
