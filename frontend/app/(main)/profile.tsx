import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../src/contexts/AuthContext';
import { useLinks } from '../../src/contexts/LinkContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { links, exportAllData, importData, syncLinks, isLoading } = useLinks();

  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const completedLinks = links.filter((l) => l.is_completed).length;
  const totalEquipment = links.reduce((acc, l) => acc + (l.equipment_nodes?.length || 0), 0);
  const totalWaypoints = links.reduce((acc, l) => acc + (l.route_points?.length || 0), 0);

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  const handleExportAll = async () => {
    setIsExporting(true);
    try {
      const jsonData = await exportAllData();
      const filename = `fiber_racce_backup_${new Date().toISOString().split('T')[0]}.json`;
      const filePath = `${FileSystem.documentDirectory}${filename}`;
      
      await FileSystem.writeAsStringAsync(filePath, jsonData);
      
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'application/json',
          dialogTitle: 'Export Fiber Racce Data',
        });
      } else {
        Alert.alert('Success', 'Data exported successfully');
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Error', 'Failed to export data');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportAllKML = async () => {
    setIsExporting(true);
    try {
      const { exportToKML } = useLinks();
      
      let combinedKML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Fiber Racce - All Links</name>`;

      links.forEach((link, index) => {
        const kmlContent = exportToKML(link);
        // Extract the placemarks from each KML and add to combined
        const placemarkMatch = kmlContent.match(/<Placemark>[\s\S]*?<\/Placemark>/g);
        if (placemarkMatch) {
          combinedKML += placemarkMatch.join('\n');
        }
      });

      combinedKML += `
  </Document>
</kml>`;

      const filename = `fiber_racce_all_links_${new Date().toISOString().split('T')[0]}.kml`;
      const filePath = `${FileSystem.documentDirectory}${filename}`;
      
      await FileSystem.writeAsStringAsync(filePath, combinedKML);
      
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'application/vnd.google-earth.kml+xml',
          dialogTitle: 'Export All Links KML',
        });
      }
    } catch (error) {
      console.error('Export KML error:', error);
      Alert.alert('Error', 'Failed to export KML');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImport = async () => {
    setIsImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        setIsImporting(false);
        return;
      }

      const fileUri = result.assets[0].uri;
      const jsonContent = await FileSystem.readAsStringAsync(fileUri);
      
      await importData(jsonContent);
      Alert.alert('Success', 'Data imported successfully');
    } catch (error) {
      console.error('Import error:', error);
      Alert.alert('Error', 'Failed to import data. Make sure the file is a valid Fiber Racce export.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await syncLinks();
      Alert.alert('Success', 'Data synced with server');
    } catch (error) {
      Alert.alert('Offline', 'Could not sync. Data is saved locally.');
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={['#0a0a0f', '#1a1a2e', '#0a0a0f']}
        style={styles.gradient}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Profile</Text>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* User Info */}
          <View style={styles.userCard}>
            <View style={styles.avatarContainer}>
              <LinearGradient
                colors={['#00ff88', '#00cc66']}
                style={styles.avatar}
              >
                <Text style={styles.avatarText}>
                  {user?.name?.charAt(0)?.toUpperCase() || 'U'}
                </Text>
              </LinearGradient>
            </View>
            <Text style={styles.userName}>{user?.name || 'User'}</Text>
            <Text style={styles.userEmail}>{user?.email || ''}</Text>
          </View>

          {/* Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Ionicons name="git-network" size={24} color="#00ff88" />
              <Text style={styles.statValue}>{links.length}</Text>
              <Text style={styles.statLabel}>Total Links</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="checkmark-circle" size={24} color="#00ccff" />
              <Text style={styles.statValue}>{completedLinks}</Text>
              <Text style={styles.statLabel}>Completed</Text>
            </View>
            <View style={styles.statCard}>
              <Ionicons name="hardware-chip" size={24} color="#ff6600" />
              <Text style={styles.statValue}>{totalEquipment}</Text>
              <Text style={styles.statLabel}>Equipment</Text>
            </View>
          </View>

          <View style={styles.statsContainer}>
            <View style={[styles.statCard, styles.wideStatCard]}>
              <Ionicons name="location" size={24} color="#ff00ff" />
              <Text style={styles.statValue}>{totalWaypoints}</Text>
              <Text style={styles.statLabel}>Total Waypoints</Text>
            </View>
          </View>

          {/* Data Management */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Data Management</Text>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={handleExportAll}
              disabled={isExporting}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color="#00ff88" />
              ) : (
                <Ionicons name="download-outline" size={24} color="#00ff88" />
              )}
              <View style={styles.menuItemContent}>
                <Text style={styles.menuItemText}>Export All Data (JSON)</Text>
                <Text style={styles.menuItemSubtext}>Backup all links and data</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={handleExportAllKML}
              disabled={isExporting}
            >
              {isExporting ? (
                <ActivityIndicator size="small" color="#00ccff" />
              ) : (
                <Ionicons name="earth" size={24} color="#00ccff" />
              )}
              <View style={styles.menuItemContent}>
                <Text style={styles.menuItemText}>Export All KML</Text>
                <Text style={styles.menuItemSubtext}>For Google Earth</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={handleImport}
              disabled={isImporting}
            >
              {isImporting ? (
                <ActivityIndicator size="small" color="#ff6600" />
              ) : (
                <Ionicons name="cloud-upload-outline" size={24} color="#ff6600" />
              )}
              <View style={styles.menuItemContent}>
                <Text style={styles.menuItemText}>Import Data</Text>
                <Text style={styles.menuItemSubtext}>Restore from backup</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItem}
              onPress={handleSync}
              disabled={isSyncing}
            >
              {isSyncing ? (
                <ActivityIndicator size="small" color="#ff00ff" />
              ) : (
                <Ionicons name="sync" size={24} color="#ff00ff" />
              )}
              <View style={styles.menuItemContent}>
                <Text style={styles.menuItemText}>Sync with Server</Text>
                <Text style={styles.menuItemSubtext}>Upload local data when online</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </TouchableOpacity>
          </View>

          {/* Info */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>App Info</Text>
            
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>App Name</Text>
              <Text style={styles.infoValue}>Fiber Racce</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Version</Text>
              <Text style={styles.infoValue}>1.0.0</Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Offline Mode</Text>
              <Text style={[styles.infoValue, { color: '#00ff88' }]}>Enabled</Text>
            </View>
          </View>

          {/* Logout */}
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Ionicons name="log-out" size={24} color="#ff4444" />
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </ScrollView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0f',
  },
  gradient: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 255, 136, 0.1)',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  userCard: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarContainer: {
    marginBottom: 12,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#000',
  },
  userName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  userEmail: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  wideStatCard: {
    flex: 1,
  },
  statValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  section: {
    marginTop: 24,
  },
  sectionTitle: {
    fontSize: 14,
    color: '#00ff88',
    fontWeight: '600',
    marginBottom: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 16,
    borderRadius: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.1)',
  },
  menuItemContent: {
    flex: 1,
    marginLeft: 14,
  },
  menuItemText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  menuItemSubtext: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  infoLabel: {
    color: '#888',
    fontSize: 14,
  },
  infoValue: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
    padding: 16,
    borderRadius: 12,
    marginTop: 32,
    borderWidth: 1,
    borderColor: 'rgba(255, 68, 68, 0.3)',
  },
  logoutText: {
    color: '#ff4444',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
});
