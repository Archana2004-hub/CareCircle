import React, { useEffect, useState } from 'react';
import {
  BackHandler,
  Platform,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import {
  LoginScreen,
  RegisterScreen,
  SplashView,
  WelcomeScreen,
} from '../screens/auth/AuthScreens';
import { FamilyDashboardScreen } from '../screens/family/FamilyDashboardScreen';
import { ElderlyProfilesScreen } from '../screens/family/ElderlyProfilesScreen';
import { MedicinesScreen } from '../screens/family/MedicinesScreen';
import { CareActivityScreen } from '../screens/family/CareActivityScreen';
import { CaregiversScreen } from '../screens/family/CaregiversScreen';
import {
  CaregiverDashboardScreen,
  CaregiverProfileScreen,
} from '../screens/caregiver/CaregiverMobileScreens';
import {
  AdminDashboardScreen,
  AdminVerificationsScreen,
} from '../screens/admin/AdminMobileScreens';
import { EmergencySOSScreen } from '../screens/common/EmergencySOSScreen';
import {
  NotificationsScreen,
  ProfileSettingsScreen,
} from '../screens/common/NotificationsAndSettingsScreen';
import { COLORS } from '../theme';

type AuthRoute = 'Welcome' | 'Login' | 'Register';
type StackRoute = 'MainTabs' | 'ElderlyProfiles' | 'Caregivers' | 'Notifications';

interface TabItem {
  key: string;
  title: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  render: (nav: { navigate: (route: string) => void }) => React.ReactNode;
}

export const RootNavigator: React.FC = () => {
  const { user, booting } = useAuth();
  const [authRoute, setAuthRoute] = useState<AuthRoute>('Welcome');
  const [stackRoute, setStackRoute] = useState<StackRoute>('MainTabs');
  const [activeTab, setActiveTab] = useState<string>('Dashboard');

  useEffect(() => {
    if (!user) {
      setStackRoute('MainTabs');
      return;
    }
    if (user.role === 'caregiver') setActiveTab('CaregiverHome');
    else if (user.role === 'admin') setActiveTab('AdminStats');
    else setActiveTab('Dashboard');
  }, [user?.role]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (user && stackRoute !== 'MainTabs') {
        setStackRoute('MainTabs');
        return true;
      }
      if (!user && authRoute !== 'Welcome') {
        setAuthRoute('Welcome');
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [user, stackRoute, authRoute]);

  const topPad = Platform.OS === 'android' ? RNStatusBar.currentHeight || 28 : 44;

  if (booting) {
    return <SplashView />;
  }

  if (!user) {
    const authNav = {
      navigate: (route: AuthRoute) => setAuthRoute(route),
    };
    return (
      <View style={[styles.safe, { paddingTop: topPad }]}>
        {authRoute === 'Welcome' && <WelcomeScreen navigation={authNav} />}
        {authRoute === 'Login' && <LoginScreen navigation={authNav} />}
        {authRoute === 'Register' && <RegisterScreen navigation={authNav} />}
      </View>
    );
  }

  const navAdapter = {
    navigate: (route: string) => {
      if (route === 'ElderlyProfiles' || route === 'Caregivers' || route === 'Notifications') {
        setStackRoute(route);
      } else {
        setStackRoute('MainTabs');
        setActiveTab(route);
      }
    },
  };

  const familyTabs: TabItem[] = [
    {
      key: 'Dashboard',
      title: 'CareCircle',
      label: 'Home',
      icon: 'home-outline',
      activeIcon: 'home',
      render: (nav) => <FamilyDashboardScreen navigation={nav} />,
    },
    {
      key: 'Medicines',
      title: 'Medicines & Logs',
      label: 'Meds',
      icon: 'medkit-outline',
      activeIcon: 'medkit',
      render: () => <MedicinesScreen />,
    },
    {
      key: 'CareActivity',
      title: 'Visits & Wellness',
      label: 'Wellness',
      icon: 'heart-outline',
      activeIcon: 'heart',
      render: () => <CareActivityScreen />,
    },
    {
      key: 'SOS',
      title: 'Emergency SOS',
      label: 'SOS',
      icon: 'alert-circle-outline',
      activeIcon: 'alert-circle',
      render: () => <EmergencySOSScreen />,
    },
    {
      key: 'Settings',
      title: 'Account & Settings',
      label: 'Settings',
      icon: 'settings-outline',
      activeIcon: 'settings',
      render: () => <ProfileSettingsScreen />,
    },
  ];

  const caregiverTabs: TabItem[] = [
    {
      key: 'CaregiverHome',
      title: 'Caregiver Bookings',
      label: 'Bookings',
      icon: 'home-outline',
      activeIcon: 'home',
      render: () => <CaregiverDashboardScreen />,
    },
    {
      key: 'CaregiverProfile',
      title: 'Profile & Docs',
      label: 'Profile',
      icon: 'shield-checkmark-outline',
      activeIcon: 'shield-checkmark',
      render: () => <CaregiverProfileScreen />,
    },
    {
      key: 'CaregiverAlerts',
      title: 'Notifications',
      label: 'Alerts',
      icon: 'notifications-outline',
      activeIcon: 'notifications',
      render: () => <NotificationsScreen />,
    },
    {
      key: 'CaregiverSettings',
      title: 'Settings',
      label: 'Settings',
      icon: 'settings-outline',
      activeIcon: 'settings',
      render: () => <ProfileSettingsScreen />,
    },
  ];

  const adminTabs: TabItem[] = [
    {
      key: 'AdminStats',
      title: 'Admin Statistics',
      label: 'Stats',
      icon: 'stats-chart-outline',
      activeIcon: 'stats-chart',
      render: () => <AdminDashboardScreen />,
    },
    {
      key: 'AdminVerify',
      title: 'Verifications & SOS',
      label: 'Verify',
      icon: 'shield-checkmark-outline',
      activeIcon: 'shield-checkmark',
      render: () => <AdminVerificationsScreen />,
    },
    {
      key: 'AdminSettings',
      title: 'Settings',
      label: 'Settings',
      icon: 'settings-outline',
      activeIcon: 'settings',
      render: () => <ProfileSettingsScreen />,
    },
  ];

  const tabs =
    user.role === 'caregiver'
      ? caregiverTabs
      : user.role === 'admin'
      ? adminTabs
      : familyTabs;

  const currentTab = tabs.find((t) => t.key === activeTab) || tabs[0];

  const headerTitle =
    stackRoute === 'ElderlyProfiles'
      ? 'Elderly Profiles'
      : stackRoute === 'Caregivers'
      ? 'Caregiver Directory'
      : stackRoute === 'Notifications'
      ? 'Notifications'
      : currentTab.title;

  return (
    <View style={[styles.safe, { paddingTop: topPad }]}>
      {/* Sapphire Brand Header */}
      <View style={styles.header}>
        {stackRoute !== 'MainTabs' ? (
          <TouchableOpacity onPress={() => setStackRoute('MainTabs')} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={21} color="#FFFFFF" />
          </TouchableOpacity>
        ) : (
          <View style={styles.logoMini}>
            <Ionicons name="heart" size={16} color={COLORS.primary} />
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{headerTitle}</Text>
          <Text style={styles.headerRole}>{user.role.toUpperCase()} PORTAL</Text>
        </View>
        <TouchableOpacity
          onPress={() => setStackRoute('Notifications')}
          style={styles.bellBtn}
        >
          <Ionicons name="notifications-outline" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Active Body */}
      <View style={{ flex: 1 }}>
        {stackRoute === 'ElderlyProfiles' && <ElderlyProfilesScreen />}
        {stackRoute === 'Caregivers' && <CaregiversScreen />}
        {stackRoute === 'Notifications' && <NotificationsScreen />}
        {stackRoute === 'MainTabs' && currentTab.render(navAdapter)}
      </View>

      {/* Modern Pill Bottom Tab Bar */}
      {stackRoute === 'MainTabs' && (
        <View style={styles.tabBar}>
          {tabs.map((tab) => {
            const active = tab.key === currentTab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                style={styles.tabBtn}
                onPress={() => setActiveTab(tab.key)}
                activeOpacity={0.8}
              >
                <View style={[styles.tabPill, active && styles.tabPillActive]}>
                  <Ionicons
                    name={active ? tab.activeIcon : tab.icon}
                    size={20}
                    color={active ? COLORS.primary : COLORS.textMuted}
                  />
                </View>
                <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.primary },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.primary,
    gap: 12,
  },
  logoMini: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.2 },
  headerRole: { fontSize: 10, fontWeight: '700', color: '#BAE6FD', letterSpacing: 0.6 },
  bellBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: 10,
    paddingHorizontal: 6,
    elevation: 10,
  },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tabPill: { paddingHorizontal: 14, paddingVertical: 4, borderRadius: 14 },
  tabPillActive: { backgroundColor: COLORS.primarySoft },
  tabLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textMuted, marginTop: 2 },
  tabLabelActive: { color: COLORS.primary, fontWeight: '800' },
});
