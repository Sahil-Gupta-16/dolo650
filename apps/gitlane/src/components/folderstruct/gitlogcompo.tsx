import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, ScrollView } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '../../../Theme';
import { log } from '@repo/gitlib';

export default function GitLogTab({ repo }: { repo: any }) {
  const [logOutput, setLogOutput] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    let isMounted = true;
    const fetchLog = async () => {
      try {
        const history = await log({ fs: repo.fs, dir: repo.dir, depth: 999999, ref: repo.branch });
        
        // Format exactly like standard git log output
        let outputText = '';
        history.forEach((c) => {
          const dateStr = new Date(c.commit.author.timestamp * 1000).toString();
          outputText += `commit ${c.oid}\n`;
          outputText += `Author: ${c.commit.author.name} <${c.commit.author.email}>\n`;
          outputText += `Date:   ${dateStr}\n\n`;
          
          const msgLines = c.commit.message.trim().split('\n');
          msgLines.forEach(line => {
            outputText += `    ${line}\n`;
          });
          outputText += '\n';
        });

        if (isMounted) {
          setLogOutput(outputText || 'No commits yet.');
        }
      } catch (e) {
        console.error(e);
        if (isMounted) {
          setLogOutput('Failed to load git log.');
        }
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
      <ScrollView showsVerticalScrollIndicator={true} contentContainerStyle={styles.scrollContent}>
        <Text style={styles.logText}>{logOutput}</Text>
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Palette.surface, borderRadius: 12, borderWidth: 1, borderColor: Palette.border, overflow: 'hidden' },
  scrollContent: { padding: 16 },
  logText: { color: Palette.textPrimary, fontFamily: Typography.mono, fontSize: 13, lineHeight: 20 },
});
