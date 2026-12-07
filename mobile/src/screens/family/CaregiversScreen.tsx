import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { apiRequest } from '../../services/api';
import { COLORS } from '../../theme';

export const CaregiversScreen: React.FC = () => {
  const [profiles, setProfiles] = useState<any[]>([]);
  const [elderlyId, setElderlyId] = useState('');
  const [caregivers, setCaregivers] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);

  const loadAll = async () => {
    const [pRes, cgRes, bRes] = await Promise.all([
      apiRequest<{ profiles: any[] }>('/elderly'),
      apiRequest<{ caregivers: any[] }>('/caregivers'),
      apiRequest<{ bookings: any[] }>('/caregivers/bookings'),
    ]);
    setProfiles(pRes.profiles);
    if (pRes.profiles.length > 0 && !elderlyId) setElderlyId(pRes.profiles[0]._id);
    setCaregivers(cgRes.caregivers);
    setBookings(bRes.bookings);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  const requestBooking = async (caregiverId: string) => {
    if (!elderlyId) {
      Alert.alert('Select Elder', 'Please add an elderly profile first.');
      return;
    }
    try {
      await apiRequest('/caregivers/bookings', {
        method: 'POST',
        body: JSON.stringify({
          elderlyId,
          caregiverId,
          startDate: new Date().toISOString(),
          endDate: new Date(Date.now() + 7 * 86400000).toISOString(),
        }),
      });
      Alert.alert('Requested', 'Booking request sent to verified caregiver.');
      await loadAll();
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <Text style={styles.heading}>Verified Caregivers</Text>
      <Text style={styles.sub}>Only admin-verified caregivers can be booked.</Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
        {profiles.map((p) => (
          <TouchableOpacity
            key={p._id}
            onPress={() => setElderlyId(p._id)}
            style={[styles.chip, elderlyId === p._id && styles.chipActive]}
          >
            <Text style={[styles.chipText, elderlyId === p._id && { color: '#FFFFFF' }]}>{p.name}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {caregivers.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.sub}>No admin-verified caregivers available in the directory yet.</Text>
        </View>
      ) : (
        caregivers.map((cg) => (
          <View key={cg._id} style={styles.card}>
            <Text style={styles.cardTitle}>{cg.userId?.name}</Text>
            <Text style={styles.sub}>
              {cg.qualifications} • {cg.experienceYears} yrs • {cg.serviceArea}
            </Text>
            <Text style={styles.sub}>Rating: {cg.averageRating || 'New'} ({cg.totalReviews} reviews)</Text>
            <TouchableOpacity style={styles.bookBtn} onPress={() => requestBooking(cg._id)}>
              <Text style={styles.bookBtnText}>Request Booking</Text>
            </TouchableOpacity>
          </View>
        ))
      )}

      <Text style={[styles.heading, { marginTop: 16 }]}>Booking Requests & Reports</Text>
      {bookings.map((b) => (
        <View key={b._id} style={styles.card}>
          <Text style={styles.cardTitle}>
            {b.caregiverId?.userId?.name} → {b.elderlyId?.name}
          </Text>
          <Text style={styles.statusText}>{b.status.toUpperCase()}</Text>
          {b.careReport?.summary ? (
            <Text style={styles.sub}>Report: {b.careReport.summary}</Text>
          ) : null}
        </View>
      ))}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  heading: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 3 },
  chip: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, marginRight: 8 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border, marginTop: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  statusText: { fontSize: 11, fontWeight: '800', color: COLORS.primary, marginTop: 4 },
  bookBtn: { marginTop: 10, backgroundColor: COLORS.primary, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
  bookBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
});
