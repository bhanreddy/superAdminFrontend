import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ScrollViewProps,
} from 'react-native';
import {
  School,
  ClipboardCheck,
  FileInput,
  UploadCloud,
  BookOpen,
  CreditCard,
  Receipt,
  Wallet,
  Banknote,
  Building2,
  ContactRound,
  Inbox,
  Target,
  BarChart3,
  MessageSquarePlus,
  Link2,
  MapPin,
  MessagesSquare,
  Users,
  BookOpenCheck,
  QrCode,
  GraduationCap,
  Boxes,
  Headphones,
  ListChecks,
  MessageCircle,
  Store,
  Server,
  ShieldCheck,
  ScrollText,
  DatabaseBackup,
  Settings,
  Bell,
  Rocket,
  Network,
  FileSpreadsheet,
  History,
  Image,
  Search,
  Star,
  X,
  LayoutGrid,
  List,
} from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { fieldFrameProps } from '../../components/ui/liquidMaterial';
import { Card } from '../../components/ui/Card';
import { getCardTone, type CardTone } from '../../constants/experienceColors';
import { borderRadius, theme, workspaceUi } from '../../constants/theme';
import { workspaceTones } from '../../constants/workspaceDesign';
import { useTheme } from '../../contexts/ThemeContext';
import { EmptyNote, useDashboardPalette } from './DashboardPrimitives';
import type { Workspace as CompanyWorkspace } from './dashboardWorkspaces';
import { salesIcons, salesCategories, type SalesWorkspace } from '../sales/salesWorkspaces';
import { useWorkspacePreferences } from './useWorkspacePreferences';

type Workspace = SalesWorkspace | CompanyWorkspace;

const icons = {
  ...salesIcons,
  School,
  ClipboardCheck,
  FileInput,
  UploadCloud,
  BookOpen,
  CreditCard,
  Receipt,
  Wallet,
  Banknote,
  Building2,
  ContactRound,
  Inbox,
  Target,
  BarChart3,
  MessageSquarePlus,
  Link2,
  MapPin,
  MessagesSquare,
  Users,
  BookOpenCheck,
  QrCode,
  GraduationCap,
  Boxes,
  Headphones,
  ListChecks,
  MessageCircle,
  Store,
  Server,
  ShieldCheck,
  ScrollText,
  DatabaseBackup,
  Settings,
  Bell,
  Rocket,
  Network,
  FileSpreadsheet,
  History,
  Image,
};
const tones = {
  ...salesCategories,
  Operations: workspaceTones.schools,
  Finance: workspaceTones.finance,
  Growth: workspaceTones.sales,
  'People & content': workspaceTones.content,
  Administration: workspaceTones.system,
} satisfies Record<Workspace['category'], CardTone>;
const GAP = 12;
type Filter = Workspace['category'] | 'All workspaces' | 'Starred';
type Row = {
  category: Workspace['category'];
  count: number;
  entries: Workspace[];
  first: boolean;
};

const WorkspaceTile = React.memo(function WorkspaceTile({
  entry,
  list,
  starred,
  onStar,
  onNavigate,
}: {
  entry: Workspace;
  list: boolean;
  starred: boolean;
  onStar: (route: string) => void;
  onNavigate: (route: string) => void;
}) {
  const p = useDashboardPalette();
  const { isDark } = useTheme();
  const tone = tones[entry.category];
  const paint = getCardTone(tone, isDark);
  const Icon = icons[entry.icon];
  const star = getCardTone('honey', isDark);
  return (
    <View style={styles.tile}>
      <Card
        noPadding
        accentEdge={false}
        tone={tone}
        accessibilityLabel={`Open ${entry.title}`}
        accessibilityHint={entry.detail}
        onPress={() => onNavigate(entry.route)}
        style={[styles.card, { borderColor: p.line }, list && styles.listCard]}
      >
        <View style={[styles.icon, { backgroundColor: paint.surface }]}>
          <Icon size={21} color={paint.accent} strokeWidth={1.85} />
        </View>
        <View style={[styles.text, list && styles.listText]}>
          <Text style={[styles.title, { color: p.ink }]}>{entry.title}</Text>
          <Text style={[styles.detail, { color: p.muted }]}>
            {entry.detail}
          </Text>
        </View>
      </Card>
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel={
          starred ? `Unstar ${entry.title}` : `Star ${entry.title}`
        }
        accessibilityState={{ selected: starred }}
        aria-pressed={starred}
        onPress={() => onStar(entry.route)}
        hoverColor={star.panel}
        style={({ focused }) => [
          styles.star,
          !list && styles.gridStar,
          focused && { backgroundColor: star.panel },
        ]}
      >
        <Star
          size={17}
          strokeWidth={1.7}
          color={starred ? star.accent : p.icon}
          fill={starred ? star.cover : 'transparent'}
        />
      </MotionPressable>
    </View>
  );
});

