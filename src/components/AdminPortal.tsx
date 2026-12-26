import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Loader2,
  Save,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
} from 'lucide-react';
import {
  AdminFeedbackInsight,
  ApiKeysStatus,
  AuthUser,
  DatasetUploadRecord,
  FeedbackPriority,
} from '../types';
import { analyzeUploadedFile } from '../services/datasetAnalyzer';
import { apiGetApiKeysStatus, apiUpdateApiKeys } from '../services/apiClient';
import { useRegion } from '../context/RegionContext';
import { getFeedbackForRegion } from '../utils/storage';

interface AdminPortalProps {
  user: AuthUser;
  publishedFeedback: AdminFeedbackInsight[];
  datasetHistory: DatasetUploadRecord[];
  activeSection?: string;
  onPublishInsights: (insights: AdminFeedbackInsight[], record: DatasetUploadRecord) => void;
  onRemovePublished: (id: string) => void;
  onSwitchToUserPreview?: () => void;
}

type PipelineStep = 0 | 1 | 2 | 3 | 4;

const PRIORITY_STYLES: Record<FeedbackPriority, string> = {
  'Action Needed': 'bg-[#EF4444]/15 text-[#EF4444] border-[#EF4444]/30',
  Optimization: 'bg-[#3B82F6]/15 text-[#3B82F6] border-[#3B82F6]/30',
  'On Track': 'bg-[#10B981]/15 text-[#10B981] border-[#10B981]/30',
};

