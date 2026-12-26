import React, { useEffect, useState } from 'react';
import {
  AdminFeedbackInsight,
  AuthUser,
  DatasetUploadRecord,
  UserFinancialProfile,
} from './types';
import {
  SYNC_EVENT_NAME,
  getDatasetHistory,
  getFinancialProfile,
  getPublishedFeedback,
  getStoredAuthUser,
  getStoredTheme,
  saveFinancialProfile,
  setStoredAuthUser,
  setStoredTheme,
} from './utils/storage';
import {
  apiDeleteFeedback,
  apiGetAdminOverview,
  apiGetFeedback,
  apiGetMe,
  apiPublishDataset,
  apiSaveProfile,
  getAuthToken,
  setAuthToken,
} from './services/apiClient';
import { LandingPage } from './components/LandingPage';
import { AuthScreen } from './components/AuthScreen';
import { OnboardingWizard } from './components/OnboardingWizard';
import { AppLayout } from './components/AppLayout';
import { AdminPortal } from './components/AdminPortal';
import { UserDashboard } from './components/UserDashboard';

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => getStoredTheme());
  const [user, setUser] = useState<AuthUser | null>(() =>
    getAuthToken() ? getStoredAuthUser() : null
  );
  const [authViewMode, setAuthViewMode] = useState<'landing' | 'signin' | 'signup'>('landing');
  const [financialProfile, setFinancialProfile] = useState<UserFinancialProfile | null>(() =>
    getFinancialProfile()
  );
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [publishedFeedback, setPublishedFeedback] = useState<AdminFeedbackInsight[]>(() =>
    getPublishedFeedback()
  );
  const [datasetHistory, setDatasetHistory] = useState<DatasetUploadRecord[]>(() =>
    getDatasetHistory()
  );
  const [activeTab, setActiveTab] = useState<string>('trades');

  useEffect(() => {
    setStoredTheme(theme);
  }, [theme]);

  // Verify existing JWT token against backend on startup so stale/forged local sessions cannot persist
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setStoredAuthUser(null);
      setUser(null);
      return;
    }

    void apiGetMe()
      .then((res) => {
        setStoredAuthUser(res.user);
        setUser(res.user);
        setActiveTab(res.user.role === 'admin' ? 'admin-pipeline' : 'trades');
        if (res.financialProfile) {
          saveFinancialProfile(res.financialProfile);
          setFinancialProfile(res.financialProfile);
        }
      })
      .catch(() => {
        setAuthToken(null);
        setStoredAuthUser(null);
        setUser(null);
      });
  }, []);

  // Sync live feedback & datasets from backend API
  useEffect(() => {
    if (!user) return;
    if (user.role === 'admin') {
      void apiGetAdminOverview()
        .then((res) => {
          setPublishedFeedback(res.feedback);
          setDatasetHistory(res.datasets);
        })
        .catch(() => {});
    } else {
      void apiGetFeedback()
        .then((res) => setPublishedFeedback(res.feedback))
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    const syncAll = () => {
      setFinancialProfile(getFinancialProfile());
    };
    window.addEventListener(SYNC_EVENT_NAME, syncAll);
    window.addEventListener('storage', syncAll);
    return () => {
      window.removeEventListener(SYNC_EVENT_NAME, syncAll);
      window.removeEventListener('storage', syncAll);
    };
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleAuthenticated = (
    nextUser: AuthUser,
    backendProfile?: UserFinancialProfile | null
  ) => {
    setTheme('light');
    setStoredTheme('light');
    setStoredAuthUser(nextUser);
    setUser(nextUser);

    if (backendProfile) {
      saveFinancialProfile(backendProfile);
      setFinancialProfile(backendProfile);
    } else if (nextUser.isNewSignup) {
      setFinancialProfile(null);
    }

    setActiveTab(nextUser.role === 'admin' ? 'admin-pipeline' : 'trades');

    if (nextUser.role === 'user' && nextUser.isNewSignup) {
      setShowOnboarding(true);
    } else {
      setShowOnboarding(false);
    }
  };

  const handleCompleteOnboarding = async (profile: UserFinancialProfile) => {
    const saved = await apiSaveProfile(profile);
    saveFinancialProfile(saved.profile);
    setFinancialProfile(saved.profile);

    setShowOnboarding(false);
    setActiveTab('trades');
    if (user) {
      const updatedUser: AuthUser = { ...user, isNewSignup: false };
      setStoredAuthUser(updatedUser);
      setUser(updatedUser);
    }
  };

  const handlePublishInsights = async (
    insights: AdminFeedbackInsight[],
    record: DatasetUploadRecord
  ) => {
    try {
      const res = await apiPublishDataset(record, insights);
      setPublishedFeedback(res.feedback);
      setDatasetHistory(res.datasets);
    } catch {
      setPublishedFeedback((prev) => [...insights, ...prev]);
      setDatasetHistory((prev) => [record, ...prev]);
    }
  };

  const handleRemovePublished = async (id: string) => {
    try {
      const res = await apiDeleteFeedback(id);
      setPublishedFeedback(res.feedback);
    } catch {
      setPublishedFeedback((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setStoredAuthUser(null);
    setUser(null);
    setShowOnboarding(false);
    setAuthViewMode('landing');
  };

  if (!user) {
    return (
      <>
        <LandingPage onOpenAuth={(mode) => setAuthViewMode(mode)} />
        {(authViewMode === 'signin' || authViewMode === 'signup') && (
          <AuthScreen
            initialMode={authViewMode}
            onClose={() => setAuthViewMode('landing')}
            onAuthenticated={handleAuthenticated}
          />
        )}
      </>
    );
  }

  // New user onboarding stays as a floating window right over the Landing Page
  if (showOnboarding && user.role === 'user' && user.isNewSignup) {
    return (
      <>
        <LandingPage onOpenAuth={() => {}} />
        <OnboardingWizard
          user={user}
          initialProfile={financialProfile}
          onComplete={handleCompleteOnboarding}
        />
      </>
    );
  }

  return (
    <>
      <AppLayout
        user={user}
        theme={theme}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onToggleTheme={handleToggleTheme}
        onSignOut={handleSignOut}
      >
        {user.role === 'admin' ? (
          <AdminPortal
            user={user}
            publishedFeedback={publishedFeedback}
            datasetHistory={datasetHistory}
            activeSection={activeTab}
            onPublishInsights={handlePublishInsights}
            onRemovePublished={handleRemovePublished}
          />
        ) : (
          <UserDashboard
            user={user}
            financialProfile={financialProfile}
            publishedFeedback={publishedFeedback}
            activeSection={
              activeTab === 'news'
                ? 'news'
                : activeTab === 'insights'
                ? 'insights'
                : activeTab === 'overview'
                ? 'overview'
                : 'trades'
            }
            onEditFinancialProfile={() => setShowOnboarding(true)}
            onNavigateSection={(section) => setActiveTab(section)}
          />
        )}
      </AppLayout>

      {showOnboarding && user.role === 'user' && (
        <OnboardingWizard
          user={user}
          initialProfile={financialProfile}
          onComplete={handleCompleteOnboarding}
          onCancel={() => setShowOnboarding(false)}
        />
      )}
    </>
  );
}

export default App;
