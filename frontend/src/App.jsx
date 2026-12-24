import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { useMatchStream } from './hooks/useMatchStream.js';
import { Layout } from './components/Layout.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { SignupPage } from './pages/SignupPage.jsx';
import { LiveMatchPage } from './pages/LiveMatchPage.jsx';
import { CommentaryPage } from './pages/CommentaryPage.jsx';
import { PredictionsPage } from './pages/PredictionsPage.jsx';
import { LeaderboardPage } from './pages/LeaderboardPage.jsx';
import { FanChatPage } from './pages/FanChatPage.jsx';
import { AskAIPage } from './pages/AskAIPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { MatchesPage } from './pages/MatchesPage.jsx';

function MatchCentreRoutes() {
  const stream = useMatchStream('demo');

  return (
    <Layout
      match={stream.match}
      connectionState={stream.connectionState}
      statusBanner={stream.statusBanner}
      offlineCached={stream.offlineCached}
      wicketAlertsEnabled={stream.wicketAlertsEnabled}
      toggleWicketAlerts={stream.toggleWicketAlerts}
    >
      <Routes>
        <Route
          path="/"
          element={
            <LiveMatchPage
              match={stream.match}
              balls={stream.balls}
              chatMessages={stream.chatMessages}
              leaderboard={stream.leaderboard}
              loading={stream.loading}
              error={stream.error}
              connectionState={stream.connectionState}
              lastBallEvent={stream.lastBallEvent}
              refreshMatch={stream.refreshMatch}
              refreshLeaderboard={stream.refreshLeaderboard}
            />
          }
        />
        <Route path="/matches" element={<MatchesPage />} />
        <Route
          path="/commentary"
          element={<CommentaryPage balls={stream.balls} loading={stream.loading} />}
        />
        <Route
          path="/predictions"
          element={
            <PredictionsPage
              match={stream.match}
              refreshLeaderboard={stream.refreshLeaderboard}
            />
          }
        />
        <Route
          path="/leaderboard"
          element={
            <LeaderboardPage
              leaderboard={stream.leaderboard}
              loading={stream.loading}
              refreshLeaderboard={stream.refreshLeaderboard}
            />
          }
        />
        <Route
          path="/chat"
          element={<FanChatPage match={stream.match} chatMessages={stream.chatMessages} />}
        />
        <Route path="/ask" element={<AskAIPage match={stream.match} />} />
        <Route
          path="/admin"
          element={
            <AdminPage
              match={stream.match}
              balls={stream.balls}
              refreshMatch={stream.refreshMatch}
            />
          }
        />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <MatchCentreRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
