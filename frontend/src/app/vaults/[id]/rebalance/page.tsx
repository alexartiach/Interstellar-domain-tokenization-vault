'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, AlertTriangle, CheckCircle, TrendingUp, DollarSign, Zap, RefreshCw } from 'lucide-react';

export default function RebalancePage() {
  const params = useParams();
  const vaultId = params.id as string;
  const [analyzing, setAnalyzing] = useState(false);
  const [rebalanceDecision, setRebalanceDecision] = useState<any>(null);

  // Mock current allocations
  const currentAllocations = [
    {
      strategy: 'Conservative Stablecoin',
      current: 65,
      target: 60,
      drift: 5,
      deployedCapital: 650000,
    },
    {
      strategy: 'Moderate Mixed',
      current: 35,
      target: 40,
      drift: -5,
      deployedCapital: 350000,
    },
  ];

  const handleAnalyze = async () => {
    setAnalyzing(true);

    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 2000));

    setRebalanceDecision({
      triggered: true,
      reason: 'Average drift 5.0% exceeds threshold',
      actions: [
        {
          fromStrategy: 'Conservative Stablecoin',
          toStrategy: 'Moderate Mixed',
          amount: 50000,
          reason: 'Rebalance to target (60.0%)',
        },
      ],
      estimatedCost: 37.5, // Gas + fees in USD
      expectedBenefit: 250, // Annual yield improvement in USD
      netBenefit: 212.5,
      simulation: {
        estimatedGas: 37.5,
        estimatedSlippage: 0.05,
        expectedAPYImprovement: 0.3,
        riskChange: 0.1,
      },
    });

    setAnalyzing(false);
  };

  const handleExecute = () => {
    // In production: create multi-sig proposal
    alert('Rebalance proposal created! Awaiting multi-sig approvals.');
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
            <h1 className="text-3xl font-bold mb-2">Portfolio Rebalancing</h1>
            <p className="text-gray-600">
              Automated cost-benefit analysis for optimal portfolio allocation
            </p>
          </div>
          <button
            onClick={handleAnalyze}
            disabled={analyzing}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
          >
            <RefreshCw className={`w-5 h-5 ${analyzing ? 'animate-spin' : ''}`} />
            {analyzing ? 'Analyzing...' : 'Analyze Rebalancing'}
          </button>
        </div>

        {/* Current Allocations */}
        <div className="bg-white rounded-lg border p-6 mb-8">
          <h2 className="text-xl font-semibold mb-6">Current Portfolio Allocation</h2>
          <div className="space-y-4">
            {currentAllocations.map((allocation, idx) => (
              <div key={idx} className="border rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold">{allocation.strategy}</h3>
                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-xs text-gray-600">Current</div>
                      <div className="font-bold">{allocation.current}%</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-600">Target</div>
                      <div className="font-bold text-blue-600">{allocation.target}%</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-600">Drift</div>
                      <div className={`font-bold ${
                        Math.abs(allocation.drift) > 5 ? 'text-red-600' : 'text-green-600'
                      }`}>
                        {allocation.drift > 0 ? '+' : ''}{allocation.drift}%
                      </div>
                    </div>
                  </div>
                </div>

                {/* Progress bars */}
                <div className="space-y-2">
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-gray-600">Current Allocation</span>
                      <span className="font-medium">${(allocation.deployedCapital / 1000).toFixed(0)}k</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-500 h-2 rounded-full"
                        style={{ width: `${allocation.current}%` }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-gray-600 mb-1">Target Allocation</div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-green-500 h-2 rounded-full"
                        style={{ width: `${allocation.target}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Rebalancing Decision */}
        {rebalanceDecision && (
          <>
            {rebalanceDecision.triggered ? (
              <div className="bg-orange-50 border border-orange-200 rounded-lg p-6 mb-8">
                <div className="flex items-start gap-3 mb-4">
                  <AlertTriangle className="w-6 h-6 text-orange-600 flex-shrink-0 mt-1" />
                  <div>
                    <h2 className="text-xl font-semibold text-orange-900 mb-1">
                      Rebalancing Recommended
                    </h2>
                    <p className="text-orange-700">{rebalanceDecision.reason}</p>
                  </div>
                </div>

                {/* Cost-Benefit Analysis */}
                <div className="grid md:grid-cols-3 gap-4 mb-6">
                  <div className="bg-white rounded-lg p-4 border border-orange-200">
                    <div className="text-sm text-gray-600 mb-1">Estimated Cost</div>
                    <div className="text-2xl font-bold text-red-600">
                      ${rebalanceDecision.estimatedCost.toFixed(2)}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">Gas + fees</div>
                  </div>
                  <div className="bg-white rounded-lg p-4 border border-orange-200">
                    <div className="text-sm text-gray-600 mb-1">Expected Benefit</div>
                    <div className="text-2xl font-bold text-green-600">
                      ${rebalanceDecision.expectedBenefit.toFixed(2)}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">Annual yield improvement</div>
                  </div>
                  <div className="bg-white rounded-lg p-4 border border-orange-200">
                    <div className="text-sm text-gray-600 mb-1">Net Benefit</div>
                    <div className="text-2xl font-bold text-blue-600">
                      +${rebalanceDecision.netBenefit.toFixed(2)}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">Benefit - Cost</div>
                  </div>
                </div>

                {/* Proposed Actions */}
                <div className="mb-6">
                  <h3 className="font-semibold mb-3">Proposed Actions</h3>
                  <div className="space-y-3">
                    {rebalanceDecision.actions.map((action: any, idx: number) => (
                      <div key={idx} className="bg-white rounded-lg p-4 border border-orange-200">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-3">
                            <div className="p-2 bg-blue-100 rounded">
                              <Zap className="w-5 h-5 text-blue-600" />
                            </div>
                            <div>
                              <div className="font-medium">
                                {action.fromStrategy} → {action.toStrategy}
                              </div>
                              <div className="text-sm text-gray-600">{action.reason}</div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-bold">
                              ${action.amount.toLocaleString()}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Simulation Results */}
                <div className="bg-white rounded-lg p-6 border border-orange-200 mb-6">
                  <h3 className="font-semibold mb-4">Simulation Results</h3>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="flex items-center justify-between p-3 border rounded">
                      <span className="text-sm text-gray-700">Estimated Gas Cost</span>
                      <span className="font-bold">${rebalanceDecision.simulation.estimatedGas.toFixed(2)}</span>
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded">
                      <span className="text-sm text-gray-700">Estimated Slippage</span>
                      <span className="font-bold">{(rebalanceDecision.simulation.estimatedSlippage * 100).toFixed(2)}%</span>
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded">
                      <span className="text-sm text-gray-700">APY Improvement</span>
                      <span className="font-bold text-green-600">+{rebalanceDecision.simulation.expectedAPYImprovement}%</span>
                    </div>
                    <div className="flex items-center justify-between p-3 border rounded">
                      <span className="text-sm text-gray-700">Risk Change</span>
                      <span className="font-bold text-blue-600">+{rebalanceDecision.simulation.riskChange}%</span>
                    </div>
                  </div>
                </div>

                {/* Execute Button */}
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleExecute}
                    className="flex-1 px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 flex items-center justify-center gap-2"
                  >
                    <CheckCircle className="w-5 h-5" />
                    Create Rebalancing Proposal
                  </button>
                  <button
                    onClick={() => setRebalanceDecision(null)}
                    className="px-6 py-3 border rounded-lg hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                <div className="flex items-start gap-3">
                  <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0 mt-1" />
                  <div>
                    <h2 className="text-xl font-semibold text-green-900 mb-1">
                      Portfolio Optimized
                    </h2>
                    <p className="text-green-700">{rebalanceDecision.reason}</p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Configuration */}
        <div className="bg-white rounded-lg border p-6">
          <h2 className="text-xl font-semibold mb-6">Rebalancing Configuration</h2>
          <div className="space-y-4">
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Drift Threshold
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max="20"
                    defaultValue="5"
                    className="flex-1"
                  />
                  <span className="font-bold w-12">5%</span>
                </div>
                <p className="text-xs text-gray-600 mt-1">
                  Trigger rebalancing when allocation drifts by this percentage
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-2">
                  Minimum Rebalance Amount
                </label>
                <input
                  type="number"
                  defaultValue="10000"
                  className="w-full px-4 py-2 border rounded-lg"
                  placeholder="10000"
                />
                <p className="text-xs text-gray-600 mt-1">
                  Minimum dollar amount to trigger rebalancing
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 p-4 border rounded-lg">
              <input
                type="checkbox"
                id="autoRebalance"
                className="w-4 h-4"
              />
              <label htmlFor="autoRebalance" className="flex-1">
                <div className="font-medium">Enable Automatic Rebalancing</div>
                <div className="text-sm text-gray-600">
                  Automatically create rebalancing proposals when criteria are met
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Info Box */}
        <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start gap-3">
            <TrendingUp className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-900">
              <strong>How it works:</strong> Our rebalancing engine continuously monitors your
              portfolio allocation and compares it to your target allocations. When drift exceeds
              your threshold and the expected benefit outweighs transaction costs, a rebalancing
              proposal is automatically generated for multi-sig approval.
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
