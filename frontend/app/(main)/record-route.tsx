import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useLinks, Coordinate } from '../../src/contexts/LinkContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';

export default function RecordRouteScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { currentLink, updateLink } = useLinks();

  const [isRecording, setIsRecording] = useState(false);
  const [routePoints, setRoutePoints] = useState<Coordinate[]>([]);
  const [currentLocation, setCurrentLocation] = useState<Coordinate | null>(null);
  const [distance, setDistance] = useState(0);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);

  useEffect(() => {
    if (!currentLink) {
      Alert.alert('Error', 'No active link selected');
      router.back();
      return;
    }

    // Load existing route points
    if (currentLink.route_points) {
      setRoutePoints(currentLink.route_points);
    }

    return () => {
      stopRecording();
    };
  }, []);

  const startRecording = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required');
        return;
      }

      setIsRecording(true);

      locationSubscription.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 2000,
          distanceInterval: 5,
        },
        (location) => {
          const newPoint: Coordinate = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            altitude: location.coords.altitude || undefined,
            timestamp: new Date().toISOString(),
          };

          setCurrentLocation(newPoint);
          setRoutePoints((prev) => {
            const updated = [...prev, newPoint];
            
            // Calculate distance
            if (prev.length > 0) {
              const lastPoint = prev[prev.length - 1];
              const dist = calculateDistance(
                lastPoint.latitude,
                lastPoint.longitude,
                newPoint.latitude,
                newPoint.longitude
              );
              setDistance((d) => d + dist);
            }
            
            return updated;
          });
        }
      );
    } catch (error) {
      console.error('Error starting recording:', error);
      Alert.alert('Error', 'Failed to start location tracking');
    }
  };

  const stopRecording = () => {
    if (locationSubscription.current) {
      locationSubscription.current.remove();
      locationSubscription.current = null;
    }
    setIsRecording(false);
  };

  const handleSaveRoute = async () => {
    if (!currentLink) return;

    try {
      await updateLink(currentLink.id, {
        route_points: routePoints,
      });
      Alert.alert(
        'Route Saved',
        `${routePoints.length} waypoints saved`,
        [
          {
            text: 'Add Equipment',
            onPress: () => router.push('/(main)/add-equipment'),
          },
          {
            text: 'Done',
            onPress: () => router.push('/(main)/link-detail'),
          },
        ]
      );
    } catch (error) {
      Alert.alert('Error', 'Failed to save route');
    }
  };

  const handleAddWaypoint = async () => {
    try {
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const newPoint: Coordinate = {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        altitude: location.coords.altitude || undefined,
        timestamp: new Date().toISOString(),
      };

      setCurrentLocation(newPoint);
      setRoutePoints((prev) => {
        if (prev.length > 0) {
          const lastPoint = prev[prev.length - 1];
          const dist = calculateDistance(
            lastPoint.latitude,
            lastPoint.longitude,
            newPoint.latitude,
            newPoint.longitude
          );
          setDistance((d) => d + dist);
        }
        return [...prev, newPoint];
      });

      Alert.alert('Waypoint Added', 'Current location added to route');
    } catch (error) {
      Alert.alert('Error', 'Could not get current location');
    }
  };

  const calculateDistance = (
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
  ): number => {
    const R = 6371e3; // Earth's radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
  };

  const formatDistance = (meters: number): string => {
    if (meters >= 1000) {
      return `${(meters / 1000).toFixed(2)} km`;
    }
    return `${meters.toFixed(0)} m`;
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={['#0a0a0f', '#1a1a2e', '#0a0a0f']}
        style={styles.gradient}
      >
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#00ff88" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.title}>Record Route</Text>
            <Text style={styles.linkId}>{currentLink?.link_id || 'No Link'}</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>

        {/* Stats */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <Ionicons name="location" size={24} color="#00ff88" />
            <Text style={styles.statValue}>{routePoints.length}</Text>
            <Text style={styles.statLabel}>Waypoints</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="map" size={24} color="#00ccff" />
            <Text style={styles.statValue}>{formatDistance(distance)}</Text>
            <Text style={styles.statLabel}>Distance</Text>
          </View>
          <View style={styles.statCard}>
            <Ionicons name="hardware-chip" size={24} color="#ff6600" />
            <Text style={styles.statValue}>
              {currentLink?.equipment_nodes?.length || 0}
            </Text>
            <Text style={styles.statLabel}>Equipment</Text>
          </View>
        </View>

        {/* Current Location Display */}
        {currentLocation && (
          <View style={styles.locationDisplay}>
            <Ionicons name="navigate" size={20} color="#00ff88" />
            <Text style={styles.locationText}>
              {currentLocation.latitude.toFixed(6)}, {currentLocation.longitude.toFixed(6)}
            </Text>
          </View>
        )}

        {/* Recording Status */}
        <View style={styles.recordingStatus}>
          {isRecording ? (
            <View style={styles.recordingIndicator}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingText}>Recording...</Text>
            </View>
          ) : (
            <Text style={styles.readyText}>Ready to record</Text>
          )}
        </View>

        {/* Control Buttons */}
        <View style={styles.controlsContainer}>
          {!isRecording ? (
            <TouchableOpacity style={styles.startButton} onPress={startRecording}>
              <LinearGradient
                colors={['#00ff88', '#00cc66']}
                style={styles.buttonGradient}
              >
                <Ionicons name="play" size={32} color="#000" />
                <Text style={styles.buttonText}>Start Auto Recording</Text>
              </LinearGradient>
            </TouchableOpacity>
          ) : (
            <TouchableOpacity style={styles.stopButton} onPress={stopRecording}>
              <LinearGradient
                colors={['#ff4444', '#cc0000']}
                style={styles.buttonGradient}
              >
                <Ionicons name="stop" size={32} color="#fff" />
                <Text style={[styles.buttonText, { color: '#fff' }]}>Stop Recording</Text>
              </LinearGradient>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.manualButton} onPress={handleAddWaypoint}>
            <Ionicons name="add-circle" size={24} color="#00ccff" />
            <Text style={styles.manualButtonText}>Add Waypoint Manually</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.equipmentButton}
            onPress={() => router.push('/(main)/add-equipment')}
          >
            <Ionicons name="hardware-chip" size={24} color="#ff6600" />
            <Text style={styles.equipmentButtonText}>Add Equipment</Text>
          </TouchableOpacity>
        </View>

        {/* Save Button */}
        <View style={styles.footer}>
          <TouchableOpacity
            style={[styles.saveButton, routePoints.length === 0 && styles.saveButtonDisabled]}
            onPress={handleSaveRoute}
            disabled={routePoints.length === 0}
          >
            <Ionicons name="save" size={24} color={routePoints.length > 0 ? '#000' : '#666'} />
            <Text style={[styles.saveButtonText, routePoints.length === 0 && { color: '#666' }]}>
              Save Route ({routePoints.length} points)
            </Text>
          </TouchableOpacity>
        </View>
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
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 20,
    gap: 12,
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
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
  },
  locationDisplay: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 255, 136, 0.1)',
    marginHorizontal: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  locationText: {
    color: '#fff',
    fontSize: 14,
    marginLeft: 8,
    fontFamily: 'monospace',
  },
  recordingStatus: {
    alignItems: 'center',
    paddingVertical: 24,
  },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ff4444',
    marginRight: 8,
  },
  recordingText: {
    color: '#ff4444',
    fontSize: 16,
    fontWeight: '600',
  },
  readyText: {
    color: '#888',
    fontSize: 16,
  },
  controlsContainer: {
    paddingHorizontal: 16,
    gap: 12,
  },
  startButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  stopButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  buttonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 12,
  },
  manualButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 204, 255, 0.1)',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0, 204, 255, 0.3)',
  },
  manualButtonText: {
    color: '#00ccff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  equipmentButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 102, 0, 0.1)',
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 102, 0, 0.3)',
  },
  equipmentButtonText: {
    color: '#ff6600',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  footer: {
    padding: 16,
    marginTop: 'auto',
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#00ff88',
    paddingVertical: 16,
    borderRadius: 12,
  },
  saveButtonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  saveButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000',
    marginLeft: 8,
  },
});
