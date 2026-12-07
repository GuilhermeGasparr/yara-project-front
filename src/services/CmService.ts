import type { MidiaNotificacao } from "@/types";
import { montarQueryRelatorio, type FiltrosRelatorio } from "@/utils/filtros";
import { normalizarNotificacoes } from "@/utils/status";
import { getItem } from "@/utils/storage";

// const BASE_URL = "https://yara-project.onrender.com";
const BASE_URL = "http://localhost:8000";

const SKIP = { "ngrok-skip-browser-warning": "true" };

async function authHeader(): Promise<Record<string, string>> {
  const token = await getItem("sentinela_token");
  if (!token) throw new Error("Não autenticado.");
  return { ...SKIP, Authorization: `Bearer ${token}` };
}

// ─── UBS do município ─────────────────────────────────────────────────────────

export interface DadosUBS {
  id: number;
  nome: string;
  municipio: string;
}

export async function listarDadosUbsCM(): Promise<DadosUBS[]> {
  const headers = await authHeader();
  const response = await fetch(`${BASE_URL}/cm/dados_ubs`, { headers });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail ?? "Erro ao carregar as UBS.");
  }

  return data as DadosUBS[];
}

// ─── Tipos ────────────────────────────────────────────────────────────────────

export type StatusCM =
  | "EM ANDAMENTO"
  | "EM INVESTIGAÇÃO"
  | "VERÍDICO"
  | "NÃO VERÍDICO"
  | "ENCERRADO";

export interface NotificacaoCM {
  id: number;
  nome: string;
  tipo_evento: string;
  categoria: string;
  data_envio: string;
  data_ocorrencia: string;
  pessoas_animais_infectados_afetados: number;
  local_ocorrencia: string;
  endereco?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  continuidade_situacao: string;
  descricao: string;
  acs_ace_id: number;
  status: StatusCM;
  rascunho: boolean;
  media_urls?: MidiaNotificacao[];
}

export interface DashboardStats {
  total: number;
  em_investigacao: number;
  veridicos: number;
}

// ─── GET /cm/listar_notificacoes ──────────────────────────────────────────────

export async function listarNotificacoesCM(): Promise<NotificacaoCM[]> {
  const headers = await authHeader();

  const res = await fetch(`${BASE_URL}/cm/listar_notificacoes`, {
    headers,
  });

  const data = await res.json();
  console.log("[DEBUG] Primeira notificação recebida:", data.Notificacao?.[0]);

  if (!res.ok) {
    throw new Error(data.detail ?? "Erro ao buscar notificações.");
  }

  return normalizarNotificacoes((data.Notificacao ?? []) as NotificacaoCM[]);
}

// ─── GET /cm/dashboard_stats ──────────────────────────────────────────────────

export async function buscarDashboardStats(): Promise<DashboardStats> {
  const headers = await authHeader();
  const res = await fetch(`${BASE_URL}/cm/dashboard_stats`, { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail ?? "Erro ao buscar estatísticas.");
  return data as DashboardStats;
}

// ─── PATCH status ─────────────────────────────────────────────────────────────

type StatusEndpoint =
  | "status_em_investigacao"
  | "status_veridico"
  | "status_nao_veridico"
  | "status_encerrado";

async function patchStatus(
  id: number,
  endpoint: StatusEndpoint,
): Promise<void> {
  const headers = await authHeader();
  console.log("[DEBUG] ID enviado:", id);
  console.log("[DEBUG] Endpoint:", endpoint);
  console.log("[DEBUG] URL:", `${BASE_URL}/cm/notificacoes/${id}/${endpoint}`);

  const res = await fetch(`${BASE_URL}/cm/notificacoes/${id}/${endpoint}`, {
    method: "PATCH",
    headers,
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.detail ?? "Erro ao atualizar status.");
  }
}

export const setEmInvestigacao = (id: number) =>
  patchStatus(id, "status_em_investigacao");

export const setVeridico = (id: number) => patchStatus(id, "status_veridico");

export const setNaoVeridico = (id: number) =>
  patchStatus(id, "status_nao_veridico");

export const setEncerrado = (id: number) => patchStatus(id, "status_encerrado");

// ─── DELETE /cm/notificacoes/:id/deletar ──────────────────────────────────────

export async function deletarNotificacao(id: number): Promise<void> {
  const headers = await authHeader();

  const res = await fetch(`${BASE_URL}/cm/notificacoes/${id}/deletar`, {
    method: "DELETE",
    headers,
  });

  if (!res.ok) {
    let mensagem = "Erro ao excluir a notificação.";

    try {
      const data = await res.json();
      mensagem = data.detail ?? mensagem;
    } catch {
      // Mantém a mensagem padrão se a resposta não for JSON.
    }

    throw new Error(mensagem);
  }
}

// ─── GET /cm/exportar_relatorio ───────────────────────────────────────────────

export async function exportarRelatorio(): Promise<unknown[]> {
  const headers = await authHeader();
  const res = await fetch(`${BASE_URL}/cm/exportar_relatorio`, { headers });
  const data = await res.json();
  if (!res.ok) throw new Error(data.detail ?? "Erro ao exportar.");
  return data.relatorio ?? [];
}

export async function exportarRelatorioXlsx(
  filtros?: FiltrosRelatorio,
): Promise<Blob> {
  const headers = await authHeader();

  const url = `${BASE_URL}/cm/exportar_relatorio/xlsx${montarQueryRelatorio(filtros)}`;

  const res = await fetch(url, {
    method: "GET",
    headers,
  });

  if (!res.ok) {
    let message = "Erro ao gerar planilha.";

    try {
      const data = await res.json();
      message = data.detail ?? message;
    } catch {}

    throw new Error(message);
  }

  return await res.blob();
}

export async function baixarRelatorioNotificacaoXlsx(
  notificacaoId: number,
): Promise<Blob> {
  const headers = await authHeader();

  const res = await fetch(
    `${BASE_URL}/cm/notificacoes/${notificacaoId}/relatorio_xlsx`,
    {
      method: "GET",
      headers,
    },
  );

  if (!res.ok) {
    let mensagem = "Erro ao gerar relatório.";

    try {
      const data = await res.json();
      mensagem = data.detail ?? mensagem;
    } catch {}

    throw new Error(mensagem);
  }

  return await res.blob();
}
