import { MaterialCommunityIcons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../hooks/useApp';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { CustomerFormScreen } from '../screens/customers/CustomerFormScreen';
import { CustomersScreen } from '../screens/customers/CustomersScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { CreateInvoiceScreen } from '../screens/invoices/CreateInvoiceScreen';
import { InvoiceDetailsScreen } from '../screens/invoices/InvoiceDetailsScreen';
import { InvoiceHistoryScreen } from '../screens/invoices/InvoiceHistoryScreen';
import { ReportsScreen } from '../screens/reports/ReportsScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { colors, shadows, fonts } from '../theme/tokens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function EmptyCreatePlaceholder() {
  return null;
}

function MainTabs() {
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.secondaryText,
        // A custom height replaces React Navigation's own, so add the room for Android's buttons back.
        tabBarStyle: {
          height: 60 + insets.bottom,
          paddingBottom: insets.bottom,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: fonts.caption,
          fontWeight: fonts.semibold,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="view-dashboard-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Invoices"
        component={InvoiceHistoryScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="file-document-multiple-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="CreateAction"
        component={EmptyCreatePlaceholder}
        listeners={({ navigation }) => ({
          tabPress: (e) => {
            e.preventDefault();
            navigation.navigate('CreateInvoice');
          },
        })}
        options={{
          tabBarLabel: () => null,
          tabBarIcon: () => (
            <View style={[styles.fabButton, shadows.floating]}>
              <MaterialCommunityIcons
                name="plus"
                size={26}
                color={colors.surface}
              />
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="Customers"
        component={CustomersScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="account-group-outline"
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Reports"
        component={ReportsScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons
              name="chart-bar"
              size={size}
              color={color}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export function AppNavigator() {
  const { isAuthenticated, bootstrapping } = useApp();

  // The native splash (app.json) stays up while saved data loads, then fades out.
  useEffect(() => {
    if (!bootstrapping) SplashScreen.hideAsync();
  }, [bootstrapping]);

  if (bootstrapping) return <View style={styles.bootContainer} />;

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.surface,
          headerTitleStyle: { fontWeight: fonts.bold, fontSize: fonts.heading },
          headerShadowVisible: false,
          // Detail screens push in from the side; Create Invoice rises from the bottom (a new task).
          animation: 'ios_from_right',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {!isAuthenticated ? (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
        ) : (
          <>
            <Stack.Screen
              name="MainTabs"
              component={MainTabs}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="CreateInvoice"
              component={CreateInvoiceScreen}
              options={({ route }) => ({
                animation: 'slide_from_bottom',
                title: route?.params?.editInvoice
                  ? 'Edit Draft Invoice'
                  : route?.params?.duplicateFrom
                    ? 'Duplicate Invoice'
                    : 'Create Invoice',
              })}
            />
            <Stack.Screen
              name="InvoiceDetails"
              component={InvoiceDetailsScreen}
              options={{ title: 'Invoice Details' }}
            />
            <Stack.Screen
              name="CustomerForm"
              component={CustomerFormScreen}
              options={({ route }) => ({
                title:
                  route?.params?.mode === 'create'
                    ? 'Add Customer'
                    : route?.params?.mode === 'edit'
                      ? 'Edit Customer'
                      : 'Customer Details',
              })}
            />
            <Stack.Screen
              name="Settings"
              component={SettingsScreen}
              options={{ title: 'Settings' }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  bootContainer: { flex: 1, backgroundColor: colors.primary },
  fabButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.brandRed,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
});
