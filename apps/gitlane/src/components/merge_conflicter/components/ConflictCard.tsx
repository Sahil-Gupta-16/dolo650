import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette, Typography } from '../../../../Theme';
import { CodeBlock } from './CodeBlock';

interface ConflictCardProps {
    type: 'ours' | 'theirs';
    fileName: string;
    content: string;
    conflictCount: number;
    branchName: string;
    onAccept: () => void;
    onKeepBoth?: () => void;
    isActive: boolean;
}

export const ConflictCard: React.FC<ConflictCardProps> = ({
    type,
    fileName,
    content,
    conflictCount,
    branchName,
    onAccept,
    onKeepBoth,
    isActive
}) => {
    const isOurs = type === 'ours';
    const bgColor = isOurs ? Palette.conflictOurs : Palette.conflictTheirs;
    const accentColor = isOurs ? Palette.added : Palette.accentBlue;
    const hlColor = isOurs ? '#23863633' : '#58a6ff33';
    const label = isOurs ? 'Ours' : 'Theirs';

    return (
        <View style={[
            styles.card,
            { backgroundColor: bgColor },
            isActive && { borderColor: accentColor + 'aa', shadowColor: accentColor },
            isActive && styles.activeGlow
        ]}>
            {/* Top stripe — 2px color indicator */}
            <View style={[styles.stripe, { backgroundColor: accentColor }]} />

            {/* Header: label + branch + badge all on one line */}
            <View style={styles.header}>
                <View style={[styles.labelPill, { borderColor: accentColor + '55' }]}>
                    <MaterialCommunityIcons
                        name={isOurs ? 'arrow-up-circle' : 'arrow-down-circle'}
                        size={12}
                        color={accentColor}
                    />
                    <Text style={[styles.labelText, { color: accentColor }]}>{label}</Text>
                </View>

                <View style={styles.branchTag}>
                    <MaterialCommunityIcons name="source-branch" size={11} color={Palette.textSecondary} />
                    <Text style={styles.branchTagText} numberOfLines={1}>{branchName}</Text>
                </View>

                <View style={styles.spacer} />

                {/* Action buttons — tight, pill-shaped */}
                <View style={styles.actions}>
                    <TouchableOpacity
                        onPress={onAccept}
                        style={[styles.btn, { backgroundColor: accentColor, borderColor: accentColor }]}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.btnText}>Keep {label}</Text>
                    </TouchableOpacity>
                    {isOurs && onKeepBoth && (
                        <TouchableOpacity
                            onPress={onKeepBoth}
                            style={[styles.btn, styles.btnOutline, { borderColor: Palette.accentPurple }]}
                            activeOpacity={0.8}
                        >
                            <Text style={[styles.btnText, { color: Palette.accentPurple }]}>Both</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            {/* File path */}
            <Text style={styles.filePath} numberOfLines={1}>
                {fileName}
            </Text>

            {/* Code */}
            <View style={styles.codeWrap}>
                <CodeBlock
                    code={content}
                    highlightLines={Array.from({ length: content.split('\n').length }, (_, i) => i)}
                    highlightColor={hlColor}
                    prefix={isOurs ? '−' : '+'}
                    prefixColor={isOurs ? '#ff7b72' : '#3fb950'}
                />
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        marginHorizontal: 16,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: Palette.border,
        marginBottom: 12,
        overflow: 'hidden',
    },
    activeGlow: {
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.4,
        shadowRadius: 8,
        elevation: 6,
    },
    stripe: {
        height: 2,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 8,
        gap: 6,
    },
    labelPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 8,
        borderWidth: 1,
        backgroundColor: 'transparent',
    },
    labelText: {
        fontSize: 11,
        fontWeight: '700',
    },
    branchTag: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 3,
        backgroundColor: '#21262d',
        paddingHorizontal: 7,
        paddingVertical: 3,
        borderRadius: 8,
        maxWidth: 130,
    },
    branchTagText: {
        color: Palette.textSecondary,
        fontSize: 11,
        fontFamily: Typography.mono,
    },
    spacer: { flex: 1 },
    actions: {
        flexDirection: 'row',
        gap: 6,
    },
    btn: {
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 8,
        borderWidth: 1,
    },
    btnOutline: {
        backgroundColor: 'transparent',
    },
    btnText: {
        color: '#ffffff',
        fontSize: 11,
        fontWeight: '700',
    },
    filePath: {
        color: Palette.textSecondary,
        fontSize: 11,
        fontFamily: Typography.mono,
        paddingHorizontal: 10,
        paddingBottom: 6,
    },
    codeWrap: {
        maxHeight: 140,
        borderTopWidth: 1,
        borderTopColor: Palette.border,
    },
});
