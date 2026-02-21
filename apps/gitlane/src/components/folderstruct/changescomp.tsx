import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';

export default function ChangesTab({ files }: { files: any[] }) {
  // Aggregate stats
  const totalAdded = files.reduce((acc, f) => acc + (f.added || 0), 0);
  const totalRemoved = files.reduce((acc, f) => acc + (f.removed || 0), 0);
  const stagedCount = files.filter(f => f.status === 'Staged').length;
  const modifiedCount = files.filter(f => f.status === 'Modified').length;

  return (
    <Animated.View entering={FadeInDown.duration(400)}>
      <Text style={styles.statusOverview}>Status overview</Text>
      
      <View style={styles.fileList}>
        {files.map((file, index) => (
          <View key={file.id} style={[styles.fileRow, index !== files.length - 1 && styles.borderBottom]}>
            {/* Status Indicator Line */}
            <View style={[styles.statusLine, { backgroundColor: file.color }]} />
            
            <View style={styles.fileInfo}>
              <View style={styles.fileNameRow}>
                <Text style={styles.fileName}>{file.name}</Text>
                <View style={[styles.statusBadge, { backgroundColor: file.color + '22', borderColor: file.color }]}>
                  <Text style={[styles.statusBadgeText, { color: file.color }]}>{file.status}</Text>
                </View>
              </View>
              <Text style={styles.filePath}>{file.path}</Text>
            </View>

            <View style={styles.diffStats}>
              <Text style={styles.diffAdded}>+{file.added}</Text>
              <Text style={styles.diffRemoved}>-{file.removed}</Text>
            </View>
          </View>
        ))}
      </View>

      <Text style={styles.summaryText}>
        {files.length} files • {stagedCount} staged • {modifiedCount} modified • +{totalAdded} -{totalRemoved}
      </Text>

      {/* Commit Box */}
      <View style={styles.commitBox}>
        <View style={styles.commitInputWrapper}>
          <Text style={styles.commitInputPlaceholder}>Write a commit message...</Text>
        </View>
        <TouchableOpacity style={styles.commitBtn}>
          <Text style={styles.commitBtnText}>Commit</Text>
        </TouchableOpacity>
      </View>
      <View style={styles.amendRow}>
        <View style={styles.toggleOuter}>
          <View style={styles.toggleInner} />
        </View>
        <Text style={styles.amendText}>Amend {stagedCount} staged files</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  statusOverview: { color: Palette.textSecondary, fontSize: 14, marginBottom: 12 },
  
  fileList: { backgroundColor: Palette.surface, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: Palette.border, marginBottom: 16 },
  fileRow: { flexDirection: 'row', padding: 16, alignItems: 'center' },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: Palette.border },
  statusLine: { width: 4, height: '100%', borderRadius: 2, marginRight: 12 },
  fileInfo: { flex: 1 },
  fileNameRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  fileName: { color: Palette.textPrimary, fontSize: 16, fontWeight: '600', marginRight: 8 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1 },
  statusBadgeText: { fontSize: 11, fontWeight: '700' },
  filePath: { color: Palette.textSecondary, fontSize: 13, fontFamily: Typography.mono },
  
  diffStats: { alignItems: 'flex-end', justifyContent: 'center', backgroundColor: Palette.background, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  diffAdded: { color: Palette.textPrimary, fontSize: 12, fontWeight: '600' },
  diffRemoved: { color: '#ff7b72', fontSize: 12, fontWeight: '600' },
  
  summaryText: { color: Palette.textSecondary, fontSize: 13, textAlign: 'center', marginBottom: 24 },
  
  commitBox: { backgroundColor: Palette.surface, borderRadius: 16, padding: 12, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: Palette.border, marginBottom: 16 },
  commitInputWrapper: { flex: 1, backgroundColor: Palette.background, padding: 12, borderRadius: 8, marginRight: 12 },
  commitInputPlaceholder: { color: Palette.textSecondary, fontSize: 14 },
  commitBtn: { backgroundColor: Palette.added, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 10 },
  commitBtnText: { color: Palette.textOnAction, fontSize: 15, fontWeight: '700' },
  
  amendRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  toggleOuter: { width: 36, height: 20, borderRadius: 10, backgroundColor: Palette.surface, borderWidth: 1, borderColor: Palette.border, justifyContent: 'center', paddingHorizontal: 2, marginRight: 12 },
  toggleInner: { width: 14, height: 14, borderRadius: 7, backgroundColor: Palette.textSecondary },
  amendText: { color: Palette.textSecondary, fontSize: 14 }
});
