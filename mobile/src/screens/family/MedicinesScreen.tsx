import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { apiRequest } from '../../services/api';
import {
  syncLocalReminders,
  triggerInstantLocalNotification,
} from '../../services/notifications';
import { COLORS } from '../../theme';

export const MedicinesScreen: React.FC = () => {
  const [profiles, setProfiles] = useState<any[]>([]);
  const [elderlyId, setElderlyId] = useState('');
  const [schedules, setSchedules] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [medicineName, setMedicineName] = useState('');
  const [dosage, setDosage] = useState('');
  const [timeStr, setTimeStr] = useState('08:00');
  const [instructions, setInstructions] = useState('');

  useEffect(() => {
    apiRequest<{ profiles: any[] }>('/elderly').then((res) => {
      setProfiles(res.profiles);
      if (res.profiles.length > 0) setElderlyId(res.profiles[0]._id);
    });
  }, []);

  const loadData = async (id: string) => {
    if (!id) return;
    const [sRes, lRes, aRes] = await Promise.all([
      apiRequest<{ schedules: any[] }>(`/medicines/elderly/${id}`),
      apiRequest<{ logs: any[] }>(`/medicines/logs/${id}`),
      apiRequest<{ appointments: any[] }>(`/appointments/elderly/${id}`),
    ]);
    setSchedules(sRes.schedules);
    setLogs(lRes.logs);
    const elder = profiles.find((p) => p._id === id);
    syncLocalReminders({
      elderName: elder?.name || 'Elder',
      medicines: sRes.schedules,
      appointments: aRes.appointments,
    }).catch(() => {});
  };

  useEffect(() => {
    loadData(elderlyId).catch(() => {});
  }, [elderlyId]);

  const handleCreate = async () => {
    if (!medicineName.trim() || !dosage.trim()) {
      Alert.alert('Required', 'Medicine name and dosage are required.');
      return;
    }
    try {
      await apiRequest('/medicines', {
        method: 'POST',
        body: JSON.stringify({
          elderlyId,
          medicineName: medicineName.trim(),
          dosage: dosage.trim(),
          scheduleTimes: timeStr.split(',').map((s) => s.trim()),
          instructions: instructions.trim(),
        }),
      });
      setModalOpen(false);
      setMedicineName('');
      setDosage('');
      setInstructions('');
      await loadData(elderlyId);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  const triggerReminder = async (id: string) => {
    const res = await apiRequest(`/medicines/${id}/trigger-reminder`, { method: 'POST', body: '{}' });
    await triggerInstantLocalNotification(
      res.notification.title || 'CareCircle Medicine Reminder',
      res.notification.message || 'Please confirm medicine intake.'
    );
    Alert.alert(
      'Reminder Dispatched',
      `Phone notification triggered + logged (${res.notification.channel.toUpperCase()} / ${res.notification.mode.toUpperCase()}).`
    );
    await loadData(elderlyId);
  };

  const confirmLog = async (logId: string, status: 'taken' | 'missed') => {
    await apiRequest(`/medicines/logs/${logId}/confirm`, {
      method: 'POST',
      body: JSON.stringify({ status }),
    });
    await loadData(elderlyId);
  };

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 90 }}>
        <View style={styles.headerRow}>
          <Text style={styles.heading}>Medicines & History</Text>
          {elderlyId ? (
            <TouchableOpacity style={styles.addBtn} onPress={() => setModalOpen(true)}>
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.addBtnText}>Add Med</Text>
            </TouchableOpacity>
          ) : null}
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

        <Text style={styles.subTitle}>Medicine Schedules</Text>
        {schedules.map((s) => (
          <View key={s._id} style={styles.card}>
            <Text style={styles.cardTitle}>
              {s.medicineName} ({s.dosage})
            </Text>
            <Text style={styles.sub}>Times: {s.scheduleTimes.join(', ')} • {s.status.toUpperCase()}</Text>
            <TouchableOpacity style={styles.remBtn} onPress={() => triggerReminder(s._id)}>
              <Text style={styles.remBtnText}>Send Reminder (SMS / Push)</Text>
            </TouchableOpacity>
          </View>
        ))}

        <Text style={[styles.subTitle, { marginTop: 14 }]}>Medicine History</Text>
        {logs.map((l) => (
          <View key={l._id} style={styles.card}>
            <View style={styles.headerRow}>
              <Text style={styles.cardTitle}>{l.medicineName}</Text>
              <Text style={styles.statusTag}>{l.consumptionStatus.toUpperCase()}</Text>
            </View>
            <Text style={styles.sub}>
              Delivery: {l.reminderChannel} ({l.reminderDeliveryStatus})
            </Text>
            {l.consumptionStatus === 'pending' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                <TouchableOpacity style={styles.takenBtn} onPress={() => confirmLog(l._id, 'taken')}>
                  <Text style={styles.takenText}>Confirm Taken</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.missedBtn} onPress={() => confirmLog(l._id, 'missed')}>
                  <Text style={styles.missedText}>Missed</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        ))}
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide" transparent>
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <View style={styles.headerRow}>
              <Text style={styles.heading}>Add Medicine</Text>
              <TouchableOpacity onPress={() => setModalOpen(false)}>
                <Ionicons name="close" size={24} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <Text style={styles.label}>Medicine Name *</Text>
            <TextInput style={styles.input} value={medicineName} onChangeText={setMedicineName} placeholder="e.g. Amlodipine" />
            <Text style={styles.label}>Dosage *</Text>
            <TextInput style={styles.input} value={dosage} onChangeText={setDosage} placeholder="e.g. 5mg" />
            <Text style={styles.label}>Times (24h HH:mm) *</Text>
            <TextInput style={styles.input} value={timeStr} onChangeText={setTimeStr} placeholder="08:00, 20:00" />
            <Text style={styles.label}>Instructions</Text>
            <TextInput style={styles.input} value={instructions} onChangeText={setInstructions} placeholder="After food" />
            <TouchableOpacity style={styles.saveBtn} onPress={handleCreate}>
              <Text style={styles.saveBtnText}>Save Schedule</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  heading: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  subTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 8 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.primary, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12 },
  addBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  chip: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, marginRight: 8 },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontWeight: '700', fontSize: 13, color: COLORS.text },
  card: { backgroundColor: COLORS.card, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: COLORS.border, marginBottom: 10 },
  cardTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  statusTag: { fontSize: 11, fontWeight: '800', color: COLORS.primary },
  sub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  remBtn: { marginTop: 10, backgroundColor: COLORS.primarySoft, paddingVertical: 9, borderRadius: 10, alignItems: 'center' },
  remBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  takenBtn: { flex: 1, backgroundColor: COLORS.success, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  takenText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  missedBtn: { flex: 1, backgroundColor: COLORS.dangerSoft, borderRadius: 8, paddingVertical: 8, alignItems: 'center' },
  missedText: { color: COLORS.danger, fontWeight: '700', fontSize: 12 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: COLORS.card, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 4, marginTop: 6 },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14, marginBottom: 6 },
  saveBtn: { backgroundColor: COLORS.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});
