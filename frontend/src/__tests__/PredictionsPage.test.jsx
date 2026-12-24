import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PredictionsPage } from '../pages/PredictionsPage.jsx';
import { api } from '../api/client.js';

vi.mock('../context/AuthContext.jsx', () => ({
  useAuth: () => ({
    isAuthenticated: true,
    user: { id: 'u1', name: 'Test Fan', role: 'fan' },
  }),
}));

vi.mock('../api/client.js', () => ({
  api: {
    getPredictions: vi.fn(),
    submitPrediction: vi.fn(),
  },
}));

describe('PredictionsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getPredictions.mockResolvedValue({
      matchId: 'demo',
      currentCycle: 1,
      currentInnings: 1,
      currentOver: 1,
      openPredictionOver: 2,
      predictions: [],
    });
  });

  it('submits a bucket prediction for the open over and shows confirmation', async () => {
    api.submitPrediction.mockResolvedValue({
      prediction: { id: 'p1', over: 2, bucket: '11+' },
    });

    const refreshLeaderboard = vi.fn();
    render(
      <MemoryRouter>
        <PredictionsPage
          match={{
            matchId: 'demo',
            currentCycle: 1,
            currentInnings: 1,
            scoreboard: { currentOver: 1, openPredictionOver: 2 },
          }}
          refreshLeaderboard={refreshLeaderboard}
        />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Predict Over 2')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('11+ runs'));
    fireEvent.click(screen.getByRole('button', { name: /Lock Prediction/i }));

    await waitFor(() => {
      expect(api.submitPrediction).toHaveBeenCalledWith('demo', {
        over: 2,
        bucket: '11+',
        innings: 1,
      });
      expect(screen.getByText(/Prediction locked in: Over 2/i)).toBeInTheDocument();
      expect(refreshLeaderboard).toHaveBeenCalled();
    });
  });

  it('displays server lock error cleanly when prediction is rejected', async () => {
    api.submitPrediction.mockRejectedValue(
      new Error('Predictions for over 2 are locked because the over has already started.')
    );

    render(
      <MemoryRouter>
        <PredictionsPage
          match={{
            matchId: 'demo',
            currentCycle: 1,
            currentInnings: 1,
            scoreboard: { currentOver: 1, openPredictionOver: 2 },
          }}
        />
      </MemoryRouter>
    );

    await waitFor(() => screen.getByText('Predict Over 2'));
    fireEvent.click(screen.getByRole('button', { name: /Lock Prediction/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/locked/i);
    });
  });
});
