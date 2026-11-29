import { afterEach, describe, expect, it, vi } from 'vitest';
import { agentAdminApi } from './agentAdmin';

const { apiFetch } = vi.hoisted(() => ({ apiFetch: vi.fn() }));

vi.mock('./client', () => ({ apiFetch }));

afterEach(() => vi.clearAllMocks());

describe('agent admin conversation filters', () => {
  it('sends feedback rating filter to the backend', async () => {
    apiFetch.mockResolvedValue({ items: [], total: 0, page: 0, size: 20 });

    await agentAdminApi.conversations({ role: 'ADMIN', feedback: 'DOWN', page: 0, size: 20 });

    expect(apiFetch).toHaveBeenCalledWith(
      '/agent/admin/conversations?role=ADMIN&feedback=DOWN&page=0&size=20',
    );
  });

  it('does not send an empty feedback filter', async () => {
    apiFetch.mockResolvedValue({ items: [], total: 0, page: 0, size: 20 });

    await agentAdminApi.conversations({ page: 0, size: 20 });

    expect(apiFetch).toHaveBeenCalledWith('/agent/admin/conversations?page=0&size=20');
  });
});
