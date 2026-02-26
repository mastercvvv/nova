import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { FISCAL_MODULE } from "../../../modules/fiscal"
import FiscalModuleService from "../../../modules/fiscal/service"
import {
  FiscalDocumentStatus,
  FiscalEnvironment,
  PersonType,
} from "../../../modules/fiscal/types"

type ExecuteNuvemFiscalEmissionStepInput = {
  fiscal_document_id: string
}

type SnapshotOrderItem = {
  order_item_id?: string
  variant_id?: string
  title?: string | null
  sku?: string | null
  quantity?: number | null
  unit_price?: number | null
  total?: number | null
  fiscal_profile?: Record<string, unknown> | null
}

type OrderInput = {
  id: string
  customer_id?: string | null
  email?: string | null
}

type CustomerFiscalProfileInput = {
  id: string
  customer_id: string
  tipo_pessoa: PersonType
  cpf_cnpj: string
  nome_razao_social: string
  inscricao_estadual?: string | null
  ind_ie_dest: number
  cep: string
  rua: string
  numero: string
  complemento?: string | null
  bairro: string
  cidade: string
  codigo_ibge_municipio: string
  estado: string
}

type FiscalIssuerInput = {
  id: string
  razao_social: string
  cnpj: string
  inscricao_estadual: string
  crt: number
  endereco: string
  numero: string
  complemento?: string | null
  bairro: string
  cidade: string
  codigo_ibge_municipio: string
  uf: string
  cep: string
  telefone?: string | null
  email?: string | null
  codigo_ibge_uf: number
}

type FiscalContractInput = {
  natureza_operacao: string
  cfop_dentro_estado: string
  cfop_fora_estado: string
  cfop_exterior: string
  ind_pres: number
  fin_nfe: number
}

type NfePaymentConfig = {
  tPag: string
  xPag?: string
}

export type ExecuteNuvemFiscalEmissionStepOutput = {
  fiscal_document_id: string
  status: FiscalDocumentStatus
  mensagem_erro: string | null
  event_message: string
  skip_persist: boolean
  skip_event: boolean
  payload_enviado: Record<string, unknown> | null
  raw_response: Record<string, unknown> | null
  nuvem_fiscal_id: string | null
  chave_acesso: string | null
  protocolo: string | null
  url_danfe: string | null
  url_xml: string | null
  snapshot_emitente: Record<string, unknown> | null
  snapshot_destinatario: Record<string, unknown> | null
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

const normalizeNumber = (value: unknown, fallback = 0) => {
  const parsed = typeof value === "number" ? value : Number(value)
  if (!Number.isFinite(parsed)) {
    return fallback
  }

  return parsed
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
      return "Erro ao emitir NF-e."
    default:
      return "NF-e enviada para processamento na Nuvem Fiscal."
  }
}

const buildCfop = (
  issuerUf: string,
  customerState: string,
  contract: FiscalContractInput
) => {
  if (!customerState) {
    return contract.cfop_dentro_estado
  }

  if (issuerUf.toUpperCase() === customerState.toUpperCase()) {
    return contract.cfop_dentro_estado
  }

  return contract.cfop_fora_estado
}

const buildIdDest = (issuerUf: string, customerState: string) => {
  if (!customerState) {
    return 1
  }

  if (issuerUf.toUpperCase() === customerState.toUpperCase()) {
    return 1
  }

  return 2
}

const toNonEmptyString = (value: unknown, fallback: string) => {
  if (typeof value === "string" && value.trim().length > 0) {
    return value
  }

  return fallback
}

const toDigits = (value: unknown) => `${value ?? ""}`.replace(/\D/g, "")

const normalizeInscricaoEstadual = (value: unknown) => {
  const normalized = `${value ?? ""}`.trim().toUpperCase()
  if (!normalized) {
    return ""
  }

  if (normalized === "ISENTO") {
    return "ISENTO"
  }

  return toDigits(normalized)
}

const normalizeCest = (value: unknown) => {
  const digits = toDigits(value)
  return digits.length === 7 ? digits : undefined
}

