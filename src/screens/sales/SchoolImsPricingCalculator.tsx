import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
  type ViewStyle,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import {
  ArrowUpRight, Calculator, Check, ChevronDown, ChevronUp, Copy, FileText, Gem, GripVertical, Layers, Zap, X,
} from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { fieldFrameProps, liquidBackdropProps } from '../../components/ui/liquidMaterial';
import { getCardTone, salesColors, type CardTone } from '../../constants/experienceColors';
import { borderRadius, theme } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { SchoolImsQuotationForm } from './SchoolImsQuotationForm';
import { CatalogueButton } from './SchoolImsCatalogue';
import { estimateSchoolImsPricing, plans, schoolImsTiers, type SchoolImsEstimate, type SchoolImsPlan } from './schoolImsPricing';
import type { QuotationDetails } from './schoolImsQuotation';
import { SalesIcon, salesSurfaceProps, useSalesLayout } from './salesUi';

const formatINR = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const formatCount = new Intl.NumberFormat('en-IN');
const planDesign = {
  Core: { icon: Layers, tone: 'blue' },
  Premium: { icon: Zap, tone: 'lavender' },
  Elite: { icon: Gem, tone: 'mint' },
} satisfies Record<SchoolImsPlan, { icon: typeof Layers; tone: CardTone }>;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const webCursor = (cursor: string) => Platform.OS === 'web' ? { cursor } as ViewStyle : undefined;
const windowGutter = 12;

type Size = { width: number; height: number };
type Position = { x: number; y: number };
type PricingInputs = {
  enrollment: string;
  onEnrollmentChange: (value: string) => void;
  plan: SchoolImsPlan;
  onPlanChange: (plan: SchoolImsPlan) => void;
};

export function SchoolImsPricingCalculator({ initialOpen = false }: { initialOpen?: boolean } = {}) {
  const { palette } = useSalesLayout();
  const [open, setOpen] = useState(initialOpen);
  const [enrollment, setEnrollment] = useState('600');
  const [plan, setPlan] = useState<SchoolImsPlan>('Premium');

  return <>
    <MotionPressable {...salesSurfaceProps} accessibilityRole="button" accessibilityLabel="Open SchoolIMS pricing calculator"
      onPress={() => setOpen(true)} style={({ hovered, focused }) => [styles.launcher, {
        backgroundColor: palette.surface, borderColor: hovered || focused ? palette.action : palette.line,
      }]}>
      <SalesIcon icon={Calculator} />
      <View style={styles.launcherCopy}>
        <Text style={[styles.launcherTitle, { color: palette.ink }]}>SchoolIMS pricing</Text>
        <Text style={[styles.caption, { color: palette.muted }]}>Compare features, plans and rates.</Text>
      </View>
      <View style={[styles.launcherAction, { backgroundColor: palette.inset }]}>
        <Text style={[styles.actionText, { color: palette.action }]}>Open calculator</Text>
        <ArrowUpRight size={16} color={palette.action} />
      </View>
    </MotionPressable>
    {open && <CalculatorSession enrollment={enrollment} onEnrollmentChange={setEnrollment} plan={plan}
      onPlanChange={setPlan} onClose={() => setOpen(false)} />}
  </>;
}

function CalculatorSession({ onClose, ...inputs }: PricingInputs & { onClose: () => void }) {
  const { internalUser, user, currentAdmin } = useAuth();
  const [showQuotation, setShowQuotation] = useState(false);
  const [details, setDetails] = useState<QuotationDetails>(() => ({
    school: '',
    repName: internalUser?.fullName || internalUser?.full_name || currentAdmin?.full_name || user?.user_metadata?.full_name || '',
    email: internalUser?.email || user?.email || currentAdmin?.email || '',
    phone: internalUser?.phone || '',
  }));
  const estimate = estimateSchoolImsPricing(inputs.enrollment, inputs.plan);
  const quotationOpen = showQuotation && Boolean(estimate);
  const title = quotationOpen ? 'SchoolIMS estimate' : 'SchoolIMS pricing calculator';

  return <PricingWindow title={title} onClose={onClose}>
    {quotationOpen && estimate ? (
      <SchoolImsQuotationForm plan={inputs.plan} estimate={estimate} details={details}
        onChange={setDetails} onBack={() => setShowQuotation(false)} />
    ) : (
      <PricingEstimate {...inputs} estimate={estimate} onCreateQuotation={() => setShowQuotation(true)} />
    )}
  </PricingWindow>;
}

