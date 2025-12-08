const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1';

export async function fetchVaults() {
  const response = await fetch(`${API_BASE_URL}/vaults`);
  if (!response.ok) throw new Error('Failed to fetch vaults');
  const data = await response.json();
  return data.data;
}

export async function createVault(vaultData: {
  name: string;
  description: string;
  threshold: number;
  totalSigners: number;
}) {
  const response = await fetch(`${API_BASE_URL}/vaults`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(vaultData),
  });
  if (!response.ok) throw new Error('Failed to create vault');
  const data = await response.json();
  return data.data;
}

export async function fetchVaultById(id: string) {
  const response = await fetch(`${API_BASE_URL}/vaults/${id}`);
  if (!response.ok) throw new Error('Failed to fetch vault');
  const data = await response.json();
  return data.data;
}

export async function fetchVaultHoldings(vaultId: string) {
  const response = await fetch(`${API_BASE_URL}/vaults/${vaultId}/holdings`);
  if (!response.ok) throw new Error('Failed to fetch holdings');
  const data = await response.json();
  return data.data;
}

export async function fetchProposals(vaultId: string) {
  const response = await fetch(`${API_BASE_URL}/proposals/vault/${vaultId}`);
  if (!response.ok) throw new Error('Failed to fetch proposals');
  const data = await response.json();
  return data.data;
}

export async function fetchPendingProposals() {
  const response = await fetch(`${API_BASE_URL}/proposals/pending`);
  if (!response.ok) throw new Error('Failed to fetch pending proposals');
  const data = await response.json();
  return data.data;
}

export async function createWithdrawalProposal(proposalData: {
  vaultId: string;
  nftContract: string;
  tokenId: string;
  targetAddress: string;
}) {
  const response = await fetch(`${API_BASE_URL}/proposals/withdraw`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(proposalData),
  });
  if (!response.ok) throw new Error('Failed to create proposal');
  const data = await response.json();
  return data.data;
}

export async function approveProposal(proposalId: string) {
  const response = await fetch(`${API_BASE_URL}/proposals/${proposalId}/approve`, {
    method: 'POST',
  });
  if (!response.ok) throw new Error('Failed to approve proposal');
  const data = await response.json();
  return data.data;
}
