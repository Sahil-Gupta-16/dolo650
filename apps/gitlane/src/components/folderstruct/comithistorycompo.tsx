import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';
import { log } from '@repo/gitlib';

function timeAgo(date: Date) {
  const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + "y ago";
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + "mo ago";
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + "d ago";
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + "h ago";
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + "m ago";
  return Math.floor(seconds) + "s ago";
}

type CommitItem = { id: string; msg: string; author: string; timeAgo: string; hash: string; badges: string[]; isLatest?: boolean };

export default function CommitHistoryTab({ repo }: { repo: any }) {
  const [commits, setCommits] = useState<CommitItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchCommits = async () => {
      try {
        const history = await log({ fs: repo.fs, dir: repo.dir, depth: 50 });
        const mapped: CommitItem[] = history.map((c, index) => ({
          id: c.oid,
          msg: c.commit.message,
          author: c.commit.author.name,
          timeAgo: timeAgo(new Date(c.commit.author.timestamp * 1000)),
          hash: c.oid.substring(0, 7),
          badges: index === 0 ? [repo.branch || 'main'] : [],
          isLatest: index === 0
        }));

        if (isMounted) {
          setCommits(mapped);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchCommits();
    return () => { isMounted = false; };
  }, [repo]);

  if (loading) {
    return (
      <View style={{ padding: 40, alignItems: 'center' }}>
        <ActivityIndicator color={Palette.primary} />
      </View>
    );
  }

  return (
    <Animated.View entering={FadeInDown.duration(400)}>
      <View style={styles.commitSearchRow}>
        <View style={styles.commitBranchBtn}>
          <MaterialCommunityIcons name="source-branch" size={18} color={Palette.textPrimary} />
          <Text style={styles.commitBranchText}>{repo.branch || 'main'}</Text>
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
