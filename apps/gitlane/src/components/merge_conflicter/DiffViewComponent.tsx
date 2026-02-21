import React from 'react';
import { View, Text } from 'react-native';
import SyntaxHighlighter from 'react-native-syntax-highlighter';
import { githubGist } from 'react-syntax-highlighter/dist/esm/styles/hljs';
import { Palette, Typography } from '../../../Theme';
import { commonStyles } from './styles';

interface DiffViewComponentProps {
    code: string;
    language?: string;
}

export const DiffViewComponent: React.FC<DiffViewComponentProps> = ({ code, language = 'javascript' }) => {
    return (
        <View style={{ borderRadius: 8, overflow: 'hidden' }}>
            <SyntaxHighlighter
                language={language}
                style={githubGist}
                customStyle={{
                    backgroundColor: Palette.background,
                    padding: 12,
                    fontSize: 12,
                    fontFamily: Typography.mono,
                }}
                highlighter={"hljs"}
            >
                {code}
            </SyntaxHighlighter>
        </View>
    );
};