const ALLOWED_PAYMENT_METHODS = new Set([
  "01",
  "02",
  "03",
  "04",
  "05",
  "10",
  "11",
  "12",
  "13",
  "14",
  "15",
  "16",
  "17",
  "18",
  "19",
  "90",
  "99",
])

const normalizePaymentMethod = (value: unknown) => {
  const candidate = `${value ?? ""}`.trim()
  if (!candidate) {
    return "99"
  }

  const digits = toDigits(candidate)
  if (digits.length === 1) {
    return `0${digits}`
  }

  if (digits.length !== 2) {
    return "99"
  }

  if (!ALLOWED_PAYMENT_METHODS.has(digits)) {
    return "99"
  }

  return digits
}

const normalizePaymentDescription = (value: unknown) => {
  if (typeof value !== "string") {
    return ""
  }

  return value.trim()
}

const resolvePaymentConfig = (
  payloadEnviado: Record<string, unknown> | null
): NfePaymentConfig => {
  const tPag = normalizePaymentMethod(
    payloadEnviado
      ? readString(payloadEnviado, ["pagamento.tPag", "payment.tPag", "tPag"])
      : null
  )

  if (tPag === "99") {
    const xPagCandidate = payloadEnviado
      ? readString(payloadEnviado, ["pagamento.xPag", "payment.xPag", "xPag"])
      : null
    const xPag = normalizePaymentDescription(xPagCandidate)
    return {
      tPag,
      xPag: xPag || "Outros",
    }
  }

  return { tPag }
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

const buildErrorOutput = (
  fiscalDocumentId: string,
  message: string,
  rawResponse: Record<string, unknown> | null,
  payload: Record<string, unknown> | null,
  snapshotEmitente: Record<string, unknown> | null,
  snapshotDestinatario: Record<string, unknown> | null
): ExecuteNuvemFiscalEmissionStepOutput => ({
  fiscal_document_id: fiscalDocumentId,
  status: FiscalDocumentStatus.ERRO,
  mensagem_erro: message,
  event_message: message,
  skip_persist: false,
  skip_event: false,
  payload_enviado: payload,
  raw_response: rawResponse,
  nuvem_fiscal_id: null,
  chave_acesso: null,
  protocolo: null,
  url_danfe: null,
  url_xml: null,
  snapshot_emitente: snapshotEmitente,
  snapshot_destinatario: snapshotDestinatario,
})

export const executeNuvemFiscalEmissionStep = createStep<
  ExecuteNuvemFiscalEmissionStepInput,
  ExecuteNuvemFiscalEmissionStepOutput,
  void
>(
  "execute-nuvem-fiscal-emission",
  async (input, { container }) => {
    const fiscalService: FiscalModuleService = container.resolve(FISCAL_MODULE)
    const query = container.resolve("query")
    const fiscalDocument = await fiscalService.retrieveFiscalDocument(
      input.fiscal_document_id
    )

    if (!fiscalDocument) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Fiscal document ${input.fiscal_document_id} not found.`
      )
    }

    if (
      fiscalDocument.status === FiscalDocumentStatus.AUTORIZADO ||
      fiscalDocument.status === FiscalDocumentStatus.REJEITADO ||
      fiscalDocument.status === FiscalDocumentStatus.DENEGADO ||
      fiscalDocument.status === FiscalDocumentStatus.CANCELADO
    ) {
      return new StepResponse({
        fiscal_document_id: fiscalDocument.id,
        status: fiscalDocument.status,
        mensagem_erro: fiscalDocument.mensagem_erro ?? null,
        event_message: `Emission ignored because fiscal document is already in terminal status ${fiscalDocument.status}.`,
        skip_persist: true,
        skip_event: true,
        payload_enviado:
          (fiscalDocument.payload_enviado as Record<string, unknown> | null) ??
          null,
        raw_response:
          (fiscalDocument.raw_response as Record<string, unknown> | null) ??
          null,
        nuvem_fiscal_id: fiscalDocument.nuvem_fiscal_id ?? null,
        chave_acesso: fiscalDocument.chave_acesso ?? null,
        protocolo: fiscalDocument.protocolo ?? null,
        url_danfe: fiscalDocument.url_danfe ?? null,
        url_xml: fiscalDocument.url_xml ?? null,
        snapshot_emitente:
          (fiscalDocument.snapshot_emitente as Record<string, unknown> | null) ??
          null,
        snapshot_destinatario:
          (fiscalDocument.snapshot_destinatario as Record<string, unknown> | null) ??
          null,
      })
    }

    if (
      fiscalDocument.status === FiscalDocumentStatus.PENDENTE &&
      fiscalDocument.nuvem_fiscal_id
    ) {
      return new StepResponse({
        fiscal_document_id: fiscalDocument.id,
        status: fiscalDocument.status,
        mensagem_erro: fiscalDocument.mensagem_erro ?? null,
        event_message: "Emission already sent to Nuvem Fiscal. Skipping duplicate processing.",
        skip_persist: true,
        skip_event: true,
        payload_enviado:
          (fiscalDocument.payload_enviado as Record<string, unknown> | null) ??
          null,
        raw_response:
          (fiscalDocument.raw_response as Record<string, unknown> | null) ??
          null,
        nuvem_fiscal_id: fiscalDocument.nuvem_fiscal_id ?? null,
        chave_acesso: fiscalDocument.chave_acesso ?? null,
        protocolo: fiscalDocument.protocolo ?? null,
        url_danfe: fiscalDocument.url_danfe ?? null,
        url_xml: fiscalDocument.url_xml ?? null,
        snapshot_emitente:
          (fiscalDocument.snapshot_emitente as Record<string, unknown> | null) ??
          null,
        snapshot_destinatario:
          (fiscalDocument.snapshot_destinatario as Record<string, unknown> | null) ??
          null,
      })
    }

    const orderResult = await query.graph({
      entity: "order",
      fields: ["id", "customer_id", "email"],
      filters: {
        id: fiscalDocument.order_id,
      },
    })
    const order = ((orderResult.data ?? []) as OrderInput[])[0]

    if (!order) {
      return new StepResponse(
        buildErrorOutput(
          fiscalDocument.id,
          `Order ${fiscalDocument.order_id} not found for fiscal document ${fiscalDocument.id}.`,
          null,
          null,
          null,
          null
        )
      )
    }

    if (!order.customer_id) {
      return new StepResponse(
        buildErrorOutput(
          fiscalDocument.id,
          `Order ${order.id} has no customer_id to resolve fiscal destination data.`,
          null,
          null,
          null,
          null
        )
      )
    }

    const customerProfiles = await fiscalService.listCustomerFiscalProfiles({
      customer_id: order.customer_id,
    })
    const customerProfile = customerProfiles[0] as
      | CustomerFiscalProfileInput
      | undefined

    if (!customerProfile) {
      return new StepResponse(
        buildErrorOutput(
          fiscalDocument.id,
          `Customer fiscal profile not found for customer ${order.customer_id}.`,
          null,
          null,
          null,
          null
        )
      )
    }

    const issuers = await fiscalService.listFiscalIssuers({})
    const issuer = issuers[0] as FiscalIssuerInput | undefined

    if (!issuer) {
      return new StepResponse(
        buildErrorOutput(
          fiscalDocument.id,
          "Fiscal issuer is not configured.",
          null,
          null,
          null,
          customerProfile as unknown as Record<string, unknown>
        )
      )
    }

    const contracts = await fiscalService.listFiscalContracts({ ativo: true })
    const activeContract = contracts[0] as FiscalContractInput | undefined

    if (!activeContract) {
      return new StepResponse(
        buildErrorOutput(
          fiscalDocument.id,
          "No active fiscal contract found.",
          null,
          null,
          issuer as unknown as Record<string, unknown>,
          customerProfile as unknown as Record<string, unknown>
        )
      )
    }

    const snapshotItemsSource = isObject(fiscalDocument.snapshot_itens)
      ? fiscalDocument.snapshot_itens
      : null
    const snapshotItems = Array.isArray(snapshotItemsSource?.items)
      ? (snapshotItemsSource.items as SnapshotOrderItem[])
      : []

    if (snapshotItems.length === 0) {
      return new StepResponse(
        buildErrorOutput(
          fiscalDocument.id,
          `Fiscal document ${fiscalDocument.id} has no snapshot items.`,
          null,
          null,
          issuer as unknown as Record<string, unknown>,
          customerProfile as unknown as Record<string, unknown>
        )
      )
    }

    const idDest = buildIdDest(issuer.uf, customerProfile.estado)
    const cfop = buildCfop(issuer.uf, customerProfile.estado, activeContract)

    const fiscalItemErrors: string[] = []
    const det = snapshotItems.map((item, index) => {
      const fiscalProfile = isObject(item.fiscal_profile) ? item.fiscal_profile : {}
      const quantityCandidate = normalizeNumber(item.quantity, NaN)
      const unitPrice = normalizeNumber(item.unit_price, 0)
      const totalCandidate = normalizeNumber(item.total, NaN)
      const quantity =
        Number.isFinite(quantityCandidate) && quantityCandidate > 0
          ? quantityCandidate
          : Number.isFinite(totalCandidate) && totalCandidate > 0 && unitPrice > 0
            ? totalCandidate / unitPrice
            : 1
      const total =
        Number.isFinite(totalCandidate) && totalCandidate >= 0
          ? totalCandidate
          : unitPrice * quantity
      const gtin = toNonEmptyString(fiscalProfile.gtin, "SEM GTIN")
      const ncm = toNonEmptyString(fiscalProfile.ncm, "")
      const csosn = toNonEmptyString(fiscalProfile.csosn, "102")
      const pisCst = toNonEmptyString(fiscalProfile.pis_cst, "07")
      const cofinsCst = toNonEmptyString(fiscalProfile.cofins_cst, "07")
      const origem = normalizeNumber(fiscalProfile.origem, 0)
      const unidade = toNonEmptyString(fiscalProfile.unidade_medida, "UN")
      const itemCfop = toNonEmptyString(fiscalProfile.cfop_override, cfop)
      const cest = normalizeCest(fiscalProfile.cest)

      if (!ncm) {
        fiscalItemErrors.push(
          `Item ${index + 1} (${item.order_item_id ?? item.variant_id ?? "unknown"}) has no NCM.`
        )
      }

      return {
        nItem: index + 1,
        prod: {
          cProd: toNonEmptyString(
            item.sku,
            toNonEmptyString(
              item.variant_id,
              item.order_item_id ?? `ITEM${index + 1}`
            )
          ),
          cEAN: gtin,
          xProd: toNonEmptyString(item.title, `Item ${index + 1}`),
          NCM: ncm,
          ...(cest ? { CEST: cest } : {}),
          CFOP: itemCfop,
          uCom: unidade,
          qCom: quantity,
          vUnCom: unitPrice,
          vProd: total,
          cEANTrib: gtin,
          uTrib: unidade,
          qTrib: quantity,
          vUnTrib: unitPrice,
          indTot: 1,
        },
        imposto: {
          ICMS: {
            ICMSSN102: {
              orig: origem,
              CSOSN: csosn,
            },
          },
          PIS: {
            PISNT: {
              CST: pisCst,
            },
          },
          COFINS: {
            COFINSNT: {
              CST: cofinsCst,
            },
          },
        },
      }
    })

    if (fiscalItemErrors.length > 0) {
      return new StepResponse(
        buildErrorOutput(
          fiscalDocument.id,
          fiscalItemErrors.join(" "),
          null,
          null,
          issuer as unknown as Record<string, unknown>,
          customerProfile as unknown as Record<string, unknown>
        )
      )
    }

    const totalProdutos = det.reduce(
      (acc, item) => acc + normalizeNumber(item.prod.vProd, 0),
      0
    )
    const payloadEnviadoBase = isObject(fiscalDocument.payload_enviado)
      ? fiscalDocument.payload_enviado
      : null
    const paymentConfig = resolvePaymentConfig(payloadEnviadoBase)
    const paymentValue = paymentConfig.tPag === "90" ? 0 : totalProdutos

    const snapshotEmitente = {
      razao_social: issuer.razao_social,
      cnpj: issuer.cnpj,
      inscricao_estadual: issuer.inscricao_estadual,
      crt: issuer.crt,
      endereco: issuer.endereco,
      numero: issuer.numero,
      complemento: issuer.complemento ?? null,
      bairro: issuer.bairro,
      cidade: issuer.cidade,
      codigo_ibge_municipio: issuer.codigo_ibge_municipio,
      uf: issuer.uf,
      cep: issuer.cep,
      telefone: issuer.telefone ?? null,
      email: issuer.email ?? null,
      codigo_ibge_uf: issuer.codigo_ibge_uf,
    } satisfies Record<string, unknown>

    const snapshotDestinatario = {
      customer_id: customerProfile.customer_id,
      tipo_pessoa: customerProfile.tipo_pessoa,
      cpf_cnpj: customerProfile.cpf_cnpj,
      nome_razao_social: customerProfile.nome_razao_social,
      inscricao_estadual: customerProfile.inscricao_estadual ?? null,
      ind_ie_dest: customerProfile.ind_ie_dest,
      cep: customerProfile.cep,
      rua: customerProfile.rua,
      numero: customerProfile.numero,
      complemento: customerProfile.complemento ?? null,
      bairro: customerProfile.bairro,
      cidade: customerProfile.cidade,
      codigo_ibge_municipio: customerProfile.codigo_ibge_municipio,
      estado: customerProfile.estado,
      email: order.email ?? null,
    } satisfies Record<string, unknown>

    const payload = {
      ambiente: fiscalDocument.ambiente as FiscalEnvironment,
      referencia: fiscalDocument.referencia ?? `order_${order.id}`,
      infNFe: {
        versao: "4.00",
        ide: {
          cUF: issuer.codigo_ibge_uf,
          natOp: activeContract.natureza_operacao,
          mod: 55,
          serie: normalizeNumber(fiscalDocument.serie, 1),
          nNF: normalizeNumber(fiscalDocument.numero_nf, 0),
          dhEmi: new Date().toISOString(),
          tpNF: 1,
          idDest,
          cMunFG: issuer.codigo_ibge_municipio,
          tpImp: 1,
          tpEmis: 1,
          finNFe: activeContract.fin_nfe,
          indFinal: 1,
          indPres: activeContract.ind_pres,
          procEmi: 0,
          verProc: "Nova-Medusa 1.0",
        },
        emit: {
          CNPJ: issuer.cnpj,
          xNome: issuer.razao_social,
          IE: normalizeInscricaoEstadual(issuer.inscricao_estadual),
          CRT: issuer.crt,
          enderEmit: {
            xLgr: issuer.endereco,
            nro: issuer.numero,
            xCpl: issuer.complemento ?? undefined,
            xBairro: issuer.bairro,
            cMun: issuer.codigo_ibge_municipio,
            xMun: issuer.cidade,
            UF: issuer.uf,
            CEP: issuer.cep,
            cPais: "1058",
            xPais: "Brasil",
            fone: issuer.telefone ?? undefined,
          },
        },
        dest: {
          CPF:
            customerProfile.tipo_pessoa === PersonType.PF
              ? customerProfile.cpf_cnpj
              : undefined,
          CNPJ:
            customerProfile.tipo_pessoa === PersonType.PJ
              ? customerProfile.cpf_cnpj
              : undefined,
          xNome: customerProfile.nome_razao_social,
          email: order.email ?? undefined,
          indIEDest: customerProfile.ind_ie_dest,
          IE:
            customerProfile.ind_ie_dest === 1
              ? normalizeInscricaoEstadual(customerProfile.inscricao_estadual) ||
                undefined
              : customerProfile.ind_ie_dest === 2
                ? "ISENTO"
                : undefined,
          enderDest: {
            xLgr: customerProfile.rua,
            nro: customerProfile.numero,
            xCpl: customerProfile.complemento ?? undefined,
            xBairro: customerProfile.bairro,
            cMun: customerProfile.codigo_ibge_municipio,
            xMun: customerProfile.cidade,
            UF: customerProfile.estado,
            CEP: customerProfile.cep,
            cPais: "1058",
            xPais: "Brasil",
          },
        },
        det,
        total: {
          ICMSTot: {
            vBC: 0,
            vICMS: 0,
            vICMSDeson: 0,
            vFCP: 0,
            vBCST: 0,
            vST: 0,
            vFCPST: 0,
            vFCPSTRet: 0,
            vProd: totalProdutos,
            vFrete: 0,
            vSeg: 0,
            vDesc: 0,
            vII: 0,
            vIPI: 0,
            vIPIDevol: 0,
            vPIS: 0,
            vCOFINS: 0,
            vOutro: 0,
            vNF: totalProdutos,
          },
        },
        transp: {
          modFrete: 9,
        },
        pag: {
          detPag: [
            {
              tPag: paymentConfig.tPag,
              ...(paymentConfig.xPag ? { xPag: paymentConfig.xPag } : {}),
              vPag: paymentValue,
            },
          ],
        },
      },
    } satisfies Record<string, unknown>

    const tokenResult = await resolveNuvemFiscalToken()

    if (!tokenResult.token) {
      return new StepResponse(
        buildErrorOutput(
          fiscalDocument.id,
          tokenResult.error ?? "Nuvem Fiscal token is not available.",
          tokenResult.raw,
          payload,
          snapshotEmitente,
          snapshotDestinatario
        )
      )
    }

    const baseUrl =
      process.env.NUVEM_FISCAL_BASE_URL ?? "https://api.nuvemfiscal.com.br"
    const endpoint = process.env.NUVEM_FISCAL_NFE_ENDPOINT ?? "/nfe"
    const requestUrl = `${baseUrl.replace(/\/$/, "")}${
      endpoint.startsWith("/") ? endpoint : `/${endpoint}`
    }`

    try {
      const response = await fetch(requestUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenResult.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      })

      const rawText = await response.text()
      const parsedBody = parseJsonSafe(rawText)
      const parsedRecord = isObject(parsedBody)
        ? parsedBody
        : rawText
          ? ({ raw: rawText } as Record<string, unknown>)
          : {}
      const rawResponse: Record<string, unknown> = {
        http_status: response.status,
        ...parsedRecord,
      }

      if (!response.ok) {
        return new StepResponse(
          buildErrorOutput(
            fiscalDocument.id,
            `Nuvem Fiscal request failed (HTTP ${response.status}).`,
            rawResponse,
            payload,
            snapshotEmitente,
            snapshotDestinatario
          )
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
      const mappedStatusFromProvider = mapNuvemStatusToFiscalStatus(
        providerStatus
      )
      const hasProviderError =
        isObject(parsedRecord.erro) || Array.isArray(parsedRecord.erros)
      const mappedStatus =
        hasProviderError && mappedStatusFromProvider === FiscalDocumentStatus.PENDENTE
          ? FiscalDocumentStatus.ERRO
          : mappedStatusFromProvider
      const responseMessage = readString(parsedRecord, [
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

      return new StepResponse({
        fiscal_document_id: fiscalDocument.id,
        status: mappedStatus,
        mensagem_erro:
          mappedStatus === FiscalDocumentStatus.ERRO
            ? responseMessage ?? "Nuvem Fiscal returned an error status."
            : null,
        event_message: statusMessage(mappedStatus, responseMessage),
        skip_persist: false,
        skip_event: false,
        payload_enviado: payload,
        raw_response: rawResponse,
        nuvem_fiscal_id: nuvemFiscalId,
        chave_acesso: chaveAcesso,
        protocolo,
        url_danfe: urlDanfe,
        url_xml: urlXml,
        snapshot_emitente: snapshotEmitente,
        snapshot_destinatario: snapshotDestinatario,
      })
    } catch (error) {
      return new StepResponse(
        buildErrorOutput(
          fiscalDocument.id,
          `Nuvem Fiscal request exception: ${
            error instanceof Error ? error.message : `${error}`
          }`,
          null,
          payload,
          snapshotEmitente,
          snapshotDestinatario
        )
      )
    }
  }
)
