import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useLinks, FiberLink, EquipmentNode } from '../../src/contexts/LinkContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const FIBER_TYPES = ['12F', '24F', '48F', '48+8F'];

export default function LinkDetailScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentLink, updateLink, deleteLink, exportToKML, setCurrentLink } = useLinks();

  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({
    link_id: currentLink?.link_id || '',
    description: currentLink?.description || '',
    fiber_type: currentLink?.fiber_type || '12F',
    is_underground: currentLink?.is_underground || false,
    total_fiber: String(currentLink?.total_fiber || 0),
    usable_fiber: String(currentLink?.usable_fiber || 0),
    available_fiber: String(currentLink?.available_fiber || 0),
    existing_loss: String(currentLink?.existing_loss || ''),
  });
  const [isExporting, setIsExporting] = useState(false);

  if (!currentLink) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={60} color="#ff4444" />
          <Text style={styles.errorText}>No link selected</Text>
          <TouchableOpacity
            style={styles.errorButton}
            onPress={() => router.push('/(main)/home')}
          >
            <Text style={styles.errorButtonText}>Go to Home</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const handleSaveEdit = async () => {
    try {
      await updateLink(currentLink.id, {
        link_id: editData.link_id,
        description: editData.description,
        fiber_type: editData.fiber_type,
        is_underground: editData.is_underground,
        total_fiber: parseInt(editData.total_fiber) || 0,
        usable_fiber: parseInt(editData.usable_fiber) || 0,
        available_fiber: parseInt(editData.available_fiber) || 0,
        existing_loss: editData.existing_loss ? parseFloat(editData.existing_loss) : undefined,
      });
      setIsEditing(false);
      Alert.alert('Success', 'Link updated successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to update link');
    }
  };

  const handleCompleteLink = async () => {
    Alert.alert(
      'Complete Link',
      'Are you sure you want to mark this link as completed?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Complete',
          onPress: async () => {
            // Check if existing loss is provided
            if (!editData.existing_loss) {
              Alert.prompt(
                'Enter Existing Loss',
                'Please enter the existing loss (dB)',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Save',
                    onPress: async (loss) => {
                      await updateLink(currentLink.id, {
                        is_completed: true,
                        existing_loss: loss ? parseFloat(loss) : undefined,
                        end_location: currentLink.route_points.length > 0
                          ? currentLink.route_points[currentLink.route_points.length - 1]
                          : undefined,
                      });
                      Alert.alert('Success', 'Link marked as completed');
                    },
                  },
                ],
                'plain-text',
                '',
                'numeric'
              );
            } else {
              await updateLink(currentLink.id, {
                is_completed: true,
                existing_loss: parseFloat(editData.existing_loss),
                end_location: currentLink.route_points.length > 0
                  ? currentLink.route_points[currentLink.route_points.length - 1]
                  : undefined,
              });
              Alert.alert('Success', 'Link marked as completed');
            }
          },
        },
      ]
    );
  };

  const handleExportKML = async () => {
    setIsExporting(true);
    try {
      const kmlContent = exportToKML(currentLink);
      const filename = `${currentLink.link_id.replace(/[^a-zA-Z0-9]/g, '_')}.kml`;
      const filePath = `${FileSystem.documentDirectory}${filename}`;
      
      await FileSystem.writeAsStringAsync(filePath, kmlContent);
      
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(filePath, {
          mimeType: 'application/vnd.google-earth.kml+xml',
          dialogTitle: 'Export KML File',
        });
      } else {
        Alert.alert('Success', 'KML file saved to device');
      }
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Error', 'Failed to export KML file');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteLink = () => {
    Alert.alert(
      'Delete Link',
      `Are you sure you want to delete ${currentLink.link_id}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await deleteLink(currentLink.id);
            setCurrentLink(null);
            router.push('/(main)/home');
          },
        },
      ]
    );
  };

  const getEquipmentIcon = (type: string) => {
    const icons: Record<string, string> = {
      joint: 'ellipse',
      splice: 'git-commit',
      dwdm: 'radio',
      ola: 'flash',
      custom: 'add-circle',
    };
    return icons[type] || 'help-circle';
  };

  const getEquipmentColor = (type: string) => {
    const colors: Record<string, string> = {
      joint: '#00ff88',
      splice: '#00ccff',
      dwdm: '#ff6600',
      ola: '#ff00ff',
      custom: '#ffcc00',
    };
    return colors[type] || '#888';
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={['#0a0a0f', '#1a1a2e', '#0a0a0f']}
        style={styles.gradient}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.keyboardView}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={() => router.push('/(main)/home')} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#00ff88" />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Text style={styles.title} numberOfLines={1}>
                {currentLink.link_id}
              </Text>
              <View style={[
                styles.statusBadge,
                currentLink.is_completed ? styles.completedBadge : styles.activeBadge
              ]}>
                <Text style={styles.statusText}>
                  {currentLink.is_completed ? 'Completed' : 'Active'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={() => setIsEditing(!isEditing)} style={styles.editButton}>
              <Ionicons name={isEditing ? 'close' : 'create'} size={24} color="#00ff88" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Stats Cards */}
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <Ionicons name="location" size={20} color="#00ff88" />
                <Text style={styles.statValue}>{currentLink.route_points.length}</Text>
                <Text style={styles.statLabel}>Waypoints</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="hardware-chip" size={20} color="#ff6600" />
                <Text style={styles.statValue}>{currentLink.equipment_nodes.length}</Text>
                <Text style={styles.statLabel}>Equipment</Text>
              </View>
              <View style={styles.statCard}>
                <Ionicons name="layers" size={20} color="#00ccff" />
                <Text style={styles.statValue}>{currentLink.fiber_type}</Text>
                <Text style={styles.statLabel}>Fiber Type</Text>
              </View>
            </View>

            {/* Edit Form or Details */}
            {isEditing ? (
              <View style={styles.editForm}>
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Link ID</Text>
                  <TextInput
                    style={styles.input}
                    value={editData.link_id}
                    onChangeText={(text) => setEditData({ ...editData, link_id: text })}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Description</Text>
                  <TextInput
                    style={[styles.input, styles.textArea]}
                    value={editData.description}
                    onChangeText={(text) => setEditData({ ...editData, description: text })}
                    multiline
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Position</Text>
                  <View style={styles.toggleRow}>
                    <TouchableOpacity
                      style={[
                        styles.toggleButton,
                        !editData.is_underground && styles.toggleButtonActive
                      ]}
                      onPress={() => setEditData({ ...editData, is_underground: false })}
                    >
                      <Text style={[styles.toggleText, !editData.is_underground && styles.toggleTextActive]}>Overhead</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[
                        styles.toggleButton,
                        editData.is_underground && styles.toggleButtonActive
                      ]}
                      onPress={() => setEditData({ ...editData, is_underground: true })}
                    >
                      <Text style={[styles.toggleText, editData.is_underground && styles.toggleTextActive]}>Underground</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Fiber Type</Text>
                  <View style={styles.fiberTypeRow}>
                    {FIBER_TYPES.map((type) => (
                      <TouchableOpacity
                        key={type}
                        style={[
                          styles.fiberTypeButton,
                          editData.fiber_type === type && styles.fiberTypeButtonActive
                        ]}
                        onPress={() => setEditData({ ...editData, fiber_type: type })}
                      >
                        <Text style={[
                          styles.fiberTypeText,
                          editData.fiber_type === type && styles.fiberTypeTextActive
                        ]}>{type}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View style={styles.fiberCountRow}>
                  <View style={styles.fiberCountItem}>
                    <Text style={styles.fiberCountLabel}>Total</Text>
                    <TextInput
                      style={styles.fiberCountInput}
                      value={editData.total_fiber}
                      onChangeText={(text) => setEditData({ ...editData, total_fiber: text })}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.fiberCountItem}>
                    <Text style={styles.fiberCountLabel}>Usable</Text>
                    <TextInput
                      style={styles.fiberCountInput}
                      value={editData.usable_fiber}
                      onChangeText={(text) => setEditData({ ...editData, usable_fiber: text })}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.fiberCountItem}>
                    <Text style={styles.fiberCountLabel}>Available</Text>
                    <TextInput
                      style={styles.fiberCountInput}
                      value={editData.available_fiber}
                      onChangeText={(text) => setEditData({ ...editData, available_fiber: text })}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Existing Loss (dB)</Text>
                  <TextInput
                    style={styles.input}
                    value={editData.existing_loss}
                    onChangeText={(text) => setEditData({ ...editData, existing_loss: text })}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor="#666"
                  />
                </View>

                <TouchableOpacity style={styles.saveButton} onPress={handleSaveEdit}>
                  <LinearGradient colors={['#00ff88', '#00cc66']} style={styles.buttonGradient}>
                    <Ionicons name="save" size={20} color="#000" />
                    <Text style={styles.saveButtonText}>Save Changes</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.detailsSection}>
                {/* Fiber Stats */}
                <View style={styles.fiberStatsCard}>
                  <Text style={styles.sectionTitle}>Fiber Count</Text>
                  <View style={styles.fiberStatsRow}>
                    <View style={styles.fiberStatItem}>
                      <Text style={styles.fiberStatValue}>{currentLink.total_fiber}</Text>
                      <Text style={styles.fiberStatLabel}>Total</Text>
                    </View>
                    <View style={styles.fiberStatItem}>
                      <Text style={styles.fiberStatValue}>{currentLink.usable_fiber}</Text>
                      <Text style={styles.fiberStatLabel}>Usable</Text>
                    </View>
                    <View style={styles.fiberStatItem}>
                      <Text style={styles.fiberStatValue}>{currentLink.available_fiber}</Text>
                      <Text style={styles.fiberStatLabel}>Available</Text>
                    </View>
                    <View style={styles.fiberStatItem}>
                      <Text style={styles.fiberStatValue}>
                        {currentLink.existing_loss !== undefined ? `${currentLink.existing_loss}dB` : 'N/A'}
                      </Text>
                      <Text style={styles.fiberStatLabel}>Loss</Text>
                    </View>
                  </View>
                </View>

                {/* Position Info */}
                <View style={styles.infoCard}>
                  <View style={styles.infoRow}>
                    <Ionicons
                      name={currentLink.is_underground ? 'arrow-down-circle' : 'arrow-up-circle'}
                      size={24}
                      color={currentLink.is_underground ? '#ff4444' : '#00ff88'}
                    />
                    <Text style={styles.infoText}>
                      {currentLink.is_underground ? 'Underground' : 'Overhead'} Installation
                    </Text>
                  </View>
                  {currentLink.description && (
                    <Text style={styles.descriptionText}>{currentLink.description}</Text>
                  )}
                </View>

                {/* Equipment List */}
                <View style={styles.equipmentSection}>
                  <Text style={styles.sectionTitle}>Equipment ({currentLink.equipment_nodes.length})</Text>
                  {currentLink.equipment_nodes.length > 0 ? (
                    currentLink.equipment_nodes.map((node: EquipmentNode, index: number) => (
                      <View key={node.id} style={styles.equipmentItem}>
                        <View style={[styles.equipmentIcon, { backgroundColor: `${getEquipmentColor(node.type)}30` }]}>
                          <Ionicons
                            name={getEquipmentIcon(node.type) as any}
                            size={20}
                            color={getEquipmentColor(node.type)}
                          />
                        </View>
                        <View style={styles.equipmentInfo}>
                          <Text style={styles.equipmentName}>
                            {node.custom_name || node.type.toUpperCase()}
                          </Text>
                          <Text style={styles.equipmentDetails}>
                            {node.fiber_type} • {node.is_underground ? 'Underground' : 'Overhead'}
                          </Text>
                        </View>
                        <View style={styles.equipmentIndex}>
                          <Text style={styles.equipmentIndexText}>#{index + 1}</Text>
                        </View>
                      </View>
                    ))
                  ) : (
                    <Text style={styles.noEquipmentText}>No equipment added yet</Text>
                  )}
                </View>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.actionButtons}>
              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => router.push('/(main)/record-route')}
              >
                <Ionicons name="navigate" size={20} color="#00ff88" />
                <Text style={styles.actionButtonText}>Record Route</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={() => router.push('/(main)/add-equipment')}
              >
                <Ionicons name="hardware-chip" size={20} color="#ff6600" />
                <Text style={styles.actionButtonText}>Add Equipment</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleExportKML}
                disabled={isExporting}
              >
                {isExporting ? (
                  <ActivityIndicator size="small" color="#00ccff" />
                ) : (
                  <Ionicons name="download" size={20} color="#00ccff" />
                )}
                <Text style={styles.actionButtonText}>Export KML</Text>
              </TouchableOpacity>

              {!currentLink.is_completed && (
                <TouchableOpacity
                  style={[styles.actionButton, styles.completeButton]}
                  onPress={handleCompleteLink}
                >
                  <Ionicons name="checkmark-circle" size={20} color="#00ff88" />
                  <Text style={styles.actionButtonText}>Complete Link</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={[styles.actionButton, styles.deleteButton]}
                onPress={handleDeleteLink}
              >
                <Ionicons name="trash" size={20} color="#ff4444" />
                <Text style={[styles.actionButtonText, { color: '#ff4444' }]}>Delete</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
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
  keyboardView: {
    flex: 1,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    color: '#fff',
    fontSize: 18,
    marginTop: 16,
  },
  errorButton: {
    marginTop: 20,
    backgroundColor: '#00ff88',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  errorButtonText: {
    color: '#000',
    fontWeight: 'bold',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 255, 136, 0.1)',
  },
  backButton: {
    padding: 8,
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    marginTop: 4,
  },
  activeBadge: {
    backgroundColor: 'rgba(255, 102, 0, 0.2)',
  },
  completedBadge: {
    backgroundColor: 'rgba(0, 255, 136, 0.2)',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#fff',
  },
  editButton: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 4,
  },
  statLabel: {
    fontSize: 11,
    color: '#888',
    marginTop: 2,
  },
  editForm: {
    gap: 16,
  },
  inputGroup: {
    marginBottom: 8,
  },
  inputLabel: {
    fontSize: 13,
    color: '#00ff88',
    marginBottom: 8,
    fontWeight: '600',
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#fff',
    fontSize: 15,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  toggleButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  toggleButtonActive: {
    backgroundColor: '#00ff88',
    borderColor: '#00ff88',
  },
  toggleText: {
    color: '#888',
    fontWeight: '600',
  },
  toggleTextActive: {
    color: '#000',
  },
  fiberTypeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  fiberTypeButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  fiberTypeButtonActive: {
    backgroundColor: '#00ccff',
    borderColor: '#00ccff',
  },
  fiberTypeText: {
    color: '#888',
    fontSize: 13,
    fontWeight: '600',
  },
  fiberTypeTextActive: {
    color: '#000',
  },
  fiberCountRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  fiberCountItem: {
    flex: 1,
  },
  fiberCountLabel: {
    fontSize: 12,
    color: '#888',
    marginBottom: 6,
  },
  fiberCountInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  saveButton: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
  },
  buttonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  saveButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
  detailsSection: {
    gap: 16,
  },
  fiberStatsCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  sectionTitle: {
    fontSize: 14,
    color: '#00ff88',
    fontWeight: '600',
    marginBottom: 12,
  },
  fiberStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  fiberStatItem: {
    alignItems: 'center',
  },
  fiberStatValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#00ccff',
  },
  fiberStatLabel: {
    fontSize: 11,
    color: '#888',
    marginTop: 4,
  },
  infoCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoText: {
    color: '#fff',
    fontSize: 15,
    marginLeft: 10,
  },
  descriptionText: {
    color: '#aaa',
    fontSize: 14,
    marginTop: 12,
    lineHeight: 20,
  },
  equipmentSection: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  equipmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
  },
  equipmentIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  equipmentInfo: {
    flex: 1,
    marginLeft: 12,
  },
  equipmentName: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  equipmentDetails: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
  },
  equipmentIndex: {
    backgroundColor: 'rgba(0, 255, 136, 0.1)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  equipmentIndexText: {
    color: '#00ff88',
    fontSize: 11,
    fontWeight: '600',
  },
  noEquipmentText: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
  },
  actionButtons: {
    gap: 10,
    marginTop: 20,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  completeButton: {
    borderColor: 'rgba(0, 255, 136, 0.3)',
    backgroundColor: 'rgba(0, 255, 136, 0.1)',
  },
  deleteButton: {
    borderColor: 'rgba(255, 68, 68, 0.3)',
    backgroundColor: 'rgba(255, 68, 68, 0.1)',
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
    marginLeft: 8,
  },
});
