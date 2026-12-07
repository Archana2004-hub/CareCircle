import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { apiRequest } from '../../services/api';
import { COLORS } from '../../theme';

export const CaregiverDashboardScreen: React.FC = () => {
  const [profile, setProfile] = useState<any>(null);
  const [bookings, setBookings] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [pRes, bRes] = await Promise.all([
        apiRequest<{ caregiver: any }>('/caregivers/me'),
        apiRequest<{ bookings: any[] }>('/caregivers/bookings'),
      ]);
      setProfile(pRes.caregiver);
      setBookings(bRes.bookings);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const respondBooking = async (id: string, decision: 'accepted' | 'rejected') => {
    await apiRequest(`/caregivers/bookings/${id}/respond`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    });
    await load();
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
    >
      <View style={styles.heroCard}>
        <Text style={styles.heroTitle}>Caregiver Portal</Text>
        <Text style={styles.heroSub}>
          Verification Status: {(profile?.verificationStatus || 'pending').toUpperCase()}
        </Text>
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{bookings.filter((b) => b.status === 'requested').length}</Text>
            <Text style={styles.statLabel}>Requests</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>
              {bookings.filter((b) => ['accepted', 'in_progress'].includes(b.status)).length}
            </Text>
            <Text style={styles.statLabel}>Active Visits</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{profile?.averageRating || 'N/A'}</Text>
            <Text style={styles.statLabel}>Rating</Text>
          </View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Booking Requests & Visits</Text>
      {bookings.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.sub}>No booking requests yet.</Text>
        </View>
      ) : (
        bookings.map((b) => (
          <View key={b._id} style={styles.card}>
            <Text style={styles.cardTitle}>
              {b.elderlyId?.name} ({b.status.toUpperCase()})
            </Text>
            <Text style={styles.sub}>Family: {b.familyUserId?.name} • {b.elderlyId?.address || 'On file'}</Text>
            {b.status === 'requested' && (
              <View style={styles.btnRow}>
                <TouchableOpacity style={styles.acceptBtn} onPress={() => respondBooking(b._id, 'accepted')}>
                  <Text style={styles.btnText}>Accept</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.rejectBtn} onPress={() => respondBooking(b._id, 'rejected')}>
                  <Text style={styles.rejectText}>Reject</Text>
                </TouchableOpacity>
              </View>
            )}
            {['accepted', 'in_progress'].includes(b.status) && (
              <TouchableOpacity
                style={styles.completeBtn}
                onPress={async () => {
                  await apiRequest(`/caregivers/bookings/${b._id}/visit`, {
                    method: 'PATCH',
                    body: JSON.stringify({
                      status: 'completed',
                      careReportSummary: 'Care visit completed and wellness checked.',
                    }),
                  });
                  Alert.alert('Completed', 'Visit marked completed and care report sent to family.');
                  await load();
                }}
              >
                <Text style={styles.btnText}>Complete Visit & Send Report</Text>
              </TouchableOpacity>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
};

export const CaregiverProfileScreen: React.FC = () => {
  const [profile, setProfile] = useState<any>(null);
  const [qualifications, setQualifications] = useState('');
  const [serviceArea, setServiceArea] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [docUrl, setDocUrl] = useState('');

  const load = async () => {
    const res = await apiRequest<{ caregiver: any }>('/caregivers/me');
    setProfile(res.caregiver);
    setQualifications(res.caregiver.qualifications || '');
    setServiceArea(res.caregiver.serviceArea || '');
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const saveProfile = async () => {
    await apiRequest('/caregivers/me', {
      method: 'PUT',
      body: JSON.stringify({ qualifications, serviceArea }),
    });
    Alert.alert('Saved', 'Caregiver profile updated.');
    await load();
  };

  const submitDoc = async () => {
    if (!docTitle.trim() || !docUrl.trim()) {
      Alert.alert('Required', 'Document title and URL are required.');
      return;
    }
    await apiRequest('/caregivers/me/documents', {
      method: 'POST',
      body: JSON.stringify({ title: docTitle.trim(), url: docUrl.trim() }),
    });
    setDocTitle('');
    setDocUrl('');
    Alert.alert('Submitted', 'Verification document added for admin review.');
    await load();
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>
          Profile & Verification ({(profile?.verificationStatus || 'pending').toUpperCase()})
        </Text>
        <Text style={styles.label}>Qualifications *</Text>
        <TextInput style={styles.input} value={qualifications} onChangeText={setQualifications} />
        <Text style={styles.label}>Service Area *</Text>
        <TextInput style={styles.input} value={serviceArea} onChangeText={setServiceArea} />
        <TouchableOpacity style={styles.acceptBtn} onPress={saveProfile}>
          <Text style={styles.btnText}>Save Profile</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Submit Verification Document</Text>
        <Text style={styles.label}>Document Title *</Text>
        <TextInput style={styles.input} value={docTitle} onChangeText={setDocTitle} placeholder="e.g. Nursing Certificate" />
        <Text style={styles.label}>Document URL *</Text>
        <TextInput style={styles.input} value={docUrl} onChangeText={setDocUrl} placeholder="https://..." autoCapitalize="none" />
        <TouchableOpacity style={styles.completeBtn} onPress={submitDoc}>
          <Text style={styles.btnText}>Submit Document</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  heroCard: { backgroundColor: COLORS.primary, borderRadius: 20, padding: 18, marginBottom: 16, elevation: 4 },
  heroTitle: { fontSize: 21, fontWeight: '800', color: '#FFFFFF' },
  heroSub: { fontSize: 13, color: '#BAE6FD', marginTop: 4 },
  statsRow: { flexDirection: 'row', marginTop: 14, gap: 10 },
  statBox: { flex: 1, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 12, padding: 10, alignItems: 'center' },
  statVal: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  statLabel: { color: '#E0F2FE', fontSize: 11 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: COLORS.text, marginBottom: 10 },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 4 },
  sub: { fontSize: 12, color: COLORS.textMuted },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  acceptBtn: { flex: 1, backgroundColor: COLORS.primary, borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 6 },
  rejectBtn: { flex: 1, backgroundColor: COLORS.dangerSoft, borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 6 },
  completeBtn: { backgroundColor: COLORS.success, borderRadius: 10, paddingVertical: 10, alignItems: 'center', marginTop: 10 },
  btnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  rejectText: { color: COLORS.danger, fontWeight: '700', fontSize: 13 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginTop: 8, marginBottom: 4 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
});
