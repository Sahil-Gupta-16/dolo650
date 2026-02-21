import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator, Animated as RNAnimated } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Swipeable } from 'react-native-gesture-handler';
import { Palette, Typography } from '../../../Theme';
import { statusMatrix, add, remove } from '@repo/gitlib';

type ChangeFile = { id: string; name: string; status: string; added: number; removed: number; path: string; color: string; };

const ChangeRow = ({ file, onStage, onUnstage, isLast }: { file: ChangeFile, onStage: () => void, onUnstage: () => void, isLast: boolean }) => {
  const swipeableRef = useRef<any>(null);

  const renderLeftActions = (progress: RNAnimated.AnimatedInterpolation<number>, dragX: RNAnimated.AnimatedInterpolation<number>) => {
    const scale = dragX.interpolate({ inputRange: [0, 100], outputRange: [0, 1], extrapolate: 'clamp' });
    return (
      <View style={[styles.leftAction, isLast ? { borderBottomLeftRadius: 16 } : null]}>
         <RNAnimated.Text style={[styles.actionText, { transform: [{ scale }] }]}>Stage</RNAnimated.Text>
      </View>
    );
  };

  const renderRightActions = (progress: RNAnimated.AnimatedInterpolation<number>, dragX: RNAnimated.AnimatedInterpolation<number>) => {
    const scale = dragX.interpolate({ inputRange: [-100, 0], outputRange: [1, 0], extrapolate: 'clamp' });
    return (
      <View style={[styles.rightAction, isLast ? { borderBottomRightRadius: 16 } : null]}>
        <RNAnimated.Text style={[styles.actionText, { transform: [{ scale }] }]}>Unstage</RNAnimated.Text>
      </View>
    );
  };

  return (
    <Swipeable
      ref={swipeableRef}
      renderLeftActions={renderLeftActions}
      renderRightActions={renderRightActions}
      leftThreshold={60}
      rightThreshold={60}
      onSwipeableLeftOpen={() => {
        onStage();
        swipeableRef.current?.close();
      }}
      onSwipeableRightOpen={() => {
        onUnstage();
        swipeableRef.current?.close();
      }}
      friction={1}
    >
      <View style={[styles.fileRow, !isLast && styles.borderBottom]}>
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
    </Swipeable>
  );
};

export default function ChangesTab({ repo, onCommit }: { repo: any, onCommit?: (msg: string) => void }) {
  const [commitMsg, setCommitMsg] = React.useState('');
  const [files, setFiles] = useState<ChangeFile[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Track files that were explicitly unstaged in this session
  const [explicitlyUnstaged, setExplicitlyUnstaged] = useState<Set<string>>(new Set());

  const fetchChanges = useCallback(async () => {
    try {
      const matrix = await statusMatrix({ fs: repo.fs, dir: repo.dir });
      const changes: ChangeFile[] = [];
      matrix.forEach((row, i) => {
        const [filepath, head, workdir, stage] = row;
        if (head === 1 && workdir === 1 && stage === 1) return; // Unmodified

        let status = 'Unknown';
        let color = Palette.textSecondary;

        if (head === 0 && workdir === 2 && stage === 0) {
          status = 'Untracked';
          color = Palette.textSecondary;
        } else if (head === 1 && workdir === 2 && stage === 1) {
          status = 'Modified';
          color = Palette.textSecondary; // Default to gray
        } else if (head === 1 && workdir === 0 && stage === 1) {
          status = 'Deleted';
          color = '#ff7b72';
        } else if (stage !== head) {
          status = 'Staged';
          color = Palette.added;
        }

        // Override: if the file was just explicitly unstaged
        if (explicitlyUnstaged.has(filepath as string) && stage === head) {
          status = 'Unstaged';
          color = '#ff7b72'; // Red
        }

        if (status !== 'Unknown') {
          const name = (filepath as string).split('/').pop() || filepath as string;
          changes.push({ id: String(i), name, status, added: 0, removed: 0, path: filepath as string, color });
        }
      });
      setFiles(changes);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [repo, explicitlyUnstaged]);

  useEffect(() => { fetchChanges(); }, [fetchChanges]);

  const handleStage = async (filepath: string) => {
    try {
      await add({ fs: repo.fs, dir: repo.dir, filepath });
      setExplicitlyUnstaged(prev => {
        const next = new Set(prev);
        next.delete(filepath);
        return next;
      });
      await fetchChanges();
    } catch (e) { console.error(e); }
  };

  const handleUnstage = async (filepath: string) => {
    try {
      await remove({ fs: repo.fs, dir: repo.dir, filepath });
      setExplicitlyUnstaged(prev => new Set(prev).add(filepath));
      await fetchChanges();
    } catch (e) { console.error(e); }
  };

  const totalAdded = files.reduce((acc, f) => acc + (f.added || 0), 0);
  const totalRemoved = files.reduce((acc, f) => acc + (f.removed || 0), 0);
  const stagedCount = files.filter(f => f.status === 'Staged').length;
  const modifiedCount = files.filter(f => f.status !== 'Staged').length;

  return (
    <Animated.View entering={FadeInDown.duration(400)}>
      <Text style={styles.statusOverview}>Swipe Right to Stage, Left to Unstage</Text>
      
      <View style={styles.fileList}>
        {loading ? (
          <ActivityIndicator color={Palette.primary} style={{ margin: 24 }} />
        ) : files.length === 0 ? (
          <Text style={{ padding: 24, textAlign: 'center', color: Palette.textSecondary }}>No changes</Text>
        ) : (
          files.map((file, index) => (
            <ChangeRow 
              key={file.id} 
              file={file} 
              onStage={() => handleStage(file.path)} 
              onUnstage={() => handleUnstage(file.path)} 
              isLast={index === files.length - 1} 
            />
          ))
        )}
      </View>

      <Text style={styles.summaryText}>
        {files.length} files • {stagedCount} staged • {modifiedCount} modified • +{totalAdded} -{totalRemoved}
      </Text>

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
  fileRow: { flexDirection: 'row', padding: 16, alignItems: 'center', backgroundColor: Palette.surface },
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
  amendText: { color: Palette.textSecondary, fontSize: 14 },

  leftAction: { flex: 1, backgroundColor: Palette.added, justifyContent: 'center', alignItems: 'flex-start', paddingLeft: 20 },
  rightAction: { flex: 1, backgroundColor: '#ff7b72', justifyContent: 'center', alignItems: 'flex-end', paddingRight: 20 },
  actionText: { color: Palette.textOnAction, fontSize: 16, fontWeight: '700' }
});
