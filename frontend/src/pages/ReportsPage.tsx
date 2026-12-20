import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Lock,
  Presentation,
  RefreshCw,
  Video,
} from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  LoadingSpinner,
  PageHeader,
  Select,
  Skeleton,
} from '../components/common';
import { useAuth } from '../context/AuthContext';
import {
  formatDateTime,
  formatDurationSeconds,
  formatStatusLabel,
  getScoreToneVariant,
  getStatusBadgeVariant,
  InterviewReportDetail,
  PresentationReportDetail,
} from '../features/reports';
import {
  fetchInterviewHistory,
  fetchInterviewReport,
  fetchPresentationHistory,
  fetchPresentationReport,
  toNormalizedApiError,
} from '../services/api';
import type {
  InterviewPerformanceReportResponse,
  InterviewResponse,
  PresentationReportResponse,
  PresentationResponse,
} from '../types/api';

type ReportType = 'interview' | 'presentation';
type HistoryTab = 'all' | 'interviews' | 'presentations';
type StatusFilter = 'all' | 'completed' | 'in_progress' | 'draft' | 'abandoned';

interface SelectedSessionRef {
  type: ReportType;
  id: string;
}

type CachedReport =
  | { type: 'interview'; data: InterviewPerformanceReportResponse }
  | { type: 'presentation'; data: PresentationReportResponse };

const HISTORY_PAGE_SIZE = 20;

function isAbortError(error: unknown): boolean {
  const normalized = toNormalizedApiError(error);
  return normalized.code === 'REQUEST_ABORTED';
}

function getCacheKey(type: ReportType, id: string): string {
  return `${type}:${id}`;
}

