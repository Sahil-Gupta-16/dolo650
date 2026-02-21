import React from 'react';
import { ScrollView, Text, StyleSheet, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette } from '../../../../Theme';

interface FileTabsProps {
    files: { path: string }[];
    activeIndex: number;
    onTabPress: (index: number) => void;
}

export const FileTabs: React.FC<FileTabsProps> = ({ files, activeIndex, onTabPress }) => {
    return (
        <View style={styles.outerContainer}>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.container}
            >
                {files.map((file, index) => {
                    const isActive = index === activeIndex;
                    const fileName = file.path.split('/').pop() || file.path;

                    return (
                        <TouchableOpacity
                            key={file.path}
                            onPress={() => onTabPress(index)}
                            style={[styles.tab, isActive && styles.activeTab]}
                        >
                            <MaterialCommunityIcons
                                name="file-outline"
                                size={14}
                                color={isActive ? Palette.accentBlue : Palette.textSecondary}
                            />
                            <Text style={[styles.tabText, isActive && styles.activeTabText]}>
                                {index === 0 ? "Files" : fileName}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    outerContainer: {
        borderBottomWidth: 1,
        borderBottomColor: Palette.border,
    },
    container: {
        paddingHorizontal: 16,
        flexDirection: 'row',
    },
    tab: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        marginRight: 24,
        gap: 6,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    activeTab: {
        borderBottomColor: Palette.accentBlue,
    },
    tabText: {
        color: Palette.textSecondary,
        fontSize: 14,
        fontWeight: '600',
    },
    activeTabText: {
        color: Palette.accentBlue,
    },
});
