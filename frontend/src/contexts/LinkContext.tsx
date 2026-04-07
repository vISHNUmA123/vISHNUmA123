import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import axios from 'axios';
import Constants from 'expo-constants';

const API_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL || '';

export interface Coordinate {
  latitude: number;
  longitude: number;
  altitude?: number;
  timestamp?: string;
}

export interface EquipmentNode {
  id: string;
  type: 'joint' | 'splice' | 'dwdm' | 'ola' | 'custom';
  custom_name?: string;
  location: Coordinate;
  is_underground: boolean;
  fiber_type: string;
  description?: string;
  created_at: string;
}

export interface FiberLink {
  id: string;
  link_id: string;
  user_id: string;
  start_location: Coordinate;
  end_location?: Coordinate;
  route_points: Coordinate[];
  equipment_nodes: EquipmentNode[];
  is_underground: boolean;
  fiber_type: string;
  total_fiber: number;
  usable_fiber: number;
  available_fiber: number;
  existing_loss?: number;
  is_completed: boolean;
  description?: string;
  created_at: string;
  updated_at: string;
}

interface LinkContextType {
  links: FiberLink[];
  currentLink: FiberLink | null;
  isLoading: boolean;
  setCurrentLink: (link: FiberLink | null) => void;
  createLink: (linkData: Partial<FiberLink>) => Promise<FiberLink>;
  updateLink: (id: string, linkData: Partial<FiberLink>) => Promise<void>;
  deleteLink: (id: string) => Promise<void>;
  loadLinks: () => Promise<void>;
  syncLinks: () => Promise<void>;
  exportToKML: (link: FiberLink) => string;
  exportAllData: () => Promise<string>;
  importData: (jsonData: string) => Promise<void>;
}

const LinkContext = createContext<LinkContextType | undefined>(undefined);

