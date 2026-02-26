import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Palette } from '../../../../Theme';

interface PremiumHeaderProps {
    onBack?: () => void;
    currentBranch: string;
    incomingBranch: string;
    safeAreaTop?: number;
}

export const PremiumHeader: React.FC<PremiumHeaderProps> = ({
    onBack,
    currentBranch,
    incomingBranch,
    safeAreaTop = 0,
}) => {
    return (
        <View style={[styles.header, { paddingTop: safeAreaTop + 12 }]}>
            <View style={styles.topRow}>
                <TouchableOpacity onPress={onBack} style={styles.backButton}>
                    <Ionicons name="chevron-back" size={24} color={Palette.textPrimary} />
                </TouchableOpacity>
                <Text style={styles.title}>Merge Conflict Resolver</Text>
            </View>

            {/* Branch info row */}
            <View style={styles.branchRow}>
                {/* Current branch (ours) */}
                <View style={[styles.branchChip, styles.currentChip]}>
                    <MaterialCommunityIcons name="source-branch" size={13} color={Palette.added} />
                    <Text style={[styles.branchLabel, { color: Palette.added }]}>base:</Text>
                    <Text style={[styles.branchName, { color: Palette.added }]}>{currentBranch}</Text>
                </View>

                <MaterialCommunityIcons name="arrow-left" size={16} color={Palette.textSecondary} style={styles.arrow} />

                {/* Incoming branch (theirs) */}
                <View style={[styles.branchChip, styles.incomingChip]}>
                    <MaterialCommunityIcons name="source-branch-plus" size={13} color={Palette.accentBlue} />
                    <Text style={[styles.branchLabel, { color: Palette.accentBlue }]}>compare:</Text>
                    <Text style={[styles.branchName, { color: Palette.accentBlue }]}>{incomingBranch}</Text>
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    header: {
        paddingHorizontal: 16,
        paddingBottom: 12,
        backgroundColor: Palette.background,
        borderBottomWidth: 1,
        borderBottomColor: Palette.border,
    },
    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    backButton: {
        marginRight: 10,
    },
    title: {
        flex: 1,
        color: Palette.textPrimary,
        fontSize: 18,
        fontWeight: '700',
    },
    branchRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    branchChip: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 6,
        paddingVertical: 5,
        borderRadius: 16,
        gap: 4,
    },
    currentChip: {
        backgroundColor: Palette.added + '18',
        borderWidth: 1,
        borderColor: Palette.added + '44',
    },
    incomingChip: {
        backgroundColor: Palette.accentBlue + '18',
        borderWidth: 1,
        borderColor: Palette.accentBlue + '44',
    },
    arrow: {
        marginHorizontal: 6,
    },
    branchLabel: {
        fontSize: 10,
        fontWeight: '700',
        // textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    branchName: {
        fontSize: 12,
        fontWeight: '600',
    },
});
