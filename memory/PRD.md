# Fiber Racce - OFC Link Marking System

## Overview
Fiber Racce is a professional mobile application for marking and tracking Optical Fiber Cable (OFC) links. The app works completely offline using mobile GPS and supports manual data export/import for synchronization.

## Key Features

### 1. Link Management
- Create new fiber links with unique Link ID
- Track from/to locations with GPS coordinates
- Support for multiple fiber types: 12F, 24F, 48F, 48+8F
- Underground/Overhead position tracking
- Fiber count tracking: Total, Usable, Available
- Loss measurement support

### 2. Route Recording
- GPS-based route tracking
- Automatic waypoint recording
- Manual waypoint addition
- Distance calculation
- Route visualization

### 3. Equipment Management
- Add equipment nodes along routes:
  - Joints
  - Splices
  - DWDM
  - OLA
  - Custom user-defined annotations
- Each equipment tracks:
  - Type and name
  - GPS location
  - Underground/Overhead position
  - Fiber type
  - Description

### 4. Export/Import
- Export to KML/KMZ format for Google Earth
- Export all data as JSON backup
- Import data from JSON backup
- Manual sync with server when online

### 5. Multi-User Support
- User registration and login
- JWT-based authentication
- Individual user data storage
- Admin dashboard for viewing all users' data

## Technical Stack

### Frontend (Expo/React Native)
- Expo Router for navigation
- AsyncStorage for offline data persistence
- expo-location for GPS tracking
- expo-file-system for file operations
- expo-sharing for export functionality
- Dark theme professional UI

### Backend (FastAPI + MongoDB)
- RESTful API endpoints
- JWT authentication
- KML generation
- Data synchronization

## Offline Functionality
- All features work without internet
- Data stored locally on device
- Manual export/import for data transfer
- Sync with server when connectivity available

## Target Users
- Field engineers marking fiber routes
- Telecom infrastructure teams
- Network surveyors and planners
