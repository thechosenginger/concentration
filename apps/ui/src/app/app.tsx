import { CssBaseline } from '@mui/material';
import { useRoute } from './lib/routing';
import { AdminPage } from './pages/AdminPage';
import { HomePage } from './pages/HomePage';
import { RoomPage } from './pages/RoomPage';

export function App() {
  const route = useRoute();
  return (
    <>
      <CssBaseline />
      {route.page === 'home' && <HomePage />}
      {route.page === 'room' && <RoomPage key={route.code} code={route.code} />}
      {route.page === 'admin' && <AdminPage key={route.code} code={route.code} />}
    </>
  );
}

export default App;
