import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Palette } from '../../../Theme';

export default function P2PSharing({ visible, onClose }: { visible?: boolean, onClose?: () => void }) {
  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View entering={FadeInUp.duration(400)} style={styles.card}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <MaterialCommunityIcons name="close" size={24} color={Palette.textSecondary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>P2P Sharing</Text>
          <Text style={styles.description}>Transfer repositories between devices without internet access.</Text>

          <View style={styles.buttonContainer}>
            {/* Host Mode [cite: 101, 271] */}
            <TouchableOpacity style={styles.actionButton} onPress={onClose}>
              <View style={[styles.iconCircle, { backgroundColor: Palette.primary + '22' }]}>
                <MaterialCommunityIcons name="upload-network" size={28} color={Palette.primary} />
              </View>
              <Text style={styles.actionTitle}>Host/Export</Text>
              <Text style={styles.actionSub}>Generate a QR code to share this repo</Text>
            </TouchableOpacity>

            {/* Client Mode [cite: 108] */}
            <TouchableOpacity style={styles.actionButton} onPress={onClose}>
              <View style={[styles.iconCircle, { backgroundColor: Palette.added + '22' }]}>
                <MaterialCommunityIcons name="download-network" size={28} color={Palette.added} />
              </View>
              <Text style={styles.actionTitle}>Join/Import</Text>
              <Text style={styles.actionSub}>Scan a QR code to clone a local repo</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: Palette.surface, borderRadius: 28, padding: 24, borderWidth: 1, borderColor: Palette.border, position: 'relative' },
  closeButton: { position: 'absolute', top: 16, right: 16, zIndex: 10, padding: 4 },
  headerTitle: { color: Palette.textPrimary, fontSize: 22, fontWeight: '800', marginBottom: 12 },
  description: { color: Palette.textSecondary, fontSize: 14, marginBottom: 30, lineHeight: 20 },
  buttonContainer: { gap: 16 },
  actionButton: { 
    backgroundColor: Palette.background, 
    padding: 20, 
    borderRadius: 20, 
    borderWidth: 1, 
    borderColor: Palette.border,
    alignItems: 'center' 
  },
  iconCircle: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  actionTitle: { color: Palette.textPrimary, fontSize: 18, fontWeight: '700', marginBottom: 4 },
  actionSub: { color: Palette.textSecondary, fontSize: 12, textAlign: 'center' },
});