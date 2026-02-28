import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Palette } from '@/constants/theme';

export default function ImportRepo({ visible, onClose, onClone }: { visible?: boolean, onClose?: () => void, onClone?: (url: string) => void }) {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleClone = async () => {
    if (url && onClone) {
      setBusy(true);
      setError('');
      try {
        await onClone(url);
        setUrl('');
        if (onClose) onClose();
      } catch (e: any) {
        setError(e?.message || String(e));
      } finally {
        setBusy(false);
      }
    }
  };

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View entering={FadeInUp.duration(400)} style={styles.card}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <MaterialCommunityIcons name="close" size={24} color={Palette.textSecondary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Import Repository</Text>
          
          {/* Tabs [cite: 150] */}
          <View style={styles.tabRow}>
            <Text style={[styles.tabText, styles.activeTab]}>Clone URL</Text>
          </View>

          {/* URL Input  */}
          <TextInput 
            style={styles.input}
            placeholder="git@github.com:user/repo.git"
            placeholderTextColor={Palette.textSecondary}
            keyboardAppearance="dark"
            value={url}
            onChangeText={setUrl}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!busy}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity style={styles.primaryButton} onPress={handleClone} disabled={busy}>
            {busy ? (
              <ActivityIndicator color={Palette.textOnAction} />
            ) : (
              <Text style={styles.buttonText}>Import Repository</Text>
            )}
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: Palette.surface, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: Palette.border, position: 'relative' },
  closeButton: { position: 'absolute', top: 16, right: 16, zIndex: 10, padding: 4 },
  headerTitle: { color: Palette.textPrimary, fontSize: 20, fontWeight: '700', marginBottom: 20 },
  tabRow: { flexDirection: 'row', marginBottom: 24, borderBottomWidth: 1, borderBottomColor: Palette.border },
  tabText: { color: Palette.textSecondary, fontSize: 14, marginRight: 20, paddingBottom: 12 },
  activeTab: { color: Palette.primary, borderBottomWidth: 2, borderBottomColor: Palette.primary },
  input: { 
    backgroundColor: Palette.background, 
    borderWidth: 1, 
    borderColor: Palette.border, 
    borderRadius: 12, 
    padding: 16, 
    color: Palette.textPrimary, 
    fontSize: 16,
    marginBottom: 24
  },
  primaryButton: { backgroundColor: Palette.primary, borderRadius: 14, padding: 18, alignItems: 'center' },
  buttonText: { color: Palette.textOnAction, fontSize: 16, fontWeight: '700' },
  errorText: { color: '#ff6b6b', fontSize: 14, marginBottom: 16, textAlign: 'center' },
});