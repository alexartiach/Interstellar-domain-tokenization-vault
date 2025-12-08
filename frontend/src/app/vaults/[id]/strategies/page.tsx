'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Plus, TrendingUp, Shield, Zap, AlertTriangle, Check } from 'lucide-react';

const AVAILABLE_STRATEGIES = [
  {
    id: 'conservative',
    type: 'CONSERVATIVE_STABLECOIN',
    name: 'Conservative Stablecoin',
    description: 'Low-risk stablecoin lending via Aave V3',
    protocol: 'Aave V3',
    apy: 5.2,
    risk: 'LOW',
    minDeposit: 10000,
    icon: <Shield className="w-8 h-8 text-blue-600" />,
    features: ['Audited protocol', 'Stable returns', 'High liquidity', 'Insurance coverage'],
  },
  {
    id: 'moderate',
    type: 'MODERATE_MIXED',
    name: 'Moderate Mixed',
    description: 'Balanced strategy across stablecoins and ETH',
    protocol: 'Compound V3',
    apy: 8.5,
    risk: 'MEDIUM',
    minDeposit: 25000,
    icon: <TrendingUp className="w-8 h-8 text-purple-600" />,
    features: ['Diversified exposure', 'Automated rebalancing', 'Yield optimization', 'Risk-adjusted'],
  },
  {
    id: 'aggressive',
    type: 'AGGRESSIVE_FARMING',
    name: 'Aggressive Farming',
    description: 'High-yield DeFi farming on Curve',
    protocol: 'Curve Finance',
    apy: 12.8,
    risk: 'HIGH',
    minDeposit: 50000,
    icon: <Zap className="w-8 h-8 text-orange-600" />,
    features: ['Maximum returns', 'Active management', 'Liquidity pools', 'Reward tokens'],
  },
];

export default function StrategiesPage() {
  const params = useParams();
  const vaultId = params.id as string;
  const [selectedStrategy, setSelectedStrategy] = useState<string | null>(null);
  const [showEnableModal, setShowEnableModal] = useState(false);

  // Mock active strategies
  const activeStrategies = [
    {
      id: '1',
      type: 'CONSERVATIVE_STABLECOIN',
      name: 'Conservative Stablecoin',
      allocation: 60,
      deployedCapital: 600000,
      currentValue: 630000,
      totalYield: 30000,
      apy: 5.2,
      status: 'ACTIVE',
    },
  ];

  const totalAllocated = activeStrategies.reduce((sum, s) => sum + s.allocation, 0);
  const remainingAllocation = 100 - totalAllocated;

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
            <h1 className="text-3xl font-bold mb-2">Yield Strategies</h1>
            <p className="text-gray-600">
              Select and manage DeFi strategies to earn yield on your vault
            </p>
          </div>
          <div className="text-right">
            <div className="text-sm text-gray-600">Remaining Allocation</div>
            <div className="text-3xl font-bold text-blue-600">{remainingAllocation}%</div>
          </div>
        </div>

        {/* Active Strategies */}
        {activeStrategies.length > 0 && (
          <div className="mb-8">
            <h2 className="text-xl font-semibold mb-4">Active Strategies</h2>
            <div className="space-y-4">
              {activeStrategies.map((strategy) => (
                <ActiveStrategyCard key={strategy.id} strategy={strategy} vaultId={vaultId} />
              ))}
            </div>
          </div>
        )}

        {/* Available Strategies */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Available Strategies</h2>
          <div className="grid md:grid-cols-3 gap-6">
            {AVAILABLE_STRATEGIES.map((strategy) => (
              <StrategyCard
                key={strategy.id}
                strategy={strategy}
                onSelect={() => {
                  setSelectedStrategy(strategy.id);
                  setShowEnableModal(true);
                }}
                disabled={remainingAllocation === 0}
              />
            ))}
          </div>
        </div>

        {/* Enable Strategy Modal */}
        {showEnableModal && selectedStrategy && (
          <EnableStrategyModal
            strategy={AVAILABLE_STRATEGIES.find((s) => s.id === selectedStrategy)!}
            maxAllocation={remainingAllocation}
            onClose={() => {
              setShowEnableModal(false);
              setSelectedStrategy(null);
            }}
            onEnable={(allocation, autoCompound) => {
              console.log('Enable strategy:', { selectedStrategy, allocation, autoCompound });
              // In production: call API to enable strategy
              setShowEnableModal(false);
              setSelectedStrategy(null);
            }}
          />
        )}
      </main>
    </div>
  );
}

