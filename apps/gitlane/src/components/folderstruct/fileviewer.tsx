import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '@/constants/theme';

export default function FileViewer({ repo, filePath, onBack }: { repo: any, filePath: string, onBack: () => void }) {
  const [content, setContent] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const loadContent = async () => {
      try {
        const text = await repo.fs.readFile(repo.dir + '/' + filePath, 'utf8');
        if (isMounted) {
          setContent(text);
        }
      } catch (e) {
        if (isMounted) {
          setContent('Unable to read file content.');
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };
    loadContent();
    return () => { isMounted = false; };
  }, [repo, filePath]);

  return (
    <Animated.View entering={FadeInDown.duration(400)} style={styles.container}>
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn}>
          <MaterialCommunityIcons name="arrow-left" size={20} color={Palette.textPrimary} />
        </TouchableOpacity>
        <MaterialCommunityIcons name="file-document-outline" size={20} color={Palette.textSecondary} style={{ marginRight: 8 }} />
        <Text style={styles.fileName}>{filePath.split('/').pop()}</Text>
      </View>
      
      <View style={styles.contentContainer}>
        <ScrollView horizontal>
          <ScrollView>
            {loading ? (
              <ActivityIndicator color={Palette.primary} style={{ marginTop: 24 }} />
            ) : (
              <Text style={styles.fileContent}>{content}</Text>
            )}
          </ScrollView>
        </ScrollView>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingBottom: 24 },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  backBtn: { marginRight: 12, padding: 4, backgroundColor: Palette.surface, borderRadius: 8, borderWidth: 1, borderColor: Palette.border },
  fileName: { color: Palette.textPrimary, fontSize: 16, fontWeight: '600', fontFamily: Typography.mono },
  contentContainer: { flex: 1, backgroundColor: Palette.surface, borderRadius: 12, borderWidth: 1, borderColor: Palette.border, padding: 16 },
  fileContent: { color: Palette.textPrimary, fontFamily: Typography.mono, fontSize: 13, lineHeight: 20 },
});
