import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import { FiscalDocumentStatus } from "../../../modules/fiscal/types"
import { ExecuteNuvemFiscalEmissionStepOutput } from "./execute-nuvem-fiscal-emission"

type SyncNuvemFiscalStatusStepInput = {
  order_id: string
}

type FiscalDocumentSnapshot = {
  id: string
  status: FiscalDocumentStatus
  mensagem_erro?: string | null
  payload_enviado?: Record<string, unknown> | null
  raw_response?: Record<string, unknown> | null
  nuvem_fiscal_id?: string | null
  chave_acesso?: string | null
  protocolo?: string | null
  url_danfe?: string | null
  url_xml?: string | null
  snapshot_emitente?: Record<string, unknown> | null
  snapshot_destinatario?: Record<string, unknown> | null
  created_at?: Date | string | null
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const parseJsonSafe = (value: string) => {
  if (!value) {
    return null
  }

  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

const readAtPath = (source: Record<string, unknown>, path: string) => {
  const parts = path.split(".")
  let current: unknown = source

  for (const part of parts) {
    if (!isObject(current)) {
      return undefined
    }

    current = current[part]
  }

  return current
}

const readString = (source: Record<string, unknown>, paths: string[]) => {
  for (const path of paths) {
    const candidate = readAtPath(source, path)

    if (typeof candidate === "string" && candidate.trim().length > 0) {
      return candidate
    }

    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return `${candidate}`
    }
  }

  return null
}

const normalizeNullable = (value: string | null | undefined) => {
  if (!value) {
    return null
  }

  const normalized = value.trim()
  return normalized.length > 0 ? normalized : null
}

const mapNuvemStatusToFiscalStatus = (status: unknown): FiscalDocumentStatus => {
  const normalized = `${status ?? ""}`.toLowerCase()

  if (normalized.includes("autoriz")) {
    return FiscalDocumentStatus.AUTORIZADO
  }

  if (normalized.includes("rejeit")) {
    return FiscalDocumentStatus.REJEITADO
  }

  if (normalized.includes("deneg")) {
    return FiscalDocumentStatus.DENEGADO
  }

  if (normalized.includes("cancel")) {
    return FiscalDocumentStatus.CANCELADO
  }

  if (normalized.includes("erro")) {
    return FiscalDocumentStatus.ERRO
  }

  return FiscalDocumentStatus.PENDENTE
}

const statusMessage = (status: FiscalDocumentStatus, customMessage: string | null) => {
  if (customMessage) {
    return customMessage
  }

  switch (status) {
    case FiscalDocumentStatus.AUTORIZADO:
      return "NF-e autorizada pela SEFAZ."
    case FiscalDocumentStatus.REJEITADO:
      return "NF-e rejeitada pela SEFAZ."
    case FiscalDocumentStatus.DENEGADO:
      return "NF-e denegada pela SEFAZ."
    case FiscalDocumentStatus.CANCELADO:
      return "NF-e cancelada."
    case FiscalDocumentStatus.ERRO:
      return "Erro ao sincronizar NF-e com a Nuvem Fiscal."
    default:
      return "NF-e ainda em processamento na Nuvem Fiscal."
  }
}

const toTimestamp = (value: Date | string | null | undefined) => {
  if (!value) {
    return 0
  }

  if (value instanceof Date) {
    return value.getTime()
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return 0
  }

  return parsed.getTime()
}

const sortByCreatedAtDesc = <T extends { created_at?: Date | string | null }>(items: T[]) => {
  return [...items].sort(
    (left, right) =>
      toTimestamp(right.created_at ?? null) - toTimestamp(left.created_at ?? null)
  )
}

const resolveNuvemFiscalToken = async () => {
  const directToken =
    process.env.NUVEM_FISCAL_ACCESS_TOKEN ?? process.env.NUVEM_FISCAL_TOKEN

  if (directToken) {
    return {
      token: directToken,
      error: null as string | null,
      raw: null as Record<string, unknown> | null,
    }
  }

  const clientId = process.env.NUVEM_FISCAL_CLIENT_ID
  const clientSecret = process.env.NUVEM_FISCAL_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    return {
      token: null,
      error:
        "Nuvem Fiscal credentials are missing. Configure NUVEM_FISCAL_ACCESS_TOKEN or OAuth client credentials.",
      raw: null as Record<string, unknown> | null,
    }
  }

  const tokenUrl =
    process.env.NUVEM_FISCAL_TOKEN_URL ??
    "https://auth.nuvemfiscal.com.br/oauth/token"
  const scope = process.env.NUVEM_FISCAL_SCOPE ?? "nfe"

  try {
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
      scope,
    })

    const response = await fetch(tokenUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: body.toString(),
    })

    const rawText = await response.text()
    const parsedBody = parseJsonSafe(rawText)
    const parsedRecord = isObject(parsedBody) ? parsedBody : {}
    const rawPayload: Record<string, unknown> = {
      http_status: response.status,
      ...parsedRecord,
    }

    if (!response.ok) {
      return {
        token: null,
        error: `Failed to fetch Nuvem Fiscal OAuth token (HTTP ${response.status}).`,
        raw: rawPayload,
      }
    }

    const token = readString(parsedRecord, ["access_token"])

    if (!token) {
      return {
        token: null,
        error: "Nuvem Fiscal OAuth response has no access_token.",
        raw: rawPayload,
      }
    }

    return {
      token,
      error: null as string | null,
      raw: rawPayload,
    }
  } catch (error) {
    return {
      token: null,
      error: `Failed to fetch Nuvem Fiscal OAuth token: ${
        error instanceof Error ? error.message : `${error}`
      }`,
      raw: null as Record<string, unknown> | null,
    }
  }
}

