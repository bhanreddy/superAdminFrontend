import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Button } from '../../components/ui/Button';
import { workspaceUi } from '../../constants/layout';
import { brandColors, experienceColors } from '../../constants/experienceColors';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Picker } from '@react-native-picker/picker';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  TextInput,
  Modal,
  ActivityIndicator,
  Platform,
  Alert,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import {
  LifeBuoy,
  PlusCircle,
  School,
  CheckCircle2,
  Clock,
  AlertTriangle,
  MessageSquare,
  Search,
  Filter,
  Layers,
  ChevronRight,
  X,
  Send,
  Sparkles,
  ShieldAlert,
  Building,
} from 'lucide-react-native';
import { useTheme, clayStyle } from '../../contexts/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { superAdminApi } from '../../services/apiService';
import { RouteGuard } from '../../components/auth/RouteGuard';
import { PERMISSIONS } from '../../constants/rbac';
import { bottomTabPad } from '../founder/founderUi';

interface TicketItem {
  id: string;
  ticket_number: string;
  school_id: number;
  school_name?: string;
  school_code?: string;
  created_by_name?: string;
  assigned_to_name?: string;
  assigned_to?: string | null;
  title: string;
  description: string;
  category: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'IN_PROGRESS' | 'WAITING_ON_CLIENT' | 'ESCALATED' | 'REOPENED' | 'RESOLVED' | 'CLOSED';
  resolution?: string | null;
  created_at: string;
  can_manage: boolean;
  can_update: boolean;
  can_note: boolean;
  notes?: { id: string; note: string; is_internal: boolean; created_at: string; author_name?: string }[];
}

interface SchoolItem {
  id: number;
  name: string;
  can_create: boolean;
}

interface SupportAssignee {
  id: string;
  full_name: string;
  employee_id: string;
  role: string;
  status: string;
  assigned_school_ids?: number[];
}





