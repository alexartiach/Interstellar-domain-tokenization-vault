'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, Shield } from 'lucide-react';
import { createVault } from '@/lib/api';

export default function CreateVaultPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    threshold: 2,
    totalSigners: 3,
  });

  const mutation = useMutation({
    mutationFn: createVault,
    onSuccess: (vault) => {
      router.push(`/vaults/${vault.id}`);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    mutation.mutate(formData);
  };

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

      <main className="container mx-auto px-4 py-8 max-w-2xl">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Shield className="w-8 h-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Create Institutional Vault</h1>
          </div>
          <p className="text-gray-600">
            Set up a secure, multi-signature vault for your tokenized domain portfolio
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white rounded-lg border p-8 space-y-6">
          {/* Vault Name */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Vault Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder="e.g., Premium Domains Portfolio"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              rows={3}
              placeholder="Optional description for this vault"
            />
          </div>

          {/* Multi-Sig Configuration */}
          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold mb-4">Multi-Signature Configuration</h3>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Approval Threshold <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  max={formData.totalSigners}
                  value={formData.threshold}
                  onChange={(e) => setFormData({ ...formData, threshold: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Number of approvals required
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Total Signers <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={formData.threshold}
                  value={formData.totalSigners}
                  onChange={(e) => setFormData({ ...formData, totalSigners: parseInt(e.target.value) })}
                  className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                <p className="text-sm text-gray-500 mt-1">
                  Total number of signers
                </p>
              </div>
            </div>

            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-900">
                <strong>Multi-Sig:</strong> {formData.threshold} of {formData.totalSigners} signatures
                required to approve transactions
              </p>
            </div>
          </div>

          {/* Security Notice */}
          <div className="border-t pt-6">
            <div className="p-4 bg-gray-50 rounded-lg">
              <h4 className="font-semibold mb-2">Security Features</h4>
              <ul className="text-sm text-gray-600 space-y-1">
                <li>✓ Fireblocks MPC custody (no single point of failure)</li>
                <li>✓ Role-based access control (Admin, Trader, Viewer)</li>
                <li>✓ On-chain audit trail for all operations</li>
                <li>✓ Configurable multi-signature approval workflows</li>
              </ul>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-4 pt-6 border-t">
            <button
              type="button"
              onClick={() => router.back()}
              className="flex-1 px-6 py-3 border rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {mutation.isPending ? 'Creating Vault...' : 'Create Vault'}
            </button>
          </div>

          {mutation.isError && (
            <div className="p-4 bg-red-50 text-red-900 rounded-lg">
              Error creating vault. Please try again.
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