const resolveStatusEndpointPath = (nuvemFiscalId: string) => {
  const configuredTemplate = process.env.NUVEM_FISCAL_NFE_QUERY_ENDPOINT ?? "/nfe/{id}"
  const encodedId = encodeURIComponent(nuvemFiscalId)

  if (configuredTemplate.includes("{id}")) {
    return configuredTemplate.replace("{id}", encodedId)
  }

  const trimmed = configuredTemplate.endsWith("/")
    ? configuredTemplate.slice(0, -1)
    : configuredTemplate

  return `${trimmed}/${encodedId}`
}

const isFiscalStatusError = (status: FiscalDocumentStatus) => {
  return (
    status === FiscalDocumentStatus.ERRO ||
    status === FiscalDocumentStatus.REJEITADO ||
    status === FiscalDocumentStatus.DENEGADO
  )
}

export const syncNuvemFiscalStatusStep = createStep<
  SyncNuvemFiscalStatusStepInput,
  ExecuteNuvemFiscalEmissionStepOutput,
  void
>("sync-nuvem-fiscal-status", async (input, { container }) => {
  const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)
  const fiscalDocumentsRaw = await fiscalService.listFiscalDocuments({
    order_id: input.order_id,
  })
  const fiscalDocuments = sortByCreatedAtDesc(
    fiscalDocumentsRaw as unknown as FiscalDocumentSnapshot[]
  )
  const fiscalDocument = fiscalDocuments[0]

  if (!fiscalDocument) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `No fiscal document found for order ${input.order_id}.`
    )
  }

  const payloadEnviado =
    (fiscalDocument.payload_enviado as Record<string, unknown> | null) ?? null
  const currentRawResponse =
    (fiscalDocument.raw_response as Record<string, unknown> | null) ?? null
  const snapshotEmitente =
    (fiscalDocument.snapshot_emitente as Record<string, unknown> | null) ?? null
  const snapshotDestinatario =
    (fiscalDocument.snapshot_destinatario as Record<string, unknown> | null) ?? null

  if (!normalizeNullable(fiscalDocument.nuvem_fiscal_id)) {
    return new StepResponse({
      fiscal_document_id: fiscalDocument.id,
      status: fiscalDocument.status,
      mensagem_erro: fiscalDocument.mensagem_erro ?? null,
      event_message:
        "Documento fiscal ainda sem nuvem_fiscal_id. A sincronizacao nao pode ser executada.",
      skip_persist: true,
      skip_event: true,
      payload_enviado: payloadEnviado,
      raw_response: currentRawResponse,
      nuvem_fiscal_id: fiscalDocument.nuvem_fiscal_id ?? null,
      chave_acesso: fiscalDocument.chave_acesso ?? null,
      protocolo: fiscalDocument.protocolo ?? null,
      url_danfe: fiscalDocument.url_danfe ?? null,
      url_xml: fiscalDocument.url_xml ?? null,
      snapshot_emitente: snapshotEmitente,
      snapshot_destinatario: snapshotDestinatario,
    })
  }

  const tokenResult = await resolveNuvemFiscalToken()

  if (!tokenResult.token) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      tokenResult.error ?? "Nuvem Fiscal token is not available."
    )
  }

  const baseUrl =
    process.env.NUVEM_FISCAL_BASE_URL ?? "https://api.nuvemfiscal.com.br"
  const endpointPath = resolveStatusEndpointPath(fiscalDocument.nuvem_fiscal_id as string)
  const requestUrl = `${baseUrl.replace(/\/$/, "")}${
    endpointPath.startsWith("/") ? endpointPath : `/${endpointPath}`
  }`

  let parsedRecord: Record<string, unknown> = {}
  let rawResponse: Record<string, unknown> = {}

  try {
    const response = await fetch(requestUrl, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${tokenResult.token}`,
        Accept: "application/json",
      },
    })

    const rawText = await response.text()
    const parsedBody = parseJsonSafe(rawText)
    parsedRecord = isObject(parsedBody)
      ? parsedBody
      : rawText
        ? { raw: rawText }
        : {}
    rawResponse = {
      http_status: response.status,
      ...parsedRecord,
    }

    if (!response.ok) {
      const providerErrorMessage = readString(parsedRecord, [
        "mensagem",
        "message",
        "erro.mensagem",
        "detail",
      ])
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `Nuvem Fiscal status query failed (HTTP ${response.status})${
          providerErrorMessage ? `: ${providerErrorMessage}` : "."
        }`
      )
    }
  } catch (error) {
    if (error instanceof MedusaError) {
      throw error
    }

    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Nuvem Fiscal status query exception: ${
        error instanceof Error ? error.message : `${error}`
      }`
    )
  }

  const providerStatus = readString(parsedRecord, [
    "status",
    "situacao",
    "estado",
    "motivo_status",
    "codigo_status",
    "data.status",
  ])
  const mappedStatusFromProvider = mapNuvemStatusToFiscalStatus(providerStatus)
  const hasProviderError = isObject(parsedRecord.erro) || Array.isArray(parsedRecord.erros)
  const mappedStatus =
    hasProviderError && mappedStatusFromProvider === FiscalDocumentStatus.PENDENTE
      ? FiscalDocumentStatus.ERRO
      : mappedStatusFromProvider

  const providerMessage = readString(parsedRecord, [
    "mensagem",
    "message",
    "motivo_status",
    "motivo",
    "xMotivo",
    "erro.mensagem",
  ])
  const nuvemFiscalId = readString(parsedRecord, [
    "id",
    "nuvem_fiscal_id",
    "data.id",
  ])
  const chaveAcesso = readString(parsedRecord, [
    "chave_acesso",
    "chave",
    "chNFe",
    "data.chave_acesso",
  ])
  const protocolo = readString(parsedRecord, [
    "protocolo",
    "numero_protocolo",
    "nProt",
    "data.protocolo",
  ])
  const urlDanfe = readString(parsedRecord, [
    "url_danfe",
    "danfe_url",
    "pdf",
    "links.danfe",
  ])
  const urlXml = readString(parsedRecord, [
    "url_xml",
    "xml_url",
    "xml",
    "links.xml",
  ])

  const nextMensagemErro = isFiscalStatusError(mappedStatus)
    ? providerMessage ?? fiscalDocument.mensagem_erro ?? null
    : null
  const nextNuvemFiscalId =
    normalizeNullable(nuvemFiscalId) ?? normalizeNullable(fiscalDocument.nuvem_fiscal_id)
  const nextChaveAcesso =
    normalizeNullable(chaveAcesso) ?? normalizeNullable(fiscalDocument.chave_acesso)
  const nextProtocolo =
    normalizeNullable(protocolo) ?? normalizeNullable(fiscalDocument.protocolo)
  const nextUrlDanfe =
    normalizeNullable(urlDanfe) ?? normalizeNullable(fiscalDocument.url_danfe)
  const nextUrlXml = normalizeNullable(urlXml) ?? normalizeNullable(fiscalDocument.url_xml)

  const statusChanged = mappedStatus !== fiscalDocument.status
  const messageChanged =
    normalizeNullable(nextMensagemErro) !== normalizeNullable(fiscalDocument.mensagem_erro)
  const nuvemIdChanged =
    normalizeNullable(nextNuvemFiscalId) !== normalizeNullable(fiscalDocument.nuvem_fiscal_id)
  const chaveChanged =
    normalizeNullable(nextChaveAcesso) !== normalizeNullable(fiscalDocument.chave_acesso)
  const protocoloChanged =
    normalizeNullable(nextProtocolo) !== normalizeNullable(fiscalDocument.protocolo)
  const urlDanfeChanged =
    normalizeNullable(nextUrlDanfe) !== normalizeNullable(fiscalDocument.url_danfe)
  const urlXmlChanged =
    normalizeNullable(nextUrlXml) !== normalizeNullable(fiscalDocument.url_xml)

  const hasChanged =
    statusChanged ||
    messageChanged ||
    nuvemIdChanged ||
    chaveChanged ||
    protocoloChanged ||
    urlDanfeChanged ||
    urlXmlChanged

  return new StepResponse({
    fiscal_document_id: fiscalDocument.id,
    status: mappedStatus,
    mensagem_erro: nextMensagemErro,
    event_message: `Sincronizacao Nuvem Fiscal: ${statusMessage(
      mappedStatus,
      providerMessage
    )}`,
    skip_persist: !hasChanged,
    skip_event: !hasChanged,
    payload_enviado: payloadEnviado,
    raw_response: rawResponse,
    nuvem_fiscal_id: nextNuvemFiscalId,
    chave_acesso: nextChaveAcesso,
    protocolo: nextProtocolo,
    url_danfe: nextUrlDanfe,
    url_xml: nextUrlXml,
    snapshot_emitente: snapshotEmitente,
    snapshot_destinatario: snapshotDestinatario,
  })
})
