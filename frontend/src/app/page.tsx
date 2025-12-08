'use client';

import Link from 'next/link';
import { Shield, Lock, TrendingUp, Users } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-slate-100">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-2xl font-bold">Interstellar Vaults</h1>
          <Link
            href="/vaults"
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Launch App
          </Link>
        </div>
      </header>

      {/* Hero */}
      <main className="container mx-auto px-4 py-16">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-5xl font-bold mb-6">
            Bank-Grade Security for Your Digital Real Estate
          </h2>
          <p className="text-xl text-gray-600 mb-8">
            Institutional-grade custody and DeFi yield for tokenized domain assets.
            Powered by Fireblocks MPC technology.
          </p>
          <Link
            href="/vaults/create"
            className="inline-block px-8 py-4 bg-blue-600 text-white text-lg rounded-lg hover:bg-blue-700"
          >
            Create Institutional Vault
          </Link>
        </div>

        {/* Features */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8 mb-16">
          <FeatureCard
            icon={<Shield className="w-12 h-12 text-blue-600" />}
            title="MPC Security"
            description="Multi-party computation ensures no single point of failure"
          />
          <FeatureCard
            icon={<Lock className="w-12 h-12 text-blue-600" />}
            title="Multi-Sig Approval"
            description="Configurable approval workflows for asset management"
          />
          <FeatureCard
            icon={<TrendingUp className="w-12 h-12 text-blue-600" />}
            title="DeFi Yield"
            description="Earn returns on dormant domain capital (Phase 2)"
          />
          <FeatureCard
            icon={<Users className="w-12 h-12 text-blue-600" />}
            title="RBAC"
            description="Role-based access control for institutional governance"
          />
        </div>

        {/* Stats */}
        <div className="grid md:grid-cols-3 gap-8 text-center">
          <StatCard value="$100M+" label="Domain Capital Secured" />
          <StatCard value="2-of-3" label="Multi-Sig Standard" />
          <StatCard value="24/7" label="Institutional Support" />
        </div>
      </main>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="bg-white p-6 rounded-lg shadow-sm border">
      <div className="mb-4">{icon}</div>
      <h3 className="text-xl font-semibold mb-2">{title}</h3>
      <p className="text-gray-600">{description}</p>
    </div>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div className="bg-white p-8 rounded-lg shadow-sm border">
      <div className="text-4xl font-bold text-blue-600 mb-2">{value}</div>
      <div className="text-gray-600">{label}</div>
    </div>
  );
}
