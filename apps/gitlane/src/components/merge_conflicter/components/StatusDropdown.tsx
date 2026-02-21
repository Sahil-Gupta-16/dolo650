import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Palette } from '../../../../Theme';

interface StatusDropdownProps {
    count: number;
    onPress?: () => void;
}

export const StatusDropdown: React.FC<StatusDropdownProps> = ({ count, onPress }) => {
    return (
        <TouchableOpacity onPress={onPress} activeOpacity={0.8} style={styles.container}>
            <Text style={styles.text}>Total files with conflicts: {count}</Text>
            <Ionicons name="chevron-down" size={16} color={Palette.textSecondary} />
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: Palette.surface,
        marginHorizontal: 16,
        borderRadius: 8,
        marginVertical: 8,
        borderWidth: 1,
        borderColor: Palette.border,
    },
    text: {
        color: Palette.textPrimary,
        fontSize: 14,
        fontWeight: '500',
    },
});
