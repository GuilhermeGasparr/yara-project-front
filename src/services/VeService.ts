import { montarQueryRelatorio, type FiltrosRelatorio } from "@/utils/filtros";
import { normalizarNotificacoes } from "@/utils/status";
import { getItem } from "@/utils/storage";
import type { DadosUBS } from "./CmService";
import type { Notificacao } from "./NotificationService";

const BASE_URL = "https://yara-project.onrender.com";
//const BASE_URL = "http://localhost:8000";

async function authHeader(): Promise<Record<string, string>> {
  const token = await getItem("sentinela_token");

  if (!token) {
    throw new Error("Não autenticado.");
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function listarNotificacoesVE(): Promise<Notificacao[]> {
  const headers = await authHeader();

  const response = await fetch(`${BASE_URL}/ve/notificacoes`, {
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail ?? "Erro ao carregar notificações estaduais.");
  }

  return normalizarNotificacoes((data["Notificações"] ?? []) as Notificacao[]);
}

export interface Superintendencia {
  id: number;
  nome: string;
}

export async function listarSuperintendenciasVE(): Promise<Superintendencia[]> {
  const headers = await authHeader();

  const response = await fetch(`${BASE_URL}/ve/superintendencias`, {
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail ?? "Erro ao carregar superintendências.");
  }

  return data as Superintendencia[];
}

/** UBS cadastradas em todos os municípios. */
export async function listarDadosUbsVE(): Promise<DadosUBS[]> {
  const headers = await authHeader();

  const response = await fetch(`${BASE_URL}/ve/dados_ubs`, { headers });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail ?? "Erro ao carregar as UBS.");
  }

  return data as DadosUBS[];
}

/** Cadastra uma nova UBS (não uma conta UBS). O estado é definido pelo backend. */
export async function criarUbsVE(payload: {
  nome: string;
  municipio: string;
}): Promise<void> {
  const headers = await authHeader();

  const response = await fetch(`${BASE_URL}/ve/criar_ubs`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    let mensagem = "Erro ao cadastrar a UBS.";

    try {
      const data = await response.json();
      if (typeof data.detail === "string") mensagem = data.detail;
    } catch {}

    throw new Error(mensagem);
  }
}

export async function baixarRelatorioXlsxVE(
  filtros?: FiltrosRelatorio,
): Promise<Blob> {
  const headers = await authHeader();

  const url = `${BASE_URL}/ve/exportar_relatorio/xlsx${montarQueryRelatorio(filtros)}`;

  const response = await fetch(url, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    let mensagem = "Erro ao baixar o relatório estadual.";

    try {
      const data = await response.json();
      mensagem = data.detail ?? mensagem;
    } catch {}

    throw new Error(mensagem);
  }

  return response.blob();
}

export async function baixarRelatorioNotificacaoXlsxVE(
  notificacaoId: number,
): Promise<Blob> {
  const headers = await authHeader();

  const response = await fetch(
    `${BASE_URL}/ve/notificacoes/${notificacaoId}/relatorio_xlsx`,
    {
      method: "GET",
      headers,
    },
  );

  if (!response.ok) {
    let mensagem = "Erro ao baixar o relatório da notificação.";

    try {
      const data = await response.json();
      mensagem = data.detail ?? mensagem;
    } catch {}

    throw new Error(mensagem);
  }

  return response.blob();
}
