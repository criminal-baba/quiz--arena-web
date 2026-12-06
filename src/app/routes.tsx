import { Navigate, Outlet, type RouteObject } from 'react-router';
import { AppLayout } from '../components/AppLayout';
import { GameRunner } from '../components/GameRunner';
import { RequireAuth } from '../components/RequireAuth';
import { Loading } from '../components/States';
import { NotFound } from '../pages/NotFound';

const auth = () => import('../pages/auth/pages');

function Root() {
  return (
    <>
      <GameRunner />
      <Outlet />
    </>
  );
}

export const routes: RouteObject[] = [
  {
    element: <Root />,
    errorElement: <NotFound />,
    hydrateFallbackElement: <Loading />,
    children: [
      { index: true, element: <Navigate to="/rooms" replace /> },
      { path: 'login', lazy: async () => ({ Component: (await auth()).Login }) },
      { path: 'register', lazy: async () => ({ Component: (await auth()).Register }) },
      { path: 'verify', lazy: async () => ({ Component: (await auth()).Verify }) },
      { path: 'forgot', lazy: async () => ({ Component: (await auth()).Forgot }) },
      { path: 'reset', lazy: async () => ({ Component: (await auth()).Reset }) },
      {
        element: <RequireAuth />,
        children: [
          {
            path: 'play/:roomId?',
            lazy: async () => ({ Component: (await import('../pages/play/Play')).default }),
          },
          {
            element: <AppLayout />,
            children: [
              {
                path: 'rooms/:roomId?',
                lazy: async () => ({ Component: (await import('../pages/lobby/Lobby')).default }),
              },
              {
                path: 'custom',
                lazy: async () => ({
                  Component: (await import('../pages/custom/CustomRoom')).default,
                }),
              },
              {
                path: 'join/:code',
                lazy: async () => ({
                  Component: (await import('../pages/custom/JoinInvite')).default,
                }),
              },
              {
                path: 'results/:gameId',
                lazy: async () => ({ Component: (await import('../pages/Results')).default }),
              },
              {
                path: 'results/:gameId/review',
                lazy: async () => ({ Component: (await import('../pages/Review')).default }),
              },
              {
                path: 'history',
                lazy: async () => ({ Component: (await import('../pages/History')).default }),
              },
              {
                path: 'coins',
                lazy: async () => ({ Component: (await import('../pages/Coins')).default }),
              },
              {
                path: 'profile',
                lazy: async () => ({ Component: (await import('../pages/Profile')).default }),
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFound /> },
    ],
  },
];
