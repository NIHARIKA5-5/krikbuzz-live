import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { FanChatPage } from '../pages/FanChatPage.jsx';
import { api, ApiError } from '../api/client.js';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    isAuthenticated: true,
    user: { id: 'u1', name: 'Chat Fan', role: 'fan' },
  }),
}));

vi.mock('../api/client.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    api: {
      ...actual.api,
      sendChat: vi.fn(),
    },
  };
});

describe('FanChatPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders chat messages and submits a new message', async () => {
    api.sendChat.mockResolvedValue({ message: { id: 'm2', text: 'Great six!' } });

    render(
      <MemoryRouter>
        <FanChatPage
          match={{ matchId: 'demo', shortTitle: 'IND vs AUS' }}
          chatMessages={[
            {
              id: 'm1',
              userId: 'u2',
              userName: 'Priya',
              role: 'fan',
              message: 'Come on India!',
              createdAt: new Date().toISOString(),
            },
          ]}
        />
      </MemoryRouter>
    );

    expect(screen.getByText('Come on India!')).toBeInTheDocument();

    const input = screen.getByLabelText('Chat message');
    fireEvent.change(input, { target: { value: 'Great six!' } });
    fireEvent.submit(input.closest('form'));

    await waitFor(() => {
      expect(api.sendChat).toHaveBeenCalledWith('demo', 'Great six!');
      expect(input.value).toBe('');
    });
  });

  it('shows HTTP 422 moderation error alert when abusive message is blocked', async () => {
    api.sendChat.mockRejectedValue(
      new ApiError(422, 'Message contains abusive language.')
    );

    render(
      <MemoryRouter>
        <FanChatPage match={{ matchId: 'demo', shortTitle: 'IND vs AUS' }} chatMessages={[]} />
      </MemoryRouter>
    );

    const input = screen.getByLabelText('Chat message');
    fireEvent.change(input, { target: { value: 'abusive text' } });
    fireEvent.submit(input.closest('form'));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Blocked by moderation/i);
    });
  });
});
