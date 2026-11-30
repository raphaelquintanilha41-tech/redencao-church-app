import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { fetchIsChurchAdmin } from '../lib/members';
import {
  CATEGORY_SUGGESTIONS,
  createProfessional,
  deleteProfessional,
  emptyProfessional,
  fetchProfessionals,
  groupByCategory,
  listShareText,
  matchesQuery,
  professionalShareText,
  updateProfessional,
  whatsappLink,
  type Professional,
  type ProfessionalFields,
} from '../lib/professionals';
import { ShareIcon } from './ImageViewer';

type Editing = { id: string | null; fields: ProfessionalFields };

export function ProfissionaisScreen() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [list, setList] = useState<Professional[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    let mounted = true;
    fetchProfessionals()
      .then((d) => mounted && setList(d))
      .catch((err) => {
        console.error('[Profissionais] falha ao carregar:', err);
        if (mounted) setFailed(true);
      })
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    fetchIsChurchAdmin(user.id)
      .then((a) => mounted && setIsAdmin(a))
      .catch(() => undefined);
    return () => {
      mounted = false;
    };
  }, [user]);

  const categories = useMemo(() => groupByCategory(list).map(([c]) => c), [list]);
  const filtered = useMemo(
    () => list.filter((p) => matchesQuery(p, query) && (!category || (p.category?.trim() || 'Outros serviços') === category)),
    [list, query, category],
  );
  const groups = useMemo(() => groupByCategory(filtered), [filtered]);

  const share = async (text: string, title: string) => {
    try {
      if (navigator.share) {
        await navigator.share({ text, title });
        return;
      }
      await navigator.clipboard.writeText(text);
      showToast('Copiado. Cole onde quiser partilhar.');
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(text);
        showToast('Copiado. Cole onde quiser partilhar.');
      } catch {
        showToast('Não foi possível partilhar.');
      }
    }
  };

  const save = async () => {
    if (!editing) return;
    const f = editing.fields;
    if (!f.full_name.trim() || !f.profession.trim()) {
      showToast('Preencha o nome e a profissão.');
      return;
    }
    setSaving(true);
    try {
      const saved = editing.id ? await updateProfessional(editing.id, f) : await createProfessional(f);
      setList((prev) =>
        [...prev.filter((p) => p.id !== saved.id), saved].sort((a, b) => a.full_name.localeCompare(b.full_name, 'pt')),
      );
      setEditing(null);
      showToast('Guardado.');
    } catch (err) {
      console.error('[Profissionais] falha ao guardar:', err);
      showToast('Não foi possível guardar.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!editing?.id) return;
    setSaving(true);
    try {
      await deleteProfessional(editing.id);
      setList((prev) => prev.filter((p) => p.id !== editing.id));
      setEditing(null);
      showToast('Removido.');
    } catch (err) {
      console.error('[Profissionais] falha ao remover:', err);
      showToast('Não foi possível remover.');
    } finally {
      setSaving(false);
    }
  };

  const setField = (k: keyof ProfessionalFields, v: string) =>
    setEditing((e) => (e ? { ...e, fields: { ...e.fields, [k]: v } } : e));

  return (
    <div className="static-screen">
      <header className="igreja-header">
        <button type="button" className="biblia-back-btn" onClick={() => navigate('/igreja')}>
          ← Igreja
        </button>
        <div className="prof-title-row">
          <h1 className="igreja-title">Profissionais</h1>
          {list.length > 0 && (
            <button
              type="button"
              className="prof-icon-btn"
              aria-label="Partilhar a lista"
              onClick={() => share(listShareText(filtered.length ? filtered : list), 'Profissionais da Redenção Church')}
            >
              <ShareIcon />
            </button>
          )}
        </div>
        <p className="static-body-text prof-intro">
          Precisa de um serviço? Procure primeiro na família da fé.
        </p>
      </header>

      {list.length > 0 && (
        <>
          <input
            className="static-input"
            type="search"
            inputMode="search"
            placeholder="Procurar por serviço, profissão ou nome"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Procurar profissional"
          />
          {categories.length > 1 && (
            <div className="prof-chips" role="tablist" aria-label="Áreas">
              <button type="button" className={`prof-chip${category === null ? ' is-active' : ''}`} onClick={() => setCategory(null)}>
                Todas
              </button>
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`prof-chip${category === c ? ' is-active' : ''}`}
                  onClick={() => setCategory(category === c ? null : c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {isAdmin && (
        <button type="button" className="btn-secondary prof-add" onClick={() => setEditing({ id: null, fields: emptyProfessional() })}>
          + Adicionar profissional
        </button>
      )}

      {loading ? (
        <p className="home-event-meta">A carregar…</p>
      ) : failed ? (
        <section className="card perfil-section">
          <p className="static-body-text">Não foi possível carregar a lista agora. Tente de novo daqui a pouco.</p>
        </section>
      ) : list.length === 0 ? (
        <section className="card perfil-section">
          <h3 className="home-section-title">Em breve</h3>
          <p className="static-body-text">
            Estamos a reunir as profissões e os serviços dos irmãos da igreja. Em breve a lista aparece aqui.
          </p>
        </section>
      ) : filtered.length === 0 ? (
        <section className="card perfil-section">
          <p className="static-body-text">Não encontrámos ninguém com essa procura. Experimente outra palavra.</p>
        </section>
      ) : (
        groups.map(([cat, items]) => (
          <section key={cat} className="prof-group">
            <h2 className="prof-group-title">
              {cat} <span>{items.length}</span>
            </h2>
            {items.map((p) => {
              const wa = whatsappLink(p);
              return (
                <article key={p.id} className="card prof-card">
                  <div className="prof-card-head">
                    <div className="prof-avatar" aria-hidden="true">
                      {p.full_name.trim().charAt(0).toUpperCase()}
                    </div>
                    <div className="prof-card-text">
                      <div className="prof-name">{p.full_name}</div>
                      <div className="prof-profession">{p.profession}</div>
                    </div>
                    <button
                      type="button"
                      className="prof-icon-btn"
                      aria-label={`Partilhar ${p.full_name}`}
                      onClick={() => share(professionalShareText(p), p.full_name)}
                    >
                      <ShareIcon />
                    </button>
                  </div>
                  {p.services && <p className="prof-services">{p.services}</p>}
                  {(wa || p.instagram || isAdmin) && (
                    <div className="prof-actions">
                      {wa && (
                        <a className="btn-primary prof-action" href={wa} target="_blank" rel="noopener noreferrer">
                          WhatsApp
                        </a>
                      )}
                      {p.instagram && (
                        <a
                          className="btn-secondary prof-action"
                          href={`https://www.instagram.com/${encodeURIComponent(p.instagram)}/`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Instagram
                        </a>
                      )}
                      {isAdmin && (
                        <button
                          type="button"
                          className="btn-secondary prof-action"
                          onClick={() =>
                            setEditing({
                              id: p.id,
                              fields: {
                                full_name: p.full_name,
                                profession: p.profession,
                                category: p.category,
                                services: p.services,
                                phone: p.phone,
                                instagram: p.instagram,
                              },
                            })
                          }
                        >
                          Editar
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </section>
        ))
      )}

      {editing && (
        <div className="prof-modal" data-scroll-lock role="dialog" aria-modal="true" aria-label="Profissional" onClick={() => !saving && setEditing(null)}>
          <div className="prof-modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 className="home-section-title">{editing.id ? 'Editar profissional' : 'Novo profissional'}</h2>
            <div className="static-field">
              <label htmlFor="prof-name">Nome</label>
              <input id="prof-name" className="static-input" value={editing.fields.full_name} onChange={(e) => setField('full_name', e.target.value)} />
            </div>
            <div className="static-field">
              <label htmlFor="prof-profession">Profissão</label>
              <input
                id="prof-profession"
                className="static-input"
                placeholder="Ex.: Eletricista"
                value={editing.fields.profession}
                onChange={(e) => setField('profession', e.target.value)}
              />
            </div>
            <div className="static-field">
              <label htmlFor="prof-category">Área</label>
              <input
                id="prof-category"
                className="static-input"
                list="prof-categories"
                placeholder="Ex.: Construção e obras"
                value={editing.fields.category ?? ''}
                onChange={(e) => setField('category', e.target.value)}
              />
              <datalist id="prof-categories">
                {[...new Set([...categories, ...CATEGORY_SUGGESTIONS])].map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div className="static-field">
              <label htmlFor="prof-services">Serviços que faz (opcional)</label>
              <textarea
                id="prof-services"
                className="static-input"
                rows={3}
                placeholder="Ex.: Instalações elétricas, quadros, reparações"
                value={editing.fields.services ?? ''}
                onChange={(e) => setField('services', e.target.value)}
              />
            </div>
            <div className="static-field">
              <label htmlFor="prof-phone">Telefone / WhatsApp (opcional)</label>
              <input
                id="prof-phone"
                className="static-input"
                type="tel"
                inputMode="tel"
                value={editing.fields.phone ?? ''}
                onChange={(e) => setField('phone', e.target.value)}
              />
            </div>
            <div className="static-field">
              <label htmlFor="prof-instagram">Instagram (opcional)</label>
              <input
                id="prof-instagram"
                className="static-input"
                placeholder="@utilizador"
                value={editing.fields.instagram ?? ''}
                onChange={(e) => setField('instagram', e.target.value)}
              />
            </div>
            <div className="prof-actions">
              <button type="button" className="btn-primary prof-action" onClick={save} disabled={saving}>
                {saving ? 'A guardar…' : 'Guardar'}
              </button>
              <button type="button" className="btn-secondary prof-action" onClick={() => setEditing(null)} disabled={saving}>
                Cancelar
              </button>
            </div>
            {editing.id && (
              <button type="button" className="prof-delete" onClick={remove} disabled={saving}>
                Remover da lista
              </button>
            )}
          </div>
        </div>
      )}

      {toast && <div className="rc-toast" style={{ zIndex: 130 }}>{toast}</div>}
    </div>
  );
}
