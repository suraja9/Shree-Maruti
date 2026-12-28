import { MaterialCommunityIcons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BrandLogo } from '../components/common/BrandLogo';
import { TruckLoader } from '../components/common/TruckLoader';
import { useApp } from '../hooks/useApp';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { CustomerFormScreen } from '../screens/customers/CustomerFormScreen';
import { CustomersScreen } from '../screens/customers/CustomersScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { CreateInvoiceScreen } from '../screens/invoices/CreateInvoiceScreen';
import { InvoiceDetailsScreen } from '../screens/invoices/InvoiceDetailsScreen';
import { InvoiceHistoryScreen } from '../screens/invoices/InvoiceHistoryScreen';
import { ClientLedgerScreen } from '../screens/ledger/ClientLedgerScreen';
import { MoneyReceiptsScreen } from '../screens/receipts/MoneyReceiptsScreen';
import { ReportsScreen } from '../screens/reports/ReportsScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { colors, shadows } from '../theme/tokens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function EmptyCreatePlaceholder() {
  return null;
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.secondaryText,
        tabBarStyle: {
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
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
  const [introDone, setIntroDone] = useState(false);

  if (bootstrapping || !introDone) {
    return (
      <View style={styles.bootContainer}>
        <StatusBar style="light" />
        <View style={styles.bootDecorTop} pointerEvents="none" />
        <View style={styles.bootDecorBottom} pointerEvents="none" />
        <View style={styles.bootCard}>
          <View style={styles.bootRedBar} />
          <View style={styles.bootCardInner}>
            <BrandLogo size="lg" style={styles.bootLogo} />
            <Text style={styles.bootSubtitle}>
              Integrated Logistics • GST Billing
            </Text>
            <TruckLoader
              label="Preparing workspace..."
              duration={1350}
              loop={false}
              onComplete={() => setIntroDone(true)}
            />
          </View>
        </View>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.primary },
          headerTintColor: colors.surface,
          headerTitleStyle: { fontWeight: '700', fontSize: 17 },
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
              name="ClientLedger"
              component={ClientLedgerScreen}
              options={{ title: 'Client Ledger' }}
            />
            <Stack.Screen
              name="MoneyReceipts"
              component={MoneyReceiptsScreen}
              options={{ title: 'Money Receipts' }}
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
  bootContainer: {
    flex: 1,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    overflow: 'hidden',
  },
  bootDecorTop: {
    position: 'absolute',
    top: -80,
    right: -70,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  bootDecorBottom: {
    position: 'absolute',
    bottom: -90,
    left: -80,
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  bootCard: {
    width: '100%',
    maxWidth: 330,
    backgroundColor: colors.surface,
    borderRadius: 20,
    overflow: 'hidden',
    ...shadows.floating,
  },
  bootRedBar: {
    height: 5,
    backgroundColor: colors.brandRed,
  },
  bootCardInner: {
    padding: 24,
    alignItems: 'center',
  },
  bootLogo: {
    marginBottom: 4,
  },
  bootSubtitle: {
    marginTop: 4,
    marginBottom: 20,
    fontSize: 12,
    fontWeight: '600',
    color: colors.secondaryText,
  },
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
