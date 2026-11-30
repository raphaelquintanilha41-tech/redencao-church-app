// Profissionais da igreja: quem trabalha com quê, para que os irmãos se
// encontrem quando precisam de um serviço. A lista é gerida pela liderança
// (church_admins); todos os que têm conta na app podem ver e partilhar.
import { supabase } from './supabaseClient';

export interface Professional {
  id: string;
  full_name: string;
  profession: string;
  category: string | null;
  services: string | null;
  phone: string | null;
  instagram: string | null;
  created_at: string;
}

export type ProfessionalFields = Omit<Professional, 'id' | 'created_at'>;

export const CATEGORY_SUGGESTIONS = [
  'Saúde e bem-estar',
  'Beleza e estética',
  'Construção e obras',
  'Casa e limpeza',
  'Alimentação',
  'Educação e explicações',
  'Tecnologia e design',
  'Jurídico e contabilidade',
  'Transporte e mudanças',
  'Automóveis',
  'Moda e costura',
  'Eventos e fotografia',
  'Outros serviços',
];

export function emptyProfessional(): ProfessionalFields {
  return { full_name: '', profession: '', category: null, services: null, phone: null, instagram: null };
}

function clean(f: ProfessionalFields): ProfessionalFields {
  const t = (v: string | null) => {
    const s = (v ?? '').trim();
    return s ? s : null;
  };
  return {
    full_name: f.full_name.trim(),
    profession: f.profession.trim(),
    category: t(f.category),
    services: t(f.services),
    phone: t(f.phone),
    instagram: t(f.instagram)?.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/+$/, '') ?? null,
  };
}

export async function fetchProfessionals(): Promise<Professional[]> {
  const { data, error } = await supabase.from('professionals').select('*').order('full_name');
  if (error) throw error;
  return (data ?? []) as Professional[];
}

export async function createProfessional(fields: ProfessionalFields): Promise<Professional> {
  const { data, error } = await supabase.from('professionals').insert(clean(fields)).select('*').single();
  if (error) throw error;
  return data as Professional;
}

export async function updateProfessional(id: string, fields: ProfessionalFields): Promise<Professional> {
  const { data, error } = await supabase.from('professionals').update(clean(fields)).eq('id', id).select('*').single();
  if (error) throw error;
  return data as Professional;
}

export async function deleteProfessional(id: string): Promise<void> {
  const { error } = await supabase.from('professionals').delete().eq('id', id);
  if (error) throw error;
}

/** Número pronto para wa.me (só dígitos; 9 dígitos começados por 9 → Portugal). */
export function whatsappNumber(phone: string | null): string | null {
  if (!phone) return null;
  let d = phone.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 9 && d.startsWith('9')) d = `351${d}`;
  return d.length >= 9 ? d : null;
}

export function whatsappLink(p: Pick<Professional, 'phone' | 'full_name'>): string | null {
  const n = whatsappNumber(p.phone);
  if (!n) return null;
  const first = p.full_name.trim().split(/\s+/)[0];
  const msg = `Olá, ${first}! Vi o seu contacto na app da Redenção Church.`;
  return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
}

export function professionalsLink(): string {
  return `${window.location.origin}/profissionais`;
}

function line(p: Professional): string {
  const parts = [`• *${p.full_name}* — ${p.profession}`];
  if (p.services) parts.push(`   ${p.services}`);
  if (p.phone) parts.push(`   📞 ${p.phone}`);
  if (p.instagram) parts.push(`   Instagram: @${p.instagram}`);
  return parts.join('\n');
}

/** Cartão de uma pessoa, para enviar por WhatsApp. */
export function professionalShareText(p: Professional): string {
  return `🤝 *Profissional da Redenção Church*\n\n${line(p)}\n\nVeja todos na app: ${professionalsLink()}`;
}

/** Lista completa (ou filtrada), agrupada por área. */
export function listShareText(list: Professional[]): string {
  const groups = groupByCategory(list);
  const body = groups.map(([cat, items]) => `*${cat.toUpperCase()}*\n${items.map(line).join('\n')}`).join('\n\n');
  return `🤝 *Profissionais da Redenção Church*\nPrecisa de um serviço? Procure primeiro na família da fé.\n\n${body}\n\nVeja na app: ${professionalsLink()}`;
}

export function groupByCategory(list: Professional[]): [string, Professional[]][] {
  const map = new Map<string, Professional[]>();
  for (const p of list) {
    const k = p.category?.trim() || 'Outros serviços';
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(p);
  }
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0], 'pt'));
}

/** Pesquisa sem acentos nem maiúsculas em nome, profissão, serviços e área. */
export function matchesQuery(p: Professional, query: string): boolean {
  const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const q = norm(query.trim());
  if (!q) return true;
  const hay = norm([p.full_name, p.profession, p.services ?? '', p.category ?? ''].join(' '));
  return q.split(/\s+/).every((w) => hay.includes(w));
}