function PricingWindow({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const { palette } = useSalesLayout();
  const { colors } = useTheme();
  const [frame, setFrame] = useState<Size>({ width: 0, height: 0 });
  const [panel, setPanel] = useState<Size>({ width: 0, height: 0 });
  const [position, setPosition] = useState<Position>({ x: 0, y: 0 });
  const current = useRef(position);
  const limits = useRef<Position>({ x: 0, y: 0 });
  const maxX = Math.max(0, (frame.width - panel.width) / 2 - windowGutter);
  const maxY = Math.max(0, (frame.height - panel.height) / 2 - windowGutter);
  useLayoutEffect(() => { limits.current = { x: maxX, y: maxY }; }, [maxX, maxY]);

  const drag = useMemo(() => {
    let start = current.current;
    return Gesture.Pan().minDistance(4).runOnJS(true).activeCursor('grabbing')
      .onBegin(() => {
        const { x, y } = limits.current;
        start = { x: clamp(current.current.x, -x, x), y: clamp(current.current.y, -y, y) };
      })
      .onUpdate(({ translationX, translationY }) => {
        const { x, y } = limits.current;
        const next = { x: clamp(start.x + translationX, -x, x), y: clamp(start.y + translationY, -y, y) };
        current.current = next;
        setPosition(next);
      });
  }, []);

  return <Modal visible transparent onRequestClose={onClose} aria-label={title}>
    <GestureHandlerRootView style={styles.modal}>
      <Pressable {...liquidBackdropProps} accessible={false} focusable={false} onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }]} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} pointerEvents="box-none"
        onLayout={({ nativeEvent: { layout } }) => setFrame({ width: layout.width, height: layout.height })} style={styles.frame}>
        <View accessibilityViewIsModal onLayout={({ nativeEvent: { layout } }) => setPanel({ width: layout.width, height: layout.height })}
          style={[styles.panel, {
            backgroundColor: palette.canvas, borderColor: palette.line,
            transform: [{ translateX: clamp(position.x, -maxX, maxX) }, { translateY: clamp(position.y, -maxY, maxY) }],
          }]}>
          <View style={[styles.header, { backgroundColor: palette.surface, borderColor: palette.line }]}>
            <GestureDetector gesture={drag} userSelect="none">
              <View collapsable={false} style={[styles.grip, webCursor('grab')]}>
                <GripVertical size={20} color={palette.muted} />
                <Text accessibilityRole="header" style={[styles.windowTitle, { color: palette.ink }]}>{title}</Text>
              </View>
            </GestureDetector>
            <Button accessibilityLabel="Close calculator" size="sm" variant="ghost" onPress={onClose}
              icon={<X size={21} color={palette.ink} />} />
          </View>
          <ScrollView key={title} style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </GestureHandlerRootView>
  </Modal>;
}

