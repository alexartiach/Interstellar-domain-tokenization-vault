'use client';

import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, TrendingUp, DollarSign, Percent, Activity } from 'lucide-react';

export default function YieldDashboardPage() {
  const params = useParams();
  const vaultId = params.id as string;

  // Mock data - in production, fetch from API
  const portfolioData = {
    totalValue: 1050000,
    deployedCapital: 1000000,
    totalYield: 50000,
    averageAPY: 8.5,
    strategies: [
      {
        id: '1',
        name: 'Conservative Stablecoin',
        type: 'CONSERVATIVE_STABLECOIN',
        allocation: 60,
        deployedCapital: 600000,
        currentValue: 630000,
        totalYield: 30000,
        apy: 5.2,
        status: 'ACTIVE',
      },
      {
        id: '2',
        name: 'Moderate Mixed',
        type: 'MODERATE_MIXED',
        allocation: 40,
        deployedCapital: 400000,
        currentValue: 420000,
        totalYield: 20000,
        apy: 8.5,
        status: 'ACTIVE',
      },
    ],
    recentYield: [
      { date: '2024-01-15', amount: 250, source: 'interest' },
      { date: '2024-01-14', amount: 230, source: 'interest' },
      { date: '2024-01-13', amount: 245, source: 'compound' },
    ],
  };

  const totalReturn = ((portfolioData.totalYield / portfolioData.deployedCapital) * 100).toFixed(2);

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

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Yield Dashboard</h1>
          <p className="text-gray-600">Track your DeFi yield performance and strategies</p>
        </div>

        {/* Key Metrics */}
        <div className="grid md:grid-cols-4 gap-6 mb-8">
          <MetricCard
            label="Total Portfolio Value"
            value={`$${portfolioData.totalValue.toLocaleString()}`}
            icon={<DollarSign className="w-5 h-5 text-blue-600" />}
            change="+5.0%"
          />
          <MetricCard
            label="Total Yield Earned"
            value={`$${portfolioData.totalYield.toLocaleString()}`}
            icon={<TrendingUp className="w-5 h-5 text-green-600" />}
            change={`${totalReturn}% ROI`}
          />
          <MetricCard
            label="Average APY"
            value={`${portfolioData.averageAPY}%`}
            icon={<Percent className="w-5 h-5 text-purple-600" />}
            change="↑ 0.3%"
          />
          <MetricCard
            label="Active Strategies"
            value={portfolioData.strategies.length.toString()}
            icon={<Activity className="w-5 h-5 text-orange-600" />}
          />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Strategy Allocation */}
          <div className="lg:col-span-2 bg-white rounded-lg border p-6">
            <h2 className="text-xl font-semibold mb-6">Active Strategies</h2>
            <div className="space-y-4">
              {portfolioData.strategies.map((strategy) => (
                <StrategyCard key={strategy.id} strategy={strategy} />
              ))}
            </div>

            <Link
              href={`/vaults/${vaultId}/strategies`}
              className="mt-6 block w-full text-center px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Manage Strategies →
            </Link>
          </div>

          {/* Recent Yield Events */}
          <div className="bg-white rounded-lg border p-6">
            <h2 className="text-xl font-semibold mb-6">Recent Yield</h2>
            <div className="space-y-3">
              {portfolioData.recentYield.map((event, idx) => (
                <div key={idx} className="flex items-center justify-between py-2 border-b last:border-0">
                  <div>
                    <div className="font-medium">${event.amount}</div>
                    <div className="text-sm text-gray-500">{event.date}</div>
                  </div>
                  <div className={`text-xs px-2 py-1 rounded ${
                    event.source === 'compound' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'
                  }`}>
                    {event.source}
                  </div>
                </div>
              ))}
            </div>

            <button className="mt-6 w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              Harvest Yield
            </button>
          </div>
        </div>

        {/* Performance Chart Placeholder */}
        <div className="mt-6 bg-white rounded-lg border p-6">
          <h2 className="text-xl font-semibold mb-4">Portfolio Performance</h2>
          <div className="h-64 flex items-center justify-center bg-gray-50 rounded-lg">
            <p className="text-gray-500">Performance chart (Phase 2.1)</p>
          </div>
        </div>
      </main>
    </div>
  );
}

function MetricCard({
  label,
  value,
  icon,
  change,
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  change?: string;
}) {
  return (
    <div className="bg-white rounded-lg border p-6">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-gray-600">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-bold mb-1">{value}</div>
      {change && <div className="text-sm text-green-600">{change}</div>}
    </div>
  );
}

function StrategyCard({ strategy }: { strategy: any }) {
  const roi = ((strategy.totalYield / strategy.deployedCapital) * 100).toFixed(2);

  return (
    <div className="p-4 border rounded-lg hover:bg-gray-50">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h3 className="font-semibold">{strategy.name}</h3>
          <p className="text-sm text-gray-600">{strategy.allocation}% allocation</p>
        </div>
        <div className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded">
          {strategy.status}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 text-sm">
        <div>
          <div className="text-gray-500">Deployed</div>
          <div className="font-medium">${(strategy.deployedCapital / 1000).toFixed(0)}k</div>
        </div>
        <div>
          <div className="text-gray-500">Current Value</div>
          <div className="font-medium">${(strategy.currentValue / 1000).toFixed(0)}k</div>
        </div>
        <div>
          <div className="text-gray-500">APY</div>
          <div className="font-medium text-green-600">{strategy.apy}%</div>
        </div>
      </div>

      <div className="mt-3 pt-3 border-t flex items-center justify-between text-sm">
        <span className="text-gray-600">Total Yield:</span>
        <span className="font-semibold text-green-600">
          ${strategy.totalYield.toLocaleString()} ({roi}% ROI)
        </span>
      </div>
    </div>
  );
}