function StrategyCard({
  strategy,
  onSelect,
  disabled,
}: {
  strategy: typeof AVAILABLE_STRATEGIES[0];
  onSelect: () => void;
  disabled: boolean;
}) {
  const riskColors = {
    LOW: 'bg-green-100 text-green-800',
    MEDIUM: 'bg-yellow-100 text-yellow-800',
    HIGH: 'bg-red-100 text-red-800',
  };

  return (
    <div className="bg-white rounded-lg border p-6 hover:shadow-lg transition-shadow">
      <div className="flex items-start justify-between mb-4">
        {strategy.icon}
        <div className={`px-2 py-1 text-xs rounded ${riskColors[strategy.risk]}`}>
          {strategy.risk} RISK
        </div>
      </div>

      <h3 className="text-xl font-semibold mb-2">{strategy.name}</h3>
      <p className="text-sm text-gray-600 mb-4">{strategy.description}</p>

      <div className="space-y-3 mb-4">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600">APY</span>
          <span className="text-lg font-bold text-green-600">{strategy.apy}%</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600">Protocol</span>
          <span className="text-sm font-medium">{strategy.protocol}</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-600">Min. Deposit</span>
          <span className="text-sm font-medium">${(strategy.minDeposit / 1000).toFixed(0)}k</span>
        </div>
      </div>

      <div className="border-t pt-4 mb-4">
        <div className="text-xs text-gray-600 mb-2">Features:</div>
        <ul className="space-y-1">
          {strategy.features.map((feature, idx) => (
            <li key={idx} className="text-xs flex items-start gap-1">
              <Check className="w-3 h-3 text-green-600 mt-0.5 flex-shrink-0" />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      </div>

      <button
        onClick={onSelect}
        disabled={disabled}
        className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {disabled ? 'Portfolio Full' : 'Enable Strategy'}
      </button>
    </div>
  );
}

function ActiveStrategyCard({ strategy, vaultId }: { strategy: any; vaultId: string }) {
  const roi = ((strategy.totalYield / strategy.deployedCapital) * 100).toFixed(2);

  return (
    <div className="bg-white rounded-lg border p-6">
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold">{strategy.name}</h3>
          <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
            <span>Allocation: {strategy.allocation}%</span>
            <span>APY: {strategy.apy}%</span>
            <span className="text-green-600">+{roi}% ROI</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button className="px-3 py-1 text-sm border rounded hover:bg-gray-50">
            Adjust
          </button>
          <button className="px-3 py-1 text-sm border rounded hover:bg-gray-50 text-red-600">
            Disable
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div>
          <div className="text-xs text-gray-500">Deployed</div>
          <div className="font-medium">${(strategy.deployedCapital / 1000).toFixed(0)}k</div>
        </div>
        <div>
          <div className="text-xs text-gray-500">Current Value</div>
          <div className="font-medium">${(strategy.currentValue / 1000).toFixed(0)}k</div>
        </div>
        <div>
          <div className="text-xs text-gray-500">Total Yield</div>
          <div className="font-medium text-green-600">${(strategy.totalYield / 1000).toFixed(0)}k</div>
        </div>
        <div>
          <div className="text-xs text-gray-500">Status</div>
          <div className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded inline-block">
            {strategy.status}
          </div>
        </div>
      </div>

      <Link
        href={`/vaults/${vaultId}/yield`}
        className="mt-4 block text-sm text-blue-600 hover:underline"
      >
        View Performance →
      </Link>
    </div>
  );
}

function EnableStrategyModal({
  strategy,
  maxAllocation,
  onClose,
  onEnable,
}: {
  strategy: typeof AVAILABLE_STRATEGIES[0];
  maxAllocation: number;
  onClose: () => void;
  onEnable: (allocation: number, autoCompound: boolean) => void;
}) {
  const [allocation, setAllocation] = useState(Math.min(50, maxAllocation));
  const [autoCompound, setAutoCompound] = useState(true);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-2xl w-full p-6">
        <h2 className="text-2xl font-bold mb-4">Enable {strategy.name}</h2>

        <div className="space-y-6">
          {/* Strategy Info */}
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-4 mb-3">
              {strategy.icon}
              <div>
                <h3 className="font-semibold">{strategy.name}</h3>
                <p className="text-sm text-gray-600">{strategy.description}</p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-gray-600">APY:</span>
                <span className="ml-2 font-bold text-green-600">{strategy.apy}%</span>
              </div>
              <div>
                <span className="text-gray-600">Risk:</span>
                <span className="ml-2 font-medium">{strategy.risk}</span>
              </div>
              <div>
                <span className="text-gray-600">Protocol:</span>
                <span className="ml-2 font-medium">{strategy.protocol}</span>
              </div>
            </div>
          </div>

          {/* Allocation */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Allocation Percentage (max: {maxAllocation}%)
            </label>
            <input
              type="range"
              min="1"
              max={maxAllocation}
              value={allocation}
              onChange={(e) => setAllocation(parseInt(e.target.value))}
              className="w-full"
            />
            <div className="flex justify-between text-sm text-gray-600 mt-1">
              <span>1%</span>
              <span className="font-bold text-lg text-blue-600">{allocation}%</span>
              <span>{maxAllocation}%</span>
            </div>
          </div>

          {/* Auto-Compound */}
          <div className="flex items-center gap-3 p-4 border rounded-lg">
            <input
              type="checkbox"
              id="autoCompound"
              checked={autoCompound}
              onChange={(e) => setAutoCompound(e.target.checked)}
              className="w-4 h-4"
            />
            <label htmlFor="autoCompound" className="flex-1">
              <div className="font-medium">Auto-Compound Yields</div>
              <div className="text-sm text-gray-600">
                Automatically reinvest earned yields to maximize returns
              </div>
            </label>
          </div>

          {/* Warning */}
          {strategy.risk === 'HIGH' && (
            <div className="flex items-start gap-3 p-4 bg-orange-50 border border-orange-200 rounded-lg">
              <AlertTriangle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <div className="font-medium text-orange-900">High Risk Strategy</div>
                <div className="text-orange-700 mt-1">
                  This strategy involves higher risk. Only allocate capital you can afford to lose.
                  Past performance does not guarantee future results.
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-3 pt-4 border-t">
            <button
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => onEnable(allocation, autoCompound)}
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Enable Strategy ({allocation}%)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
