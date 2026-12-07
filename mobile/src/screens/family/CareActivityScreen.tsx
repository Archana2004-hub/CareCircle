import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { apiRequest } from '../../services/api';
import { syncLocalReminders } from '../../services/notifications';
import { COLORS } from '../../theme';

export const CareActivityScreen: React.FC = () => {
  const [tab, setTab] = useState<'appointments' | 'wellness'>('appointments');
  const [profiles, setProfiles] = useState<any[]>([]);
  const [elderlyId, setElderlyId] = useState('');
  const [appointments, setAppointments] = useState<any[]>([]);
  const [checkins, setCheckins] = useState<any[]>([]);

  const [doctorName, setDoctorName] = useState('');
  const [clinic, setClinic] = useState('');
  const [reason, setReason] = useState('');
  const [activities, setActivities] = useState('');
  const [wellnessMood, setWellnessMood] = useState<'great' | 'stable' | 'needs_attention'>('stable');

  useEffect(() => {
    apiRequest<{ profiles: any[] }>('/elderly').then((res) => {
      setProfiles(res.profiles);
      if (res.profiles.length > 0) setElderlyId(res.profiles[0]._id);
    });
  }, []);

  const load = async (id: string) => {
    if (!id) return;
    const [aRes, wRes, mRes] = await Promise.all([
      apiRequest<{ appointments: any[] }>(`/appointments/elderly/${id}`),
      apiRequest<{ checkins: any[] }>(`/wellness/elderly/${id}`),
      apiRequest<{ schedules: any[] }>(`/medicines/elderly/${id}`),
    ]);
    setAppointments(aRes.appointments);
    setCheckins(wRes.checkins);
    const elder = profiles.find((p) => p._id === id);
    syncLocalReminders({
      elderName: elder?.name || 'Elder',
      medicines: mRes.schedules,
      appointments: aRes.appointments,
    }).catch(() => {});
  };

  useEffect(() => {
    load(elderlyId).catch(() => {});
  }, [elderlyId]);

  const addAppointment = async () => {
    if (!doctorName.trim() || !clinic.trim() || !reason.trim()) {
      Alert.alert('Required', 'Doctor name, clinic, and reason are required.');
      return;
    }
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await apiRequest('/appointments', {
      method: 'POST',
      body: JSON.stringify({
        elderlyId,
        doctorName: doctorName.trim(),
        clinicOrHospital: clinic.trim(),
        appointmentAt: tomorrow,
        reason: reason.trim(),
      }),
    });
    setDoctorName('');
    setClinic('');
    setReason('');
    await load(elderlyId);
  };

  const addCheckin = async () => {
    await apiRequest('/wellness', {
      method: 'POST',
      body: JSON.stringify({
        elderlyId,
        generalWellness: wellnessMood,
        dailyActivities: activities.trim(),
      }),
    });
    setActivities('');
    await load(elderlyId);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View style={styles.tabRow}>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'appointments' && styles.tabActive]}
          onPress={() => setTab('appointments')}
        >
          <Text style={[styles.tabText, tab === 'appointments' && { color: '#FFFFFF' }]}>
            Appointments
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabBtn, tab === 'wellness' && styles.tabActive]}
          onPress={() => setTab('wellness')}
        >
          <Text style={[styles.tabText, tab === 'wellness' && { color: '#FFFFFF' }]}>
            Wellness Check-in
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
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

      {tab === 'appointments' ? (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Book Doctor Appointment (Tomorrow)</Text>
            <TextInput style={styles.input} value={doctorName} onChangeText={setDoctorName} placeholder="Doctor Name *" />
            <TextInput style={styles.input} value={clinic} onChangeText={setClinic} placeholder="Hospital / Clinic *" />
            <TextInput style={styles.input} value={reason} onChangeText={setReason} placeholder="Reason for visit *" />
            <TouchableOpacity style={styles.primaryBtn} onPress={addAppointment}>
              <Text style={styles.primaryBtnText}>Schedule Appointment</Text>
            </TouchableOpacity>
          </View>
          {appointments.map((a) => (
            <View key={a._id} style={styles.card}>
              <Text style={styles.cardTitle}>Dr. {a.doctorName} ({a.status.toUpperCase()})</Text>
              <Text style={styles.sub}>{a.clinicOrHospital} • {new Date(a.appointmentAt).toLocaleString()}</Text>
              <Text style={styles.sub}>{a.reason}</Text>
            </View>
          ))}
        </>
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Daily Wellness Check-in</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginVertical: 8 }}>
              {(['great', 'stable', 'needs_attention'] as const).map((m) => (
                <TouchableOpacity
                  key={m}
                  onPress={() => setWellnessMood(m)}
                  style={[styles.chip, wellnessMood === m && styles.chipActive]}
                >
                  <Text style={[styles.chipText, wellnessMood === m && { color: '#FFFFFF' }]}>
                    {m.replace(/_/g, ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput style={styles.input} value={activities} onChangeText={setActivities} placeholder="Daily activities & meals..." />
            <TouchableOpacity style={styles.primaryBtn} onPress={addCheckin}>
              <Text style={styles.primaryBtnText}>Submit Check-in</Text>
            </TouchableOpacity>
          </View>
          {checkins.map((c) => (
            <View key={c._id} style={styles.card}>
              <Text style={styles.cardTitle}>{c.dateKey} — {c.generalWellness.replace(/_/g, ' ').toUpperCase()}</Text>
              <Text style={styles.sub}>Food: {c.foodIntake} • Water: {c.waterIntake}</Text>
              {c.dailyActivities ? <Text style={styles.sub}>{c.dailyActivities}</Text> : null}
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  tabRow: { flexDirection: 'row', backgroundColor: COLORS.mutedSurface, borderRadius: 12, padding: 4, marginBottom: 12 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { fontWeight: '700', fontSize: 13, color: COLORS.textSecondary },
  chip: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, marginRight: 8 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.text, textTransform: 'capitalize' },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, marginBottom: 6 },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, marginBottom: 8 },
  primaryBtn: { backgroundColor: COLORS.primary, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
});
