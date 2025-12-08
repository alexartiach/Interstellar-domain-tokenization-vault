'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Download, FileText, DollarSign, Calendar, TrendingUp } from 'lucide-react';

export default function ReportsPage() {
  const params = useParams();
  const vaultId = params.id as string;
  const [selectedPeriod, setSelectedPeriod] = useState('2024');
  const [reportType, setReportType] = useState<'performance' | 'tax' | 'yield'>('performance');

  // Mock report data
  const performanceData = {
    period: '2024',
    totalValue: 1050000,
    initialValue: 1000000,
    totalReturn: 50000,
    returnPercentage: 5.0,
    totalYield: 50000,
    averageAPY: 8.5,
    transactions: 156,
    strategies: [
      {
        name: 'Conservative Stablecoin',
        deployed: 600000,
        yield: 30000,
        roi: 5.0,
      },
      {
        name: 'Moderate Mixed',
        deployed: 400000,
        yield: 20000,
        roi: 5.0,
      },
    ],
  };

  const yieldHistory = [
    { date: '2024-01-15', strategy: 'Conservative', amount: 250, source: 'interest', txHash: '0x123...' },
    { date: '2024-01-14', strategy: 'Moderate', amount: 180, source: 'interest', txHash: '0x456...' },
    { date: '2024-01-13', strategy: 'Conservative', amount: 245, source: 'compound', txHash: '0x789...' },
    { date: '2024-01-12', strategy: 'Moderate', amount: 190, source: 'interest', txHash: '0xabc...' },
    { date: '2024-01-11', strategy: 'Conservative', amount: 255, source: 'interest', txHash: '0xdef...' },
  ];

  const taxData = {
    year: 2024,
    totalIncome: 50000,
    shortTermGains: 0,
    longTermGains: 50000,
    transactionCount: 156,
    estimatedTax: 7500, // 15% long-term capital gains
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

      <main className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold mb-2">Reports & Analytics</h1>
            <p className="text-gray-600">Comprehensive reporting for compliance and analysis</p>
          </div>
          <button className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export All Reports
          </button>
        </div>

        {/* Report Type Selector */}
        <div className="bg-white rounded-lg border mb-6">
          <div className="border-b">
            <div className="flex gap-4 p-4">
              <button
                onClick={() => setReportType('performance')}
                className={`px-4 py-2 rounded-lg ${
                  reportType === 'performance'
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-gray-100'
                }`}
              >
                <FileText className="w-4 h-4 inline mr-2" />
                Performance Report
              </button>
              <button
                onClick={() => setReportType('tax')}
                className={`px-4 py-2 rounded-lg ${
                  reportType === 'tax'
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-gray-100'
                }`}
              >
                <DollarSign className="w-4 h-4 inline mr-2" />
                Tax Report (1099)
              </button>
              <button
                onClick={() => setReportType('yield')}
                className={`px-4 py-2 rounded-lg ${
                  reportType === 'yield'
                    ? 'bg-blue-600 text-white'
                    : 'hover:bg-gray-100'
                }`}
              >
                <TrendingUp className="w-4 h-4 inline mr-2" />
                Yield History
              </button>
            </div>
          </div>

          <div className="p-6">
            {/* Period Selector */}
            <div className="mb-6">
              <label className="block text-sm font-medium mb-2">
                <Calendar className="w-4 h-4 inline mr-2" />
                Report Period
              </label>
              <select
                value={selectedPeriod}
                onChange={(e) => setSelectedPeriod(e.target.value)}
                className="px-4 py-2 border rounded-lg"
              >
                <option value="2024">2024 (Year to Date)</option>
                <option value="2023">2023 (Full Year)</option>
                <option value="Q4-2023">Q4 2023</option>
                <option value="Q3-2023">Q3 2023</option>
              </select>
            </div>

            {/* Report Content */}
            {reportType === 'performance' && (
              <PerformanceReport data={performanceData} period={selectedPeriod} />
            )}
            {reportType === 'tax' && (
              <TaxReport data={taxData} period={selectedPeriod} />
            )}
            {reportType === 'yield' && (
              <YieldHistoryReport data={yieldHistory} period={selectedPeriod} />
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function PerformanceReport({ data, period }: { data: any; period: string }) {
  return (
    <div className="space-y-6">
      {/* Summary */}
      <div className="grid md:grid-cols-4 gap-4">
        <MetricCard label="Total Portfolio Value" value={`$${data.totalValue.toLocaleString()}`} />
        <MetricCard label="Total Return" value={`$${data.totalReturn.toLocaleString()}`} />
        <MetricCard label="Return %" value={`${data.returnPercentage.toFixed(2)}%`} color="green" />
        <MetricCard label="Average APY" value={`${data.averageAPY}%`} color="blue" />
      </div>

      {/* Strategy Breakdown */}
      <div>
        <h3 className="text-lg font-semibold mb-4">Strategy Performance</h3>
        <div className="space-y-3">
          {data.strategies.map((strategy: any, idx: number) => (
            <div key={idx} className="p-4 border rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-medium">{strategy.name}</h4>
                <span className="text-green-600 font-bold">+{strategy.roi}%</span>
              </div>
              <div className="grid grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Deployed:</span>
                  <span className="ml-2 font-medium">${(strategy.deployed / 1000).toFixed(0)}k</span>
                </div>
                <div>
                  <span className="text-gray-600">Yield Earned:</span>
                  <span className="ml-2 font-medium text-green-600">${(strategy.yield / 1000).toFixed(0)}k</span>
                </div>
                <div>
                  <span className="text-gray-600">ROI:</span>
                  <span className="ml-2 font-medium">{strategy.roi}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Export Button */}
      <button className="w-full px-4 py-3 border-2 border-dashed rounded-lg hover:bg-gray-50 flex items-center justify-center gap-2">
        <Download className="w-5 h-5" />
        Download Performance Report (PDF)
      </button>
    </div>
  );
}

function TaxReport({ data, period }: { data: any; period: string }) {
  return (
    <div className="space-y-6">
      {/* Tax Summary */}
      <div className="p-6 bg-blue-50 border border-blue-200 rounded-lg">
        <h3 className="text-lg font-semibold mb-4">Tax Year {data.year} Summary</h3>
        <div className="grid md:grid-cols-2 gap-6">
          <div>
            <div className="text-sm text-gray-600 mb-1">Total Income from Yields</div>
            <div className="text-2xl font-bold">${data.totalIncome.toLocaleString()}</div>
          </div>
          <div>
            <div className="text-sm text-gray-600 mb-1">Estimated Tax Liability (15%)</div>
            <div className="text-2xl font-bold text-orange-600">${data.estimatedTax.toLocaleString()}</div>
          </div>
        </div>
      </div>

      {/* Breakdown */}
      <div className="grid md:grid-cols-3 gap-4">
        <div className="p-4 border rounded-lg">
          <div className="text-sm text-gray-600 mb-1">Short-Term Gains</div>
          <div className="text-xl font-bold">${data.shortTermGains.toLocaleString()}</div>
          <div className="text-xs text-gray-500 mt-1">Taxed as ordinary income</div>
        </div>
        <div className="p-4 border rounded-lg">
          <div className="text-sm text-gray-600 mb-1">Long-Term Gains</div>
          <div className="text-xl font-bold">${data.longTermGains.toLocaleString()}</div>
          <div className="text-xs text-gray-500 mt-1">15% capital gains rate</div>
        </div>
        <div className="p-4 border rounded-lg">
          <div className="text-sm text-gray-600 mb-1">Total Transactions</div>
          <div className="text-xl font-bold">{data.transactionCount}</div>
          <div className="text-xs text-gray-500 mt-1">All yield events</div>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="p-4 bg-gray-50 rounded-lg text-sm text-gray-600">
        <strong>Disclaimer:</strong> This is an estimated tax report for informational purposes only.
        Please consult with a qualified tax professional for accurate tax advice and filing requirements.
      </div>

      {/* Export Options */}
      <div className="space-y-3">
        <button className="w-full px-4 py-3 border-2 border-dashed rounded-lg hover:bg-gray-50 flex items-center justify-center gap-2">
          <Download className="w-5 h-5" />
          Download 1099-MISC (PDF)
        </button>
        <button className="w-full px-4 py-3 border-2 border-dashed rounded-lg hover:bg-gray-50 flex items-center justify-center gap-2">
          <Download className="w-5 h-5" />
          Export Transaction History (CSV)
        </button>
      </div>
    </div>
  );
}

function YieldHistoryReport({ data, period }: { data: any[]; period: string }) {
  return (
    <div className="space-y-6">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Strategy</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Source</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Transaction</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {data.map((event, idx) => (
              <tr key={idx} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-sm">{event.date}</td>
                <td className="px-4 py-3 text-sm font-medium">{event.strategy}</td>
                <td className="px-4 py-3 text-sm font-bold text-green-600">${event.amount}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-1 text-xs rounded ${
                    event.source === 'compound' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'
                  }`}>
                    {event.source}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm font-mono text-gray-500">{event.txHash}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button className="w-full px-4 py-3 border-2 border-dashed rounded-lg hover:bg-gray-50 flex items-center justify-center gap-2">
        <Download className="w-5 h-5" />
        Export Yield History (CSV)
      </button>
    </div>
  );
}

function MetricCard({ label, value, color }: { label: string; value: string; color?: string }) {
  const colorClass = color === 'green' ? 'text-green-600' : color === 'blue' ? 'text-blue-600' : '';

  return (
    <div className="p-4 border rounded-lg">
      <div className="text-sm text-gray-600 mb-1">{label}</div>
      <div className={`text-2xl font-bold ${colorClass}`}>{value}</div>
    </div>
  );
}
