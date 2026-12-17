// Hash routing (DEPENDENCIES T-20: hash or memory history). One pathless root layout wraps every route, so the
// leave guard and Back and Forward work on every screen (DEV-056, Decision A). Paths are built in `nav/routes.ts`.
import { Navigate, type RouteObject } from 'react-router';
import { AppShell } from './shell/AppShell';
import { HomeScreen } from './features/home/HomeScreen';
import { LibraryScreen } from './features/library/LibraryScreen';
import { CharacterStudio } from './features/characters/CharacterStudio';
import { EditorShell } from './shell/EditorShell';
import { PreviewScreen } from './features/preview/PreviewScreen';
import { NotAvailableScreen } from './features/unavailable/NotAvailableScreen';
import { SettingsScreen } from './features/settings/SettingsScreen';
import { NotFound, RouteError } from './ErrorBoundary';
import { SCREENS } from './shell/screens';
import { RootLayout } from './nav/RootLayout';

const screens: RouteObject[] = [
  // The editor has its own rail and header, so it is outside the app sidebar (SCR-08, DD-15).
  { path: '/editor', element: <EditorShell />, errorElement: <RouteError /> },
  { path: '/preview', element: <EditorShell><PreviewScreen /></EditorShell>, errorElement: <RouteError /> },
  // SCR-13 has its own frame and section navigation (DD-22); /settings opens the Shortcuts section.
  { path: '/settings', element: <Navigate to="/settings/shortcuts" replace />, errorElement: <RouteError /> },
  { path: '/settings/:section', element: <SettingsScreen />, errorElement: <RouteError /> },
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/home" replace /> },
      { path: 'home', element: <HomeScreen /> },
      { path: 'projects', element: <HomeScreen listOnly /> },
      { path: 'library', element: <LibraryScreen /> },
      // SCR-04 (DD-20): /characters opens the first character, /characters/:id its Overview.
      { path: 'characters', element: <CharacterStudio /> },
      { path: 'characters/:id', element: <CharacterStudio /> },
      { path: 'characters/:id/:tab', element: <CharacterStudio /> },
      ...SCREENS.filter((s) => s.availability.kind !== 'built').map((s) => ({
        path: s.path.slice(1),
        element: <NotAvailableScreen screen={s} />,
      })),
      { path: '*', element: <NotFound /> },
    ],
  },
];

export const routes: RouteObject[] = [{ element: <RootLayout />, errorElement: <RouteError />, children: screens }];