export function ReportsPage() {
  const { isAuthenticated, status: authStatus, user } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const currentReportsTarget = `${location.pathname}${location.search}${location.hash}`;

  const queryType = searchParams.get('type');
  const queryId = searchParams.get('id');
  const parsedQuerySelection: SelectedSessionRef | null =
    (queryType === 'interview' || queryType === 'presentation') &&
    queryId &&
    queryId.trim().length > 0
      ? { type: queryType, id: queryId.trim() }
      : null;

  const [activeTab, setActiveTab] = useState<HistoryTab>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [interviews, setInterviews] = useState<InterviewResponse[]>([]);
  const [presentations, setPresentations] = useState<PresentationResponse[]>([]);
  const [interviewHasMore, setInterviewHasMore] = useState(false);
  const [presentationHasMore, setPresentationHasMore] = useState(false);
  const [loadingMoreInterviews, setLoadingMoreInterviews] = useState(false);
  const [loadingMorePresentations, setLoadingMorePresentations] = useState(false);

  const [historyLoading, setHistoryLoading] = useState(false);
  const [interviewListError, setInterviewListError] = useState<string | null>(null);
  const [presentationListError, setPresentationListError] = useState<string | null>(null);

  const [selectedSession, setSelectedSession] = useState<SelectedSessionRef | null>(
    parsedQuerySelection,
  );
  const [reportCache, setReportCache] = useState<Record<string, CachedReport>>({});
  const [reportLoadingKey, setReportLoadingKey] = useState<string | null>(null);
  const [reportErrors, setReportErrors] = useState<Record<string, string>>({});

  const historyAbortRef = useRef<AbortController | null>(null);
  const reportAbortRef = useRef<AbortController | null>(null);
  const historySeqRef = useRef(0);
  const reportSeqRef = useRef(0);
  const reportCacheRef = useRef<Record<string, CachedReport>>({});
  reportCacheRef.current = reportCache;

  // Sync URL query selection into selectedSession when search params change externally (e.g. deep links)
  useEffect(() => {
    if (parsedQuerySelection) {
      setSelectedSession((prev) =>
        prev?.type === parsedQuerySelection.type && prev?.id === parsedQuerySelection.id
          ? prev
          : parsedQuerySelection,
      );
      if (parsedQuerySelection.type === 'interview' && activeTab === 'presentations') {
        setActiveTab('interviews');
      } else if (parsedQuerySelection.type === 'presentation' && activeTab === 'interviews') {
        setActiveTab('presentations');
      }
    }
  }, [parsedQuerySelection?.type, parsedQuerySelection?.id]);

  const loadReport = useCallback(
    async (target: SelectedSessionRef, forceRefresh = false) => {
      if (!isAuthenticated) return;

      const cacheKey = getCacheKey(target.type, target.id);
      if (!forceRefresh && reportCacheRef.current[cacheKey]) {
        setReportErrors((prev) => {
          if (!prev[cacheKey]) return prev;
          const next = { ...prev };
          delete next[cacheKey];
          return next;
        });
        return;
      }

      reportAbortRef.current?.abort();
      const controller = new AbortController();
      reportAbortRef.current = controller;
      const reqSeq = ++reportSeqRef.current;

      setReportLoadingKey(cacheKey);
      setReportErrors((prev) => {
        if (!prev[cacheKey]) return prev;
        const next = { ...prev };
        delete next[cacheKey];
        return next;
      });

      try {
        if (target.type === 'interview') {
          const data = await fetchInterviewReport(target.id, { signal: controller.signal });
          if (reqSeq !== reportSeqRef.current) return;
          setReportCache((prev) => ({
            ...prev,
            [cacheKey]: { type: 'interview', data },
          }));
        } else {
          const data = await fetchPresentationReport(target.id, { signal: controller.signal });
          if (reqSeq !== reportSeqRef.current) return;
          setReportCache((prev) => ({
            ...prev,
            [cacheKey]: { type: 'presentation', data },
          }));
        }
      } catch (error) {
        if (isAbortError(error) || reqSeq !== reportSeqRef.current) return;
        const normalized = toNormalizedApiError(error);
        setReportErrors((prev) => ({
          ...prev,
          [cacheKey]: normalized.message,
        }));
      } finally {
        if (reqSeq === reportSeqRef.current) {
          setReportLoadingKey((prev) => (prev === cacheKey ? null : prev));
        }
      }
    },
    [isAuthenticated],
  );

  const loadHistories = useCallback(
    async (clearCache = false) => {
      if (!isAuthenticated) return;

      historyAbortRef.current?.abort();
      const controller = new AbortController();
      historyAbortRef.current = controller;
      const reqSeq = ++historySeqRef.current;

      setHistoryLoading(true);
      setInterviewListError(null);
      setPresentationListError(null);

      if (clearCache) {
        setReportCache({});
        reportCacheRef.current = {};
        setReportErrors({});
      }

      const [interviewRes, presentationRes] = await Promise.allSettled([
        fetchInterviewHistory({ skip: 0, limit: HISTORY_PAGE_SIZE }, { signal: controller.signal }),
        fetchPresentationHistory(
          { skip: 0, limit: HISTORY_PAGE_SIZE },
          { signal: controller.signal },
        ),
      ]);

      if (reqSeq !== historySeqRef.current) return;

      let loadedInterviews: InterviewResponse[] = [];
      let loadedPresentations: PresentationResponse[] = [];

      if (interviewRes.status === 'fulfilled') {
        loadedInterviews = interviewRes.value;
        setInterviews(loadedInterviews);
        setInterviewHasMore(loadedInterviews.length === HISTORY_PAGE_SIZE);
      } else if (!isAbortError(interviewRes.reason)) {
        setInterviewListError(toNormalizedApiError(interviewRes.reason).message);
      }

      if (presentationRes.status === 'fulfilled') {
        loadedPresentations = presentationRes.value;
        setPresentations(loadedPresentations);
        setPresentationHasMore(loadedPresentations.length === HISTORY_PAGE_SIZE);
      } else if (!isAbortError(presentationRes.reason)) {
        setPresentationListError(toNormalizedApiError(presentationRes.reason).message);
      }

      setHistoryLoading(false);

      // Auto-select latest session when nothing is selected yet
      setSelectedSession((current) => {
        if (current) return current;
        const newestInterview = loadedInterviews[0];
        const newestPresentation = loadedPresentations[0];

        if (newestInterview && newestPresentation) {
          const iTime = new Date(newestInterview.created_at).getTime();
          const pTime = new Date(newestPresentation.created_at).getTime();
          return pTime > iTime
            ? { type: 'presentation', id: newestPresentation.id }
            : { type: 'interview', id: newestInterview.id };
        }
        if (newestInterview) return { type: 'interview', id: newestInterview.id };
        if (newestPresentation) return { type: 'presentation', id: newestPresentation.id };
        return null;
      });
    },
    [isAuthenticated],
  );

  // Trigger initial fetch strictly after AuthContext finishes hydrating
  useEffect(() => {
    if (authStatus === 'authenticated' && isAuthenticated) {
      void loadHistories(false);
    } else if (authStatus === 'unauthenticated') {
      historyAbortRef.current?.abort();
      reportAbortRef.current?.abort();
      setInterviews([]);
      setPresentations([]);
      setInterviewHasMore(false);
      setPresentationHasMore(false);
      setInterviewListError(null);
      setPresentationListError(null);
      setReportCache({});
      setReportErrors({});
    }

    return () => {
      historyAbortRef.current?.abort();
      reportAbortRef.current?.abort();
    };
  }, [authStatus, isAuthenticated, loadHistories]);

  // Fetch selected detail report whenever selection changes while authenticated
  useEffect(() => {
    if (authStatus === 'authenticated' && isAuthenticated && selectedSession) {
      void loadReport(selectedSession, false);
    }
  }, [authStatus, isAuthenticated, selectedSession, loadReport]);

  const handleSelectSession = (type: ReportType, id: string) => {
    const next = { type, id };
    setSelectedSession(next);
    setSearchParams({ type, id }, { replace: true });
  };

  const handleRefreshAll = () => {
    void loadHistories(true).then(() => {
      if (selectedSession) {
        void loadReport(selectedSession, true);
      }
    });
  };

  const handleLoadMoreInterviews = async () => {
    if (loadingMoreInterviews || !interviewHasMore) return;
    setLoadingMoreInterviews(true);
    setInterviewListError(null);
    try {
      const nextChunk = await fetchInterviewHistory({
        skip: interviews.length,
        limit: HISTORY_PAGE_SIZE,
      });
      setInterviews((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...nextChunk.filter((item) => !seen.has(item.id))];
      });
      setInterviewHasMore(nextChunk.length === HISTORY_PAGE_SIZE);
    } catch (error) {
      setInterviewListError(toNormalizedApiError(error).message);
    } finally {
      setLoadingMoreInterviews(false);
    }
  };

  const handleLoadMorePresentations = async () => {
    if (loadingMorePresentations || !presentationHasMore) return;
    setLoadingMorePresentations(true);
    setPresentationListError(null);
    try {
      const nextChunk = await fetchPresentationHistory({
        skip: presentations.length,
        limit: HISTORY_PAGE_SIZE,
      });
      setPresentations((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...nextChunk.filter((item) => !seen.has(item.id))];
      });
      setPresentationHasMore(nextChunk.length === HISTORY_PAGE_SIZE);
    } catch (error) {
      setPresentationListError(toNormalizedApiError(error).message);
    } finally {
      setLoadingMorePresentations(false);
    }
  };

  // Filtered combined / domain lists
  const combinedHistory = useMemo(() => {
    type HistoryEntry =
      | { type: 'interview'; createdAt: number; item: InterviewResponse }
      | { type: 'presentation'; createdAt: number; item: PresentationResponse };

    const entries: HistoryEntry[] = [];
    if (activeTab === 'all' || activeTab === 'interviews') {
      for (const item of interviews) {
        if (statusFilter === 'all' || item.status === statusFilter) {
          entries.push({
            type: 'interview',
            createdAt: new Date(item.created_at).getTime() || 0,
            item,
          });
        }
      }
    }
    if (activeTab === 'all' || activeTab === 'presentations') {
      for (const item of presentations) {
        if (statusFilter === 'all' || item.status === statusFilter) {
          entries.push({
            type: 'presentation',
            createdAt: new Date(item.created_at).getTime() || 0,
            item,
          });
        }
      }
    }
    return entries.sort((a, b) => b.createdAt - a.createdAt);
  }, [activeTab, statusFilter, interviews, presentations]);

  // Honest aggregate overview derived strictly from fetched lists
  const overviewStats = useMemo(() => {
    const completedInterviews = interviews.filter((i) => i.status === 'completed').length;
    const completedPresentations = presentations.filter((p) => p.status === 'completed');

    const presentationCoverages = completedPresentations
      .filter((p) => p.slide_outline.length > 0)
      .map((p) => (p.covered_slides.length / p.slide_outline.length) * 100);

    const avgSlideCoverage =
      presentationCoverages.length > 0
        ? presentationCoverages.reduce((a, b) => a + b, 0) / presentationCoverages.length
        : null;

    return {
      completedInterviews,
      completedPresentationsCount: completedPresentations.length,
      avgSlideCoverage,
    };
  }, [interviews, presentations]);

  const selectedCacheKey = selectedSession
    ? getCacheKey(selectedSession.type, selectedSession.id)
    : null;
  const activeCachedReport = selectedCacheKey ? reportCache[selectedCacheKey] : undefined;
  const activeReportError = selectedCacheKey ? reportErrors[selectedCacheKey] : undefined;
  const isSelectedReportLoading =
    selectedCacheKey !== null && reportLoadingKey === selectedCacheKey;

  // Auth loading state
  if (authStatus === 'loading') {
    return (
      <div className="space-y-6 animate-fade-up">
        <PageHeader
          title="Assessment Reports &amp; Analytics"
          subtitle="Persisted backend evaluation scorecards, adaptive question progression, and CV telemetry summaries"
        />
        <Card>
          <CardContent className="p-8 space-y-4">
            <div className="flex items-center gap-3 text-xs text-ink-secondary">
              <LoadingSpinner size="sm" label="Checking session" />
              <span>Verifying authentication session before loading private reports...</span>
            </div>
            <Skeleton variant="rectangular" className="h-24 w-full" />
            <Skeleton variant="rectangular" className="h-40 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Logged-out authentication gate
  if (!isAuthenticated) {
    return (
      <div className="space-y-6 animate-fade-up">
        <PageHeader
          title="Assessment Reports &amp; Analytics"
          subtitle="Persisted backend evaluation scorecards, adaptive question progression, and CV telemetry summaries"
          badge={
            <Badge variant="neutral" size="sm" hasDot>
              Sign In Required
            </Badge>
          }
          actions={
            <Link to="/">
              <Button variant="outline" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                Back to Dashboard
              </Button>
            </Link>
          }
        />

        <Alert variant="info" title="Private Account Reports">
          Persisted interview scorecards and presentation reports are private to your authenticated InterviewLens AI account. Local Mock Mode practice remains available without signing in and shows immediate volatile summaries upon completion.
        </Alert>

        <EmptyState
          icon={<Lock className="w-6 h-6 text-accent" />}
          title="Sign in to view persisted assessment reports"
          description="Authenticate to inspect your historical interview evaluations, adaptive difficulty progression, slide coverage checklists, and persisted computer-vision telemetry."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Link to="/login" state={{ from: currentReportsTarget }}>
                <Button variant="primary" size="sm">
                  Sign In to Reports
                </Button>
              </Link>
              <Link to="/register" state={{ from: currentReportsTarget }}>
                <Button variant="outline" size="sm">
                  Create Account
                </Button>
              </Link>
              <Link to="/interview">
                <Button variant="ghost" size="sm" leftIcon={<Video className="w-3.5 h-3.5" />}>
                  Mock Interview
                </Button>
              </Link>
              <Link to="/presentation">
                <Button variant="ghost" size="sm" leftIcon={<Presentation className="w-3.5 h-3.5" />}>
                  Mock Presentation
                </Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const totalLoadedCount = interviews.length + presentations.length;

  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader
        title="Assessment Reports &amp; Analytics"
        subtitle={`Persisted evaluation scorecards and session history for ${user?.full_name ?? 'your account'}`}
        badge={
          <Badge variant="success" size="sm" hasDot>
            Live Backend Connected
          </Badge>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleRefreshAll}
              disabled={historyLoading}
              leftIcon={
                <RefreshCw className={`w-3.5 h-3.5 ${historyLoading ? 'animate-spin' : ''}`} />
              }
            >
              {historyLoading ? 'Refreshing…' : 'Refresh'}
            </Button>
            <Link to="/">
              <Button variant="ghost" size="sm" leftIcon={<ArrowLeft className="w-4 h-4" />}>
                Dashboard
              </Button>
            </Link>
          </div>
        }
      />

      {/* Overview Strip Derived Strictly from Fetched Sessions */}
      <section aria-labelledby="reports-overview-heading" className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <h2 id="reports-overview-heading" className="sr-only">
          Session History Overview
        </h2>

        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-ink-secondary font-medium block">
              Loaded Interviews
            </span>
            <span className="text-xl font-bold text-ink tabular-nums mt-1 block">
              {interviews.length}
              {interviewHasMore ? '+' : ''}
            </span>
            <span className="text-[11px] text-ink-secondary">
              {overviewStats.completedInterviews} completed
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-ink-secondary font-medium block">
              Loaded Presentations
            </span>
            <span className="text-xl font-bold text-ink tabular-nums mt-1 block">
              {presentations.length}
              {presentationHasMore ? '+' : ''}
            </span>
            <span className="text-[11px] text-ink-secondary">
              {overviewStats.completedPresentationsCount} completed
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-ink-secondary font-medium block">
              Completed Slide Coverage
            </span>
            <span className="text-xl font-bold text-ink tabular-nums mt-1 block">
              {overviewStats.avgSlideCoverage !== null
                ? `${overviewStats.avgSlideCoverage.toFixed(0)}%`
                : 'Not recorded'}
            </span>
            <span className="text-[11px] text-ink-secondary">
              {overviewStats.avgSlideCoverage !== null
                ? `Mean across ${overviewStats.completedPresentationsCount} completed`
                : 'No completed presentations'}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <span className="text-[11px] uppercase tracking-wider text-ink-secondary font-medium block">
              Active Report Metric
            </span>
            <span className="text-xl font-bold text-ink tabular-nums mt-1 block">
              {activeCachedReport
                ? activeCachedReport.type === 'interview'
                  ? activeCachedReport.data.overall_interview_score !== null
                    ? `${activeCachedReport.data.overall_interview_score.toFixed(1)}%`
                    : 'Not evaluated'
                  : `${Math.round(activeCachedReport.data.slide_coverage_ratio * 100)}%`
                : activeReportError
                ? 'Unavailable'
                : selectedSession || isSelectedReportLoading
                ? 'Loading…'
                : 'None selected'}
            </span>
            <span className="text-[11px] text-ink-secondary truncate block">
              {activeCachedReport
                ? activeCachedReport.type === 'interview'
                  ? 'Selected interview score'
                  : 'Selected slide coverage'
                : activeReportError
                ? 'Report load failed'
                : selectedSession || isSelectedReportLoading
                ? 'Fetching selected report'
                : 'Pick a session to inspect'}
            </span>
          </CardContent>
        </Card>
      </section>

      {/* Partial / List Error Alerts with Retry */}
      {interviewListError && (
        <Alert variant="error" title="Unable to load interview history">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{interviewListError}</span>
            <Button variant="outline" size="sm" onClick={() => void loadHistories(false)}>
              Retry History
            </Button>
          </div>
        </Alert>
      )}
      {presentationListError && (
        <Alert variant="error" title="Unable to load presentation history">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{presentationListError}</span>
            <Button variant="outline" size="sm" onClick={() => void loadHistories(false)}>
              Retry History
            </Button>
          </div>
        </Alert>
      )}

      {/* Main Master-Detail Reports Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left History List (4 cols on lg) */}
        <section aria-labelledby="history-panel-heading" className="lg:col-span-4 space-y-4">
          <Card className="border-line">
            <CardHeader className="pb-3 border-b border-line space-y-3">
              <div className="flex items-center justify-between gap-2">
                <CardTitle id="history-panel-heading" className="text-sm">
                  Session History
                </CardTitle>
                <Badge variant="neutral" size="sm" className="tabular-nums">
                  {combinedHistory.length} shown
                </Badge>
              </div>

              {/* Domain Tabs */}
              <div
                role="tablist"
                aria-label="Filter sessions by type"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-subtle border border-line"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'interviews', label: 'Interviews' },
                    { id: 'presentations', label: 'Presentations' },
                  ] as const
                ).map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-2 py-1.5 rounded-lg text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink ${
                        isActive
                          ? 'bg-canvas text-ink font-semibold shadow-card'
                          : 'text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <Select
                label="Filter by Status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'in_progress', label: 'In Progress' },
                  { value: 'draft', label: 'Draft' },
                  { value: 'abandoned', label: 'Abandoned' },
                ]}
              />
            </CardHeader>

            <CardContent className="p-3 space-y-2.5">
              {historyLoading && totalLoadedCount === 0 ? (
                <div className="space-y-2.5 p-2">
                  <Skeleton variant="rectangular" className="h-20 w-full" />
                  <Skeleton variant="rectangular" className="h-20 w-full" />
                  <Skeleton variant="rectangular" className="h-20 w-full" />
                </div>
              ) : combinedHistory.length === 0 ? (
                <EmptyState
                  icon={<BarChart3 className="w-5 h-5 text-ink-secondary" />}
                  title="No matching sessions"
                  description={
                    totalLoadedCount === 0
                      ? 'Start an interview or presentation with Live Backend Sync enabled to persist reports here.'
                      : 'No loaded sessions match the selected type or status filter.'
                  }
                  action={
                    totalLoadedCount === 0 ? (
                      <div className="flex flex-wrap justify-center gap-2">
                        <Link to="/interview">
                          <Button variant="primary" size="sm">
                            New Interview
                          </Button>
                        </Link>
                        <Link to="/presentation">
                          <Button variant="outline" size="sm">
                            New Presentation
                          </Button>
                        </Link>
                      </div>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setActiveTab('all');
                          setStatusFilter('all');
                        }}
                      >
                        Clear Filters
                      </Button>
                    )
                  }
                />
              ) : (
                <div className="space-y-2 max-h-[680px] overflow-y-auto pr-1">
                  {combinedHistory.map((entry) => {
                    const isSelected =
                      selectedSession?.type === entry.type &&
                      selectedSession?.id === entry.item.id;
                    const cacheKey = getCacheKey(entry.type, entry.item.id);
                    const cached = reportCache[cacheKey];

                    if (entry.type === 'interview') {
                      const item = entry.item;
                      const cachedInterviewScore =
                        cached?.type === 'interview'
                          ? cached.data.overall_interview_score
                          : undefined;

                      return (
                        <button
                          key={cacheKey}
                          type="button"
                          onClick={() => handleSelectSession('interview', item.id)}
                          aria-current={isSelected ? 'true' : undefined}
                          className={`w-full text-left p-3.5 rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink space-y-2 ${
                            isSelected
                              ? 'bg-accent-tint border-accent-border shadow-card'
                              : 'bg-canvas border-line hover:border-line-strong hover:bg-surface-subtle'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div
                              className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                                isSelected ? 'text-accent-dark' : 'text-accent'
                              }`}
                            >
                              <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Interview</span>
                            </div>
                            <Badge variant={getStatusBadgeVariant(item.status)} size="sm">
                              {formatStatusLabel(item.status)}
                            </Badge>
                          </div>

                          <p className="text-xs font-semibold text-ink break-words line-clamp-2">
                            {item.title}
                          </p>

                          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-ink-secondary">
                            <span className="truncate max-w-[160px]">{item.target_role}</span>
                            <span className="tabular-nums">
                              {item.questions_answered_count}/{item.total_questions} answered
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-ink-secondary">
                            <span>{formatDateTime(item.created_at)}</span>
                            {cachedInterviewScore !== undefined && (
                              <Badge
                                variant={getScoreToneVariant(cachedInterviewScore)}
                                size="sm"
                                className="tabular-nums"
                              >
                                {cachedInterviewScore !== null
                                  ? `${cachedInterviewScore.toFixed(1)}%`
                                  : 'Not evaluated'}
                              </Badge>
                            )}
                          </div>
                        </button>
                      );
                    }

                    const item = entry.item;
                    const slidePct =
                      item.slide_outline.length > 0
                        ? Math.round((item.covered_slides.length / item.slide_outline.length) * 100)
                        : null;

                    return (
                      <button
                        key={cacheKey}
                        type="button"
                        onClick={() => handleSelectSession('presentation', item.id)}
                        aria-current={isSelected ? 'true' : undefined}
                        className={`w-full text-left p-3.5 rounded-xl border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink space-y-2 ${
                          isSelected
                            ? 'bg-accent-tint border-accent-border shadow-card'
                            : 'bg-canvas border-line hover:border-line-strong hover:bg-surface-subtle'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                              isSelected ? 'text-accent-dark' : 'text-ink'
                            }`}
                          >
                            <Presentation className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            <span>Presentation</span>
                          </div>
                          <Badge variant={getStatusBadgeVariant(item.status)} size="sm">
                            {formatStatusLabel(item.status)}
                          </Badge>
                        </div>

                        <p className="text-xs font-semibold text-ink break-words line-clamp-2">
                          {item.title}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-ink-secondary">
                          <span className="tabular-nums">
                            {item.covered_slides.length}/{item.slide_outline.length} slides
                            {slidePct !== null ? ` (${slidePct}%)` : ''}
                          </span>
                          <span className="tabular-nums">
                            {formatDurationSeconds(item.actual_duration_seconds, 'Duration not recorded')}
                          </span>
                        </div>

                        <div className="text-[11px] text-ink-secondary">
                          {formatDateTime(item.created_at)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Independent Pagination Controls */}
              {(interviewHasMore || presentationHasMore) && (
                <div className="pt-2 border-t border-line flex flex-col gap-2">
                  {interviewHasMore && (activeTab === 'all' || activeTab === 'interviews') && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      isLoading={loadingMoreInterviews}
                      onClick={() => void handleLoadMoreInterviews()}
                    >
                      Load Older Interviews
                    </Button>
                  )}
                  {presentationHasMore &&
                    (activeTab === 'all' || activeTab === 'presentations') && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        isLoading={loadingMorePresentations}
                        onClick={() => void handleLoadMorePresentations()}
                      >
                        Load Older Presentations
                      </Button>
                    )}
                </div>
              )}
            </CardContent>
          </Card>
        </section>

        {/* Right Detailed Report Panel (8 cols on lg) */}
        <section aria-labelledby="report-detail-heading" className="lg:col-span-8 min-w-0">
          <h2 id="report-detail-heading" className="sr-only">
            Selected Assessment Report Details
          </h2>

          {!selectedSession ? (
            <EmptyState
              icon={<BarChart3 className="w-6 h-6 text-ink-secondary" />}
              title="Select a session to view its full scorecard"
              description="Choose any interview or presentation session from the history list to inspect detailed evaluation metrics, progression, slide coverage, and telemetry."
            />
          ) : isSelectedReportLoading && !activeCachedReport ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm flex items-center gap-2">
                  <LoadingSpinner size="sm" label="Loading assessment report" />
                  <span>Loading report details...</span>
                </CardTitle>
                <CardDescription className="text-xs">
                  Fetching persisted evaluation, coverage, and telemetry aggregates.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton variant="rectangular" className="h-32 w-full" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Skeleton variant="rectangular" className="h-44 w-full" />
                  <Skeleton variant="rectangular" className="h-44 w-full" />
                </div>
                <Skeleton variant="rectangular" className="h-40 w-full" />
              </CardContent>
            </Card>
          ) : activeReportError && !activeCachedReport ? (
            <Alert variant="error" title="Unable to load selected report">
              <div className="space-y-3">
                <p>{activeReportError}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => void loadReport(selectedSession, true)}
                  >
                    Retry Report
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setSelectedSession(null);
                      setSearchParams({}, { replace: true });
                    }}
                  >
                    Clear Selection
                  </Button>
                </div>
              </div>
            </Alert>
          ) : activeCachedReport ? (
            <div className="space-y-4">
              {activeReportError && (
                <Alert variant="warning" title="Showing cached report after refresh failure">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{activeReportError}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void loadReport(selectedSession, true)}
                    >
                      Retry
                    </Button>
                  </div>
                </Alert>
              )}

              {activeCachedReport.type === 'interview' ? (
                <InterviewReportDetail report={activeCachedReport.data} />
              ) : (
                <PresentationReportDetail report={activeCachedReport.data} />
              )}
            </div>
          ) : (
            <Card>
              <CardContent className="p-6 space-y-4">
                <Skeleton variant="rectangular" className="h-28 w-full" />
                <Skeleton variant="rectangular" className="h-44 w-full" />
              </CardContent>
            </Card>
          )}
        </section>
      </div>
    </div>
  );
}
