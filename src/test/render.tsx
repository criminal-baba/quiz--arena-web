import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { vi } from 'vitest';
import { createQueryClient } from '../app/queryClient';
import { routes } from '../app/routes';

type Entry = string | { pathname: string; state: object };

export function openRoute(entry: Entry, tree: RouteObject[] = routes) {
  const router = createMemoryRouter(tree, { initialEntries: [entry] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

export class SilentSocket {
  static OPEN = 1;
  static sockets: SilentSocket[] = [];
  readyState = 0;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;

  constructor(public url: string) {
    SilentSocket.sockets.push(this);
  }

  send() {}

  close() {
    this.readyState = 3;
  }
}

export function stubSocket() {
  SilentSocket.sockets = [];
  vi.stubGlobal('WebSocket', SilentSocket);
}
