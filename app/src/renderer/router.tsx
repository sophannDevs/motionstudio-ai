// Hash routing (DEPENDENCIES T-20: hash or memory history). Deep links and the leave guard are DEV-056.
import { Navigate, type RouteObject } from 'react-router';
import { AppShell } from './shell/AppShell';
import { HomeScreen } from './features/home/HomeScreen';
import { LibraryScreen } from './features/library/LibraryScreen';
import { CharacterStudio } from './features/characters/CharacterStudio';
import { EditorShell } from './shell/EditorShell';
import { PreviewScreen } from './features/preview/PreviewScreen';
import { NotAvailableScreen } from './features/unavailable/NotAvailableScreen';
import { NotFound, RouteError } from './ErrorBoundary';
import { SCREENS } from './shell/screens';

export const routes: RouteObject[] = [
  // The editor has its own rail and header, so it is outside the app sidebar (SCR-08, DD-15).
  { path: '/editor', element: <EditorShell />, errorElement: <RouteError /> },
  { path: '/preview', element: <EditorShell><PreviewScreen /></EditorShell>, errorElement: <RouteError /> },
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