export function LinkProvider({ children }: { children: ReactNode }) {
  const [links, setLinks] = useState<FiberLink[]>([]);
  const [currentLink, setCurrentLink] = useState<FiberLink | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const { token, user } = useAuth();

  useEffect(() => {
    if (user) {
      loadLinks();
    }
  }, [user]);

  const loadLinks = async () => {
    setIsLoading(true);
    try {
      // First, load from local storage
      const storedLinks = await AsyncStorage.getItem(`links_${user?.id}`);
      if (storedLinks) {
        setLinks(JSON.parse(storedLinks));
      }

      // Try to sync with server if online
      if (token) {
        try {
          const response = await axios.get(`${API_URL}/api/links`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          setLinks(response.data);
          await AsyncStorage.setItem(`links_${user?.id}`, JSON.stringify(response.data));
        } catch (error) {
          console.log('Could not sync with server, using local data');
        }
      }
    } catch (error) {
      console.error('Error loading links:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const createLink = async (linkData: Partial<FiberLink>): Promise<FiberLink> => {
    const newLink: FiberLink = {
      id: `local_${Date.now()}`,
      link_id: linkData.link_id || `LINK_${Date.now()}`,
      user_id: user?.id || '',
      start_location: linkData.start_location!,
      end_location: linkData.end_location,
      route_points: linkData.route_points || [],
      equipment_nodes: linkData.equipment_nodes || [],
      is_underground: linkData.is_underground || false,
      fiber_type: linkData.fiber_type || '12F',
      total_fiber: linkData.total_fiber || 0,
      usable_fiber: linkData.usable_fiber || 0,
      available_fiber: linkData.available_fiber || 0,
      existing_loss: linkData.existing_loss,
      is_completed: linkData.is_completed || false,
      description: linkData.description,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const updatedLinks = [...links, newLink];
    setLinks(updatedLinks);
    await AsyncStorage.setItem(`links_${user?.id}`, JSON.stringify(updatedLinks));

    // Try to sync with server
    if (token) {
      try {
        const response = await axios.post(`${API_URL}/api/links`, linkData, {
          headers: { Authorization: `Bearer ${token}` },
        });
        // Update local with server response
        const serverLink = response.data;
        const finalLinks = updatedLinks.map(l => l.id === newLink.id ? serverLink : l);
        setLinks(finalLinks);
        await AsyncStorage.setItem(`links_${user?.id}`, JSON.stringify(finalLinks));
        return serverLink;
      } catch (error) {
        console.log('Could not sync new link to server');
      }
    }

    return newLink;
  };

  const updateLink = async (id: string, linkData: Partial<FiberLink>) => {
    const updatedLinks = links.map(link =>
      link.id === id ? { ...link, ...linkData, updated_at: new Date().toISOString() } : link
    );
    setLinks(updatedLinks);
    await AsyncStorage.setItem(`links_${user?.id}`, JSON.stringify(updatedLinks));

    // Update current link if it's the one being edited
    if (currentLink?.id === id) {
      setCurrentLink({ ...currentLink, ...linkData, updated_at: new Date().toISOString() });
    }

    // Try to sync with server
    if (token && !id.startsWith('local_')) {
      try {
        await axios.put(`${API_URL}/api/links/${id}`, linkData, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (error) {
        console.log('Could not sync update to server');
      }
    }
  };

  const deleteLink = async (id: string) => {
    const updatedLinks = links.filter(link => link.id !== id);
    setLinks(updatedLinks);
    await AsyncStorage.setItem(`links_${user?.id}`, JSON.stringify(updatedLinks));

    if (currentLink?.id === id) {
      setCurrentLink(null);
    }

    // Try to sync with server
    if (token && !id.startsWith('local_')) {
      try {
        await axios.delete(`${API_URL}/api/links/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch (error) {
        console.log('Could not sync delete to server');
      }
    }
  };

  const syncLinks = async () => {
    if (!token) return;

    setIsLoading(true);
    try {
      const response = await axios.get(`${API_URL}/api/links`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setLinks(response.data);
      await AsyncStorage.setItem(`links_${user?.id}`, JSON.stringify(response.data));
    } catch (error) {
      console.error('Sync error:', error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  };

  const exportToKML = (link: FiberLink): string => {
    const coordsArray: string[] = [];
    
    if (link.start_location) {
      coordsArray.push(`${link.start_location.longitude},${link.start_location.latitude},${link.start_location.altitude || 0}`);
    }
    
    link.route_points.forEach(point => {
      coordsArray.push(`${point.longitude},${point.latitude},${point.altitude || 0}`);
    });
    
    if (link.end_location) {
      coordsArray.push(`${link.end_location.longitude},${link.end_location.latitude},${link.end_location.altitude || 0}`);
    }

    const coordinates = coordsArray.join(' ');
    const lineColor = link.is_underground ? 'ff0000ff' : 'ff00ff00';

    let equipmentPlacemarks = '';
    link.equipment_nodes.forEach(node => {
      const iconUrl = getEquipmentIcon(node.type);
      const placeName = node.custom_name || node.type.toUpperCase();
      equipmentPlacemarks += `
        <Placemark>
            <name>${placeName}</name>
            <description><![CDATA[
                Type: ${node.type}
                Fiber Type: ${node.fiber_type}
                Position: ${node.is_underground ? 'Underground' : 'Overhead'}
                ${node.description ? `Description: ${node.description}` : ''}
            ]]></description>
            <Point>
                <coordinates>${node.location.longitude},${node.location.latitude},${node.location.altitude || 0}</coordinates>
            </Point>
        </Placemark>`;
    });

    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
    <Document>
        <name>${link.link_id}</name>
        <description>
            Fiber Type: ${link.fiber_type}
            Total Fiber: ${link.total_fiber}
            Usable Fiber: ${link.usable_fiber}
            Available Fiber: ${link.available_fiber}
            Existing Loss: ${link.existing_loss || 'N/A'} dB
            Status: ${link.is_completed ? 'Completed' : 'In Progress'}
        </description>
        
        <Style id="fiberRoute">
            <LineStyle>
                <color>${lineColor}</color>
                <width>3</width>
            </LineStyle>
        </Style>
        
        <Placemark>
            <name>Start: ${link.link_id}</name>
            <Point>
                <coordinates>${link.start_location.longitude},${link.start_location.latitude},${link.start_location.altitude || 0}</coordinates>
            </Point>
        </Placemark>
        
        ${link.end_location ? `<Placemark>
            <name>End: ${link.link_id}</name>
            <Point>
                <coordinates>${link.end_location.longitude},${link.end_location.latitude},${link.end_location.altitude || 0}</coordinates>
            </Point>
        </Placemark>` : ''}
        
        <Placemark>
            <name>Fiber Route - ${link.link_id}</name>
            <styleUrl>#fiberRoute</styleUrl>
            <LineString>
                <extrude>1</extrude>
                <tessellate>1</tessellate>
                <altitudeMode>clampToGround</altitudeMode>
                <coordinates>${coordinates}</coordinates>
            </LineString>
        </Placemark>
        
        ${equipmentPlacemarks}
    </Document>
</kml>`;
  };

  const exportAllData = async (): Promise<string> => {
    return JSON.stringify({ links, exported_at: new Date().toISOString() }, null, 2);
  };

  const importData = async (jsonData: string) => {
    try {
      const data = JSON.parse(jsonData);
      if (data.links && Array.isArray(data.links)) {
        const importedLinks = data.links.map((link: FiberLink) => ({
          ...link,
          id: `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          user_id: user?.id || '',
        }));
        const updatedLinks = [...links, ...importedLinks];
        setLinks(updatedLinks);
        await AsyncStorage.setItem(`links_${user?.id}`, JSON.stringify(updatedLinks));
      }
    } catch (error) {
      console.error('Import error:', error);
      throw new Error('Invalid JSON data');
    }
  };

  return (
    <LinkContext.Provider
      value={{
        links,
        currentLink,
        isLoading,
        setCurrentLink,
        createLink,
        updateLink,
        deleteLink,
        loadLinks,
        syncLinks,
        exportToKML,
        exportAllData,
        importData,
      }}
    >
      {children}
    </LinkContext.Provider>
  );
}

function getEquipmentIcon(type: string): string {
  const icons: Record<string, string> = {
    joint: 'http://maps.google.com/mapfiles/kml/shapes/placemark_circle.png',
    splice: 'http://maps.google.com/mapfiles/kml/shapes/placemark_square.png',
    dwdm: 'http://maps.google.com/mapfiles/kml/shapes/electronics.png',
    ola: 'http://maps.google.com/mapfiles/kml/shapes/ranger_station.png',
    custom: 'http://maps.google.com/mapfiles/kml/shapes/info.png',
  };
  return icons[type] || icons.custom;
}

export function useLinks() {
  const context = useContext(LinkContext);
  if (context === undefined) {
    throw new Error('useLinks must be used within a LinkProvider');
  }
  return context;
}
