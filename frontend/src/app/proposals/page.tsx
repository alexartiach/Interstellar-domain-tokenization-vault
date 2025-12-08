'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { CheckCircle, Clock, XCircle, FileText } from 'lucide-react';
import { fetchPendingProposals, approveProposal } from '@/lib/api';

export default function ProposalsPage() {
  const queryClient = useQueryClient();

  const { data: proposals, isLoading } = useQuery({
    queryKey: ['pending-proposals'],
    queryFn: fetchPendingProposals,
  });

  const approveMutation = useMutation({
    mutationFn: approveProposal,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pending-proposals'] });
    },
  });

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="border-b bg-white">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <Link href="/vaults" className="text-2xl font-bold">
            Interstellar Vaults
          </Link>
          <Link
            href="/vaults"
            className="px-4 py-2 border rounded-lg hover:bg-gray-50"
          >
            Back to Vaults
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Pending Approvals</h1>
          <p className="text-gray-600">
            Review and approve multi-signature proposals across all your vaults
          </p>
        </div>

        {isLoading ? (
          <div className="text-center py-12">Loading proposals...</div>
        ) : proposals && proposals.length > 0 ? (
          <div className="space-y-4">
            {proposals.map((proposal: any) => (
              <ProposalCard
                key={proposal.id}
                proposal={proposal}
                onApprove={() => approveMutation.mutate(proposal.id)}
                isApproving={approveMutation.isPending}
              />
            ))}
          </div>
        ) : (
          <div className="text-center py-12 bg-white rounded-lg border">
            <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
            <h3 className="text-xl font-semibold mb-2">All caught up!</h3>
            <p className="text-gray-600">
              No pending proposals require your approval
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

function ProposalCard({
  proposal,
  onApprove,
  isApproving,
}: {
  proposal: any;
  onApprove: () => void;
  isApproving: boolean;
}) {
  const threshold = proposal.vault.approvalThreshold;
  const current = proposal.approvalsCount;
  const remaining = threshold - current;

  const expiresAt = new Date(proposal.expiresAt);
  const isExpiringSoon = expiresAt.getTime() - Date.now() < 24 * 60 * 60 * 1000;

  return (
    <div className="bg-white rounded-lg border p-6">
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2">
            <FileText className="w-5 h-5 text-gray-400" />
            <h3 className="text-lg font-semibold">
              {proposal.proposalType.replace(/_/g, ' ')}
            </h3>
          </div>
          <p className="text-sm text-gray-600">
            Vault: <strong>{proposal.vault.name}</strong>
          </p>
        </div>
        <div className="text-right">
          <div className="px-3 py-1 bg-yellow-100 text-yellow-800 text-sm rounded-full mb-2">
            Pending
          </div>
          {isExpiringSoon && (
            <div className="flex items-center gap-1 text-orange-600 text-sm">
              <Clock className="w-4 h-4" />
              Expires soon
            </div>
          )}
        </div>
      </div>

      {/* Proposal Details */}
      <div className="grid md:grid-cols-2 gap-4 mb-4 p-4 bg-gray-50 rounded-lg">
        {proposal.proposalType === 'WITHDRAWAL' && (
          <>
            <div>
              <div className="text-xs text-gray-500 mb-1">NFT Contract</div>
              <div className="font-mono text-sm truncate">{proposal.nftContract}</div>
            </div>
            <div>
              <div className="text-xs text-gray-500 mb-1">Token ID</div>
              <div className="font-mono text-sm">{proposal.tokenId}</div>
            </div>
            <div className="md:col-span-2">
              <div className="text-xs text-gray-500 mb-1">Destination</div>
              <div className="font-mono text-sm truncate">{proposal.targetAddress}</div>
            </div>
          </>
        )}
        <div>
          <div className="text-xs text-gray-500 mb-1">Proposed By</div>
          <div className="font-mono text-sm">
            {proposal.proposer.address.slice(0, 6)}...{proposal.proposer.address.slice(-4)}
          </div>
        </div>
        <div>
          <div className="text-xs text-gray-500 mb-1">Expires</div>
          <div className="text-sm">{expiresAt.toLocaleDateString()}</div>
        </div>
      </div>

      {/* Approval Progress */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-600">Approvals</span>
          <span className="text-sm font-semibold">
            {current} of {threshold}
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div
            className="bg-blue-600 h-2 rounded-full transition-all"
            style={{ width: `${(current / threshold) * 100}%` }}
          />
        </div>
        <p className="text-xs text-gray-500 mt-1">
          {remaining} more approval{remaining !== 1 ? 's' : ''} needed
        </p>
      </div>

      {/* Approvers List */}
      {proposal.approvals && proposal.approvals.length > 0 && (
        <div className="mb-4">
          <div className="text-xs text-gray-500 mb-2">Approved by:</div>
          <div className="flex flex-wrap gap-2">
            {proposal.approvals.map((approval: any) => (
              <div
                key={approval.id}
                className="px-2 py-1 bg-green-100 text-green-800 text-xs rounded flex items-center gap-1"
              >
                <CheckCircle className="w-3 h-3" />
                {approval.user.address.slice(0, 6)}...{approval.user.address.slice(-4)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3 pt-4 border-t">
        <button
          onClick={onApprove}
          disabled={isApproving}
          className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {isApproving ? (
            'Approving...'
          ) : (
            <>
              <CheckCircle className="w-4 h-4" />
              Approve
            </>
          )}
        </button>
        <button
          className="px-4 py-2 border rounded-lg hover:bg-gray-50 flex items-center gap-2"
          disabled
        >
          <XCircle className="w-4 h-4" />
          Reject
        </button>
      </div>
    </div>
  );
}