export function WorkspaceDirectory({
  entries,
  scope,
  width,
  onNavigate,
  header,
  tabs,
  scrollProps,
}: {
  entries: readonly Workspace[];
  scope: string;
  width: number;
  onNavigate: (route: string) => void;
  header: React.ReactElement;
  tabs: React.ReactElement;
  scrollProps: ScrollViewProps;
}) {
  const p = useDashboardPalette();
  const { isDark } = useTheme();
  const { starred, toggleStar, list, setList, saveFailed } =
    useWorkspacePreferences(scope);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Filter>('All workspaces');
  const [focused, setFocused] = useState(false);
  const input = useRef<TextInput>(null);
  const filters = useRef<ScrollView>(null);
  const phone = width < 600;
  const listLayout = phone || list;
  const columns = listLayout
    ? width >= 840
      ? 2
      : 1
    : Math.min(5, Math.floor((width + GAP) / (200 + GAP)));
  const categories = useMemo(
    () => [...new Set(entries.map((w) => w.category))],
    [entries],
  );
  const choices: Filter[] = ['All workspaces', 'Starred', ...categories];
  const savedCount = entries.filter((w) => starred.includes(w.route)).length;
  const needle = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      entries.filter(
        (w) =>
          (selected === 'All workspaces' ||
            (selected === 'Starred'
              ? starred.includes(w.route)
              : selected === w.category)) &&
          `${w.title} ${w.detail} ${w.category}`.toLowerCase().includes(needle),
      ),
    [entries, needle, selected, starred],
  );
  const rows = useMemo(() => {
    const result: Row[] = [];
    for (const category of categories) {
      const group = matches.filter((w) => w.category === category);
      for (let i = 0; i < group.length; i += columns) {
        result.push({
          category,
          count: group.length,
          first: i === 0,
          entries: group.slice(i, i + columns),
        });
      }
    }
    return result;
  }, [categories, columns, matches]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'web' || typeof document === 'undefined') return;
      function shortcut(event: KeyboardEvent) {
        if (
          event.key !== '/' ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey ||
          event.defaultPrevented
        )
          return;
        if (
          !(event.target instanceof HTMLElement) ||
          event.target.closest(
            'input,textarea,select,[contenteditable="true"],[role="dialog"],dialog',
          )
        )
          return;
        event.preventDefault();
        input.current?.focus();
      }
      document.addEventListener('keydown', shortcut);
      return () => document.removeEventListener('keydown', shortcut);
    }, []),
  );

  const reset = () => {
    setSelected('All workspaces');
    setQuery('');
    filters.current?.scrollTo({ x: 0, animated: false });
  };

  const search = (
    <View style={[styles.tools, !phone && { maxWidth: 420 }]}>
      <View
        {...fieldFrameProps}
        style={[
          styles.search,
          {
            backgroundColor: p.surface,
            borderColor: focused ? p.action : p.line,
          },
        ]}
      >
        <Search size={17} color={p.muted} />
        <TextInput
          ref={input}
          accessibilityLabel="Find a workspace"
          placeholder="Search workspaces…"
          placeholderTextColor={p.muted}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          value={query}
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={() => {
            if (matches.length === 1) onNavigate(matches[0].route);
          }}
          onKeyPress={({ nativeEvent }) => {
            if (nativeEvent.key === 'Escape') {
              setQuery('');
              input.current?.blur();
            }
          }}
          style={[
            styles.input,
            { color: p.ink, fontSize: phone ? 16 : 14 },
            Platform.OS === 'web' && ({ outlineStyle: 'none' } as any),
          ]}
        />
        {query ? (
          <MotionPressable
            accessibilityRole="button"
            accessibilityLabel="Clear workspace search"
            onPress={() => {
              setQuery('');
              input.current?.focus();
            }}
            style={styles.control}
          >
            <X size={16} color={p.muted} />
          </MotionPressable>
        ) : (
          Platform.OS === 'web' &&
          !phone && (
            <Text
              style={[
                styles.key,
                {
                  color: p.muted,
                  borderColor: p.line,
                  backgroundColor: p.canvas,
                },
              ]}
            >
              /
            </Text>
          )
        )}
      </View>
      {!phone && (
        <View
          style={[
            styles.switch,
            { borderColor: p.line, backgroundColor: p.surface },
          ]}
        >
          {[LayoutGrid, List].map((Icon, i) => {
            const active = list === (i === 1);
            return (
              <MotionPressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={i === 0 ? 'Grid view' : 'List view'}
                accessibilityState={{ selected: active }}
                aria-pressed={active}
                onPress={() => setList(i === 1)}
                style={styles.control}
              >
                <View
                  style={[
                    styles.switchIcon,
                    active && { backgroundColor: p.inset },
                  ]}
                >
                  <Icon size={17} color={active ? p.action : p.muted} />
                </View>
              </MotionPressable>
            );
          })}
        </View>
      )}
    </View>
  );
  const filterButtons = choices.map((choice) => {
    const active = choice === selected;
    const color = active ? p.onSelected : p.muted;
    return (
      <MotionPressable
        key={choice}
        accessibilityRole="button"
        accessibilityLabel={`Filter ${choice}`}
        accessibilityState={{ selected: active }}
        aria-pressed={active}
        onPress={() => setSelected(choice)}
        style={styles.filterTarget}
      >
        <View
          style={[
            styles.filter,
            !phone && width < 820 && { paddingHorizontal: 9 },
            {
              backgroundColor: active ? p.selected : p.surface,
              borderColor: active ? p.selected : p.line,
            },
          ]}
        >
          {choice === 'Starred' ? (
            <Star size={14} color={color} />
          ) : (
            choice !== 'All workspaces' && (
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: active
                      ? p.onSelected
                      : getCardTone(tones[choice], isDark).accent,
                  },
                ]}
              />
            )
          )}
          <Text style={[styles.filterText, { color }]}>
            {choice === 'All workspaces' ? 'All' : choice}
          </Text>
          {choice === 'Starred' && savedCount > 0 && (
            <Text style={[styles.filterText, { color }]}>{savedCount}</Text>
          )}
        </View>
      </MotionPressable>
    );
  });
  const toolbar = (
    <>
      {header}
      <View style={[styles.toolbar, { borderColor: p.line }]}>
        {tabs}
        {!phone && search}
      </View>
      {phone && <View style={styles.phoneSearch}>{search}</View>}
      {phone ? (
        <ScrollView
          ref={filters}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={styles.scroll}
          contentContainerStyle={styles.filters}
        >
          {filterButtons}
        </ScrollView>
      ) : (
        <View style={[styles.scroll, styles.filters, styles.wrap]}>
          {filterButtons}
        </View>
      )}
      {saveFailed && (
        <Text accessibilityRole="alert" style={{ color: p.action }}>
          Couldn’t save your preferences on this device.
        </Text>
      )}
      {!!needle && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.detail, { color: p.muted }]}
        >
          {matches.length} matching{' '}
          {matches.length === 1 ? 'workspace' : 'workspaces'}
        </Text>
      )}
    </>
  );

  const renderRow = useCallback(
    ({ item }: { item: Row }) => {
      return (
        <View>
          {item.first && (
            <View style={styles.group}>
              <Text
                accessibilityRole="header"
                style={[styles.groupTitle, { color: p.ink }]}
              >
                {item.category}
              </Text>
              <Text style={[styles.groupCount, { color: p.muted }]}>
                {item.count}
              </Text>
              <View style={[styles.rule, { backgroundColor: p.line }]} />
            </View>
          )}
          <View style={styles.row}>
            {item.entries.map((w) => (
              <WorkspaceTile
                key={w.route}
                entry={w}
                list={listLayout}
                starred={starred.includes(w.route)}
                onStar={toggleStar}
                onNavigate={onNavigate}
              />
            ))}
            {item.entries.length < columns &&
              Array.from({ length: columns - item.entries.length }, (_, i) => (
                <View key={i} style={styles.tile} />
              ))}
          </View>
        </View>
      );
    },
    [
      columns,
      listLayout,
      p.ink,
      p.line,
      p.muted,
      starred,
      toggleStar,
      onNavigate,
    ],
  );
  const emptyStars = selected === 'Starred' && !savedCount;
  return (
    <FlatList
      {...scrollProps}
      data={rows}
      keyExtractor={(item) => item.entries[0].route}
      renderItem={renderRow}
      ListHeaderComponent={toolbar}
      initialNumToRender={Platform.OS === 'web' ? entries.length : 8}
      windowSize={5}
      ListEmptyComponent={
        <View
          style={[
            styles.empty,
            { backgroundColor: p.surface, borderColor: p.line },
          ]}
        >
          <EmptyNote
            title={
              emptyStars
                ? 'No starred workspaces yet.'
                : 'No matching workspace.'
            }
            detail={
              emptyStars
                ? 'Use the star on any workspace to save it here.'
                : 'Try a different search or clear the filters.'
            }
          />
          <MotionPressable
            accessibilityRole="button"
            accessibilityLabel="Reset workspace filters"
            onPress={reset}
            style={[styles.reset, { backgroundColor: p.inset }]}
          >
            <Text style={[styles.filterText, { color: p.action }]}>
              {emptyStars ? 'Browse workspaces' : 'Clear filters'}
            </Text>
          </MotionPressable>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    borderBottomWidth: 1,
  },
  phoneSearch: { flexDirection: 'row', marginTop: 14 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  search: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    paddingLeft: 14,
    borderWidth: 1,
    borderRadius: borderRadius.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  input: { flex: 1, minWidth: 0, minHeight: 42, paddingVertical: 8 },
  key: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
    borderWidth: 1,
    marginRight: 10,
    fontSize: 12,
  },
  switch: {
    overflow: 'hidden',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    flexDirection: 'row',
  },
  switchIcon: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  control: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { flexGrow: 0, marginTop: 12 },
  wrap: { flexWrap: 'wrap', rowGap: 0 },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 2 },
  filterTarget: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: 'center',
    borderRadius: borderRadius.full,
  },
  filter: {
    paddingHorizontal: 14,
    borderRadius: borderRadius.full,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
  },
  dot: { height: 7, width: 7, borderRadius: 4 },
  filterText: { fontWeight: '500', fontSize: 13 },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    marginTop: 14,
    marginBottom: 12,
  },
  groupTitle: { ...workspaceUi.sectionTitle, fontSize: 17 },
  groupCount: { fontWeight: '500', fontSize: 13 },
  rule: { height: 1, flex: 1, marginLeft: 6 },
  row: { flexDirection: 'row', gap: GAP, paddingBottom: GAP },
  tile: { flex: 1, minWidth: 0, justifyContent: 'center' },
  card: {
    flexGrow: 1,
    padding: theme.spacing.md,
    borderRadius: borderRadius.md,
    gap: 12,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 54,
    paddingVertical: 14,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: 4 },
  listText: { flex: 1, minWidth: 0 },
  title: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.25,
    lineHeight: 20,
  },
  detail: { fontSize: 13, lineHeight: 19 },
  star: {
    position: 'absolute',
    right: 6,
    width: 44,
    height: 44,
    borderRadius: borderRadius.full,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridStar: { top: 6 },
  empty: {
    borderWidth: 1,
    borderRadius: workspaceUi.cardRadius,
    alignItems: 'center',
    marginTop: 16,
    paddingBottom: 24,
  },
  reset: {
    paddingHorizontal: 18,
    minHeight: 44,
    borderRadius: borderRadius.sm,
    justifyContent: 'center',
  },
});
