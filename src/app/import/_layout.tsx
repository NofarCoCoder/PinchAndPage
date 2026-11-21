import { Stack } from 'expo-router';
import { Colors } from '@/theme';

export default function ImportLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.paper } }} />
  );
}
