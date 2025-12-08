'use client';

import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Shield, Users, FileText, Activity, Settings } from 'lucide-react';
import { fetchVaultById, fetchVaultHoldings, fetchProposals } from '@/lib/api';

export default function VaultDetailPage() {
  const params = useParams();
  const vaultId = params.id as string;

  const { data: vault, isLoading: vaultLoading } = useQuery({
    queryKey: ['vault', vaultId],
    queryFn: () => fetchVaultById(vaultId),
  });

  const { data: holdings, isLoading: holdingsLoading } = useQuery({
    queryKey: ['holdings', vaultId],
    queryFn: () => fetchVaultHoldings(vaultId),
  });

  const { data: proposals, isLoading: proposalsLoading } = useQuery({
    queryKey: ['proposals', vaultId],
    queryFn: () => fetchProposals(vaultId),
  });

  if (vaultLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div>Loading vault...</div>
      </div>
    );
  }

  if (!vault) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div>Vault not found</div>
      </div>
    );
  }

  const pendingProposals = proposals?.filter((p: any) => p.status === 'PENDING') || [];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="container mx-auto px-4 py-4">
          <Link href="/vaults" className="flex items-center gap-2 text-gray-600 hover:text-gray-900">
            <ArrowLeft className="w-4 h-4" />
            Back to Vaults
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {/* Vault Header */}
        <div className="bg-white rounded-lg border p-6 mb-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-4">
              <Shield className="w-12 h-12 text-blue-600" />
              <div>
                <h1 className="text-3xl font-bold">{vault.name}</h1>
                <p className="text-gray-600 mt-1">{vault.description}</p>
              </div>
            </div>
            <div className="px-4 py-2 bg-green-100 text-green-800 rounded-full">
              {vault.status}
            </div>
          </div>

          <div className="grid md:grid-cols-4 gap-4 mt-6">
            <StatCard
              label="Total Holdings"
              value={holdings?.length || 0}
              icon={<FileText className="w-5 h-5" />}
            />
            <StatCard
              label="Members"
              value={vault.members?.length || 0}
              icon={<Users className="w-5 h-5" />}
            />
            <StatCard
              label="Pending Approvals"
              value={pendingProposals.length}
              icon={<Activity className="w-5 h-5" />}
            />
            <StatCard
              label="Multi-Sig"
              value={`${vault.approvalThreshold}/${vault.totalSigners}`}
              icon={<Settings className="w-5 h-5" />}
            />
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Holdings */}
            <div className="bg-white rounded-lg border">
              <div className="p-6 border-b">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                  <FileText className="w-5 h-5" />
                  Domain Holdings
                </h2>
              </div>
              <div className="p-6">
                {holdingsLoading ? (
                  <div className="text-center py-8">Loading holdings...</div>
                ) : holdings && holdings.length > 0 ? (
                  <div className="space-y-3">
                    {holdings.map((holding: any) => (
                      <HoldingCard key={holding.id} holding={holding} vaultId={vaultId} />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    No domain holdings yet. Deposit domains to get started.
                  </div>
                )}
              </div>
            </div>

            {/* Proposals */}
            <div className="bg-white rounded-lg border">
              <div className="p-6 border-b">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                  <Activity className="w-5 h-5" />
                  Recent Proposals
                </h2>
              </div>
              <div className="p-6">
                {proposalsLoading ? (
                  <div className="text-center py-8">Loading proposals...</div>
                ) : proposals && proposals.length > 0 ? (
                  <div className="space-y-3">
                    {proposals.slice(0, 5).map((proposal: any) => (
                      <ProposalCard key={proposal.id} proposal={proposal} />
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    No proposals yet
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Vault Info */}
            <div className="bg-white rounded-lg border p-6">
              <h3 className="font-semibold mb-4">Vault Information</h3>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-gray-500">Contract Address</dt>
                  <dd className="font-mono text-xs mt-1 break-all">
                    {vault.contractAddress}
                  </dd>
                </div>
                <div>
                  <dt className="text-gray-500">Fireblocks Vault ID</dt>
                  <dd className="font-mono text-xs mt-1 break-all">
                    {vault.fireblocksVaultId}
                  </dd>
                </div>
                <div>
                  <dt className="text-gray-500">Created</dt>
                  <dd className="mt-1">
                    {new Date(vault.createdAt).toLocaleDateString()}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Members */}
            <div className="bg-white rounded-lg border p-6">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Vault Members
              </h3>
              <div className="space-y-3">
                {vault.members?.map((member: any) => (
                  <div key={member.id} className="flex items-center justify-between">
                    <div>
                      <div className="font-mono text-xs">
                        {member.user.address.slice(0, 6)}...{member.user.address.slice(-4)}
                      </div>
                    </div>
                    <div className="px-2 py-1 bg-gray-100 text-xs rounded">
                      {member.role}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: number | string; icon: React.ReactNode }) {
  return (
    <div className="p-4 border rounded-lg">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-gray-600">{label}</span>
        <div className="text-gray-400">{icon}</div>
      </div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  );
}

function HoldingCard({ holding, vaultId }: { holding: any; vaultId: string }) {
  return (
    <div className="p-4 border rounded-lg hover:bg-gray-50">
      <div className="flex items-center justify-between">
        <div>
          <div className="font-semibold">{holding.domainName || 'Domain NFT'}</div>
          <div className="text-sm text-gray-600 font-mono">
            Token ID: {holding.tokenId}
          </div>
        </div>
        <Link
          href={`/vaults/${vaultId}/withdraw/${holding.id}`}
          className="px-3 py-1 text-sm border rounded hover:bg-white"
        >
          Withdraw
        </Link>
      </div>
    </div>
  );
}

function ProposalCard({ proposal }: { proposal: any }) {
  const statusColors = {
    PENDING: 'bg-yellow-100 text-yellow-800',
    APPROVED: 'bg-green-100 text-green-800',
    EXECUTED: 'bg-blue-100 text-blue-800',
    REJECTED: 'bg-red-100 text-red-800',
    EXPIRED: 'bg-gray-100 text-gray-800',
  };

  return (
    <div className="p-4 border rounded-lg">
      <div className="flex items-start justify-between mb-2">
        <div>
          <div className="font-semibold">{proposal.proposalType.replace('_', ' ')}</div>
          <div className="text-sm text-gray-600 mt-1">
            Approvals: {proposal.approvalsCount} / {proposal.vault.approvalThreshold}
          </div>
        </div>
        <div className={`px-2 py-1 text-xs rounded ${statusColors[proposal.status as keyof typeof statusColors]}`}>
          {proposal.status}
        </div>
      </div>
      {proposal.status === 'PENDING' && (
        <Link
          href={`/proposals/${proposal.id}`}
          className="text-sm text-blue-600 hover:underline"
        >
          Review →
        </Link>
      )}
    </div>
  );
}
