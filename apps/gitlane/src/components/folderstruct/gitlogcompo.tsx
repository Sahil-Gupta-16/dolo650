import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { MaterialCommunityIcons } from '@expo/vector-icons';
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

type LogEntry = {
  oid: string;
  message: string;
  author: string;
  email: string;
  timestamp: Date;
  timeAgo: string;
};

export default function GitLogTab({ repo }: { repo: any }) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const fetchLog = async () => {
      try {
        const history = await log({ fs: repo.fs, dir: repo.dir, depth: 999999, ref: repo.branch });
        
        const parsedLogs = history.map((c: any) => {
          const t = new Date(c.commit.author.timestamp * 1000);
          return {
            oid: c.oid,
            message: c.commit.message.trim(),
            author: c.commit.author.name,
            email: c.commit.author.email,
            timestamp: t,
            timeAgo: timeAgo(t)
          };
        });

        if (isMounted) {
          setLogs(parsedLogs);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    
    fetchLog();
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
    <Animated.View entering={FadeInDown.duration(400)} style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {logs.length === 0 ? (
           <Text style={styles.emptyText}>No commits yet.</Text>
        ) : (
          logs.map((item, index) => (
            <View key={item.oid} style={styles.commitRow}>
              {/* Timeline graphic */}
              <View style={styles.timelineCol}>
                <View style={styles.timelineDot} />
                {index !== logs.length - 1 && <View style={styles.timelineLine} />}
              </View>

              {/* Card */}
              <Animated.View entering={FadeInDown.delay(Math.min(index * 50, 500)).duration(400)} style={styles.commitCard}>
                <View style={styles.cardHeader}>
                  <Text style={styles.commitMsg}>{item.message}</Text>
                </View>

                <View style={styles.cardMeta}>
                  <View style={styles.authorRow}>
                    <MaterialCommunityIcons name="account-circle-outline" size={16} color={Palette.textSecondary} style={{marginRight: 6}} />
                    <Text style={styles.authorText}>{item.author}</Text>
                  </View>
                  <Text style={styles.timeText}>{item.timeAgo}</Text>
                </View>
                
                <View style={styles.cardFooter}>
                  <View style={styles.hashBadge}>
                    <MaterialCommunityIcons name="source-commit" size={14} color={Palette.textSecondary} style={{marginRight: 6}} />
                    <Text style={styles.hashText}>{item.oid.substring(0, 7)}</Text>
                  </View>
                </View>
              </Animated.View>
            </View>
          ))
        )}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingBottom: 100 },
  scrollContent: { paddingVertical: 16 },
  
  commitRow: { flexDirection: 'row', marginBottom: 16 },
  
  timelineCol: { width: 32, alignItems: 'center' },
  timelineDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Palette.primary, borderWidth: 2, borderColor: Palette.background, zIndex: 2, marginTop: 6 },
  timelineLine: { width: 2, flex: 1, backgroundColor: Palette.border, marginTop: -6, marginBottom: -22, zIndex: 1 },
  
  commitCard: { flex: 1, backgroundColor: Palette.surface, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: Palette.border },
  
  cardHeader: { marginBottom: 12 },
  commitMsg: { color: Palette.textPrimary, fontSize: 16, fontWeight: '700', lineHeight: 22 },
  
  cardMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  authorRow: { flexDirection: 'row', alignItems: 'center' },
  authorText: { color: Palette.textSecondary, fontSize: 13, fontWeight: '500' },
  timeText: { color: Palette.textSecondary, fontSize: 13 },
  
  cardFooter: { flexDirection: 'row' },
  hashBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: Palette.background, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, borderWidth: 1, borderColor: Palette.border },
  hashText: { color: Palette.textSecondary, fontSize: 13, fontFamily: Typography.mono, fontWeight: '600' },
  
  emptyText: { color: Palette.textSecondary, textAlign: 'center', marginTop: 40, fontSize: 15 },
});
