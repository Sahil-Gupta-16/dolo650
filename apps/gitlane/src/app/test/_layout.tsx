import { Buffer } from 'buffer';
(global as any).Buffer = Buffer;

import { Stack } from 'expo-router';

export default function TestLayout() {
  return (
    <Stack>
      <Stack.Screen 
        name="index" 
        options={{ 
          title: 'Git P2P Testing',
          headerStyle: { backgroundColor: '#000' },
          headerTintColor: '#fff',
        }} 
      />
    </Stack>
  );
}