import React from 'react';
import { useRouter } from 'expo-router';
import MergeConflicterScreen from '@/components/merge_conflicter/MergeConflicterScreen';

export default function ConflictRoute() {
    const router = useRouter();
    return <MergeConflicterScreen onBack={() => router.replace('/')} />;
}
