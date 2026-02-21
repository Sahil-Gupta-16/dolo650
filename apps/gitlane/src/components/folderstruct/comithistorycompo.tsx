import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';

export default function CommitHistoryTab({ branch, commits }: { branch: string, commits: any[] }) {
  return (
    <Animated.View entering={FadeInDown.duration(400)}>
      <View style={styles.commitSearchRow}>
        <View style={styles.commitBranchBtn}>
          <MaterialCommunityIcons name="source-branch" size={18} color={Palette.textPrimary} />
          <Text style={styles.commitBranchText}>{branch}</Text>
        </View>
        <MaterialCommunityIcons name="magnify" size={24} color={Palette.textPrimary} />
      </View>

      <View style={styles.timelineContainer}>
        {commits.map((commit, index) => (
          <View key={commit.id} style={styles.timelineRow}>
            {/* Vertical Line & Dot */}
            <View style={styles.timelineGraphics}>
              <View style={[styles.timelineDot, commit.isLatest && styles.timelineDotActive]} />
              {index !== commits.length - 1 && <View style={styles.timelineLine} />}
            </View>
            
            {/* Commit Card */}
            <View style={styles.commitCard}>
              <View style={styles.commitMsgRow}>
                <Text style={styles.commitMsg} numberOfLines={1} ellipsizeMode="tail">{commit.msg}</Text>
                {commit.badges.map((b: string) => (
                  <View key={b} style={styles.commitSmallBadge}>
                    <Text style={styles.commitSmallBadgeText}>{b}</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.commitMeta}>{commit.author} • {commit.timeAgo} • <Text style={{ fontFamily: Typography.mono }}>{commit.hash}</Text></Text>
            </View>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  commitSearchRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: Palette.surface, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, marginBottom: 24, borderWidth: 1, borderColor: Palette.border },
  commitBranchBtn: { flexDirection: 'row', alignItems: 'center' },
  commitBranchText: { color: Palette.textPrimary, fontSize: 16, fontWeight: '600', marginLeft: 8 },
  
  timelineContainer: { paddingLeft: 8 },
  timelineRow: { flexDirection: 'row', marginBottom: 16 },
  timelineGraphics: { width: 20, alignItems: 'center', marginRight: 16 },
  timelineDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Palette.textSecondary, zIndex: 2 },
  timelineDotActive: { backgroundColor: Palette.added },
  timelineLine: { width: 2, flex: 1, backgroundColor: Palette.border, position: 'absolute', top: 12, bottom: -28 },
  
  commitCard: { flex: 1, backgroundColor: Palette.surface, borderRadius: 12, padding: 16, borderWidth: 1, borderColor: Palette.border },
  commitMsgRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8, paddingRight: 8 },
  commitMsg: { color: Palette.textPrimary, fontSize: 16, fontWeight: '700', flexShrink: 1, marginRight: 8 },
  commitSmallBadge: { backgroundColor: Palette.elevated, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: Palette.border },
  commitSmallBadgeText: { color: Palette.textSecondary, fontSize: 10, fontWeight: '700' },
  commitMeta: { color: Palette.textSecondary, fontSize: 14 },
});
