import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette } from '../../../Theme';

export default function FolderStructureTab({ repoName, folderData }: { repoName: string, folderData: any[] }) {
  return (
    <Animated.View entering={FadeInDown.duration(400)}>
      <View style={styles.breadcrumbRow}>
        <Text style={styles.breadcrumbText}>{repoName.split('/').pop()} /</Text>
        <TouchableOpacity>
          <MaterialCommunityIcons name="dots-vertical" size={24} color={Palette.textSecondary} />
        </TouchableOpacity>
      </View>
      
      <Text style={styles.statusOverview}>Status overview</Text>
      
      <View style={styles.fileList}>
        {folderData.map((item, index) => (
          <TouchableOpacity key={item.id} style={[styles.folderItemRow, index !== folderData.length - 1 && styles.borderBottom]}>
            <MaterialCommunityIcons name={item.icon as any} size={28} color={Palette.textSecondary} style={styles.folderItemIcon} />
            <View style={styles.folderItemInfo}>
              <Text style={styles.folderItemName}>{item.name}</Text>
              <Text style={styles.folderItemSub}>{item.subtitle}</Text>
            </View>
            {item.size && <Text style={styles.folderItemSize}>{item.size}</Text>}
            <MaterialCommunityIcons name="chevron-right" size={20} color={Palette.textSecondary} />
          </TouchableOpacity>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  statusOverview: { color: Palette.textSecondary, fontSize: 14, marginBottom: 12 },
  fileList: { backgroundColor: Palette.surface, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: Palette.border, marginBottom: 16 },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: Palette.border },

  breadcrumbRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, marginBottom: 8 },
  breadcrumbText: { color: Palette.textSecondary, fontSize: 16 },
  folderItemRow: { flexDirection: 'row', padding: 18, alignItems: 'center' },
  folderItemIcon: { marginRight: 16 },
  folderItemInfo: { flex: 1 },
  folderItemName: { color: Palette.textPrimary, fontSize: 17, fontWeight: '700', marginBottom: 4 },
  folderItemSub: { color: Palette.textSecondary, fontSize: 13 },
  folderItemSize: { color: Palette.textSecondary, fontSize: 13, marginRight: 8 },
});
