import type { EnrichedLead } from '../types';

function sanitizeCsvCell(raw: string | number | undefined | null): string {
  const str = String(raw ?? '');
  const trimmed = str.trimStart();
  const neutralized = /^[=+\-@\t\r]/.test(trimmed) ? `'${str}` : str;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportLeadsToCsv(leads: EnrichedLead[]) {
  const headers = [
    'Company Name',
    'Website',
    'Contact Name',
    'Role',
    'Verified Email',
    'Email Pattern',
    'LinkedIn URL',
    'Status',
    'Pain Point Summary',
    'Notes',
    'Cold Email 1 Subject',
    'Cold Email 1 Body',
    'Cold Email 2 Subject',
    'Cold Email 2 Body',
    'Cold Email 3 Subject',
    'Cold Email 3 Body',
    'LinkedIn Connection Note',
    'LinkedIn DM',
    'WhatsApp / Cold Call Opener',
  ];

  const rows = leads.map((lead) => {
    const seq = lead.pitches?.emailSequence || [];
    const e1 = seq[0];
    const e2 = seq[1];
    const e3 = seq[2];
    return [
      lead.companyName,
      lead.website,
      lead.contactName,
      lead.role,
      lead.verifiedEmail,
      lead.emailPattern,
      lead.linkedinUrl,
      lead.status,
      lead.painPointSummary,
      lead.notes,
      e1?.subject || '',
      e1?.body || '',
      e2?.subject || '',
      e2?.body || '',
      e3?.subject || '',
      e3?.body || '',
      lead.pitches?.linkedinNote || '',
      lead.pitches?.linkedinDm || '',
      lead.pitches?.whatsappScript || '',
    ].map(sanitizeCsvCell);
  });

  const csvContent = [headers.map(sanitizeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `leadpulse-crm-export-${dateStamp}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
