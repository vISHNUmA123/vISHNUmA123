import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useLinks, Coordinate } from '../../src/contexts/LinkContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';

const FIBER_TYPES = ['12F', '24F', '48F', '48+8F'];

export default function NewLinkScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { createLink, setCurrentLink } = useLinks();

  const [linkId, setLinkId] = useState('');
  const [description, setDescription] = useState('');
  const [fiberType, setFiberType] = useState('12F');
  const [isUnderground, setIsUnderground] = useState(false);
  const [totalFiber, setTotalFiber] = useState('');
  const [usableFiber, setUsableFiber] = useState('');
  const [availableFiber, setAvailableFiber] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<Coordinate | null>(null);
  const [locationLoading, setLocationLoading] = useState(false);

  useEffect(() => {
    requestLocationPermission();
  }, []);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Permission Required',
          'Location permission is needed to mark fiber routes.',
          [{ text: 'OK' }]
        );
        return;
      }
      getCurrentLocation();
    } catch (error) {
      console.error('Permission error:', error);
    }
  };

  const getCurrentLocation = async () => {
    setLocationLoading(true);
    try {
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

  const handleCreateLink = async () => {
    if (!linkId.trim()) {
      Alert.alert('Error', 'Please enter a Link ID');
      return;
    }

    if (!currentLocation) {
      Alert.alert('Error', 'Please get your current location first');
      return;
    }

    setIsLoading(true);
    try {
      const newLink = await createLink({
        link_id: linkId.trim(),
        description: description.trim(),
        fiber_type: fiberType,
        is_underground: isUnderground,
        total_fiber: parseInt(totalFiber) || 0,
        usable_fiber: parseInt(usableFiber) || 0,
        available_fiber: parseInt(availableFiber) || 0,
        start_location: currentLocation,
        route_points: [],
        equipment_nodes: [],
        is_completed: false,
      });

      setCurrentLink(newLink);
      Alert.alert(
        'Link Created',
        'Would you like to start recording the route?',
        [
          {
            text: 'Later',
            onPress: () => router.push('/(main)/home'),
          },
          {
            text: 'Record Route',
            onPress: () => router.push('/(main)/record-route'),
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to create link');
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
          <View style={styles.header}>
            <Text style={styles.title}>New Fiber Link</Text>
            <Text style={styles.subtitle}>Create a new OFC link marking</Text>
          </View>

          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Link ID Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Link ID *</Text>
              <View style={styles.inputContainer}>
                <Ionicons name="git-network" size={20} color="#00ff88" style={styles.inputIcon} />
                <TextInput
                  style={styles.input}
                  placeholder="e.g., OFC-001"
                  placeholderTextColor="#666"
                  value={linkId}
                  onChangeText={setLinkId}
                />
              </View>
            </View>

            {/* Description */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Description</Text>
              <View style={[styles.inputContainer, styles.textAreaContainer]}>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  placeholder="Add description..."
                  placeholderTextColor="#666"
                  value={description}
                  onChangeText={setDescription}
                  multiline
                  numberOfLines={3}
                />
              </View>
            </View>

            {/* Fiber Type */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Fiber Type</Text>
              <View style={styles.optionsRow}>
                {FIBER_TYPES.map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.optionButton,
                      fiberType === type && styles.optionButtonActive,
                    ]}
                    onPress={() => setFiberType(type)}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        fiberType === type && styles.optionTextActive,
                      ]}
                    >
                      {type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Underground/Overhead */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Position</Text>
              <View style={styles.optionsRow}>
                <TouchableOpacity
                  style={[
                    styles.optionButton,
                    styles.wideOption,
                    !isUnderground && styles.optionButtonActive,
                  ]}
                  onPress={() => setIsUnderground(false)}
                >
                  <Ionicons
                    name="arrow-up"
                    size={18}
                    color={!isUnderground ? '#000' : '#888'}
                  />
                  <Text
                    style={[
                      styles.optionText,
                      !isUnderground && styles.optionTextActive,
                    ]}
                  >
                    Overhead
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.optionButton,
                    styles.wideOption,
                    isUnderground && styles.optionButtonActive,
                  ]}
                  onPress={() => setIsUnderground(true)}
                >
                  <Ionicons
                    name="arrow-down"
                    size={18}
                    color={isUnderground ? '#000' : '#888'}
                  />
                  <Text
                    style={[
                      styles.optionText,
                      isUnderground && styles.optionTextActive,
                    ]}
                  >
                    Underground
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Fiber Count */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Fiber Count</Text>
              <View style={styles.fiberCountRow}>
                <View style={styles.fiberCountItem}>
                  <Text style={styles.fiberCountLabel}>Total</Text>
                  <TextInput
                    style={styles.fiberCountInput}
                    placeholder="0"
                    placeholderTextColor="#666"
                    value={totalFiber}
                    onChangeText={setTotalFiber}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.fiberCountItem}>
                  <Text style={styles.fiberCountLabel}>Usable</Text>
                  <TextInput
                    style={styles.fiberCountInput}
                    placeholder="0"
                    placeholderTextColor="#666"
                    value={usableFiber}
                    onChangeText={setUsableFiber}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.fiberCountItem}>
                  <Text style={styles.fiberCountLabel}>Available</Text>
                  <TextInput
                    style={styles.fiberCountInput}
                    placeholder="0"
                    placeholderTextColor="#666"
                    value={availableFiber}
                    onChangeText={setAvailableFiber}
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </View>

            {/* Current Location */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Start Location</Text>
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
                    <>
                      <Text style={styles.locationText}>Get Current Location</Text>
                      <Text style={styles.locationSubtext}>Required to create link</Text>
                    </>
                  )}
                </View>
              </TouchableOpacity>
            </View>

            {/* Create Button */}
            <TouchableOpacity
              style={styles.createButton}
              onPress={handleCreateLink}
              disabled={isLoading}
            >
              <LinearGradient
                colors={['#00ff88', '#00cc66']}
                style={styles.buttonGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                {isLoading ? (
                  <ActivityIndicator color="#000" />
                ) : (
                  <>
                    <Ionicons name="add-circle" size={24} color="#000" />
                    <Text style={styles.createButtonText}>Create Link</Text>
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
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    color: '#00ff88',
    marginBottom: 8,
    fontWeight: '600',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  textAreaContainer: {
    alignItems: 'flex-start',
    paddingVertical: 12,
  },
  inputIcon: {
    marginRight: 12,
  },
  input: {
    flex: 1,
    height: 52,
    color: '#ffffff',
    fontSize: 16,
  },
  textArea: {
    height: 80,
    textAlignVertical: 'top',
  },
  optionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  wideOption: {
    flex: 1,
    justifyContent: 'center',
  },
  optionButtonActive: {
    backgroundColor: '#00ff88',
    borderColor: '#00ff88',
  },
  optionText: {
    color: '#888',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  optionTextActive: {
    color: '#000',
  },
  fiberCountRow: {
    flexDirection: 'row',
    gap: 12,
  },
  fiberCountItem: {
    flex: 1,
  },
  fiberCountLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 6,
  },
  fiberCountInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 14,
    color: '#fff',
    fontSize: 16,
    textAlign: 'center',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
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
  createButton: {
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
  createButtonText: {
    color: '#000',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 8,
  },
});
