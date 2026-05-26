import { auth, API_BASE } from '../lib/api';

export async function exportMyData(): Promise<void> {
  const token = auth.getToken();
  if (!token) throw new Error('Du måste vara inloggad');
  const res = await fetch(`${API_BASE}/api/account/export`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Export misslyckades');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `soljakten-export-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function deleteMyAccount(): Promise<void> {
  const token = auth.getToken();
  if (!token) throw new Error('Du måste vara inloggad');
  const res = await fetch(`${API_BASE}/api/account`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || 'Kunde inte radera kontot');
  }
  auth.clear();
}
