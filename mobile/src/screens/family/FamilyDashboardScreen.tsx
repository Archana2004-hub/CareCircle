import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../theme';

export const FamilyDashboardScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { user, liveAlertBanner, clearAlertBanner } = useAuth();
  const [profiles, setProfiles] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [dashboard, setDashboard] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadProfiles = useCallback(async () => {
    try {
      const res = await apiRequest<{ profiles: any[] }>('/elderly');
      setProfiles(res.profiles);
      if (res.profiles.length > 0 && !selectedId) {
        setSelectedId(res.profiles[0]._id);
      }
    } catch (e: any) {
      Alert.alert('Connection Issue', e.message);
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  const loadDashboard = useCallback(async (id: string) => {
    if (!id) return;
    setRefreshing(true);
    try {
      const res = await apiRequest(`/elderly/${id}/dashboard`);
      setDashboard(res);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadProfiles();
  }, [loadProfiles]);

  useEffect(() => {
    if (selectedId) loadDashboard(selectedId);
  }, [selectedId, loadDashboard]);

  const confirmMedicine = async (logId: string, status: 'taken' | 'missed') => {
    try {
      await apiRequest(`/medicines/logs/${logId}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ status }),
      });
      await loadDashboard(selectedId);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            loadProfiles();
            if (selectedId) loadDashboard(selectedId);
          }}
        />
      }
    >
      {liveAlertBanner && (
        <TouchableOpacity style={styles.liveBanner} onPress={clearAlertBanner}>
          <Ionicons name="warning" size={18} color="#FFFFFF" />
          <Text style={styles.liveBannerText}>{liveAlertBanner}</Text>
        </TouchableOpacity>
      )}

      {/* Sapphire Hero Banner */}
      <View style={styles.heroCard}>
        <View style={styles.heroTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.heroEyebrow}>FAMILY CARE OVERVIEW</Text>
            <Text style={styles.heroTitle}>Hello, {user?.name}</Text>
          </View>
          <View style={styles.heroIconBadge}>
            <Ionicons name="shield-checkmark" size={20} color="#FFFFFF" />
          </View>
        </View>
        <Text style={styles.heroSub}>
          Basic Nokia & feature phones receive scheduled SMS/Voice reminders without installing any app.
        </Text>
        <View style={styles.heroActions}>
          <TouchableOpacity
            style={styles.heroBtn}
            onPress={() => navigation.navigate('ElderlyProfiles')}
          >
            <Ionicons name="people" size={16} color={COLORS.primary} />
            <Text style={styles.heroBtnText}>Elderly Profiles</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.heroBtn, { backgroundColor: COLORS.coral }]}
            onPress={() => navigation.navigate('SOS')}
          >
            <Ionicons name="alert-circle" size={16} color="#FFFFFF" />
            <Text style={[styles.heroBtnText, { color: '#FFFFFF' }]}>Emergency SOS</Text>
          </TouchableOpacity>
        </View>
      </View>

      {profiles.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyCircle}>
            <Ionicons name="person-add" size={28} color={COLORS.primary} />
          </View>
          <Text style={styles.emptyTitle}>Add Your First Elderly Profile</Text>
          <Text style={styles.emptySub}>
            Register your parent's name, mobile number, and SMS/voice reminder preferences to get started.
          </Text>
          <TouchableOpacity
            style={styles.primaryCta}
            onPress={() => navigation.navigate('ElderlyProfiles')}
          >
            <Text style={styles.primaryCtaText}>+ Add Elderly Profile</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
            {profiles.map((p) => (
              <TouchableOpacity
                key={p._id}
                onPress={() => setSelectedId(p._id)}
                style={[styles.elderChip, selectedId === p._id && styles.elderChipActive]}
              >
                <Text style={[styles.elderChipText, selectedId === p._id && { color: '#FFFFFF' }]}>
                  {p.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {dashboard && (
            <>
              <View style={styles.metricsRow}>
                <MetricBox
                  icon="medkit"
                  bg={COLORS.primarySoft}
                  tint={COLORS.primary}
                  label="Medicines"
                  value={String(dashboard.activeSchedulesCount)}
                />
                <MetricBox
                  icon="calendar"
                  bg={COLORS.indigoSoft}
                  tint={COLORS.indigo}
                  label="Appointments"
                  value={String(dashboard.upcomingAppointments.length)}
                />
                <MetricBox
                  icon="heart"
                  bg={COLORS.accentSoft}
                  tint={COLORS.accent}
                  label="Wellness"
                  value={dashboard.latestCheckin?.generalWellness?.replace(/_/g, ' ') || 'None'}
                />
              </View>

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Today's Medicine Confirmations</Text>
                <TouchableOpacity onPress={() => navigation.navigate('Medicines')}>
                  <Text style={styles.linkText}>Manage →</Text>
                </TouchableOpacity>
              </View>

              {dashboard.todayLogs.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.mutedText}>No medicine doses scheduled for today.</Text>
                </View>
              ) : (
                dashboard.todayLogs.map((log: any) => {
                  const accent =
                    log.consumptionStatus === 'taken'
                      ? COLORS.success
                      : log.consumptionStatus === 'missed'
                      ? COLORS.danger
                      : COLORS.coral;

                  return (
                    <View key={log._id} style={[styles.card, { borderLeftWidth: 4, borderLeftColor: accent }]}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.cardTitle}>
                          {log.medicineName} ({log.dosage})
                        </Text>
                        <View style={[styles.statusPill, { backgroundColor: `${accent}18` }]}>
                          <Text style={[styles.statusTag, { color: accent }]}>
                            {log.consumptionStatus.toUpperCase()}
                          </Text>
                        </View>
                      </View>
                      <Text style={styles.mutedText}>
                        Channel: {log.reminderChannel.toUpperCase()} ({log.reminderDeliveryStatus})
                      </Text>
                      {log.consumptionStatus === 'pending' && (
                        <View style={styles.btnRow}>
                          <TouchableOpacity
                            style={styles.takenBtn}
                            onPress={() => confirmMedicine(log._id, 'taken')}
                          >
                            <Text style={styles.takenBtnText}>Mark Taken</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.missedBtn}
                            onPress={() => confirmMedicine(log._id, 'missed')}
                          >
                            <Text style={styles.missedBtnText}>Missed</Text>
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}

              <View style={styles.quickGrid}>
                <QuickLink
                  icon="calendar-outline"
                  bg={COLORS.primarySoft}
                  tint={COLORS.primary}
                  label="Appointments & Wellness"
                  onPress={() => navigation.navigate('CareActivity')}
                />
                <QuickLink
                  icon="people-outline"
                  bg={COLORS.accentSoft}
                  tint={COLORS.accent}
                  label="Verified Caregivers"
                  onPress={() => navigation.navigate('Caregivers')}
                />
              </View>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
};

function MetricBox({
  icon,
  bg,
  tint,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  tint: string;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.metricBox}>
      <View style={[styles.metricIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={16} color={tint} />
      </View>
      <Text style={styles.metricVal}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function QuickLink({
  icon,
  bg,
  tint,
  label,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  tint: string;
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.quickBtn} onPress={onPress} activeOpacity={0.85}>
      <View style={[styles.quickIcon, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={tint} />
      </View>
      <Text style={styles.quickBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg },
  liveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.danger,
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  liveBannerText: { color: '#FFFFFF', fontWeight: '700', flex: 1, fontSize: 13 },
  heroCard: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    elevation: 4,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroEyebrow: { fontSize: 10, fontWeight: '800', color: '#BAE6FD', letterSpacing: 0.8 },
  heroTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF', marginTop: 2 },
  heroIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroSub: { fontSize: 13, color: '#E0F2FE', marginTop: 8, lineHeight: 18 },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  heroBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF',
    paddingVertical: 11,
    borderRadius: 12,
  },
  heroBtnText: { color: COLORS.primary, fontWeight: '800', fontSize: 13 },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 20,
    padding: 26,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text, marginTop: 12 },
  emptySub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  primaryCta: { backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, marginTop: 16 },
  primaryCtaText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  elderChip: {
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: 20,
    marginRight: 8,
  },
  elderChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  elderChipText: { fontWeight: '700', fontSize: 13, color: COLORS.text },
  metricsRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  metricIcon: { width: 30, height: 30, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginBottom: 6 },
  metricVal: { fontSize: 16, fontWeight: '800', color: COLORS.text, textTransform: 'capitalize' },
  metricLabel: { fontSize: 11, color: COLORS.textMuted, marginTop: 2 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  linkText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, flex: 1 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  statusTag: { fontSize: 10, fontWeight: '800' },
  mutedText: { fontSize: 12, color: COLORS.textMuted },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  takenBtn: { flex: 1, backgroundColor: COLORS.success, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  takenBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  missedBtn: { flex: 1, backgroundColor: COLORS.dangerSoft, borderRadius: 10, paddingVertical: 9, alignItems: 'center' },
  missedBtnText: { color: COLORS.danger, fontWeight: '700', fontSize: 13 },
  quickGrid: { flexDirection: 'row', gap: 10, marginTop: 8 },
  quickBtn: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 16,
    padding: 14,
    alignItems: 'center',
    gap: 8,
  },
  quickIcon: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  quickBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.text, textAlign: 'center' },
});
