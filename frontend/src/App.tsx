import { Toaster } from 'sonner';
import { AppShell } from '@/components/AppShell';
import { AppStateProvider, useAppState } from '@/context/AppStateContext';
import { BookingsScreen } from '@/screens/BookingsScreen';
import { DiscoverScreen } from '@/screens/DiscoverScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { PlanTripScreen } from '@/screens/PlanTripScreen';
import { ProfileScreen } from '@/screens/ProfileScreen';

function ActiveScreen() {
  const { activeTab } = useAppState();

  switch (activeTab) {
    case 'home':
      return <HomeScreen />;
    case 'plan':
      return <PlanTripScreen />;
    case 'discover':
      return <DiscoverScreen />;
    case 'bookings':
      return <BookingsScreen />;
    case 'profile':
      return <ProfileScreen />;
    default:
      return <HomeScreen />;
  }
}

export function App() {
  return (
    <AppStateProvider>
      <AppShell>
        <ActiveScreen />
      </AppShell>
      <Toaster position="top-center" />
    </AppStateProvider>
  );
}

export default App;