export const AdminPortal: React.FC<AdminPortalProps> = ({
  user,
  publishedFeedback,
  datasetHistory,
  activeSection,
  onPublishInsights,
  onRemovePublished,
  onSwitchToUserPreview,
}) => {
  const { region, config, formatNumber } = useRegion();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const apiKeysSectionRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pipelineStep, setPipelineStep] = useState<PipelineStep>(0);
  const [activeFileName, setActiveFileName] = useState<string>('');
  const [pendingRecord, setPendingRecord] = useState<DatasetUploadRecord | null>(null);
  const [stagedInsights, setStagedInsights] = useState<AdminFeedbackInsight[]>([]);
  const [publishBanner, setPublishBanner] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // API Keys State
  const [apiStatus, setApiStatus] = useState<ApiKeysStatus | null>(null);
  const [newsdataInput, setNewsdataInput] = useState('');
  const [geminiInput, setGeminiInput] = useState('');
  const [openaiInput, setOpenaiInput] = useState('');
  const [marketInput, setMarketInput] = useState('');
  const [marketProvider, setMarketProvider] = useState('alphavantage');
  const [savingKeys, setSavingKeys] = useState(false);
  const [keysSavedMsg, setKeysSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    void apiGetApiKeysStatus()
      .then((s) => {
        setApiStatus(s);
        if (s.MARKET_DATA_API_KEY?.provider) {
          setMarketProvider(s.MARKET_DATA_API_KEY.provider);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (activeSection === 'admin-keys' && apiKeysSectionRef.current) {
      apiKeysSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [activeSection]);

  const handleSaveApiKeys = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKeys(true);
    setKeysSavedMsg(null);
    try {
      const payload: Record<string, string> = {
        MARKET_DATA_PROVIDER: marketProvider,
      };
      if (newsdataInput.trim()) payload.NEWSDATA_API_KEY = newsdataInput.trim();
      if (geminiInput.trim()) payload.GEMINI_API_KEY = geminiInput.trim();
      if (openaiInput.trim()) payload.OPENAI_API_KEY = openaiInput.trim();
      if (marketInput.trim()) payload.MARKET_DATA_API_KEY = marketInput.trim();

      const updated = await apiUpdateApiKeys(payload);
      setApiStatus(updated);
      setNewsdataInput('');
      setGeminiInput('');
      setOpenaiInput('');
      setMarketInput('');
      setKeysSavedMsg('API keys saved securely in SQLite backend & activated immediately.');
    } catch (err) {
      setKeysSavedMsg(err instanceof Error ? err.message : 'Failed to save API keys.');
    } finally {
      setSavingKeys(false);
    }
  };

  const regionalPublished = getFeedbackForRegion(publishedFeedback, region);
  const actionAlertCount = regionalPublished.filter(
    (item) => item.priority === 'Action Needed'
  ).length;

  const runPipelineForFile = async (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!['csv', 'xlsx', 'pdf', 'json'].includes(ext)) {
      setUploadError('Unsupported file format. Please upload .csv, .xlsx, .pdf, or .json.');
      return;
    }

    setUploadError(null);
    setPublishBanner(null);
    setActiveFileName(file.name);
    setStagedInsights([]);
    setPendingRecord(null);

    // Step 1: Parsing File
    setPipelineStep(1);
    const analysisPromise = analyzeUploadedFile(file, user.name, region);
    await new Promise((r) => setTimeout(r, 750));

    // Step 2: Detecting Portfolio Anomalies
    setPipelineStep(2);
    await new Promise((r) => setTimeout(r, 850));

    // Step 3: Generating User Feedback
    setPipelineStep(3);
    const result = await analysisPromise;
    await new Promise((r) => setTimeout(r, 750));

    setPendingRecord(result.record);
    setStagedInsights(result.insights);
    setPipelineStep(4);
  };

  const handleSampleTrigger = (sampleName: string, sampleContent: string, mime: string) => {
    const blob = new Blob([sampleContent], { type: mime });
    const syntheticFile = new File([blob], sampleName, { type: mime });
    void runPipelineForFile(syntheticFile);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void runPipelineForFile(file);
    }
  };

  const handleCyclePriority = (id: string) => {
    const order: FeedbackPriority[] = ['Action Needed', 'Optimization', 'On Track'];
    setStagedInsights((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const nextIdx = (order.indexOf(item.priority) + 1) % order.length;
        return { ...item, priority: order[nextIdx] };
      })
    );
  };

  const handlePublish = () => {
    if (!pendingRecord || stagedInsights.length === 0) return;
    const finalizedRecord: DatasetUploadRecord = {
      ...pendingRecord,
      status: 'Published',
    };
    onPublishInsights(stagedInsights, finalizedRecord);
    setPublishBanner(
      `Published ${stagedInsights.length} AI insights from "${pendingRecord.fileName}" directly to all User Dashboards.`
    );
    setPipelineStep(0);
    setStagedInsights([]);
    setPendingRecord(null);
  };

  const pipelineStepsMeta = [
    { stepNum: 1, label: '1. Parsing File', detail: 'Schema & row normalization' },
    { stepNum: 2, label: '2. Detecting Portfolio Anomalies', detail: 'Drift, fee drag & tail risk' },
    {
      stepNum: 3,
      label: '3. Generating User Feedback',
      detail: `${region === 'india' ? 'SEBI' : 'FINRA'}-safe advisory synthesis`,
    },
  ];

  const sampleCsvName =
    region === 'india' ? 'NSE_Client_Risk_Matrix_Q4.csv' : 'Client_Risk_Volatility_Q4.csv';
  const sampleJsonName =
    region === 'india' ? 'SEBI_NIFTY_Drift_Report.json' : 'Macro_Drift_Report.json';

  return (
    <div className="space-y-6">
      {/* Top Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#10B981]/10 border border-[#10B981]/30 text-[#10B981] text-xs font-semibold mb-2">
            <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
            <span>
              {config.flag} {config.shortLabel} Admin AI Command Center
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            Portfolio Telemetry & AI Feedback Pipeline
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Ingest institutional market sheets or risk profiles, inspect AI anomaly findings under{' '}
            {config.regulatorBadge}, and publish live alerts to client dashboards.
          </p>
        </div>

        {onSwitchToUserPreview && (
          <button
            type="button"
            onClick={onSwitchToUserPreview}
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] hover:border-[#3B82F6] text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 transition-colors shadow-sm"
          >
            <Sparkles className="w-4 h-4 text-[#3B82F6]" />
            <span>Preview User Dashboard Feed</span>
          </button>
        )}
      </div>

      {/* Publish Confirmation Banner */}
      <AnimatePresence>
        {publishBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="p-4 rounded-xl bg-[#10B981]/10 border border-[#10B981]/35 text-emerald-800 dark:text-emerald-300 flex items-center justify-between gap-3 text-xs sm:text-sm font-medium"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
              <span>{publishBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setPublishBanner(null)}
              className="text-xs underline opacity-80 hover:opacity-100 shrink-0"
            >
              Dismiss
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4 Admin Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Total Active Clients
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#3B82F6]/10 flex items-center justify-center">
              <Users className="w-4 h-4 text-[#3B82F6]" />
            </div>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatNumber(14820)}
            </span>
            <span className="text-xs font-semibold text-[#10B981] tabular-nums">+6.4% MoM</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {region === 'india'
              ? '₹3,710 Cr AUM monitored on NSE/BSE'
              : '$3.71B AUM monitored in real time'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Datasets Analyzed
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#10B981]/10 flex items-center justify-center">
              <Database className="w-4 h-4 text-[#10B981]" />
            </div>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {datasetHistory.length}
            </span>
            <span className="text-xs font-semibold text-[#3B82F6] tabular-nums">
              {formatNumber(datasetHistory.reduce((acc, d) => acc + d.recordsProcessed, 0))} rows
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            CSV, XLSX, PDF & JSON ingestion active
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Pending Compliance Alerts
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#EF4444]/10 flex items-center justify-center">
              <ShieldAlert className="w-4 h-4 text-[#EF4444]" />
            </div>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
              {actionAlertCount}
            </span>
            <span className="text-xs font-semibold text-[#EF4444]">
              {actionAlertCount > 0 ? 'Action Needed' : 'All Clear'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {region === 'india'
              ? 'SEBI IA suitability & LTCG drift monitors'
              : 'FINRA 2111 & wash-sale drift monitors'}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              System Health
            </span>
            <div className="w-8 h-8 rounded-lg bg-[#10B981]/10 flex items-center justify-center">
              <Activity className="w-4 h-4 text-[#10B981]" />
            </div>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-2xl font-bold tabular-nums text-[#10B981]">99.98%</span>
            <span className="text-xs font-medium text-slate-400 tabular-nums">18ms latency</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            AI inference cluster & storage sync OK
          </p>
        </div>
      </div>

      {/* Main Two-Column Ingestion & AI Insight Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: AI Data Ingestion Zone + Live Pipeline Stepper */}
        <div className="xl:col-span-5 min-w-0 space-y-5">
          <div className="p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                AI Data Ingestion Zone
              </h2>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-[#0B1120] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-[#1F2937]">
                .CSV .XLSX .PDF .JSON
              </span>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-2xl border-2 border-dashed p-7 text-center transition-all ${
                isDragging
                  ? 'border-[#3B82F6] bg-[#3B82F6]/10'
                  : 'border-slate-300 dark:border-[#1F2937] hover:border-[#3B82F6]/70 bg-slate-50/70 dark:bg-[#0B1120]/70'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.pdf,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void runPipelineForFile(file);
                  e.target.value = '';
                }}
              />
              <div className="w-12 h-12 rounded-2xl bg-[#3B82F6]/15 border border-[#3B82F6]/30 flex items-center justify-center mx-auto mb-3">
                <UploadCloud className="w-6 h-6 text-[#3B82F6]" />
              </div>
              <p className="text-sm font-semibold text-slate-800 dark:text-white">
                Drop institutional dataset here or click to browse
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Market performance sheets, client risk profiles, or quarterly compliance PDFs
              </p>
            </div>

            {uploadError && (
              <div className="mt-3 p-3 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 text-xs text-[#EF4444] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            {/* Quick Sample Triggers */}
            <div className="mt-4 pt-4 border-t border-slate-200 dark:border-[#1F2937]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                Or Run Live {config.shortLabel} Telemetry
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleSampleTrigger(
                      sampleCsvName,
                      'client_id,portfolio_beta,volatility,drawdown_pct\nC101,1.28,16.4,8.2\nC102,1.15,14.1,6.5',
                      'text/csv'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#0B1120] hover:border-[#3B82F6] border border-slate-200 dark:border-[#1F2937] flex items-center gap-1.5 transition-colors"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-[#10B981]" />
                  <span>{sampleCsvName}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleSampleTrigger(
                      sampleJsonName,
                      JSON.stringify([
                        { sleeve: region === 'india' ? 'NIFTY50' : 'SPY', driftPct: 4.1 },
                        { sleeve: region === 'india' ? 'SGB' : 'BND', driftPct: -3.2 },
                      ]),
                      'application/json'
                    )
                  }
                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-[#0B1120] hover:border-[#3B82F6] border border-slate-200 dark:border-[#1F2937] flex items-center gap-1.5 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-[#3B82F6]" />
                  <span>{sampleJsonName}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Live Processing Pipeline Stepper */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Live AI Processing Pipeline
              </h3>
              {activeFileName && (
                <span className="text-[11px] font-mono text-[#3B82F6] truncate max-w-[180px]">
                  {activeFileName}
                </span>
              )}
            </div>

            <div className="space-y-3">
              {pipelineStepsMeta.map((meta) => {
                const isCompleted = pipelineStep > meta.stepNum || pipelineStep === 4;
                const isRunning = pipelineStep === meta.stepNum;
                return (
                  <div
                    key={meta.stepNum}
                    className={`p-3.5 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                      isRunning
                        ? 'bg-[#3B82F6]/10 border-[#3B82F6]/50'
                        : isCompleted
                        ? 'bg-[#10B981]/10 border-[#10B981]/30'
                        : 'bg-slate-50 dark:bg-[#0B1120] border-slate-200 dark:border-[#1F2937] opacity-70'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                          isCompleted
                            ? 'bg-[#10B981] text-white'
                            : isRunning
                            ? 'bg-[#3B82F6] text-white'
                            : 'bg-slate-200 dark:bg-[#1F2937] text-slate-500'
                        }`}
                      >
                        {isCompleted ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : isRunning ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <span className="text-xs font-bold tabular-nums">{meta.stepNum}</span>
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-900 dark:text-white">
                          {meta.label}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {meta.detail}
                        </p>
                      </div>
                    </div>

                    <span className="text-[11px] font-mono">
                      {isCompleted ? (
                        <span className="text-[#10B981]">DONE</span>
                      ) : isRunning ? (
                        <span className="text-[#3B82F6]">RUNNING</span>
                      ) : (
                        <span className="text-slate-400">IDLE</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: AI Insight Preview & Publish Panel */}
        <div className="xl:col-span-7 min-w-0 space-y-5">
          <div className="p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#3B82F6]" />
                  <span>AI Insight Preview & Publish Panel</span>
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Review extracted anomalies & recommendations before syncing to user feeds.
                </p>
              </div>

              <button
                type="button"
                disabled={stagedInsights.length === 0 || pipelineStep !== 4}
                onClick={handlePublish}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all shrink-0 ${
                  stagedInsights.length > 0 && pipelineStep === 4
                    ? 'bg-[#FACC15] hover:bg-[#FDE047] text-[#0F172A] shadow-md'
                    : 'bg-slate-200 dark:bg-[#1F2937] text-slate-400 cursor-not-allowed'
                }`}
              >
                <Send className="w-3.5 h-3.5" />
                <span>Publish Feedback to Users</span>
              </button>
            </div>

            {pipelineStep >= 1 && pipelineStep < 4 ? (
              <div className="py-12 text-center">
                <Loader2 className="w-8 h-8 text-[#3B82F6] animate-spin mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-800 dark:text-white">
                  Analyzing {activeFileName}...
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Running institutional anomaly detection under {config.regulatorBadge}
                </p>
              </div>
            ) : stagedInsights.length > 0 ? (
              <div className="space-y-3.5">
                {pendingRecord && (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Parsed {formatNumber(pendingRecord.recordsProcessed)} records from{' '}
                      <span className="text-[#3B82F6]">{pendingRecord.fileName}</span>
                    </span>
                    <span className="text-slate-400">Click any priority badge to adjust</span>
                  </div>
                )}

                {stagedInsights.map((insight) => (
                  <div
                    key={insight.id}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCyclePriority(insight.id)}
                          title="Click to cycle priority"
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            PRIORITY_STYLES[insight.priority]
                          }`}
                        >
                          {insight.priority}
                        </button>
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {insight.category}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[#10B981] tabular-nums">
                        {insight.impactEstimate}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {insight.title}
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {insight.summary}
                    </p>
                    <div className="pt-2 border-t border-slate-200/80 dark:border-[#1F2937] text-xs text-[#3B82F6] font-medium">
                      Recommendation: {insight.recommendation}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-10 px-4 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-dashed border-slate-200 dark:border-[#1F2937] text-center">
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  No Staged Analysis Pending
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                  Upload a dataset or click one of the sample telemetry files on the left to extract
                  new AI portfolio feedback and push it live to Users.
                </p>
              </div>
            )}
          </div>

          {/* Currently Published Insights Synced to Users */}
          <div className="p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Live Published Feed on User Dashboards ({regionalPublished.length})
              </h3>
              <span className="text-[11px] text-[#10B981] font-semibold">
                Synced via SQLite Backend
              </span>
            </div>
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {regionalPublished.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                          PRIORITY_STYLES[item.priority]
                        }`}
                      >
                        {item.priority}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 truncate">
                        {item.datasetName}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemovePublished(item.id)}
                    aria-label="Remove published insight"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#EF4444] hover:bg-[#EF4444]/10 transition-colors shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* API Keys & Live Provider Integrations */}
      <div
        ref={apiKeysSectionRef}
        className="p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#3B82F6]" />
              <span>External API Keys & Live Provider Integration</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Connect your own Gemini / OpenAI, NewsAPI, and Market Data API keys. Stored on the
              Express/SQLite backend (leave any field blank to keep existing key).
            </p>
          </div>

          {apiStatus && (
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <span className="px-2 py-0.5 rounded-full bg-[#3B82F6]/10 text-[#3B82F6] border border-[#3B82F6]/25 font-semibold">
                AI: {apiStatus.activeProviders.ai}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#10B981]/10 text-[#10B981] border border-[#10B981]/25 font-semibold">
                News: {apiStatus.activeProviders.news}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 border border-amber-500/25 font-semibold">
                Quotes: {apiStatus.activeProviders.marketData}
              </span>
            </div>
          )}
        </div>

        <form onSubmit={handleSaveApiKeys} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Google Gemini API Key
              </label>
              <span className="text-[10px] font-mono text-[#10B981]">
                {apiStatus?.GEMINI_API_KEY.configured
                  ? `Active (${apiStatus.GEMINI_API_KEY.masked})`
                  : 'Not set'}
              </span>
            </div>
            <input
              type="password"
              value={geminiInput}
              onChange={(e) => setGeminiInput(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                OpenAI API Key (Optional Alternative)
              </label>
              <span className="text-[10px] font-mono text-[#10B981]">
                {apiStatus?.OPENAI_API_KEY.configured
                  ? `Active (${apiStatus.OPENAI_API_KEY.masked})`
                  : 'Not set'}
              </span>
            </div>
            <input
              type="password"
              value={openaiInput}
              onChange={(e) => setOpenaiInput(e.target.value)}
              placeholder="sk-..."
              className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                NewsData.io API Key (Day-to-Day Finance News)
              </label>
              <span className="text-[10px] font-mono text-[#10B981]">
                {apiStatus?.NEWSDATA_API_KEY?.configured
                  ? `Active (${apiStatus.NEWSDATA_API_KEY.masked})`
                  : 'Not set'}
              </span>
            </div>
            <input
              type="password"
              value={newsdataInput}
              onChange={(e) => setNewsdataInput(e.target.value)}
              placeholder="pub_..."
              className="w-full px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] focus:outline-none focus:border-[#3B82F6]"
            />
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-[#1F2937]">
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Market Data API Key (Live Quotes)
              </label>
              <span className="text-[10px] font-mono text-[#10B981]">
                {apiStatus?.MARKET_DATA_API_KEY.configured
                  ? `Active (${apiStatus.MARKET_DATA_API_KEY.masked})`
                  : 'Not set'}
              </span>
            </div>
            <div className="flex gap-2">
              <select
                value={marketProvider}
                onChange={(e) => setMarketProvider(e.target.value)}
                className="px-2.5 py-2 rounded-lg text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] focus:outline-none focus:border-[#3B82F6]"
              >
                <option value="alphavantage">Alpha Vantage</option>
                <option value="finnhub">Finnhub</option>
              </select>
              <input
                type="password"
                value={marketInput}
                onChange={(e) => setMarketInput(e.target.value)}
                placeholder="market api key..."
                className="flex-1 px-3 py-2 rounded-lg text-xs bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] focus:outline-none focus:border-[#3B82F6]"
              />
            </div>
          </div>

          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
            {keysSavedMsg ? (
              <span className="text-xs font-medium text-[#10B981] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {keysSavedMsg}
              </span>
            ) : (
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Alternatively set these keys in <code className="font-mono">server/.env</code>.
              </span>
            )}
            <button
              type="submit"
              disabled={savingKeys}
              className="px-4 py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#0F172A] text-xs font-bold flex items-center gap-2 shadow-sm transition-colors"
            >
              {savingKeys ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save API Keys to Backend</span>
            </button>
          </div>
        </form>
      </div>

      {/* Dataset Ingestion Ledger */}
      <div className="p-6 rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-[#1F2937] shadow-card">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
          Recent Dataset Ingestion Audit Log
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1F2937] text-slate-500 dark:text-slate-400">
                <th className="pb-2.5 font-semibold">Dataset Name</th>
                <th className="pb-2.5 font-semibold">Type</th>
                <th className="pb-2.5 font-semibold">Size</th>
                <th className="pb-2.5 font-semibold">Rows Processed</th>
                <th className="pb-2.5 font-semibold">Insights</th>
                <th className="pb-2.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1F2937]">
              {datasetHistory.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-[#0B1120]/60">
                  <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                    {row.fileName}
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-500">{row.fileType}</td>
                  <td className="py-3 pr-4 tabular-nums text-slate-500">{row.fileSize}</td>
                  <td className="py-3 pr-4 tabular-nums text-slate-700 dark:text-slate-300">
                    {formatNumber(row.recordsProcessed)}
                  </td>
                  <td className="py-3 pr-4 tabular-nums text-[#3B82F6] font-semibold">
                    {row.insightsGenerated}
                  </td>
                  <td className="py-3">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/30">
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
