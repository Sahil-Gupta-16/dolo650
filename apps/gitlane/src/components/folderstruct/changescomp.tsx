import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';
import { statusMatrix } from '@repo/gitlib';

type ChangeFile = { id: string; name: string; status: string; added: number; removed: number; path: string; color: string; };

export default function ChangesTab({ repo, onCommit }: { repo: any, onCommit?: (msg: string) => void }) {
  const [commitMsg, setCommitMsg] = React.useState('');
  const [files, setFiles] = useState<ChangeFile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchChanges = async () => {
      try {
        const matrix = await statusMatrix({ fs: repo.fs, dir: repo.dir });
        /*
          matrix rows: [filepath, headStatus, workdirStatus, stageStatus]
          Status mappings:
          Untracked: [0, 2, 0]
          Modified (unstaged): [1, 2, 1]
          Modified (staged): [1, 2, 2] or [1, 1, 2]
          Added (staged): [0, 2, 2] or [0, 1, 2]
          Deleted (unstaged): [1, 0, 1]
          Deleted (staged): [1, 0, 0]
        */
        const changes: ChangeFile[] = [];
        matrix.forEach((row, i) => {
          const [filepath, head, workdir, stage] = row;
          if (head === 1 && workdir === 1 && stage === 1) return; // Unmodified

          let status = 'Unknown';
          let color = Palette.textSecondary;

          // Untracked
          if (head === 0 && workdir === 2 && stage === 0) {
            status = 'Untracked';
            color = Palette.textSecondary;
          }
          // Modified (unstaged)
          else if (head === 1 && workdir === 2 && stage === 1) {
            status = 'Modified';
            color = Palette.modified;
          }
          // Deleted (unstaged)
          else if (head === 1 && workdir === 0 && stage === 1) {
            status = 'Deleted';
            color = '#ff7b72';
          }
          // Any staged change
          else if (stage !== head) {
            status = 'Staged';
            color = Palette.added;
          }

          if (status !== 'Unknown') {
            const name = (filepath as string).split('/').pop() || filepath as string;
            changes.push({
              id: String(i),
              name,
              status,
              added: 0, // Diffs are complex without diff library
              removed: 0,
              path: filepath as string,
              color
            });
          }
        });

        if (isMounted) {
          setFiles(changes);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchChanges();
    return () => { isMounted = false; };
  }, [repo]);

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
          <Text style={styles.commitInputPlaceholder}>{/* Keep input styling */}</Text>
          <TextInput 
            style={{ color: Palette.textPrimary, flex: 1, position: 'absolute', top: 0, bottom: 0, left: 12, right: 12 }}
            placeholder="Write a commit message..."
            placeholderTextColor={Palette.textSecondary}
            value={commitMsg}
            onChangeText={setCommitMsg}
          />
        </View>
        <TouchableOpacity 
          style={styles.commitBtn} 
          onPress={() => {
            if (onCommit && commitMsg.trim()) {
              onCommit(commitMsg.trim());
              setCommitMsg('');
            }
          }}
        >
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
