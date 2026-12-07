import { montarQueryRelatorio, type FiltrosRelatorio } from "@/utils/filtros";
import { normalizarNotificacoes } from "@/utils/status";
import { getItem } from "@/utils/storage";
import type { Notificacao } from "./NotificationService";

// const BASE_URL = "https://yara-project.onrender.com";
const BASE_URL = "http://localhost:8000";

async function authHeader(): Promise<Record<string, string>> {
  const token = await getItem("sentinela_token");

  if (!token) {
    throw new Error("Não autenticado.");
  }

  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function listarNotificacoesRegionais(): Promise<Notificacao[]> {
  const headers = await authHeader();

  const response = await fetch(`${BASE_URL}/vr/notificacoes`, {
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail ?? "Erro ao carregar notificações da regional.",
    );
  }

  return normalizarNotificacoes(data as Notificacao[]);
}

export interface Municipio {
  id: number;
  municipio: string;
}

export async function listarMunicipiosVR(): Promise<Municipio[]> {
  const headers = await authHeader();

  const response = await fetch(`${BASE_URL}/vr/municipios`, {
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.detail ?? "Erro ao carregar municípios.");
  }

  return data as Municipio[];
}

export interface DadosSuperintendencia {
  nome: string;
  coads?: string[];
}

export async function obterDadosSuperintendencia(): Promise<DadosSuperintendencia> {
  const headers = await authHeader();

  const response = await fetch(`${BASE_URL}/vr/dados_superintendencia_coads`, {
    headers,
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.detail ?? "Erro ao carregar dados da superintendência.",
    );
  }

  if (!Array.isArray(data) || data.length === 0) {
    throw new Error("Nenhuma superintendência foi encontrada.");
  }

  return {
    nome: data[0].Superintendencia,
    coads: data.map((item: { COADS: string }) => item.COADS),
  };
}

export async function baixarRelatorioNotificacaoXlsxRegional(
  notificacaoId: number,
): Promise<Blob> {
  const headers = await authHeader();

  const response = await fetch(
    `${BASE_URL}/vr/notificacoes/${notificacaoId}/relatorio_xlsx`,
    { headers },
  );

  if (!response.ok) {
    let mensagem = "Erro ao baixar o relatório da notificação.";

    try {
      const data = await response.json();
      mensagem = data.detail ?? mensagem;
    } catch {
      // Mantém a mensagem padrão se a resposta não for JSON.
    }

    throw new Error(mensagem);
  }

  return response.blob();
}

export async function exportarRelatorioRegionalXlsx(
  filtros?: FiltrosRelatorio,
): Promise<Blob> {
  const headers = await authHeader();

  const url = `${BASE_URL}/vr/exportar_relatorio/xlsx${montarQueryRelatorio(filtros)}`;

  const response = await fetch(url, {
    headers,
  });

  if (!response.ok) {
    let mensagem = "Não foi possível gerar a planilha.";

    try {
      const data = await response.json();
      mensagem = data.detail ?? mensagem;
    } catch {
      // Mantém a mensagem padrão se a resposta não for JSON.
    }

    throw new Error(mensagem);
  }

  return response.blob();
}
