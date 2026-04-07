import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuth } from '../../src/contexts/AuthContext';
import { useLinks, FiberLink } from '../../src/contexts/LinkContext';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { links, loadLinks, setCurrentLink, deleteLink, isLoading } = useLinks();
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadLinks();
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadLinks();
    setRefreshing(false);
  };

  const handleLinkPress = (link: FiberLink) => {
    setCurrentLink(link);
    router.push('/(main)/link-detail');
  };

  const handleDeleteLink = (link: FiberLink) => {
    Alert.alert(
      'Delete Link',
      `Are you sure you want to delete ${link.link_id}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteLink(link.id),
        },
      ]
    );
  };

  const renderLinkItem = ({ item }: { item: FiberLink }) => (
    <TouchableOpacity
      style={styles.linkCard}
      onPress={() => handleLinkPress(item)}
      onLongPress={() => handleDeleteLink(item)}
    >
      <LinearGradient
        colors={['rgba(0, 255, 136, 0.1)', 'rgba(0, 204, 255, 0.05)']}
        style={styles.cardGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.cardHeader}>
          <View style={styles.linkIdContainer}>
            <Ionicons name="git-network" size={20} color="#00ff88" />
            <Text style={styles.linkId}>{item.link_id}</Text>
          </View>
          <View style={[
            styles.statusBadge,
            item.is_completed ? styles.completedBadge : styles.activeBadge
          ]}>
            <Text style={styles.statusText}>
              {item.is_completed ? 'Completed' : 'Active'}
            </Text>
          </View>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.infoRow}>
            <Ionicons name="layers" size={16} color="#00ccff" />
            <Text style={styles.infoText}>Fiber: {item.fiber_type}</Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name={item.is_underground ? 'arrow-down' : 'arrow-up'} size={16} color="#ff6600" />
            <Text style={styles.infoText}>
              {item.is_underground ? 'Underground' : 'Overhead'}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="location" size={16} color="#00ff88" />
            <Text style={styles.infoText}>
              {item.route_points.length} waypoints
            </Text>
          </View>
          <View style={styles.infoRow}>
            <Ionicons name="hardware-chip" size={16} color="#ff00ff" />
            <Text style={styles.infoText}>
              {item.equipment_nodes.length} equipment
            </Text>
          </View>
        </View>

        <View style={styles.fiberStats}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{item.total_fiber}</Text>
            <Text style={styles.statLabel}>Total</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{item.usable_fiber}</Text>
            <Text style={styles.statLabel}>Usable</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{item.available_fiber}</Text>
            <Text style={styles.statLabel}>Available</Text>
          </View>
          {item.existing_loss !== undefined && item.existing_loss !== null && (
            <View style={styles.statItem}>
              <Text style={styles.statValue}>{item.existing_loss}dB</Text>
              <Text style={styles.statLabel}>Loss</Text>
            </View>
          )}
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );

  const renderEmptyList = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="git-network-outline" size={80} color="#333" />
      <Text style={styles.emptyTitle}>No Links Yet</Text>
      <Text style={styles.emptySubtitle}>Start by creating a new fiber link</Text>
      <TouchableOpacity
        style={styles.createButton}
        onPress={() => router.push('/(main)/new-link')}
      >
        <LinearGradient
          colors={['#00ff88', '#00cc66']}
          style={styles.createButtonGradient}
        >
          <Ionicons name="add" size={20} color="#000" />
          <Text style={styles.createButtonText}>Create New Link</Text>
        </LinearGradient>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <LinearGradient
        colors={['#0a0a0f', '#1a1a2e', '#0a0a0f']}
        style={styles.gradient}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.userName}>{user?.name || 'User'}</Text>
          </View>
          <View style={styles.statsContainer}>
            <View style={styles.headerStat}>
              <Text style={styles.headerStatValue}>{links.length}</Text>
              <Text style={styles.headerStatLabel}>Links</Text>
            </View>
          </View>
        </View>

        <FlatList
          data={links}
          renderItem={renderLinkItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#00ff88"
            />
          }
          ListEmptyComponent={renderEmptyList}
        />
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 255, 136, 0.1)',
  },
  greeting: {
    fontSize: 14,
    color: '#888',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  statsContainer: {
    flexDirection: 'row',
  },
  headerStat: {
    alignItems: 'center',
    backgroundColor: 'rgba(0, 255, 136, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  headerStatValue: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#00ff88',
  },
  headerStatLabel: {
    fontSize: 12,
    color: '#888',
  },
  listContent: {
    padding: 16,
    flexGrow: 1,
  },
  linkCard: {
    marginBottom: 16,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(0, 255, 136, 0.2)',
  },
  cardGradient: {
    padding: 16,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  linkIdContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  linkId: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginLeft: 8,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeBadge: {
    backgroundColor: 'rgba(255, 102, 0, 0.2)',
  },
  completedBadge: {
    backgroundColor: 'rgba(0, 255, 136, 0.2)',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#fff',
  },
  cardBody: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 16,
    marginBottom: 4,
  },
  infoText: {
    fontSize: 13,
    color: '#aaa',
    marginLeft: 4,
  },
  fiberStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#00ccff',
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    marginTop: 8,
    marginBottom: 24,
  },
  createButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  createButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  createButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 8,
  },
});