export default function ComplaintsScreen() {
  const { colors, isDark, clayShadows } = useTheme();
  const PRIORITY_BADGE: Record<string, { label: string; color: string; bg: string }> = {
    LOW: { label: 'Low', color: colors.success, bg: colors.successDim },
    MEDIUM: { label: 'Medium', color: colors.info, bg: colors.infoDim },
    HIGH: { label: 'High', color: colors.warning, bg: colors.warningDim },
    CRITICAL: { label: 'Critical Incident', color: colors.error, bg: colors.errorDim }
  };
  const STATUS_BADGE: Record<string, { label: string; color: string; bg: string }> = {
    OPEN: { label: 'Open Queued', color: colors.info, bg: colors.infoDim },
    IN_PROGRESS: { label: 'In Investigation', color: colors.info, bg: colors.infoDim },
    WAITING_ON_CLIENT: { label: 'Waiting on School', color: colors.warning, bg: colors.warningDim },
    ESCALATED: { label: 'Escalated', color: colors.error, bg: colors.errorDim },
    REOPENED: { label: 'Reopened', color: colors.warning, bg: colors.warningDim },
    RESOLVED: { label: 'Resolved', color: colors.success, bg: colors.successDim },
    CLOSED: { label: 'Closed Archive', color: colors.info, bg: colors.infoDim }
  };
  const { user, role, can } = useAuth();
  const params = useLocalSearchParams<{ ticketId?: string }>();

  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [schools, setSchools] = useState<SchoolItem[]>([]);
  const [assignees, setAssignees] = useState<SupportAssignee[]>([]);
  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState('mine');
  const [queueError, setQueueError] = useState('');
  const [schoolError, setSchoolError] = useState('');
  const listRequest = useRef(0);
  const detailRequest = useRef(0);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [activeTicket, setActiveTicket] = useState<TicketItem | null>(null);

  // Form states
  const [ticketSchoolId, setTicketSchoolId] = useState<number | null>(null);
  const [ticketTitle, setTicketTitle] = useState('');
  const [ticketDescription, setTicketDescription] = useState('');
  const [ticketCategory, setTicketCategory] = useState('SOFTWARE_BUG');
  const [ticketPriority, setTicketPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'>('MEDIUM');
  const [creating, setCreating] = useState(false);

  // Note & Resolution state
  const [newNote, setNewNote] = useState('');
  const [targetStatus, setTargetStatus] = useState<string>('IN_PROGRESS');
  const [targetPriority, setTargetPriority] = useState<string>('MEDIUM');
  const [targetAssignee, setTargetAssignee] = useState<string>('');
  const [resolutionText, setResolutionText] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  const canReadAll = role === 'FOUNDER' || role === 'SUPER_ADMIN' || can(PERMISSIONS.COMPLAINTS_READ_ALL);
  const canManageTickets = can(PERMISSIONS.COMPLAINTS_MANAGE);
  const canCreateTickets = can(PERMISSIONS.COMPLAINTS_CREATE);
  const creatableSchools = schools.filter((school) => school.can_create);

  const loadData = useCallback(async () => {
    const request = ++listRequest.current;
    setLoading(true);
    setQueueError('');
    try {
      const scope = queue === 'all' && canReadAll ? 'all' : queue === 'assigned' ? 'assigned' : 'mine';
      const response = await superAdminApi.getSupportTickets(
        queue.startsWith('school:') ? { scope: 'school', school_id: Number(queue.slice(7)) } : { scope },
      );
      if (request === listRequest.current) setTickets(response.data);
    } catch {
      if (request === listRequest.current) {
        setTickets([]);
        setQueueError('Could not load complaints for this queue.');
      }
    } finally {
      if (request === listRequest.current) setLoading(false);
    }
  }, [queue, canReadAll]);

  useEffect(() => {
    void loadData();
    return () => { listRequest.current += 1; };
  }, [loadData]);

  const loadSchools = useCallback(async () => {
    setSchoolError('');
    try {
      const response = await superAdminApi.getSupportSchools();
      setSchools(response.data);
    } catch {
      setSchools([]);
      setSchoolError('Could not load the school list.');
    }
  }, []);

  useEffect(() => {
    void loadSchools();
  }, [loadSchools]);

  useEffect(() => {
    if (!canManageTickets) return;
    let current = true;
    superAdminApi.getInternalUsers({ status: 'ACTIVE' }).then((response) => {
      if (!current) return;
      const users = Array.isArray(response?.data) ? response.data : [];
      setAssignees(users.filter((candidate: SupportAssignee) =>
        ['SUPPORT_EXECUTIVE', 'TECHNICAL_SUPPORT'].includes(candidate.role)));
    }).catch(() => { if (current) setAssignees([]); });
    return () => { current = false; };
  }, [canManageTickets]);

  const openTicketDetail = useCallback(async (id: string) => {
    const request = ++detailRequest.current;
    try {
      const response = await superAdminApi.getSupportTicket(id);
      if (request !== detailRequest.current) return;
      const ticket: TicketItem = response.data;
      setActiveTicket(ticket);
      setTargetStatus(ticket.status);
      setTargetPriority(ticket.priority);
      setTargetAssignee(ticket.assigned_to || '');
      setResolutionText(ticket.resolution || '');
      setNewNote('');
      setShowDetailModal(true);
    } catch (err: any) {
      if (request === detailRequest.current) {
        Alert.alert('Could not open complaint', err?.response?.data?.error || 'Try opening the complaint again.');
      }
    }
  }, []);

  useEffect(() => {
    if (typeof params.ticketId === 'string') void openTicketDetail(params.ticketId);
    return () => { detailRequest.current += 1; };
  }, [params.ticketId, openTicketDetail]);

  // Create Ticket
  const handleCreateTicket = async () => {
    if (!ticketSchoolId || !ticketTitle.trim() || !ticketDescription.trim()) {
      if (Platform.OS === 'web') window.alert('Please fill school, title, and description.');
      else Alert.alert('Validation Error', 'Please fill school, title, and description.');
      return;
    }

    try {
      setCreating(true);
      const res = await superAdminApi.createSupportTicket({
        school_id: ticketSchoolId,
        title: ticketTitle.trim(),
        description: ticketDescription.trim(),
        category: ticketCategory,
        priority: ticketPriority,
      });

      if (res?.success) {
        setShowCreateModal(false);
        setTicketTitle('');
        setTicketDescription('');
        await loadData();
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err.message;
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Error', msg);
    } finally {
      setCreating(false);
    }
  };

  // Add Note to Ticket
  const handleAddNote = async () => {
    if (!activeTicket?.can_note || !newNote.trim()) return;
    try {
      setSubmittingAction(true);
      const res = await superAdminApi.addTicketNote(activeTicket.id, {
        note: newNote.trim(),
        is_internal: false,
      });

      if (res?.success) {
        setNewNote('');
        const refreshed = await superAdminApi.getSupportTicket(activeTicket.id);
        if (refreshed?.success) setActiveTicket(refreshed.data);
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err.message;
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Error', msg);
    } finally {
      setSubmittingAction(false);
    }
  };

  // Update Status / Resolution
  const handleUpdateStatus = async () => {
    if (!activeTicket?.can_update) return;
    try {
      setSubmittingAction(true);
      const res = await superAdminApi.updateSupportTicket(activeTicket.id, {
        status: targetStatus,
        ...(activeTicket.can_manage ? {
          priority: targetPriority,
          ...(targetAssignee !== (activeTicket.assigned_to || '') ? { assigned_to: targetAssignee || null } : {}),
        } : {}),
        resolution: resolutionText.trim() || undefined,
      });

      if (res?.success) {
        setShowDetailModal(false);
        await loadData();
      }
    } catch (err: any) {
      const msg = err?.response?.data?.error || err.message;
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Error', msg);
    } finally {
      setSubmittingAction(false);
    }
  };

  // Filter list
  const filteredTickets = tickets.filter((t) => {
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      t.ticket_number?.toLowerCase().includes(q) ||
      t.title?.toLowerCase().includes(q) ||
      t.school_name?.toLowerCase().includes(q) ||
      t.description?.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <RouteGuard requiredPermission={PERMISSIONS.COMPLAINTS_READ}>
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottomTabPad }]}>
          {/* Header */}
          <ScreenHeader
            title="Complaints & Support Tickets"
            subtitle="Track school issues, assignments, and resolution progress."
            rightAction={canCreateTickets && creatableSchools.length > 0 && (
              <Button title="Open Support Ticket" onPress={() => {
                const selected = creatableSchools.find((school) => queue === `school:${school.id}`);
                setTicketSchoolId(selected?.id ?? (creatableSchools.length === 1 ? creatableSchools[0].id : null));
                setShowCreateModal(true);
              }} />
            )}
          />

          {/* Filters */}
          <View style={[styles.filterBar, { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : '#FFFFFF' }]}>
            <View style={[styles.searchBox, { borderColor: colors.border }]}>
              <Search size={16} color={colors.textSecondary} />
              <TextInput
                style={[styles.searchInput, { color: colors.textPrimary }]}
                placeholder="Search ticket number, school name, or keyword..."
                placeholderTextColor={colors.textSecondary}
                value={searchQuery}
                onChangeText={setSearchQuery}
              />
            </View>

            <Picker
              accessibilityLabel="Complaint queue"
              selectedValue={queue}
              onValueChange={(value) => {
                if (String(value) === queue) return;
                setLoading(true);
                setTickets([]);
                setQueue(String(value));
              }}
              style={{ minHeight: 44, color: colors.textPrimary, backgroundColor: colors.surface }}
            >
              <Picker.Item label="My complaints" value="mine" />
              <Picker.Item label="Assigned schools" value="assigned" />
              {schools.map((school) => <Picker.Item key={school.id} label={school.name} value={`school:${school.id}`} />)}
              {canReadAll && <Picker.Item label="All schools" value="all" />}
            </Picker>
            {schoolError && (
              <View>
                <Text style={{ color: colors.error }}>{schoolError}</Text>
                <Button title="Retry schools" onPress={loadSchools} />
              </View>
            )}

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterPills}>
              {['ALL', 'OPEN', 'IN_PROGRESS', 'WAITING_ON_CLIENT', 'ESCALATED', 'REOPENED', 'RESOLVED', 'CLOSED'].map((st) => {
                const isSelected = statusFilter === st;
                return (
                  <Pressable accessibilityRole="button"
                    key={st}
                    style={[
                      styles.filterPill,
                      isSelected && { backgroundColor: brandColors.violet, borderColor: brandColors.violet },
                      !isSelected && { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)' },
                    ]}
                    onPress={() => setStatusFilter(st)}
                  >
                    <Text style={[styles.filterPillText, { color: isSelected ? '#FFFFFF' : colors.textSecondary }]}>
                      {st === 'ALL' ? 'All Incidents' : STATUS_BADGE[st]?.label || st}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Tickets List */}
          {loading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading support queue...</Text>
            </View>
          ) : queueError ? (
            <View style={styles.loadingBox}>
              <Text style={{ color: colors.error }}>{queueError}</Text>
              <Button title="Retry complaints" onPress={loadData} />
            </View>
          ) : filteredTickets.length === 0 ? (
            <View style={[styles.emptyBox, { borderColor: colors.border }]}>
              <CheckCircle2 size={40} color={brandColors.blue} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>No Tickets in Queue</Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                No incidents or partner complaints match the selected filter.
              </Text>
            </View>
          ) : (
            <View style={styles.ticketsGrid}>
              {filteredTickets.map((t) => {
                const pBadge = PRIORITY_BADGE[t.priority] || PRIORITY_BADGE.MEDIUM;
                const sBadge = STATUS_BADGE[t.status] || STATUS_BADGE.OPEN;

                return (
                  <Pressable accessibilityRole="button"
                    key={t.id}
                    style={[
                      styles.ticketCard,
                      clayStyle(clayShadows.clay),
                      {
                        backgroundColor: isDark ? 'rgba(22, 27, 34, 0.85)' : '#FFFFFF',
                        borderColor: colors.border,
                      },
                    ]}
                    onPress={() => openTicketDetail(t.id)}
                  >
                    <View style={styles.ticketTopRow}>
                      <View style={styles.ticketIdRow}>
                        <Text style={[styles.ticketNum, { color: colors.info }]}>{t.ticket_number}</Text>
                        <View style={[styles.badgePill, { backgroundColor: pBadge.bg, borderColor: pBadge.color + '40' }]}>
                          <Text style={[styles.pillText, { color: pBadge.color }]}>{pBadge.label}</Text>
                        </View>
                      </View>
                      <View style={[styles.badgePill, { backgroundColor: sBadge.bg, borderColor: sBadge.color + '40' }]}>
                        <Text style={[styles.pillText, { color: sBadge.color }]}>{sBadge.label}</Text>
                      </View>
                    </View>

                    <Text style={[styles.ticketTitle, { color: colors.textPrimary }]}>{t.title}</Text>
                    <Text style={[styles.ticketDesc, { color: colors.textSecondary }]} numberOfLines={2}>
                      {t.description}
                    </Text>

                    <View style={styles.ticketFooter}>
                      <View style={styles.schoolInfo}>
                        <School size={13} color={colors.textSecondary} />
                        <Text style={[styles.schoolCodeText, { color: colors.textSecondary }]}>
                          {t.school_name || `School #${t.school_id}`}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Text style={[styles.actionLink, { color: colors.primary }]}>View Details</Text>
                        <ChevronRight size={14} color={colors.primary} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Modal: Open Support Ticket */}
          <Modal visible={showCreateModal} transparent animationType="fade">
            <View style={styles.modalOverlay}>
              <View style={[styles.modalCard, { backgroundColor: isDark ? experienceColors.dark.surface : brandColors.white, borderColor: colors.border }]}>
                <View style={styles.modalHeader}>
                  <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Open Support Ticket</Text>
                  <Pressable accessibilityLabel="Close dialog" accessibilityRole="button" onPress={() => setShowCreateModal(false)}>
                    <X size={20} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <ScrollView style={styles.modalForm}>
                  <Text style={[styles.formLabel, { color: colors.textSecondary }]}>Partner Institution *</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 8 }}>
                    {creatableSchools.map((s) => (
                      <Pressable accessibilityRole="button"
                        key={s.id}
                        style={[
                          styles.schoolPill,
                          ticketSchoolId === s.id && { backgroundColor: brandColors.violet, borderColor: brandColors.violet },
                          ticketSchoolId !== s.id && { borderColor: colors.border },
                        ]}
                        onPress={() => setTicketSchoolId(s.id)}
                      >
                        <Text style={[styles.schoolPillText, { color: ticketSchoolId === s.id ? '#FFFFFF' : colors.textPrimary }]}>
                          {s.name}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  <Text style={[styles.formLabel, { color: colors.textSecondary }]}>Incident / Complaint Title *</Text>
                  <TextInput
                    style={[styles.formInput, { color: colors.textPrimary, borderColor: colors.border }]}
                    placeholder="e.g. Bus 4 GPS tracker offline since morning"
                    placeholderTextColor={colors.textSecondary}
                    value={ticketTitle}
                    onChangeText={setTicketTitle}
                  />

                  <Text style={[styles.formLabel, { color: colors.textSecondary }]}>Category</Text>
                  <View style={styles.optionsWrap}>
                    {['SOFTWARE_BUG', 'HARDWARE_GPS', 'BIOMETRIC_SYNC', 'PAYMENT_RECEIPT', 'DATA_DISCREPANCY', 'PARENT_APP'].map((c) => (
                      <Pressable accessibilityRole="button"
                        key={c}
                        style={[
                          styles.optionPill,
                          ticketCategory === c && { backgroundColor: brandColors.violet, borderColor: brandColors.violet },
                          ticketCategory !== c && { borderColor: colors.border },
                        ]}
                        onPress={() => setTicketCategory(c)}
                      >
                        <Text style={[styles.optionText, { color: ticketCategory === c ? '#FFFFFF' : colors.textPrimary }]}>{c}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={[styles.formLabel, { color: colors.textSecondary }]}>Severity / Priority</Text>
                  <View style={styles.optionsWrap}>
                    {(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const).map((p) => (
                      <Pressable accessibilityRole="button"
                        key={p}
                        style={[
                          styles.optionPill,
                          ticketPriority === p && { backgroundColor: brandColors.red, borderColor: brandColors.red },
                          ticketPriority !== p && { borderColor: colors.border },
                        ]}
                        onPress={() => setTicketPriority(p)}
                      >
                        <Text style={[styles.optionText, { color: ticketPriority === p ? '#FFFFFF' : colors.textPrimary }]}>{p}</Text>
                      </Pressable>
                    ))}
                  </View>

                  <Text style={[styles.formLabel, { color: colors.textSecondary }]}>Incident Details & Steps to Reproduce *</Text>
                  <TextInput
                    style={[styles.textArea, { color: colors.textPrimary, borderColor: colors.border }]}
                    placeholder="Describe client symptoms, device ID, student admission number involved..."
                    placeholderTextColor={colors.textSecondary}
                    multiline
                    numberOfLines={4}
                    value={ticketDescription}
                    onChangeText={setTicketDescription}
                  />
                </ScrollView>

                <View style={styles.modalFooter}>
                  <Pressable accessibilityRole="button"
                    style={[styles.cancelBtn, { borderColor: colors.border }]}
                    onPress={() => setShowCreateModal(false)}
                  >
                    <Text style={[styles.cancelBtnText, { color: colors.textSecondary }]}>Cancel</Text>
                  </Pressable>
                  <Pressable accessibilityRole="button"
                    style={[styles.submitBtn, { backgroundColor: brandColors.violet }]}
                    onPress={handleCreateTicket}
                    disabled={creating}
                  >
                    {creating ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.submitBtnText}>Submit Ticket</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          {/* Modal: Ticket Details & Activity Thread */}
          <Modal visible={showDetailModal} transparent animationType="fade">
            <View style={styles.modalOverlay}>
              <View style={[styles.modalCard, { backgroundColor: isDark ? experienceColors.dark.surface : brandColors.white, borderColor: colors.border, maxWidth: 620 }]}>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>{activeTicket?.ticket_number}</Text>
                      <View style={[styles.badgePill, { backgroundColor: colors.infoDim }]}>
                        <Text style={[styles.pillText, { color: colors.info }]}>{activeTicket?.category}</Text>
                      </View>
                    </View>
                    <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                      {activeTicket?.school_name} • Reported by {activeTicket?.created_by_name || 'Staff'}
                    </Text>
                  </View>
                  <Pressable accessibilityLabel="Close dialog" accessibilityRole="button" onPress={() => setShowDetailModal(false)}>
                    <X size={20} color={colors.textSecondary} />
                  </Pressable>
                </View>

                <ScrollView style={styles.modalForm}>
                  <Text style={[styles.ticketDetailTitle, { color: colors.textPrimary }]}>{activeTicket?.title}</Text>
                  <Text style={[styles.ticketDetailDesc, { color: colors.textSecondary }]}>
                    {activeTicket?.description}
                  </Text>

                  {/* Notes Thread */}
                  <View style={[styles.notesSection, { borderColor: colors.border }]}>
                    <Text style={[styles.notesSectionTitle, { color: colors.textPrimary }]}>Activity & Notes Thread</Text>
                    {activeTicket?.notes && activeTicket.notes.length > 0 ? (
                      <View style={{ gap: 8, marginTop: 8 }}>
                        {activeTicket.notes.map((n) => (
                          <View key={n.id} style={[styles.noteRow, { backgroundColor: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)' }]}>
                            <View style={styles.noteTop}>
                              <Text style={[styles.noteAuthor, { color: colors.primary }]}>{n.author_name || 'Operator'}</Text>
                              <Text style={[styles.noteDate, { color: colors.textSecondary }]}>
                                {new Date(n.created_at).toLocaleDateString()}
                              </Text>
                            </View>
                            <Text style={[styles.noteText, { color: colors.textPrimary }]}>{n.note}</Text>
                          </View>
                        ))}
                      </View>
                    ) : (
                      <Text style={[styles.emptyNotesText, { color: colors.textSecondary }]}>No notes logged yet.</Text>
                    )}

                    {/* Add Note Input */}
                    {activeTicket?.can_note && <View style={styles.addNoteRow}>
                      <TextInput
                        style={[styles.noteInput, { color: colors.textPrimary, borderColor: colors.border }]}
                        placeholder="Add investigation note or update..."
                        placeholderTextColor={colors.textSecondary}
                        value={newNote}
                        onChangeText={setNewNote}
                      />
                      <Pressable accessibilityLabel="Send message" accessibilityRole="button"
                        style={[styles.sendNoteBtn, { backgroundColor: colors.primaryFill }]}
                        onPress={handleAddNote}
                        disabled={submittingAction || !newNote.trim()}
                      >
                        <Send size={14} color="#FFFFFF" />
                      </Pressable>
                    </View>}
                  </View>

                  {/* Lifecycle Status & Resolution Controls */}
                  {activeTicket?.can_update && (
                    <View style={{ marginTop: 16 }}>
                      <Text style={[styles.formLabel, { color: colors.textSecondary }]}>Update Incident Status</Text>
                      <View style={styles.optionsWrap}>
                        {['OPEN', 'IN_PROGRESS', 'WAITING_ON_CLIENT', 'ESCALATED', 'REOPENED', 'RESOLVED', 'CLOSED'].map((st) => (
                          <Pressable accessibilityRole="button"
                            key={st}
                            style={[
                              styles.optionPill,
                              targetStatus === st && { backgroundColor: colors.primaryFill, borderColor: colors.primary },
                              targetStatus !== st && { borderColor: colors.border },
                            ]}
                            onPress={() => setTargetStatus(st)}
                          >
                            <Text style={[styles.optionText, { color: targetStatus === st ? '#FFFFFF' : colors.textPrimary }]}>
                              {STATUS_BADGE[st]?.label || st}
                            </Text>
                          </Pressable>
                        ))}
                      </View>

                      {activeTicket.can_manage && (
                        <>
                          <Text style={[styles.formLabel, { color: colors.textSecondary, marginTop: 14 }]}>Priority</Text>
                          <View style={styles.optionsWrap}>
                            {['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((priority) => (
                              <Pressable accessibilityRole="button"
                                key={priority}
                                style={[
                                  styles.optionPill,
                                  targetPriority === priority && { backgroundColor: colors.primaryFill, borderColor: colors.primary },
                                  targetPriority !== priority && { borderColor: colors.border },
                                ]}
                                onPress={() => setTargetPriority(priority)}
                              >
                                <Text style={[styles.optionText, { color: targetPriority === priority ? '#FFFFFF' : colors.textPrimary }]}>
                                  {PRIORITY_BADGE[priority]?.label || priority}
                                </Text>
                              </Pressable>
                            ))}
                          </View>

                          <Text style={[styles.formLabel, { color: colors.textSecondary, marginTop: 14 }]}>Assign Support Owner</Text>
                          <View style={styles.optionsWrap}>
                            <Pressable accessibilityRole="button"
                              style={[
                                styles.optionPill,
                                !targetAssignee && { backgroundColor: colors.primaryFill, borderColor: colors.primary },
                                Boolean(targetAssignee) && { borderColor: colors.border },
                              ]}
                              onPress={() => setTargetAssignee('')}
                            >
                              <Text style={[styles.optionText, { color: !targetAssignee ? '#FFFFFF' : colors.textPrimary }]}>Unassigned</Text>
                            </Pressable>
                            {assignees.filter((assignee) =>
                              assignee.assigned_school_ids?.map(Number).includes(Number(activeTicket?.school_id))
                            ).map((assignee) => (
                              <Pressable accessibilityRole="button"
                                key={assignee.id}
                                style={[
                                  styles.optionPill,
                                  targetAssignee === assignee.id && { backgroundColor: colors.primaryFill, borderColor: colors.primary },
                                  targetAssignee !== assignee.id && { borderColor: colors.border },
                                ]}
                                onPress={() => setTargetAssignee(assignee.id)}
                              >
                                <Text style={[styles.optionText, { color: targetAssignee === assignee.id ? '#FFFFFF' : colors.textPrimary }]}>
                                  {assignee.full_name} ({assignee.employee_id})
                                </Text>
                              </Pressable>
                            ))}
                          </View>
                        </>
                      )}

                      {targetStatus === 'RESOLVED' && (
                        <>
                          <Text style={[styles.formLabel, { color: brandColors.blue, marginTop: 12 }]}>Resolution Summary *</Text>
                          <TextInput
                            style={[styles.textArea, { color: colors.textPrimary, borderColor: brandColors.blue }]}
                            placeholder="Explain what was fixed, firmware updated, or settings corrected..."
                            placeholderTextColor={colors.textSecondary}
                            multiline
                            numberOfLines={3}
                            value={resolutionText}
                            onChangeText={setResolutionText}
                          />
                        </>
                      )}
                    </View>
                  )}
                </ScrollView>

                <View style={styles.modalFooter}>
                  <Pressable accessibilityRole="button"
                    style={[styles.cancelBtn, { borderColor: colors.border }]}
                    onPress={() => setShowDetailModal(false)}
                  >
                    <Text style={[styles.cancelBtnText, { color: colors.textSecondary }]}>Close</Text>
                  </Pressable>
                  {activeTicket?.can_update && (
                    <Pressable accessibilityRole="button"
                      style={[styles.submitBtn, { backgroundColor: colors.primaryFill }]}
                      onPress={handleUpdateStatus}
                      disabled={submittingAction}
                    >
                      {submittingAction ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Text style={styles.submitBtnText}>Update Ticket</Text>
                      )}
                    </Pressable>
                  )}
                </View>
              </View>
            </View>
          </Modal>
        </ScrollView>
      </View>
    </RouteGuard>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 20 },
  topHeader: {
    flexWrap: 'wrap',
    flexDirection: Platform.OS === 'web' ? 'row' : 'column',
    justifyContent: 'space-between',
    alignItems: Platform.OS === 'web' ? 'center' : 'flex-start',
    gap: 16,
    marginBottom: 24,
  },
  badgeRow: { marginBottom: 6 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5 },
  pageTitle: { fontSize: workspaceUi.pageTitle.fontSize, fontWeight: workspaceUi.pageTitle.fontWeight, letterSpacing: -0.5, marginBottom: 4 },
  pageSub: { fontSize: 13, lineHeight: 18, maxWidth: 580 },
  createBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: workspaceUi.controlRadius,
  },
  createBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  filterBar: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 20,
    gap: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
  },
  searchInput: { flex: 1, fontSize: 16 },
  filterPills: { flexDirection: 'row', gap: 8 },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  filterPillText: { fontSize: 12, fontWeight: '600' },
  loadingBox: { padding: 40, alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 13 },
  emptyBox: {
    padding: 40,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700' },
  emptySub: { fontSize: 13 },
  ticketsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  ticketCard: {
    width: Platform.OS === 'web' ? '48.5%' : '100%',
    minWidth: 300,
    flexGrow: 1,
    borderRadius: workspaceUi.cardRadius,
    borderWidth: 1,
    padding: workspaceUi.cardPadding,
  },
  ticketTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  ticketIdRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  ticketNum: { fontSize: 14, fontWeight: '800' },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  pillText: { fontSize: 10.5, fontWeight: '700' },
  ticketTitle: { fontSize: 15, fontWeight: '700', marginBottom: 4, lineHeight: 20 },
  ticketDesc: { fontSize: 13, lineHeight: 18, marginBottom: 14 },
  ticketFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  schoolInfo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  schoolCodeText: { fontSize: 12, fontWeight: '600' },
  actionLink: { fontSize: 12, fontWeight: '600' },

  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 540,
    maxHeight: '90%',
    borderRadius: workspaceUi.cardRadius,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  modalTitle: { fontSize: workspaceUi.sectionTitle.fontSize, fontWeight: workspaceUi.sectionTitle.fontWeight },
  modalSub: { fontSize: 12, marginTop: 2 },
  modalForm: { padding: 20 },
  formLabel: { fontSize: 12, fontWeight: '700', marginBottom: 6, marginTop: 12 },
  formInput: {
    height: 42,
    borderWidth: 1,
    borderRadius: workspaceUi.controlRadius,
    paddingHorizontal: 12,
    fontSize: 16,
  },
  textArea: {
    height: 80,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    fontSize: 13,
    textAlignVertical: 'top',
  },
  optionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  optionPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  optionText: { fontSize: 11, fontWeight: '600' },
  schoolPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  schoolPillText: { fontSize: 12, fontWeight: '600' },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: workspaceUi.controlRadius,
    borderWidth: 1,
  },
  cancelBtnText: { fontSize: 13, fontWeight: '600' },
  submitBtn: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: workspaceUi.controlRadius,
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },

  ticketDetailTitle: { fontSize: 17, fontWeight: '800', marginBottom: 6 },
  ticketDetailDesc: { fontSize: 13.5, lineHeight: 20, marginBottom: 16 },
  notesSection: {
    borderTopWidth: 1,
    paddingTop: 14,
    marginTop: 10,
  },
  notesSectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 6 },
  emptyNotesText: { fontSize: 12, fontStyle: 'italic', marginVertical: 8 },
  noteRow: { padding: 10, borderRadius: 8 },
  noteTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
  noteAuthor: { fontSize: 11, fontWeight: '700' },
  noteDate: { fontSize: 10 },
  noteText: { fontSize: 12.5, lineHeight: 17 },
  addNoteRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    alignItems: 'center',
  },
  noteInput: {
    flex: 1,
    height: 38,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 12.5,
  },
  sendNoteBtn: {
    width: 44,
    height: 44,
    borderRadius: workspaceUi.controlRadius,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
