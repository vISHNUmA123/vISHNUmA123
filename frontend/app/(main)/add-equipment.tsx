import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useLinks, EquipmentNode, Coordinate } from '../../src/contexts/LinkContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';

const EQUIPMENT_TYPES = [
  { id: 'joint', name: 'Joint', icon: 'ellipse', color: '#00ff88' },
  { id: 'splice', name: 'Splice', icon: 'git-commit', color: '#00ccff' },
  { id: 'dwdm', name: 'DWDM', icon: 'radio', color: '#ff6600' },
  { id: 'ola', name: 'OLA', icon: 'flash', color: '#ff00ff' },
  { id: 'custom', name: 'Custom', icon: 'add-circle', color: '#ffcc00' },
];

const FIBER_TYPES = ['12F', '24F', '48F', '48+8F'];

export default function AddEquipmentScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentLink, updateLink } = useLinks();

  const [selectedType, setSelectedType] = useState('joint');
  const [customName, setCustomName] = useState('');
  const [fiberType, setFiberType] = useState('12F');
  const [isUnderground, setIsUnderground] = useState(false);
  const [description, setDescription] = useState('');
  const [currentLocation, setCurrentLocation] = useState<Coordinate | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  useEffect(() => {
    if (!currentLink) {
      Alert.alert('Error', 'No active link selected');
      router.back();
      return;
    }
    getCurrentLocation();
  }, []);

  const getCurrentLocation = async () => {
    setLocationLoading(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Location permission is needed');
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      setCurrentLocation({
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        altitude: location.coords.altitude || undefined,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Location error:', error);
      Alert.alert('Error', 'Could not get current location');
    } finally {
      setLocationLoading(false);
    }
  };

  const handleAddEquipment = async () => {
    if (!currentLink || !currentLocation) {
      Alert.alert('Error', 'Please get your location first');
      return;
    }

    if (selectedType === 'custom' && !customName.trim()) {
      Alert.alert('Error', 'Please enter a name for custom equipment');
      return;
    }

    setIsLoading(true);
    try {
      const newEquipment: EquipmentNode = {
        id: `equip_${Date.now()}`,
        type: selectedType as any,
        custom_name: selectedType === 'custom' ? customName.trim() : undefined,
        location: currentLocation,
        is_underground: isUnderground,
        fiber_type: fiberType,
        description: description.trim() || undefined,
        created_at: new Date().toISOString(),
      };

      const existingNodes = currentLink.equipment_nodes || [];
      await updateLink(currentLink.id, {
        equipment_nodes: [...existingNodes, newEquipment],
      });

      Alert.alert(
        'Equipment Added',
        `${selectedType === 'custom' ? customName : selectedType.toUpperCase()} added successfully`,
        [
          {
            text: 'Add Another',
            onPress: () => {
              setCustomName('');
              setDescription('');
              getCurrentLocation();
            },
          },
          {
            text: 'Done',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to add equipment');
    } finally {
      setIsLoading(false);
    }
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
            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color="#00ff88" />
            </TouchableOpacity>
            <View style={styles.headerCenter}>
              <Text style={styles.title}>Add Equipment</Text>
              <Text style={styles.linkId}>{currentLink?.link_id || 'No Link'}</Text>
            </View>
            <View style={{ width: 40 }} />
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            {/* Equipment Type Selection */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Equipment Type</Text>
              <View style={styles.typeGrid}>
                {EQUIPMENT_TYPES.map((type) => (
                  <TouchableOpacity
                    key={type.id}
                    style={[
                      styles.typeCard,
                      selectedType === type.id && {
                        borderColor: type.color,
                        backgroundColor: `${type.color}20`,
                      },
                    ]}
                    onPress={() => setSelectedType(type.id)}
                  >
                    <Ionicons
                      name={type.icon as any}
                      size={28}
                      color={selectedType === type.id ? type.color : '#666'}
                    />
                    <Text
                      style={[
                        styles.typeName,
                        selectedType === type.id && { color: type.color },
                      ]}
                    >
                      {type.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Custom Name (for custom type) */}
            {selectedType === 'custom' && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Custom Name *</Text>
                <View style={styles.inputContainer}>
                  <TextInput
                    style={styles.input}
                    placeholder="Enter equipment name"
                    placeholderTextColor="#666"
                    value={customName}
                    onChangeText={setCustomName}
                  />
                </View>
              </View>
            )}

            {/* Position Selection */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Position *</Text>
              <View style={styles.positionRow}>
                <TouchableOpacity
                  style={[
                    styles.positionButton,
                    !isUnderground && styles.positionButtonActive,
                  ]}
                  onPress={() => setIsUnderground(false)}
                >
                  <Ionicons
                    name="arrow-up"
                    size={24}
                    color={!isUnderground ? '#000' : '#666'}
                  />
                  <Text
                    style={[
                      styles.positionText,
                      !isUnderground && styles.positionTextActive,
                    ]}
                  >
                    Overhead
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.positionButton,
                    isUnderground && styles.positionButtonActive,
                  ]}
                  onPress={() => setIsUnderground(true)}
                >
                  <Ionicons
                    name="arrow-down"
                    size={24}
                    color={isUnderground ? '#000' : '#666'}
                  />
                  <Text
                    style={[
                      styles.positionText,
                      isUnderground && styles.positionTextActive,
                    ]}
                  >
                    Underground
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Fiber Type Selection */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Fiber Type *</Text>
              <View style={styles.fiberTypeRow}>
                {FIBER_TYPES.map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.fiberTypeButton,
                      fiberType === type && styles.fiberTypeButtonActive,
                    ]}
                    onPress={() => setFiberType(type)}
                  >
                    <Text
                      style={[
                        styles.fiberTypeText,
                        fiberType === type && styles.fiberTypeTextActive,
                      ]}
                    >
                      {type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Location */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Location</Text>
              <TouchableOpacity
                style={styles.locationButton}
                onPress={getCurrentLocation}
                disabled={locationLoading}
              >
                {locationLoading ? (
                  <ActivityIndicator color="#00ff88" />
                ) : (
                  <Ionicons name="location" size={24} color="#00ff88" />
                )}
                <View style={styles.locationInfo}>
                  {currentLocation ? (
                    <>
                      <Text style={styles.locationText}>
                        {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
                      </Text>
                      <Text style={styles.locationSubtext}>Tap to refresh</Text>
                    </>
                  ) : (
                    <Text style={styles.locationText}>Getting location...</Text>
                  )}
                </View>
              </TouchableOpacity>
            </View>

            {/* Description */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Description (Optional)</Text>
              <View style={[styles.inputContainer, styles.textAreaContainer]}>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Add notes..."
                  placeholderTextColor="#666"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                />
              </View>
            </View>

            {/* Add Button */}
            <TouchableOpacity
              style={styles.addButton}
              onPress={handleAddEquipment}
              disabled={isLoading || !currentLocation}
            >
              <LinearGradient
                colors={['#00ff88', '#00cc66']}
                style={styles.buttonGradient}
              >
                {isLoading ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <>
                    <Ionicons name="add-circle" size={24} color="#000" />
                    <Text style={styles.addButtonText}>Add Equipment</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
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
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  linkId: {
    fontSize: 14,
    color: '#00ff88',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 14,
    color: '#00ff88',
    marginBottom: 12,
    fontWeight: '600',
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  typeCard: {
    width: '30%',
    aspectRatio: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  typeName: {
    color: '#888',
    fontSize: 12,
    marginTop: 8,
    fontWeight: '600',
  },
  inputContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  textAreaContainer: {
    paddingVertical: 12,
  },
  input: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: '#fff',
    fontSize: 16,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  positionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  positionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingVertical: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  positionButtonActive: {
    backgroundColor: '#00ff88',
    borderColor: '#00ff88',
  },
  positionText: {
    color: '#888',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  positionTextActive: {
    color: '#000',
  },
  fiberTypeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  fiberTypeButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  fiberTypeButtonActive: {
    backgroundColor: '#00ccff',
    borderColor: '#00ccff',
  },
  fiberTypeText: {
    color: '#888',
    fontSize: 14,
    fontWeight: '600',
  },
  fiberTypeTextActive: {
    color: '#000',
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 255, 136, 0.1)',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.3)',
  },
  locationInfo: {
    marginLeft: 12,
    flex: 1,
  },
  locationText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '500',
  },
  locationSubtext: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
  },
  addButton: {
    marginTop: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  buttonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  addButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
  },
});
