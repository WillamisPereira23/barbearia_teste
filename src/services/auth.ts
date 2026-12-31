import type { Session } from '@supabase/supabase-js';
import { supabase, supabaseConfigError } from '../lib/supabase';
import type { Perfil, Sessao } from '../types';

function clienteSupabase() {
  if (!supabase) throw new Error(supabaseConfigError ?? 'Supabase não configurado.');
  return supabase;
}

export async function entrarComGoogle() {
  const { error } = await clienteSupabase().auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).toString(),
      queryParams: { prompt: 'select_account' },
    },
  });
  if (error) throw error;
}

export async function sairDoSupabase() {
  const { error } = await clienteSupabase().auth.signOut();
  if (error) throw error;
}

async function sessaoDoApp(session: Session | null): Promise<Sessao | null> {
  if (!session) return null;
  const client = clienteSupabase();
  const { data: vinculo, error } = await client
    .from('user_roles')
    .select('role, professional_id')
    .eq('user_id', session.user.id)
    .maybeSingle();
  if (error) throw error;
  if (!vinculo) throw new Error('Sua conta ainda não tem um perfil cadastrado.');

  const perfil = vinculo.role as Perfil;
  const metadata = session.user.user_metadata ?? {};
  let nome = String(metadata.full_name ?? metadata.name ?? session.user.email ?? 'Usuário');
  let id = session.user.id;

  if (perfil === 'cliente') {
    const { data: cliente, error: erroCliente } = await client
      .from('customers')
      .select('id, name')
      .eq('auth_user_id', session.user.id)
      .maybeSingle();
    if (erroCliente) throw erroCliente;
    if (cliente) { id = cliente.id; nome = cliente.name; }
  } else if (perfil === 'barbeiro' && vinculo.professional_id) {
    id = vinculo.professional_id;
    const { data: profissional, error: erroProfissional } = await client
      .from('professionals')
      .select('name')
      .eq('id', vinculo.professional_id)
      .maybeSingle();
    if (erroProfissional) throw erroProfissional;
    if (profissional) nome = profissional.name;
  }

  return { perfil, nome, id, authId:session.user.id };
}

export function observarSessao(callback:(sessao:Sessao|null, erro:string|null)=>void) {
  const client = supabase;
  if (!client) {
    callback(null, null);
    return () => {};
  }

  let ativo = true;
  let revisao = 0;
  const { data:{ subscription } } = client.auth.onAuthStateChange((_evento, session) => {
    const atual = ++revisao;
    // O callback do Auth não deve aguardar consultas adicionais ao Supabase.
    window.setTimeout(() => {
      void client.auth.initialize().then(async inicializacao => {
        if (inicializacao.error) throw inicializacao.error;
        return await sessaoDoApp(session);
      }).then(
        sessao => { if (ativo && atual === revisao) callback(sessao, null); },
        erro => { if (ativo && atual === revisao) callback(null, erro instanceof Error ? erro.message : 'Não foi possível carregar seu perfil.'); },
      );
    }, 0);
  });

  const inicial = ++revisao;
  void (async () => {
    const inicializacao = await client.auth.initialize();
    if (inicializacao.error) throw inicializacao.error;
    let { data, error } = await client.auth.getSession();
    if (!data.session) {
      const fragmento = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const accessToken = fragmento.get('access_token');
      const refreshToken = fragmento.get('refresh_token');
      if (accessToken && refreshToken) {
        const recuperada = await client.auth.setSession({ access_token:accessToken, refresh_token:refreshToken });
        data = recuperada.data;
        error = recuperada.error;
        if (data.session) window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
      }
    }
    if (!ativo || inicial !== revisao) return;
    if (error) callback(null, error.message);
    else void sessaoDoApp(data.session).then(
      sessao => { if (ativo && inicial === revisao) callback(sessao, null); },
      erro => { if (ativo && inicial === revisao) callback(null, erro instanceof Error ? erro.message : 'NÃ£o foi possÃ­vel carregar seu perfil.'); },
    );
  })().catch(
    erro => { if (ativo && inicial === revisao) callback(null, erro instanceof Error ? erro.message : 'NÃ£o foi possÃ­vel verificar sua sessÃ£o.'); },
  );

  return () => { ativo = false; revisao++; subscription.unsubscribe(); };
}
