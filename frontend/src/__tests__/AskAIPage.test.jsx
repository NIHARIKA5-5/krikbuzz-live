import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AskAIPage } from '../pages/AskAIPage.jsx';
import { api } from '../api/client.js';

vi.mock('../api/client.js', () => ({
  api: {
    askMatch: vi.fn(),
  },
}));

describe('AskAIPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('answers grounded match questions and displays verified facts pills', async () => {
    api.askMatch.mockResolvedValue({
      answer: 'The top scorer for India is Rohit Sharma with 24 runs off 10 balls.',
      refused: false,
      source: 'fallback',
      facts: { score: '34/1', overs: '2.4', runRate: 12.75 },
    });

    render(<AskAIPage match={{ matchId: 'demo' }} />);
    fireEvent.click(screen.getByText('Who is the top scorer?'));

    await waitFor(() => {
      expect(api.askMatch).toHaveBeenCalledWith('demo', 'Who is the top scorer?');
      expect(screen.getByText(/Rohit Sharma with 24 runs/i)).toBeInTheDocument();
      expect(screen.getByText('Score: 34/1')).toBeInTheDocument();
      expect(screen.getByText('Overs: 2.4')).toBeInTheDocument();
    });
  });

  it('marks refused out-of-scope answers clearly', async () => {
    api.askMatch.mockResolvedValue({
      answer: 'I cannot answer that from the available match data.',
      refused: true,
      source: 'guardrail',
      facts: { score: '12/0', overs: '1.0', runRate: 12 },
    });

    render(<AskAIPage match={{ matchId: 'demo' }} />);
    fireEvent.click(screen.getByText('What is the weather tomorrow?'));

    await waitFor(() => {
      expect(screen.getByText(/Out of scope \/ insufficient data/i)).toBeInTheDocument();
    });
  });
});
