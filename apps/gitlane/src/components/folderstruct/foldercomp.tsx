import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Palette, Typography } from '@/constants/theme';
import FileViewer from './fileviewer';

type FileItem = { id: string; name: string; isDir: boolean; size?: string; icon: string; subtitle: string; path: string };

export default function FolderStructureTab({ repo }: { repo: any }) {
  const insets = useSafeAreaInsets();
  const [currentPath, setCurrentPath] = useState('');
  const [items, setItems] = useState<FileItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFile, setSelectedFile] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchDir = async () => {
      setLoading(true);
      try {
        const fullPath = currentPath ? `${repo.dir}/${currentPath}` : repo.dir;
        const names = await repo.fs.readdir(fullPath);

        const loadedItems: FileItem[] = [];
        for (const name of names) {
          if (name === '.git') continue;
          const itemPath = currentPath ? `${currentPath}/${name}` : name;
          try {
            const stat = await repo.fs.stat(`${repo.dir}/${itemPath}`);
            const isDir = stat.type === 'dir' || stat.isDirectory();

            let subtitle = isDir ? 'Folder' : 'File';

            loadedItems.push({
              id: itemPath,
              name,
              isDir,
              path: itemPath,
              size: isDir ? '' : `${(stat.size / 1024).toFixed(1)} KB`,
              icon: isDir ? 'folder' : 'file-document-outline',
              subtitle
            });
          } catch (e) {
            // Ignore stat errors for broken links
          }
        }

        loadedItems.sort((a, b) => {
          if (a.isDir && !b.isDir) return -1;
          if (!a.isDir && b.isDir) return 1;
          return a.name.localeCompare(b.name);
        });

        if (isMounted) {
          setItems(loadedItems);
        }
      } catch (e) {
        console.error(e);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    if (!selectedFile) {
      fetchDir();
    }

    return () => { isMounted = false; };
  }, [repo, currentPath, selectedFile]);

  if (selectedFile) {
    return (
      <FileViewer
        repo={repo}
        filePath={selectedFile}
        onBack={() => setSelectedFile(null)}
      />
    );
  }

  const navigateUp = () => {
    if (!currentPath) return;
    const parts = currentPath.split('/');
    parts.pop();
    setCurrentPath(parts.join('/'));
  };

  return (
    <Animated.View entering={FadeInDown.duration(400)}>
      <View style={styles.breadcrumbRow}>
        <TouchableOpacity onPress={navigateUp} disabled={!currentPath} style={{ flexDirection: 'row', alignItems: 'center' }}>
          {currentPath ? (
            <MaterialCommunityIcons name="arrow-up-left" size={20} color={Palette.textPrimary} style={{ marginRight: 8 }} />
          ) : null}
          <Text style={styles.breadcrumbText}>
            {repo.name} {currentPath ? `/ ${currentPath}` : '/'}
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.statusOverview}>{items.length} items</Text>

      <View style={styles.fileList}>
        {loading ? (
          <ActivityIndicator color={Palette.primary} style={{ margin: 32 }} />
        ) : items.length === 0 ? (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons name="folder-open-outline" size={48} color={Palette.border} />
            <Text style={styles.emptyStateText}>This directory is empty</Text>
            <Text style={styles.emptyStateSub}>Add a new file to get started</Text>
          </View>
        ) : (
          items.map((item, index) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.folderItemRow, index !== items.length - 1 && styles.borderBottom]}
              onPress={() => {
                if (item.isDir) {
                  setCurrentPath(item.path);
                } else {
                  setSelectedFile(item.path);
                }
              }}
            >
              <MaterialCommunityIcons name={item.icon as any} size={28} color={item.isDir ? '#58a6ff' : Palette.textSecondary} style={styles.folderItemIcon} />
              <View style={styles.folderItemInfo}>
                <Text style={styles.folderItemName}>{item.name}</Text>
                <Text style={styles.folderItemSub} numberOfLines={1}>{item.subtitle}</Text>
              </View>
              {!!item.size && <Text style={styles.folderItemSize}>{item.size}</Text>}
              <MaterialCommunityIcons name="chevron-right" size={20} color={Palette.textSecondary} />
            </TouchableOpacity>
          ))
        )}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  statusOverview: { color: Palette.textSecondary, fontSize: 14, marginBottom: 12 },
  fileList: { backgroundColor: Palette.surface, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: Palette.border, marginBottom: 24 },
  borderBottom: { borderBottomWidth: 1, borderBottomColor: Palette.border },

  breadcrumbRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, marginBottom: 12, zIndex: 10, paddingHorizontal: 4 },
  breadcrumbText: { color: Palette.textPrimary, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
  folderItemRow: { flexDirection: 'row', padding: 12, alignItems: 'center' },
  folderItemIcon: { marginRight: 18 },
  folderItemInfo: { flex: 1, paddingRight: 12 },
  folderItemName: { color: Palette.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 6 },
  folderItemSub: { color: Palette.textSecondary, fontSize: 13, opacity: 0.8 },
  folderItemSize: { color: Palette.textSecondary, fontSize: 13, marginRight: 12, fontFamily: Typography.mono, opacity: 0.7 },

  emptyState: { padding: 40, alignItems: 'center', justifyContent: 'center' },
  emptyStateText: { color: Palette.textSecondary, fontSize: 16, fontWeight: '600', marginTop: 16 },
  emptyStateSub: { color: Palette.textSecondary, fontSize: 13, opacity: 0.7, marginTop: 4 },
});
