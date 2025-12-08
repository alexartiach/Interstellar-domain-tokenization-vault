'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, TrendingUp, TrendingDown, Activity, DollarSign, AlertTriangle, BarChart3 } from 'lucide-react';

export default function AnalyticsPage() {
  const params = useParams();
  const vaultId = params.id as string;
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | '90d' | '1y'>('30d');

  // Mock analytics data
  const portfolioMetrics = {
    totalValue: 1050000,
    totalReturn: 50000,
    returnPercent: 5.0,
    avgAPY: 8.5,
    volatility: 2.3,
    sharpeRatio: 1.85,
    maxDrawdown: -1.2,
    var95: -15000,
    beta: 0.4,
    riskScore: 35, // 0-100 scale
  };

  const performanceHistory = [
    { date: '2024-01-01', value: 1000000, apy: 8.0 },
    { date: '2024-01-08', value: 1008000, apy: 8.1 },
    { date: '2024-01-15', value: 1016000, apy: 8.3 },
    { date: '2024-01-22', value: 1025000, apy: 8.4 },
    { date: '2024-01-29', value: 1033000, apy: 8.5 },
    { date: '2024-02-05', value: 1041000, apy: 8.5 },
    { date: '2024-02-12', value: 1050000, apy: 8.5 },
  ];

  const strategyAttribution = [
    { strategy: 'Conservative Stablecoin', return: 30000, contribution: 60, risk: 'LOW' },
    { strategy: 'Moderate Mixed', return: 20000, contribution: 40, risk: 'MEDIUM' },
  ];

  const riskBreakdown = {
    protocolRisk: 20,
    marketRisk: 30,
    liquidityRisk: 10,
    smartContractRisk: 15,
    counterpartyRisk: 25,
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="container mx-auto px-4 py-4">
          <Link
            href={`/vaults/${vaultId}`}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-900"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Vault
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Advanced Analytics</h1>
            <p className="text-gray-600">Portfolio performance, risk metrics, and attribution analysis</p>
          </div>
          <div className="flex gap-2">
            {(['7d', '30d', '90d', '1y'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-4 py-2 rounded-lg ${
                  timeframe === tf
                    ? 'bg-blue-600 text-white'
                    : 'bg-white border hover:bg-gray-50'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="grid md:grid-cols-4 gap-6 mb-8">
          <MetricCard
            label="Total Return"
            value={`$${portfolioMetrics.totalReturn.toLocaleString()}`}
            change={portfolioMetrics.returnPercent}
            icon={<TrendingUp className="w-5 h-5 text-green-600" />}
            positive
          />
          <MetricCard
            label="Average APY"
            value={`${portfolioMetrics.avgAPY}%`}
            icon={<DollarSign className="w-5 h-5 text-blue-600" />}
          />
          <MetricCard
            label="Sharpe Ratio"
            value={portfolioMetrics.sharpeRatio.toFixed(2)}
            subtitle="Risk-adjusted return"
            icon={<BarChart3 className="w-5 h-5 text-purple-600" />}
          />
          <MetricCard
            label="Risk Score"
            value={`${portfolioMetrics.riskScore}/100`}
            subtitle="Lower is better"
            icon={<Activity className="w-5 h-5 text-orange-600" />}
          />
        </div>

        {/* Performance Chart */}
        <div className="bg-white rounded-lg border p-6 mb-8">
          <h2 className="text-xl font-semibold mb-6">Portfolio Value Over Time</h2>
          <div className="h-80">
            <PerformanceChart data={performanceHistory} />
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-8 mb-8">
          {/* Risk Metrics */}
          <div className="bg-white rounded-lg border p-6">
            <h2 className="text-xl font-semibold mb-6 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
              Risk Metrics
            </h2>
            <div className="space-y-4">
              <RiskMetric label="Volatility (30d)" value={`${portfolioMetrics.volatility}%`} />
              <RiskMetric label="Max Drawdown" value={`${portfolioMetrics.maxDrawdown}%`} negative />
              <RiskMetric label="Value at Risk (95%)" value={`$${Math.abs(portfolioMetrics.var95).toLocaleString()}`} negative />
              <RiskMetric label="Beta" value={portfolioMetrics.beta.toFixed(2)} subtitle="vs. ETH market" />
            </div>
          </div>

          {/* Risk Breakdown */}
          <div className="bg-white rounded-lg border p-6">
            <h2 className="text-xl font-semibold mb-6">Risk Breakdown</h2>
            <div className="space-y-3">
              {Object.entries(riskBreakdown).map(([key, value]) => (
                <div key={key}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-700">{formatRiskLabel(key)}</span>
                    <span className="font-medium">{value}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-gradient-to-r from-orange-400 to-red-500 h-2 rounded-full"
                      style={{ width: `${value}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Strategy Attribution */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-xl font-semibold mb-6">Performance Attribution</h2>
          <div className="space-y-4">
            {strategyAttribution.map((strategy, idx) => (
              <div key={idx} className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-semibold">{strategy.strategy}</h3>
                    <div className="text-xs text-gray-600 mt-1">
                      Risk Level: <span className={`font-medium ${
                        strategy.risk === 'LOW' ? 'text-green-600' :
                        strategy.risk === 'MEDIUM' ? 'text-yellow-600' :
                        'text-red-600'
                      }`}>{strategy.risk}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-bold text-green-600">
                      +${strategy.return.toLocaleString()}
                    </div>
                    <div className="text-xs text-gray-600">
                      {strategy.contribution}% of total return
                    </div>
                  </div>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-green-500 h-2 rounded-full"
                    style={{ width: `${strategy.contribution}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* APY History Chart */}
        <div className="bg-white rounded-lg border p-6 mt-8">
          <h2 className="text-xl font-semibold mb-6">APY History</h2>
          <div className="h-64">
            <APYChart data={performanceHistory} />
          </div>
        </div>
      </main>
    </div>
  );
}

function MetricCard({
  label,
  value,
  change,
  subtitle,
  icon,
  positive,
}: {
  label: string;
  value: string;
  change?: number;
  subtitle?: string;
  icon: React.ReactNode;
  positive?: boolean;
}) {
  return (
    <div className="bg-white rounded-lg border p-6">
      <div className="flex items-start justify-between mb-3">
        <div className="text-sm text-gray-600">{label}</div>
        {icon}
      </div>
      <div className="text-2xl font-bold mb-1">{value}</div>
      {change !== undefined && (
        <div className={`text-sm flex items-center gap-1 ${
          positive ? 'text-green-600' : change > 0 ? 'text-green-600' : 'text-red-600'
        }`}>
          {change > 0 ? (
            <TrendingUp className="w-4 h-4" />
          ) : (
            <TrendingDown className="w-4 h-4" />
          )}
          {Math.abs(change).toFixed(2)}%
        </div>
      )}
      {subtitle && <div className="text-xs text-gray-500 mt-1">{subtitle}</div>}
    </div>
  );
}

function RiskMetric({
  label,
  value,
  subtitle,
  negative,
}: {
  label: string;
  value: string;
  subtitle?: string;
  negative?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-2 border-b last:border-0">
      <div>
        <div className="text-sm font-medium text-gray-700">{label}</div>
        {subtitle && <div className="text-xs text-gray-500 mt-0.5">{subtitle}</div>}
      </div>
      <div className={`text-lg font-bold ${negative ? 'text-red-600' : 'text-gray-900'}`}>
        {value}
      </div>
    </div>
  );
}

function PerformanceChart({ data }: { data: any[] }) {
  const maxValue = Math.max(...data.map(d => d.value));
  const minValue = Math.min(...data.map(d => d.value));
  const range = maxValue - minValue;

  return (
    <div className="h-full flex items-end justify-between gap-2 px-4">
      {data.map((point, idx) => {
        const height = ((point.value - minValue) / range) * 100;
        return (
          <div key={idx} className="flex-1 flex flex-col items-center gap-2">
            <div className="text-xs font-medium text-green-600">
              ${(point.value / 1000).toFixed(0)}k
            </div>
            <div
              className="w-full bg-gradient-to-t from-blue-500 to-blue-300 rounded-t hover:opacity-80 transition-opacity"
              style={{ height: `${height}%`, minHeight: '20px' }}
            />
            <div className="text-xs text-gray-500">{point.date.slice(5)}</div>
          </div>
        );
      })}
    </div>
  );
}

function APYChart({ data }: { data: any[] }) {
  const maxAPY = Math.max(...data.map(d => d.apy));
  const minAPY = Math.min(...data.map(d => d.apy));
  const range = maxAPY - minAPY;

  return (
    <div className="h-full flex items-end justify-between gap-2 px-4">
      {data.map((point, idx) => {
        const height = range > 0 ? ((point.apy - minAPY) / range) * 100 : 50;
        return (
          <div key={idx} className="flex-1 flex flex-col items-center gap-2">
            <div className="text-xs font-medium text-purple-600">
              {point.apy.toFixed(1)}%
            </div>
            <div
              className="w-full bg-gradient-to-t from-purple-500 to-purple-300 rounded-t hover:opacity-80 transition-opacity"
              style={{ height: `${height}%`, minHeight: '20px' }}
            />
            <div className="text-xs text-gray-500">{point.date.slice(5)}</div>
          </div>
        );
      })}
    </div>
  );
}

function formatRiskLabel(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, str => str.toUpperCase())
    .replace('Risk', '');
}
