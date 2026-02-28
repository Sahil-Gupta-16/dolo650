import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '@/constants/theme';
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
        const history = await log({ dir: repo.dir, depth: 999999, ref: repo.branch });
        const mapped: CommitItem[] = history.map((c: any, index: number) => ({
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
      <View style={styles.timelineContainer}>
        {commits.map((commit, index) => (
          <View key={commit.id} style={styles.timelineRow}>
            {/* Vertical Line & Dot */}
            <View style={styles.timelineGraphics}>
              <View style={[
                styles.timelineDot, 
                commit.isLatest ? { borderColor: Palette.added } : { borderColor: Palette.primary }
              ]} />
              {index !== commits.length - 1 && (
                <View style={[
                  styles.timelineLine,
                  commit.isLatest ? { backgroundColor: Palette.added } : { backgroundColor: Palette.primary }
                ]} />
              )}
            </View>
            
            {/* Commit Content */}
            <View style={styles.commitContent}>
              <View style={styles.commitHeader}>
                <Text style={styles.commitMsg} numberOfLines={1}>{commit.msg}</Text>
                {commit.badges.map((b: string) => (
                  <View key={b} style={styles.commitBadge}>
                    <MaterialCommunityIcons name="target" size={12} color={Palette.added} />
                    <Text style={styles.commitBadgeText}>{b}</Text>
                  </View>
                ))}
              </View>
              <View style={styles.commitMetaBox}>
                <Text style={styles.commitAuthor} numberOfLines={1}>{commit.author}</Text>
                <Text style={styles.commitTime}>{commit.timeAgo}</Text>
                <Text style={styles.commitHash}>{commit.hash}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  timelineContainer: { paddingLeft: 4, paddingBottom: 20 },
  timelineRow: { flexDirection: 'row', alignItems: 'stretch' },
  timelineGraphics: { width: 44, alignItems: 'center' },
  timelineDot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3, backgroundColor: Palette.background, marginTop: 17, zIndex: 2 },
  timelineLine: { width: 2, position: 'absolute', top: 31, bottom: -17 },
  
  commitContent: { flex: 1, paddingVertical: 12, paddingRight: 16, borderBottomWidth: 1, borderBottomColor: Palette.border + '80' },
  commitHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  commitMsg: { color: Palette.textPrimary, fontSize: 16, fontWeight: '600', flexShrink: 1, marginRight: 10, lineHeight: 22 },
  commitBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.added + '15', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12, borderWidth: 1, borderColor: Palette.added + '40' },
  commitBadgeText: { color: Palette.added, fontSize: 11, fontWeight: '700', marginLeft: 4, fontFamily: Typography.mono },
  
  commitMetaBox: { flexDirection: 'row', alignItems: 'center' },
  commitAuthor: { color: Palette.textSecondary, fontSize: 13, marginRight: 10, flexShrink: 1 },
  commitTime: { color: Palette.textSecondary, fontSize: 12, marginRight: 10 },
  commitHash: { color: Palette.textSecondary, fontSize: 12, fontFamily: Typography.mono, opacity: 0.6 },
});
