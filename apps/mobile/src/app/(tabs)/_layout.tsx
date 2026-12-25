
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, typography } from '@/theme';

export default function TabLayout() {
  const insets = useSafeAreaInsets();

  const baseTabBarHeight = 66;

  return (
    <>
      <StatusBar style="dark" />

      <Tabs
        screenOptions={{
          headerShown: false,

          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textSecondary,

          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            borderTopWidth: 1,

            height: baseTabBarHeight + insets.bottom,

            paddingTop: 7,
            paddingBottom: insets.bottom > 0 ? insets.bottom : 7,

            elevation: 8,
          },

          tabBarLabelStyle: {
            fontSize: typography.sizes.xs,
            fontWeight: typography.weights.semibold,
          },

          tabBarItemStyle: {
            paddingVertical: 2,
          },

          tabBarHideOnKeyboard: true,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Home',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="home-outline" color={String(color ?? colors.primary)} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="feeding"
          options={{
            title: 'Feeding',
            tabBarIcon: ({ color, size }) => (
              <Ionicons
                name="restaurant-outline"
                color={String(color ?? colors.primary)}
                size={size}
              />
            ),
          }}
        />

        <Tabs.Screen
          name="care"
          options={{
            title: 'Care',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="heart-outline" color={String(color ?? colors.primary)} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="family"
          options={{
            title: 'Family',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="people-outline" color={String(color ?? colors.primary)} size={size} />
            ),
          }}
        />

        <Tabs.Screen
          name="history"
          options={{
            title: 'History',
            tabBarIcon: ({ color, size }) => (
              <Ionicons name="time-outline" color={String(color ?? colors.primary)} size={size} />
            ),
          }}
        />
      </Tabs>
    </>
  );
}
