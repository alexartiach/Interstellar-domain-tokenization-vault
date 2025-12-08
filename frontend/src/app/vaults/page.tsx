'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Plus, Shield, Users, FileText } from 'lucide-react';
import { fetchVaults } from '@/lib/api';

export default function VaultsPage() {
  const { data: vaults, isLoading } = useQuery({
    queryKey: ['vaults'],
    queryFn: fetchVaults,
  });

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <Link href="/" className="text-2xl font-bold">
            Interstellar Vaults
          </Link>
          <div className="flex gap-4">
            <Link
              href="/proposals"
              className="px-4 py-2 border rounded-lg hover:bg-gray-50"
            >
              Pending Approvals
            </Link>
            <Link
              href="/vaults/create"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Create Vault
            </Link>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Your Institutional Vaults</h1>
          <p className="text-gray-600">
            Manage your tokenized domain portfolios with bank-grade security
          </p>
        </div>

        {isLoading ? (
          <div className="text-center py-12">Loading vaults...</div>
        ) : vaults && vaults.length > 0 ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {vaults.map((vault: any) => (
              <VaultCard key={vault.id} vault={vault} />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 bg-white rounded-lg border">
            <Shield className="w-16 h-16 text-gray-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">No vaults yet</h3>
            <p className="text-gray-600 mb-6">
              Create your first institutional vault to get started
            </p>
            <Link
              href="/vaults/create"
              className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Create Vault
            </Link>
          </div>
        )}
      </main>
    </div>
  );
}

function VaultCard({ vault }: { vault: any }) {
  const holdingsCount = vault.holdings?.length || 0;
  const membersCount = vault.members?.length || 0;

  return (
    <Link href={`/vaults/${vault.id}`}>
      <div className="bg-white rounded-lg border p-6 hover:shadow-lg transition-shadow cursor-pointer">
        <div className="flex items-start justify-between mb-4">
          <div>
            <h3 className="text-xl font-semibold mb-1">{vault.name}</h3>
            <p className="text-sm text-gray-600">{vault.description}</p>
          </div>
          <div className="px-3 py-1 bg-green-100 text-green-800 text-sm rounded-full">
            {vault.status}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="flex items-center gap-2 text-sm">
            <FileText className="w-4 h-4 text-gray-400" />
            <span className="text-gray-600">{holdingsCount} domains</span>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <Users className="w-4 h-4 text-gray-400" />
            <span className="text-gray-600">{membersCount} members</span>
          </div>
        </div>

        <div className="pt-4 border-t">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-600">Multi-sig:</span>
            <span className="font-medium">
              {vault.approvalThreshold} of {vault.totalSigners}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}
