import { workspaceUi } from '../../constants/layout';
import { brandColors } from '../../constants/experienceColors';
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  Image,
  StyleSheet,
} from "react-native";
import { useRouter } from "expo-router";
import { pickExpenseReceipt, releaseReceipt, type ExpenseReceipt } from "../../services/expenseReceipt";
import {
  Receipt,
  Plus,
  BookOpen,
  RefreshCw,
  ArrowUpRight,
  Clock3,
  Wallet,
  Paperclip,
  CheckCircle2,
  Search,
} from "lucide-react-native";
import { FinanceAction, FinanceEmpty, FinanceHeader, FinanceMetrics, FinanceScroll, FinanceTabs } from '../finance/FinanceUi';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import { useTheme } from "../../contexts/ThemeContext";
import { useFounderAuth } from "../../hooks/useFounderAuth";
import { useExpenses } from "../../hooks/useExpenses";
import * as founderDb from "../../services/founderSupabase";
import { founderApi } from "../../services/apiService";
import type { ExpenseCategory, ExpenseRow } from "../../types/founder";
import {
  Action,
  Dialog,
  Field,
  FormRow,
  Notice,
  Select,
} from "../books/BooksUi";
import {
  categories,
  categoryLabel,
  expenseDate,
  expenseInputAmount,
  expenseSummary,
  filterExpenses,
  indiaToday,
} from "./expenseModel";

const statusLabels = {
  PENDING: "Pending",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};
const money = (amount: number) => founderDb.formatInr(amount, 2);
const errorMessage = (e: any) =>
  e?.response?.data?.details ||
  e?.response?.data?.error ||
  e?.message ||
  "Unable to complete this action.";

function Status({ row }: { row: ExpenseRow }) {
  const { colors } = useTheme();
  const color = row.status === 'APPROVED' ? colors.success : row.status === 'PENDING' ? colors.warning : colors.error;
  return (
    <View style={{ gap: 6, alignItems: "flex-start" }}>
      <View style={[s.badge, { backgroundColor: color + "16" }]}>
        <View style={[s.dot, { backgroundColor: color }]} />
        <Text style={{ color, fontSize: 12, fontWeight: "700" }}>
          {statusLabels[row.status]}
        </Text>
      </View>
      {row.status === "APPROVED" && (
        <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
          {row.paid_at ? "Paid" : "To reimburse"}
        </Text>
      )}
    </View>
  );
}

