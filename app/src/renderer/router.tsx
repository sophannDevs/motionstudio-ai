// Hash routing (DEPENDENCIES T-20: hash or memory history). Deep links and the leave guard are DEV-056.
import { Navigate, type RouteObject } from 'react-router';
import { AppShell } from './shell/AppShell';
import { HomeScreen } from './features/home/HomeScreen';
import { LibraryScreen } from './features/library/LibraryScreen';
import { VoiceoverScreen } from './features/voice/VoiceoverScreen';
import { NotAvailableScreen } from './features/unavailable/NotAvailableScreen';
import { NotFound, RouteError } from './ErrorBoundary';
import { SCREENS } from './shell/screens';

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/home" replace /> },
      { path: 'home', element: <HomeScreen /> },
      { path: 'projects', element: <HomeScreen listOnly /> },
      { path: 'library', element: <LibraryScreen /> },
      { path: 'voice', element: <VoiceoverScreen /> },
      ...SCREENS.filter((s) => s.availability.kind !== 'built').map((s) => ({
        path: s.path.slice(1),
        element: <NotAvailableScreen screen={s} />,
      })),
      { path: '*', element: <NotFound /> },
    ],
  },
];
