import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator, Animated as RNAnimated, Modal, ScrollView } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Swipeable } from 'react-native-gesture-handler';
import { MaterialCommunityIcons } from '@expo/vector-icons';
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
  const [commitSummary, setCommitSummary] = React.useState('');
  const [commitDescription, setCommitDescription] = React.useState('');
  const [isCommitModalVisible, setIsCommitModalVisible] = React.useState(false);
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

  // ═══════════════════════════════════════════════════════════════════════
  // STAGE (git add) - Updates .git/index LOCALLY
  // ═══════════════════════════════════════════════════════════════════════
  const handleStage = async (filepath: string) => {
    console.log('───────────────────────────────────────────');
    console.log('[STAGE] Staging file:', filepath);
    console.log('[STAGE] Repo:', repo.dir);
    console.log('[STAGE] Reading file from working directory...');
    
    try {
      await add({ fs: repo.fs, dir: repo.dir, filepath });
      
      console.log('[STAGE] ✓ File added to .git/index');
      console.log('[STAGE] ✓ Blob stored in .git/objects/');
      console.log('[STAGE] NO network call - all local');
      console.log('───────────────────────────────────────────');
      
      setExplicitlyUnstaged(prev => {
        const next = new Set(prev);
        next.delete(filepath);
        return next;
      });
      await fetchChanges();
    } catch (e) { 
      console.error('[STAGE] ✗ Failed:', e); 
    }
  };

  // ═══════════════════════════════════════════════════════════════════════
  // UNSTAGE (git restore --staged) - Removes from .git/index LOCALLY
  // ═══════════════════════════════════════════════════════════════════════
  const handleUnstage = async (filepath: string) => {
    console.log('───────────────────────────────────────────');
    console.log('[UNSTAGE] Unstaging file:', filepath);
    console.log('[UNSTAGE] Repo:', repo.dir);
    console.log('[UNSTAGE] Removing from .git/index...');
    
    try {
      await remove({ fs: repo.fs, dir: repo.dir, filepath });
      
      console.log('[UNSTAGE] ✓ File removed from .git/index');
      console.log('[UNSTAGE] ✓ File still exists in working directory');
      console.log('[UNSTAGE] NO network call - all local');
      console.log('───────────────────────────────────────────');
      
      setExplicitlyUnstaged(prev => new Set(prev).add(filepath));
      await fetchChanges();
    } catch (e) { 
      console.error('[UNSTAGE] ✗ Failed:', e); 
    }
  };

  const totalAdded = files.reduce((acc, f) => acc + (f.added || 0), 0);
  const totalRemoved = files.reduce((acc, f) => acc + (f.removed || 0), 0);
  const stagedCount = files.filter(f => f.status === 'Staged').length;
  const modifiedCount = files.filter(f => f.status !== 'Staged').length;

  return (
    <Animated.View entering={FadeInDown.duration(400)} style={{ flex: 1, paddingBottom: 100 }}>
      <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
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


      </ScrollView>

      <TouchableOpacity
        style={[styles.openModalBtn, stagedCount === 0 && { opacity: 0.5, backgroundColor: Palette.surface, borderColor: Palette.border, borderWidth: 1 }]}
        onPress={() => setIsCommitModalVisible(true)}
        disabled={stagedCount === 0}
      >
        <Text style={[styles.openModalBtnText, stagedCount === 0 && { color: Palette.textSecondary }]}>Review & Commit</Text>
      </TouchableOpacity>

      <Modal
        visible={isCommitModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCommitModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View entering={FadeInDown.duration(300)} style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Commit nicely</Text>
              <TouchableOpacity onPress={() => setIsCommitModalVisible(false)}>
                <MaterialCommunityIcons name="close" size={24} color={Palette.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.commitBox}>
              <View style={styles.commitInputWrapper}>
                <TextInput
                  style={styles.commitSummaryInput}
                  placeholder="Summary (required)"
                  placeholderTextColor={Palette.textSecondary}
                  value={commitSummary}
                  onChangeText={setCommitSummary}
                />
                <TextInput
                  style={styles.commitDescInput}
                  placeholder="Description (optional)"
                  placeholderTextColor={Palette.textSecondary}
                  value={commitDescription}
                  onChangeText={setCommitDescription}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
              </View>
              <TouchableOpacity
                style={[styles.commitBtn, !commitSummary.trim() && { opacity: 0.5, backgroundColor: Palette.surface, borderColor: Palette.border, borderWidth: 1 }]}
                onPress={() => {
                  if (onCommit && commitSummary.trim()) {
                    const fullMessage = commitDescription.trim()
                      ? `${commitSummary.trim()}\n\n${commitDescription.trim()}`
                      : commitSummary.trim();
                    onCommit(fullMessage);
                    setCommitSummary('');
                    setCommitDescription('');
                    setIsCommitModalVisible(false);
                  }
                }}
                disabled={!commitSummary.trim()}
              >
                <Text style={[styles.commitBtnText, !commitSummary.trim() && { color: Palette.textSecondary }]}>Commit to '{repo.branch || 'main'}'</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>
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

  commitBox: {},
  commitInputWrapper: { backgroundColor: Palette.background, borderRadius: 8, borderWidth: 1, borderColor: Palette.border, marginBottom: 16, overflow: 'hidden' },
  commitSummaryInput: { color: Palette.textPrimary, fontSize: 16, fontWeight: '600', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: Palette.border },
  commitDescInput: { color: Palette.textPrimary, fontSize: 15, paddingHorizontal: 16, paddingVertical: 14, minHeight: 120 },
  commitBtn: { backgroundColor: Palette.added, paddingVertical: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  commitBtnText: { color: Palette.textOnAction, fontSize: 16, fontWeight: '800' },

  openModalBtn: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: Palette.added, paddingVertical: 16, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 16, shadowColor: Palette.added, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  openModalBtnText: { color: Palette.textOnAction, fontSize: 16, fontWeight: '800' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', padding: 20 },
  modalCard: { backgroundColor: Palette.surface, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: Palette.border },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle: { color: Palette.textPrimary, fontSize: 20, fontWeight: '800' },

  amendRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 },
  toggleOuter: { width: 36, height: 20, borderRadius: 10, backgroundColor: Palette.surface, borderWidth: 1, borderColor: Palette.border, justifyContent: 'center', paddingHorizontal: 2, marginRight: 12 },
  toggleInner: { width: 14, height: 14, borderRadius: 7, backgroundColor: Palette.textSecondary },
  amendText: { color: Palette.textSecondary, fontSize: 14 },

  leftAction: { flex: 1, backgroundColor: Palette.added, justifyContent: 'center', alignItems: 'flex-start', paddingLeft: 20 },
  rightAction: { flex: 1, backgroundColor: '#ff7b72', justifyContent: 'center', alignItems: 'flex-end', paddingRight: 20 },
  actionText: { color: Palette.textOnAction, fontSize: 16, fontWeight: '700' }
});
