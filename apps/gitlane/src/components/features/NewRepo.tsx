import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Switch, Modal } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { Palette } from '@/constants/theme';

export default function NewRepo({ visible, onClose, onCreate }: { visible?: boolean, onClose?: () => void, onCreate?: (name: string) => void }) {
  const [repoName, setRepoName] = useState('');

  const handleCreate = () => {
    if (repoName && onCreate) {
      onCreate(repoName);
      setRepoName('');
      if (onClose) onClose();
    }
  };

  return (
    <Modal visible={visible} transparent={true} animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View entering={FadeInUp.duration(400)} style={styles.card}>
          <TouchableOpacity style={styles.closeButton} onPress={onClose}>
            <MaterialCommunityIcons name="close" size={24} color={Palette.textSecondary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>New Repository</Text>

          <Text style={styles.label}>Repository Name</Text>
          <TextInput 
            style={styles.input} 
            placeholder="my-new-project" 
            placeholderTextColor={Palette.textSecondary} 
            value={repoName}
            onChangeText={setRepoName}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={styles.label}>Path</Text>
          <TextInput 
            style={styles.input} 
            placeholder="users/gitlane/projects" 
            placeholderTextColor={Palette.textSecondary}
          />


          <TouchableOpacity style={styles.primaryButton} onPress={handleCreate}>
            <Text style={styles.buttonText}>Create Repository</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  card: { backgroundColor: Palette.surface, borderRadius: 28, padding: 24, borderWidth: 1, borderColor: Palette.border, position: 'relative' },
  closeButton: { position: 'absolute', top: 16, right: 16, zIndex: 10, padding: 4 },
  headerTitle: { color: Palette.textPrimary, fontSize: 22, fontWeight: '800', marginBottom: 24 },
  label: { color: Palette.textSecondary, fontSize: 13, marginBottom: 8, fontWeight: '600' },
  input: { backgroundColor: Palette.background, borderWidth: 1, borderColor: Palette.border, borderRadius: 12, padding: 16, color: Palette.textPrimary, marginBottom: 20 },
  optionBox: { backgroundColor: Palette.background, borderRadius: 16, padding: 16, marginBottom: 24, borderWidth: 1, borderColor: Palette.border },
  switchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: 8 },
  optionText: { color: Palette.textSecondary, fontSize: 14 },
  primaryButton: { backgroundColor: Palette.primary, borderRadius: 14, padding: 18, alignItems: 'center' },
  buttonText: { color: Palette.textOnAction, fontSize: 16, fontWeight: '700' },
});