export default function ExpensesScreen({
  approvalsOnly = false,
}: {
  approvalsOnly?: boolean;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const [compact, setCompact] = useState(true);
  const { founder, canApproveReject, isApprover, hasFounderAccess } =
    useFounderAuth();
  const { expenses, loading, error, refresh } = useExpenses();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(approvalsOnly ? "PENDING" : "ALL");
  const [category, setCategory] = useState("ALL");
  const [period, setPeriod] = useState("all");
  const [accounting, setAccounting] = useState("all");
  const [detail, setDetail] = useState<ExpenseRow | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [entryDate, setEntryDate] = useState(indiaToday());
  const [entryCategory, setEntryCategory] = useState<ExpenseCategory>("MISC");
  const [picked, setPicked] = useState<ExpenseReceipt | null>(null);
  const [savedExpense, setSavedExpense] = useState<ExpenseRow | null>(null);
  useEffect(() => () => releaseReceipt(picked?.uri), [picked]);
  const [reject, setReject] = useState<ExpenseRow | null>(null);
  const [reason, setReason] = useState("");
  const [payment, setPayment] = useState<ExpenseRow | null>(null);
  const [paymentAccount, setPaymentAccount] = useState("1010");
  const [receipt, setReceipt] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const canCreate = hasFounderAccess && !isApprover && !approvalsOnly;
  useEffect(() => {
    if (approvalsOnly && !canApproveReject)
      router.replace("/(app)/console/expenses" as any);
  }, [approvalsOnly, canApproveReject]);
  const month = indiaToday().slice(0, 7);
  // Totals reflect category/period, independently of the selected status and search.
  const scoped = useMemo(
    () =>
      filterExpenses(expenses, {
        search: "",
        status: "ALL",
        category,
        period,
        month,
      }),
    [expenses, category, period, month]
  );
  const summary = useMemo(() => expenseSummary(scoped), [scoped]);
  const rows = useMemo(
    () =>
      filterExpenses(expenses, {
        search,
        status,
        category,
        period,
        month,
      }).filter(
        (row) =>
          accounting === "all" ||
          (accounting === "linked"
            ? row.books_state === "posted"
            : row.status === "APPROVED" && row.books_state !== "posted")
      ),
    [expenses, search, status, category, period, month, accounting]
  );
  const missingLinks = expenses.filter(
    (row) => row.status === "APPROVED" && row.books_state !== "posted"
  ).length;
  const canOpenBooks = hasFounderAccess && !isApprover;
  const openBooks = () =>
    router.push("/(app)/books?module=connections&company=nexsyrus" as any);

  const run = async (fn: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setActionError("");
    setNotice("");
    try {
      await fn();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const openCreate = () => {
    setActionError("");
    setNotice("");
    setCreateOpen(true);
  };
  const closeCreate = () => {
    setCreateOpen(false);
    setSavedExpense(null);
    setTitle("");
    setDescription("");
    setAmount("");
    setPicked(null);
    setEntryDate(indiaToday());
    setEntryCategory("MISC");
    setActionError("");
  };
  const dismissCreate = () => {
    closeCreate();
    if (savedExpense) {
      setNotice("Expense saved. You can attach a receipt later from the expense details.");
      void refresh();
    }
  };
  const chooseReceipt = (existing?: ExpenseRow) =>
    run(async () => {
      const image = await pickExpenseReceipt();
      if (!image) return;
      setPicked(image);
      if (existing) {
        setDetail(null);
        setSavedExpense(existing);
        setCreateOpen(true);
      }
    });
  const save = () =>
    run(async () => {
      // Retrying or adding a receipt later must never create another expense.
      let row = savedExpense;
      if (!row) {
        if (!title.trim()) throw new Error("Enter an expense title.");
        const value = expenseInputAmount(amount);
        const date = new Date(`${entryDate}T00:00:00Z`);
        if (
          !/^\d{4}-\d{2}-\d{2}$/.test(entryDate) ||
          Number.isNaN(date.getTime()) ||
          date.toISOString().slice(0, 10) !== entryDate
        )
          throw new Error("Enter the expense date as YYYY-MM-DD.");
        row = await founderDb.createExpense({
          title: title.trim(),
          description: description.trim(),
          amount: value,
          category: entryCategory,
          expense_date: entryDate,
          receipt_url: null,
          created_by_founder_id: founder?.id || null,
        });
        if (picked) setSavedExpense(row);
      }
      if (picked) await founderDb.uploadExpenseReceipt(row.id, picked);
      closeCreate();
      setNotice(
        savedExpense
          ? `Receipt attached to ${row.title}.`
          : "Expense submitted for approval. It will post to Books when approved."
      );
      await refresh();
    });
  const viewReceipt = (row: ExpenseRow) =>
    run(async () => {
      const result = await founderApi.getReceiptUrl(row.id);
      if (!result?.signedUrl)
        throw new Error("The receipt could not be opened.");
      setReceipt(result.signedUrl);
    });
  const approve = (row: ExpenseRow) =>
    run(async () => {
      await founderDb.approveExpense(row.id, founder?.id || "");
      setDetail(null);
      setNotice("Expense approved and posted to Books.");
      await refresh();
    });
  const metrics = [
    {
      label: "Approved spend",
      value: money(summary.approved),
      hint: "Recognized in your books",
      icon: Wallet,
      color: colors.success,
    },
    {
      label: "Awaiting approval",
      value: money(summary.pending),
      hint: "Pending review",
      icon: Clock3,
      color: colors.warning,
    },
    {
      label: "To reimburse",
      value: money(summary.unpaid),
      hint: "Approved, awaiting payment",
      icon: ArrowUpRight,
      color: colors.info,
    },
    {
      label: "Missing receipts",
      value: String(summary.receipts),
      hint: "Active entries without a receipt",
      icon: Paperclip,
      color: colors.textSecondary,
    },
  ];
  const tabs = [
    ["ALL", "All expenses"],
    ["PENDING", "Pending"],
    ["APPROVED", "Approved"],
    ["UNPAID", "To reimburse"],
    ["REJECTED", "Rejected"],
  ];
  const panel = { backgroundColor: colors.surface, borderColor: colors.border };
  const cellText = { color: colors.textPrimary, fontSize: 13 };
  const actions = (row: ExpenseRow) => (
    <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
      {canApproveReject && row.status === "PENDING" && (
        <>
          <Action
            label="Approve"
            disabled={busy}
            onPress={() => void approve(row)}
          />
          <Action
            label="Reject"
            secondary
            disabled={busy}
            onPress={() => {
              setActionError("");
              setReject(row);
              setReason("");
            }}
          />
        </>
      )}
      {canApproveReject && row.status === "APPROVED" && !row.paid_at && (
        <Action
          label="Record payment"
          secondary
          disabled={busy}
          onPress={() => {
            setActionError("");
            setPayment(row);
            setPaymentAccount("1010");
          }}
        />
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <FinanceScroll onLayout={(event) => setCompact(event.nativeEvent.layout.width < 800)}>
        <FinanceHeader
          title={approvalsOnly ? 'Expense approvals' : 'Expenses'}
          description={approvalsOnly ? 'Review receipts and approve expenses for posting to Books.' : 'Track spending, review receipts and settle reimbursements.'}
          icon={Receipt}
          actions={<>
            {canOpenBooks && <FinanceAction onHero secondary label="Open Books" icon={BookOpen} onPress={openBooks} />}
            {canCreate && <FinanceAction onHero label="New expense" icon={Plus} onPress={openCreate} />}
          </>}
        />
        <FinanceMetrics metrics={metrics.map((metric) => ({
          ...metric,
          value: loading && !expenses.length ? '—' : metric.value,
        }))} />
        <View style={[s.connection, { backgroundColor: colors.primaryMuted, borderColor: colors.border }]}>
          <CheckCircle2 size={18} color={colors.primary} />
          <View style={{ flex: 1, minWidth: 150, gap: 3 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '700' }}>
              {error ? 'Books connection could not be verified' : 'Nexsyrus Books'}
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 17 }}>
              {error ? 'Refresh to check your expenses.' : missingLinks
                ? `${missingLinks} approved ${missingLinks === 1 ? 'expense needs' : 'expenses need'} importing.`
                : 'Approvals post payables. Recorded payments clear the balance.'}
            </Text>
          </View>
          {canOpenBooks && <FinanceAction secondary label="View connections" onPress={openBooks} />}
        </View>
        {!!error && <Notice error text={error} />}
        {!!actionError && !createOpen && !reject && !payment && (
          <Notice error text={actionError} />
        )}
        {!!notice && <Notice text={notice} />}
        <View style={[s.listPanel, panel]}>
          <View style={{ gap: 12, padding: 13 }}>
            <FinanceTabs
              label="Expense status"
              value={status}
              onChange={setStatus}
              items={tabs.map(([key, label]) => ({
                key, label,
                count: key === 'ALL' ? scoped.length : scoped.filter((row) => key === 'UNPAID' ? row.status === 'APPROVED' && !row.paid_at : row.status === key).length,
              }))}
            />
            <FormRow>
              <Field
                label="Search expenses"
                value={search}
                onChange={setSearch}
                placeholder="Title, description or category"
              />
              <Select
                label="Category"
                value={category}
                options={[
                  { value: "ALL", label: "All categories" },
                  ...categories,
                ]}
                onChange={setCategory}
              />
              <Select
                label="Period"
                value={period}
                options={[
                  { value: "all", label: "All time" },
                  { value: "month", label: "This month" },
                ]}
                onChange={setPeriod}
              />
              <Select
                label="Books status"
                value={accounting}
                options={[
                  { value: "all", label: "All entries" },
                  { value: "linked", label: "Posted to Books" },
                  { value: "unlinked", label: "Needs import" },
                ]}
                onChange={setAccounting}
              />
            </FormRow>
            <View style={[s.heading, { marginBottom: 4 }]}>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
                {rows.length} {rows.length === 1 ? "expense" : "expenses"} ·{" "}
                {period === "all" ? "All time" : "This month"}
              </Text>
              <Action
                label="Refresh"
                secondary
                disabled={busy || loading}
                icon={<RefreshCw size={13} color={colors.textSecondary} />}
                onPress={() => void refresh()}
              />
            </View>
          </View>
          <MotionSection transitionKey={status}>
          {!compact && (
            <View
              style={[
                s.tableHead,
                {
                  borderColor: colors.border,
                  backgroundColor: colors.background,
                },
              ]}
            >
              {[
                ["Expense", 3],
                ["Category / date", 1.5],
                ["Amount", 1.3],
                ["Status", 1.2],
                ["Books", 1.4],
              ].map(([label, flex]) => (
                <Text
                  key={label}
                  style={{
                    flex: Number(flex),
                    color: colors.textSecondary,
                    fontSize: 11,
                    fontWeight: "700",
                  }}
                >
                  {label}
                </Text>
              ))}
            </View>
          )}
          {loading && !expenses.length ? (
            <View style={s.empty}>
              <ActivityIndicator color={colors.primary} />
              <Text style={{ color: colors.textSecondary }}>
                Loading expenses…
              </Text>
            </View>
          ) : !rows.length ? (
            <FinanceEmpty
              icon={Search}
              title={error ? 'Expenses could not be loaded' : expenses.length ? 'No matching expenses' : 'No expenses yet'}
              description={error ? 'Refresh to try again.' : expenses.length ? 'Try another search or clear your filters.' : 'Add an expense and receipt to send it for approval.'}
              action={expenses.length ? <Action label="Clear filters" secondary onPress={() => {
                setSearch('');
                setStatus(approvalsOnly ? 'PENDING' : 'ALL');
                setCategory('ALL');
                setPeriod('all');
                setAccounting('all');
              }} /> : canCreate && !error ? <Action label="Add an expense" onPress={openCreate} /> : undefined}
            />
          ) : (
            rows.map((row) => (
              <MotionPressable
                key={row.id}
                accessibilityRole="button"
                accessibilityLabel={`View expense ${row.title}`}
                onPress={() => {
                  setActionError("");
                  setDetail(row);
                }}
                hoverColor={colors.hover}
                style={({ pressed }) => [
                  s.expenseRow,
                  {
                    borderColor: colors.border,
                    backgroundColor: pressed ? colors.hover : "transparent",
                  },
                  compact && { flexDirection: "column", gap: 14 },
                ]}
              >
                <View
                  style={{
                    flex: compact ? undefined : 3,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    minWidth: 0,
                  }}
                >
                  <View
                    style={[
                      s.rowIcon,
                      { backgroundColor: colors.primary + "10" },
                    ]}
                  >
                    <Receipt size={18} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, gap: 5 }}>
                    <Text
                      numberOfLines={1}
                      style={[cellText, { fontWeight: "700" }]}
                    >
                      {row.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ color: colors.textSecondary, fontSize: 11 }}
                    >
                      {row.description ||
                        (row.receipt_url
                          ? "Receipt attached"
                          : "No receipt attached")}
                    </Text>
                  </View>
                  {compact && (
                    <Text style={[cellText, { fontWeight: "800" }]}>
                      {money(Number(row.amount))}
                    </Text>
                  )}
                </View>
                <View style={{ flex: compact ? undefined : 1.5, gap: 5 }}>
                  <Text style={cellText}>{categoryLabel(row.category)}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 11 }}>
                    {expenseDate(row)}
                  </Text>
                </View>
                {!compact && (
                  <Text style={[cellText, { flex: 1.3, fontWeight: "700" }]}>
                    {money(Number(row.amount))}
                  </Text>
                )}
                <View style={{ flex: compact ? undefined : 1.2 }}>
                  <Status row={row} />
                </View>
                <View
                  style={{
                    flex: compact ? undefined : 1.4,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <View
                    style={[
                      s.dot,
                      {
                        backgroundColor:
                          row.books_state === "posted"
                            ? brandColors.blue
                            : colors.textSecondary,
                      },
                    ]}
                  />
                  <Text
                    style={{
                      color:
                        row.books_state === "posted"
                          ? brandColors.blue
                          : colors.textSecondary,
                      fontSize: 11,
                    }}
                  >
                    {row.books_state === "posted"
                      ? "Posted to Books"
                      : row.status === "APPROVED"
                      ? "Needs import"
                      : row.books_state === "reversed"
                      ? "Reversed"
                      : row.status === "REJECTED"
                      ? "Not posted"
                      : "After approval"}
                  </Text>
                </View>
              </MotionPressable>
            ))
          )}
          </MotionSection>
        </View>
        <Text
          style={{ color: colors.textSecondary, fontSize: 11, lineHeight: 18 }}
        >
          Approved spend excludes rejected and pending entries. Summary cards
          follow category and period filters. Record payroll in Payroll to avoid
          adding the same salary twice.
        </Text>
      </FinanceScroll>
      {detail && (
        <Dialog
          title={detail.title}
          busy={busy}
          onClose={() => setDetail(null)}
          footer={actions(detail)}
        >
          <Text style={[s.detailAmount, { color: colors.textPrimary }]}>
            {money(Number(detail.amount))}
          </Text>
          <Status row={detail} />
          <Text style={{ color: colors.textSecondary, lineHeight: 22 }}>
            {categoryLabel(detail.category)} · {expenseDate(detail)}
            {detail.description ? `\n\n${detail.description}` : ""}
          </Text>
          {detail.rejection_reason && (
            <Notice
              error
              text={`Rejection reason: ${detail.rejection_reason}`}
            />
          )}
          <Notice
            text={
              detail.paid_at
                ? `Payment recorded on ${new Date(
                    detail.paid_at
                  ).toLocaleDateString("en-IN", {
                    timeZone: "Asia/Kolkata",
                  })} · ${detail.paid_account === "1000" ? "Cash" : "Bank"}.`
                : detail.status === "APPROVED"
                ? "Approved expenses are recorded as reimbursements payable until payment is recorded."
                : "This entry will post to Books after approval."
            }
          />
          {!!actionError && <Notice error text={actionError} />}
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            {detail.receipt_url ? (
              <Action
                label="View receipt"
                secondary
                disabled={busy}
                onPress={() => void viewReceipt(detail)}
              />
            ) : canCreate && detail.status !== "REJECTED" ? (
              <Action
                label="Attach receipt image"
                secondary
                disabled={busy}
                icon={<Paperclip size={15} color={colors.primary} />}
                onPress={() => void chooseReceipt(detail)}
              />
            ) : (
              <Text style={{ color: colors.textSecondary }}>
                No receipt attached
              </Text>
            )}
            {canOpenBooks && detail.books_journal_id && (
              <Action
                label="View in Books"
                secondary
                disabled={busy}
                onPress={() => {
                  setDetail(null);
                  openBooks();
                }}
              />
            )}
          </View>
        </Dialog>
      )}
      {createOpen && (
        <Dialog
          title={savedExpense ? "Finish receipt upload" : "New expense"}
          busy={busy}
          onClose={dismissCreate}
          footer={
            <>
              <Action
                label={savedExpense ? "Continue without image" : "Cancel"}
                secondary
                disabled={busy}
                onPress={dismissCreate}
              />
              <Action
                label={
                  busy
                    ? "Saving…"
                    : savedExpense
                    ? actionError ? "Retry receipt upload" : "Upload receipt"
                    : "Submit for approval"
                }
                disabled={busy}
                onPress={() => void save()}
              />
            </>
          }
        >
          <Notice
            text={
              savedExpense
                ? `${savedExpense.title} is already saved. Upload the receipt now or attach it later from the expense details.`
                : "Approval records the expense in Nexsyrus Books. Reimbursement is recorded separately."
            }
          />
          {!!actionError && <Notice error text={actionError} />}
          {!savedExpense && (
            <>
              <Field
                label="Expense title"
                value={title}
                onChange={setTitle}
                placeholder="e.g. October cloud hosting"
              />
              <FormRow>
                <Field
                  label="Amount (INR)"
                  value={amount}
                  onChange={setAmount}
                  placeholder="0.00"
                />
                <Field
                  label="Expense date"
                  value={entryDate}
                  onChange={setEntryDate}
                  placeholder="YYYY-MM-DD"
                />
              </FormRow>
              <Select
                label="Expense category"
                value={entryCategory}
                options={categories}
                onChange={(v) => setEntryCategory(v as ExpenseCategory)}
              />
              <Field
                label="Description"
                value={description}
                onChange={setDescription}
                placeholder="Purpose, vendor or reference"
                multiline
              />
            </>
          )}
          <Action
            label={picked ? "Change receipt image" : "Attach receipt image"}
            secondary
            disabled={busy}
            icon={<Paperclip size={15} color={colors.primary} />}
            onPress={() => void chooseReceipt()}
          />
          {!picked && (
            <Text style={{ color: colors.textSecondary }}>
              Optional. Choose a JPG, PNG or WebP image.
            </Text>
          )}
          {picked && (
            <Image
              source={{ uri: picked.uri }}
              style={{ width: "100%", height: 160, borderRadius: 12 }}
              resizeMode="contain"
            />
          )}
          {picked && !savedExpense && (
            <Action
              label="Remove receipt image"
              secondary
              disabled={busy}
              onPress={() => {
                setPicked(null);
                setActionError("");
              }}
            />
          )}
        </Dialog>
      )}
      {reject && (
        <Dialog
          title="Reject expense"
          busy={busy}
          onClose={() => setReject(null)}
          footer={
            <Action
              label="Confirm rejection"
              danger
              disabled={busy || !reason.trim()}
              onPress={() =>
                void run(async () => {
                  await founderDb.rejectExpense(
                    reject.id,
                    founder?.id || "",
                    reason.trim()
                  );
                  setReject(null);
                  setDetail(null);
                  setNotice("Expense rejected.");
                  await refresh();
                })
              }
            />
          }
        >
          <Text style={{ color: colors.textPrimary }}>
            {reject.title} · {money(Number(reject.amount))}
          </Text>
          <Field
            label="Rejection reason"
            value={reason}
            onChange={setReason}
            multiline
          />
          {!!actionError && <Notice error text={actionError} />}
        </Dialog>
      )}
      {payment && (
        <Dialog
          title="Record expense payment"
          busy={busy}
          onClose={() => setPayment(null)}
          footer={
            <Action
              label="Confirm payment recorded"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  await founderApi.markExpensePaid(payment.id, paymentAccount);
                  setPayment(null);
                  setDetail(null);
                  setNotice("Payment recorded in Books.");
                  await refresh();
                })
              }
            />
          }
        >
          <Text style={[s.detailAmount, { color: colors.textPrimary }]}>
            {money(Number(payment.amount))}
          </Text>
          <Text style={{ color: colors.textSecondary }}>{payment.title}</Text>
          <Notice text="Record a payment that has already been made. This clears the reimbursement payable in Books and does not transfer money." />
          <Select
            label="Paid from"
            value={paymentAccount}
            options={[
              { value: "1010", label: "Bank" },
              { value: "1000", label: "Cash" },
            ]}
            onChange={setPaymentAccount}
          />
          {!!actionError && <Notice error text={actionError} />}
        </Dialog>
      )}
      {receipt && (
        <Dialog title="Expense receipt" onClose={() => setReceipt(null)}>
          <Image
            source={{ uri: receipt }}
            style={{ width: "100%", height: 500 }}
            resizeMode="contain"
          />
        </Dialog>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  connection: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 11,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  listPanel: { borderWidth: 1, borderRadius: workspaceUi.cardRadius, overflow: "hidden" },
  tableHead: {
    flexDirection: "row",
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderTopWidth: 1,
    gap: 12,
  },
  expenseRow: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderTopWidth: 1,
  },
  rowIcon: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  dot: { width: 5, height: 5, borderRadius: 3 },
  empty: { padding: 42, alignItems: "center", gap: 15 },
  detailAmount: { fontSize: 32, fontWeight: "800", letterSpacing: -1 },
});