function PricingEstimate({ enrollment, onEnrollmentChange, plan, onPlanChange, estimate, onCreateQuotation }: PricingInputs & {
  estimate: SchoolImsEstimate | null;
  onCreateQuotation: () => void;
}) {
  const { isDark, palette } = useSalesLayout();
  const { width } = useWindowDimensions();
  const twoColumns = width >= 660;
  const [showRates, setShowRates] = useState(false);
  const [copyResult, setCopyResult] = useState<{ quote: string; success: boolean }>();
  const quote = estimate ? [
    `SchoolIMS · ${plan} plan`,
    `${formatCount.format(estimate.students)} students × ${formatINR.format(estimate.rate)} per student per month`,
    `Monthly estimate — ${formatINR.format(estimate.monthly)}`,
    `12-month estimate — ${formatINR.format(estimate.annual)}`,
  ].join('\n') : '';
  const copyStatus = copyResult?.quote === quote ? copyResult : undefined;
  const copyLabel = copyStatus?.success ? 'Estimate copied' : 'Copy estimate';
  const copyEstimate = async () => {
    if (!quote) return;
    try {
      setCopyResult({ quote, success: await Clipboard.setStringAsync(quote) });
    } catch {
      setCopyResult({ quote, success: false });
    }
  };
  const surface = { backgroundColor: palette.surface, borderColor: palette.line };
  const labelColor = { color: palette.ink };
  const mutedColor = { color: palette.muted };

  return <>
    <View style={[styles.calculation, twoColumns && styles.calculationWide]}>
      <View style={[styles.controls, twoColumns && styles.column]}>
        <View style={[styles.controlCard, surface]}>
          <Text style={[styles.label, labelColor]}>Student count</Text>
          <View {...fieldFrameProps} style={[styles.inputFrame, { backgroundColor: palette.canvas, borderColor: palette.line }]}>
            <TextInput accessibilityLabel="Student count" inputMode="numeric" selectTextOnFocus value={enrollment}
              placeholder="e.g. 600" placeholderTextColor={palette.muted} onChangeText={onEnrollmentChange}
              style={[styles.input, labelColor]} />
            <Text style={[styles.caption, mutedColor]}>students</Text>
          </View>
          <EnrollmentSlider value={estimate?.students ?? 1} onChange={onEnrollmentChange} />
          {enrollment.trim() !== '' && !estimate && <Text accessibilityLiveRegion="polite"
            style={[styles.caption, { color: getCardTone('rose', isDark).accent }]}>Enter a valid whole student count.</Text>}
        </View>
        <View style={[styles.controlCard, surface]}>
          <Text style={[styles.label, labelColor]}>Choose a plan</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel="SchoolIMS plan" style={styles.plans}>
            {plans.map((name) => {
              const selected = plan === name;
              const { icon: Icon, tone } = planDesign[name];
              const paint = getCardTone(tone, isDark);
              const rate = estimate ? formatINR.format(estimate.tier.rates[name]) : '—';
              return <MotionPressable key={name} accessibilityRole="radio" accessibilityState={{ checked: selected }}
                accessibilityLabel={`${name}, ${estimate ? `${rate} per student per month` : 'enter student count for rate'}`}
                onPress={() => onPlanChange(name)} style={({ focused, hovered }) => [styles.plan, {
                  backgroundColor: selected ? paint.surface : palette.canvas,
                  borderColor: selected || focused || hovered ? paint.accent : palette.line,
                }]}>
                <View style={styles.planTop}>
                  <Icon color={paint.accent} size={17} />
                  {selected && <Check color={paint.accent} size={15} />}
                </View>
                <Text style={[styles.planName, labelColor]}>{name}</Text>
                <Text style={[styles.planRate, { color: paint.accent }]}>{rate}</Text>
              </MotionPressable>;
            })}
          </View>
          <Text style={[styles.caption, mutedColor]}>Per student per month</Text>
        </View>
      </View>

      <LinearGradient colors={[salesColors.heroEnd, salesColors.heroStart, '#15123A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={[styles.estimate, twoColumns && styles.column]}>
        <View pointerEvents="none" accessible={false} style={styles.orbit} />
        <View style={styles.estimateMain} accessibilityLiveRegion="polite" aria-live="polite">
          <View style={styles.estimateTop}>
            <Text style={styles.estimateLabel}>Monthly estimate</Text>
            <Text style={styles.estimatePlan}>{plan}</Text>
          </View>
          <Text style={[styles.amount, estimate && estimate.monthly >= 10000000 && styles.amountSmall]}>
            {estimate ? formatINR.format(estimate.monthly) : '—'}
          </Text>
          <Text style={styles.estimateDetail}>{estimate ? `${formatCount.format(estimate.students)} students × ${formatINR.format(estimate.rate)} per student` : 'Enter a student count to see pricing.'}</Text>
          {estimate && <Text style={styles.estimateDetail}>{estimate.tier.label} student tier</Text>}
        </View>
        <View style={styles.annual}>
          <Text style={styles.estimateDetail}>12-month estimate</Text>
          <Text style={styles.annualAmount}>{estimate ? formatINR.format(estimate.annual) : '—'}</Text>
        </View>
        <Button accessibilityLabel="Create estimate" variant="outline" size="sm"
          disabled={!estimate} onPress={onCreateQuotation} style={styles.quotationButton}>
          <FileText size={16} color={salesColors.light.action} />
          <Text style={[styles.actionText, { color: salesColors.light.action }]}>Create estimate</Text>
        </Button>
        <Button accessibilityLabel={copyLabel} variant="outline" size="sm"
          disabled={!estimate} onPress={copyEstimate} style={styles.copyButton}>
          {copyStatus?.success ? <Check size={16} color={salesColors.heroInk} /> : <Copy size={16} color={salesColors.heroInk} />}
          <Text style={[styles.actionText, { color: salesColors.heroInk }]}>{copyLabel}</Text>
        </Button>
        {copyStatus && !copyStatus.success && <Text accessibilityLiveRegion="polite" style={styles.estimateDetail}>Clipboard unavailable. Try again.</Text>}
      </LinearGradient>
    </View>
    <CatalogueButton plan={plan} />
    <View style={[styles.rateCard, surface]}>
      <MotionPressable accessibilityRole="button" accessibilityState={{ expanded: showRates }} onPress={() => setShowRates(!showRates)}
        style={styles.rateToggle}>
        <View style={styles.launcherCopy}>
          <Text style={[styles.label, labelColor]}>Enrollment rate card</Text>
          <Text style={[styles.caption, mutedColor]}>The tier rate applies to every student.</Text>
        </View>
        {showRates ? <ChevronUp size={20} color={palette.action} /> : <ChevronDown size={20} color={palette.action} />}
      </MotionPressable>
      {showRates && <View style={styles.table}>
        <View style={styles.rateRow}>
          {['Students', ...plans].map((column, i) => <Text key={column}
            style={[styles.rateCell, i === 0 && styles.range, styles.tableHeading, mutedColor]}>{column}</Text>)}
        </View>
        {schoolImsTiers.map((tier) => {
          const active = estimate?.tier === tier;
          return <View key={tier.label} style={[styles.rateRow, { borderTopColor: palette.line }, active && { backgroundColor: palette.inset }]}>
            <Text style={[styles.rateCell, styles.range, active ? { color: palette.action, fontWeight: '700' } : labelColor]}>{tier.label}</Text>
            {plans.map((name) => <Text key={name} style={[styles.rateCell, active && name === plan
              ? { color: palette.action, fontWeight: '800' } : labelColor]}>{formatINR.format(tier.rates[name])}</Text>)}
          </View>;
        })}
      </View>}
    </View>
  </>;
}

const sliderMax = 3000;
const sliderInset = 10;

function EnrollmentSlider({ value, onChange }: { value: number; onChange: (value: string) => void }) {
  const { palette } = useSalesLayout();
  const [width, setWidth] = useState(0);
  const sliderValue = Math.min(value, sliderMax);
  const fraction = (sliderValue - 1) / (sliderMax - 1);
  const gesture = useMemo(() => {
    const fromX = (x: number) => {
      if (width <= 2 * sliderInset) return;
      const ratio = clamp((x - sliderInset) / (width - 2 * sliderInset), 0, 1);
      onChange(String(Math.round(ratio * (sliderMax - 1)) + 1));
    };
    const pan = Gesture.Pan().activeOffsetX([-3, 3]).failOffsetY([-9, 9]).runOnJS(true).activeCursor('grabbing')
      .onStart((event) => fromX(event.x)).onUpdate((event) => fromX(event.x));
    const tap = Gesture.Tap().runOnJS(true).onEnd((event, success) => { if (success) fromX(event.x); });
    return Gesture.Race(pan, tap);
  }, [onChange, width]);
  const update = (next: number) => onChange(String(clamp(next, 1, sliderMax)));
  const webKeys = Platform.OS === 'web' ? {
    tabIndex: 0 as const,
    onKeyDown: (event: React.KeyboardEvent) => {
      const next = { ArrowLeft: sliderValue - 1, ArrowDown: sliderValue - 1, ArrowRight: sliderValue + 1, ArrowUp: sliderValue + 1,
        PageDown: sliderValue - 100, PageUp: sliderValue + 100, Home: 1, End: sliderMax }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      update(next);
    },
  } : {};

  return <View>
    <GestureDetector gesture={gesture} userSelect="none">
      <View collapsable={false} accessible accessibilityRole="adjustable" accessibilityLabel="Adjust student count"
        accessibilityValue={{ min: 1, max: sliderMax, now: sliderValue }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => update(sliderValue + (nativeEvent.actionName === 'increment' ? 1 : -1))}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        {...webKeys} style={[styles.slider, webCursor('grab')]}>
        <View pointerEvents="none" style={[styles.track, { backgroundColor: palette.inset }]}>
          <View style={[styles.trackFill, { backgroundColor: palette.action, width: `${fraction * 100}%` }]} />
          <View style={[styles.thumb, { borderColor: palette.action, backgroundColor: palette.surface, left: `${fraction * 100}%` }]} />
        </View>
      </View>
    </GestureDetector>
    <View style={styles.sliderLabels}>
      <Text style={[styles.caption, { color: palette.muted }]}>1</Text>
      <Text style={[styles.caption, { color: palette.muted }]}>3,000</Text>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  launcher: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', padding: 12, gap: 10, borderWidth: 1, borderRadius: borderRadius.lg },
  launcherCopy: { flex: 1, flexBasis: 134, gap: 2 },
  launcherTitle: { ...theme.typography.label, fontSize: 15, fontWeight: '800' },
  launcherAction: { borderRadius: borderRadius.md, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, minHeight: 36 },
  actionText: { ...theme.typography.caption, fontWeight: '800' },
  caption: { ...theme.typography.caption, lineHeight: 17 },
  modal: { flex: 1 },
  frame: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: windowGutter },
  panel: { width: '100%', maxWidth: 752, maxHeight: '100%', borderWidth: 1, borderRadius: borderRadius.xl, overflow: 'hidden',
    shadowColor: '#09051D', shadowOpacity: 0.34, shadowRadius: 30, shadowOffset: { width: 0, height: 14 }, elevation: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingRight: 8, borderBottomWidth: 1 },
  grip: { flex: 1, minHeight: 52, paddingHorizontal: 12, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 7 },
  windowTitle: { ...theme.typography.label, flex: 1, fontSize: 15, fontWeight: '800' },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { padding: 12, gap: 12 },
  calculation: { gap: 12 },
  calculationWide: { flexDirection: 'row' },
  column: { flex: 1 },
  controls: { gap: 10, minWidth: 0 },
  controlCard: { padding: 12, borderWidth: 1, borderRadius: borderRadius.lg, gap: 8 },
  label: { ...theme.typography.label, fontWeight: '800' },
  inputFrame: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, borderWidth: 1, borderRadius: borderRadius.md },
  input: { flex: 1, minWidth: 0, paddingVertical: 7, minHeight: 43, fontSize: 23, fontWeight: '800', fontVariant: ['tabular-nums'] },
  slider: { height: 36, justifyContent: 'center', paddingHorizontal: sliderInset },
  track: { height: 6, borderRadius: 4 },
  trackFill: { height: '100%', borderRadius: 4 },
  thumb: { position: 'absolute', top: -7, marginLeft: -10, width: 20, height: 20, borderRadius: 10, borderWidth: 3 },
  sliderLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -3 },
  plans: { flexDirection: 'row', gap: 6 },
  plan: { flex: 1, minWidth: 0, paddingVertical: 8, paddingHorizontal: 6, borderWidth: 1, borderRadius: borderRadius.md, gap: 4 },
  planTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 3 },
  planName: { fontSize: 12, fontWeight: '700' },
  planRate: { fontSize: 19, fontWeight: '800', fontVariant: ['tabular-nums'] },
  estimate: { minWidth: 0, overflow: 'hidden', borderRadius: borderRadius.lg, padding: 16, gap: 10 },
  orbit: { position: 'absolute', width: 230, height: 230, top: -123, right: -90, borderRadius: 115, borderWidth: 24, borderColor: '#FFFFFF0F' },
  estimateMain: { flexGrow: 1, gap: 4 },
  estimateTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 5 },
  estimateLabel: { ...theme.typography.label, color: salesColors.heroInk, fontWeight: '700' },
  estimatePlan: { ...theme.typography.caption, color: salesColors.heroInk, fontWeight: '700', borderRadius: borderRadius.full,
    overflow: 'hidden', backgroundColor: salesColors.heroInset, paddingHorizontal: 9, paddingVertical: 4 },
  amount: { color: salesColors.heroInk, marginTop: 4, fontSize: 42, lineHeight: 49, letterSpacing: -1.5,
    fontWeight: '800', fontVariant: ['tabular-nums'] },
  amountSmall: { fontSize: 26, lineHeight: 32 },
  estimateDetail: { ...theme.typography.caption, color: salesColors.heroMuted, lineHeight: 18 },
  annual: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, flexWrap: 'wrap',
    paddingTop: 9, borderTopWidth: 1, borderColor: salesColors.heroLine },
  annualAmount: { ...theme.typography.label, color: salesColors.heroInk, fontWeight: '800', fontVariant: ['tabular-nums'] },
  quotationButton: { backgroundColor: '#F2EDFF', borderColor: '#F2EDFF' },
  copyButton: { borderColor: salesColors.heroLine },
  rateCard: { borderWidth: 1, borderRadius: borderRadius.lg },
  rateToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  table: { paddingHorizontal: 8, paddingBottom: 8 },
  rateRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'transparent' },
  rateCell: { flex: 1, textAlign: 'center', fontSize: 12, paddingVertical: 7, fontVariant: ['tabular-nums'] },
  range: { flex: 1.45, paddingLeft: 5, textAlign: 'left' },
  tableHeading: { fontWeight: '800' },
});
