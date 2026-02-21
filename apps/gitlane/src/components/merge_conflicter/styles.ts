import { StyleSheet } from 'react-native';
import { Palette, Typography } from '../../../Theme';

export const commonStyles = StyleSheet.create({
    mono: {
        fontFamily: Typography.mono,
    },
    card: {
        borderRadius: 12,
        borderWidth: 1,
        borderColor: Palette.border,
        overflow: 'hidden',
    },
    shadow: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 10,
    }
});
