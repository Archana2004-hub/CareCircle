import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { apiRequest } from '../../services/api';
import { COLORS } from '../../theme';

export const AdminDashboardScreen: React.FC = () => {
  const [stats, setStats] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await apiRequest<{ stats: any }>('/admin/stats');
      setStats(res.stats);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const cards = stats
    ? [
        ['Families', stats.familyCount],
        ['Elderly Profiles', stats.elderlyCount],
        ['Caregivers', stats.caregiverCount],
        ['Pending Verifications', stats.pendingVerifications],
        ['Bookings', stats.bookingsCount],
        ['Active SOS Alerts', stats.activeAlerts],
        ['Open Complaints', stats.openComplaints],
        ['Medicines Taken', stats.takenMeds],
      ]
    : [];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
    >
      <Text style={styles.heading}>Admin Statistics</Text>
      <View style={styles.grid}>
        {cards.map(([label, val]) => (
          <View key={String(label)} style={styles.statCard}>
            <Text style={styles.statVal}>{String(val)}</Text>
            <Text style={styles.statLabel}>{String(label)}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
};

export const AdminVerificationsScreen: React.FC = () => {
  const [caregivers, setCaregivers] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);

  const load = async () => {
    const [cRes, aRes] = await Promise.all([
      apiRequest<{ caregivers: any[] }>('/admin/caregivers'),
      apiRequest<{ alerts: any[] }>('/admin/alerts'),
    ]);
    setCaregivers(cRes.caregivers);
    setAlerts(aRes.alerts);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const decide = async (id: string, status: 'verified' | 'rejected') => {
    await apiRequest(`/admin/caregivers/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    Alert.alert('Updated', `Caregiver marked as ${status}.`);
    await load();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={styles.heading}>Caregiver Verification Queue</Text>
      {caregivers.map((cg) => (
        <View key={cg._id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {cg.userId?.name} ({cg.verificationStatus.toUpperCase()})
          </Text>
          <Text style={styles.sub}>
            {cg.qualifications} • {cg.serviceArea} • Docs: {cg.verificationDocs?.length || 0}
          </Text>
          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.verifyBtn} onPress={() => decide(cg._id, 'verified')}>
              <Text style={styles.btnText}>Verify</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.rejectBtn} onPress={() => decide(cg._id, 'rejected')}>
              <Text style={styles.rejectText}>Reject</Text>
            </TouchableOpacity>
          </View>
        </View>
      ))}

      <Text style={[styles.heading, { marginTop: 16 }]}>Recent Emergency Alerts</Text>
      {alerts.map((a) => (
        <View key={a._id} style={styles.card}>
          <Text style={styles.cardTitle}>{a.elderlyId?.name} — {a.status.toUpperCase()}</Text>
          <Text style={styles.sub}>{a.message}</Text>
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  heading: { fontSize: 18, fontWeight: '800', color: COLORS.text, marginBottom: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statCard: {
    width: '48%',
    backgroundColor: COLORS.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  statVal: { fontSize: 22, fontWeight: '800', color: COLORS.primary },
  statLabel: { fontSize: 12, color: COLORS.textMuted, marginTop: 3 },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 3 },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  verifyBtn: { flex: 1, backgroundColor: COLORS.success, borderRadius: 8, paddingVertical: 9, alignItems: 'center' },
  rejectBtn: { flex: 1, backgroundColor: COLORS.dangerSoft, borderRadius: 8, paddingVertical: 9, alignItems: 'center' },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  rejectText: { color: COLORS.danger, fontWeight: '700', fontSize: 13 },
});
