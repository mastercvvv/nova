import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

const UF_TO_IBGE_CODE: Record<string, number> = {
  AC: 12,
  AL: 27,
  AM: 13,
  AP: 16,
  BA: 29,
  CE: 23,
  DF: 53,
  ES: 32,
  GO: 52,
  MA: 21,
  MG: 31,
  MS: 50,
  MT: 51,
  PA: 15,
  PB: 25,
  PE: 26,
  PI: 22,
  PR: 41,
  RJ: 33,
  RN: 24,
  RO: 11,
  RR: 14,
  RS: 43,
  SC: 42,
  SE: 28,
  SP: 35,
  TO: 17,
}

const cleanDigits = (value: string) => value.replace(/\D/g, "")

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
      return candidate.trim()
    }

    if (typeof candidate === "number" && Number.isFinite(candidate)) {
      return `${candidate}`
    }
  }

  return null
}

const readNumber = (source: Record<string, unknown>, paths: string[]) => {
  const value = readString(source, paths)
  if (!value) {
    return null
  }

  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed)) {
    return null
  }

  return parsed
}

const buildAddressLine = (source: Record<string, unknown>) => {
  const fullAddress = readString(source, [
    "endereco",
    "logradouro_completo",
    "estabelecimento.endereco.logradouro_completo",
  ])
  if (fullAddress) {
    return fullAddress
  }

  const tipoLogradouro = readString(source, [
    "tipo_logradouro",
    "estabelecimento.tipo_logradouro",
  ])
  const logradouro = readString(source, [
    "logradouro",
    "endereco.logradouro",
    "estabelecimento.logradouro",
    "estabelecimento.endereco.logradouro",
  ])

  if (tipoLogradouro && logradouro) {
    const normalizedTipo = tipoLogradouro.trim().toLowerCase()
    const normalizedLogradouro = logradouro.trim().toLowerCase()
    if (normalizedLogradouro.startsWith(normalizedTipo)) {
      return logradouro
    }

    return `${tipoLogradouro} ${logradouro}`.trim()
  }

  return logradouro ?? tipoLogradouro ?? null
}

type ViaCepLookup = {
  logradouro: string | null
  bairro: string | null
  cidade: string | null
  uf: string | null
  ibge: string | null
  complemento: string | null
}

const lookupViaCep = async (cep: string): Promise<ViaCepLookup | null> => {
  if (cep.length !== 8) {
    return null
  }

  const requestUrl = `https://viacep.com.br/ws/${encodeURIComponent(cep)}/json/`

  try {
    const response = await fetch(requestUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
    })

    if (!response.ok) {
      return null
    }

    const rawText = await response.text()
    const parsed = parseJsonSafe(rawText)
    if (!isObject(parsed) || parsed.erro === true) {
      return null
    }

    return {
      logradouro: readString(parsed, ["logradouro"]),
      bairro: readString(parsed, ["bairro"]),
      cidade: readString(parsed, ["localidade"]),
      uf: readString(parsed, ["uf"]),
      ibge: cleanDigits(readString(parsed, ["ibge"]) ?? "") || null,
      complemento: readString(parsed, ["complemento"]),
    }
  } catch {
    return null
  }
}

const resolveNuvemFiscalToken = async () => {
  const directToken =
    process.env.NUVEM_FISCAL_ACCESS_TOKEN ?? process.env.NUVEM_FISCAL_TOKEN

  if (directToken) {
    return {
      token: directToken,
      error: null as string | null,
    }
  }

  const clientId = process.env.NUVEM_FISCAL_CLIENT_ID
  const clientSecret = process.env.NUVEM_FISCAL_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    return {
      token: null,
      error:
        "Credenciais da Nuvem Fiscal ausentes. Configure NUVEM_FISCAL_CLIENT_ID e NUVEM_FISCAL_CLIENT_SECRET.",
    }
  }

  const tokenUrl =
    process.env.NUVEM_FISCAL_TOKEN_URL ??
    "https://auth.nuvemfiscal.com.br/oauth/token"
  const scope = process.env.NUVEM_FISCAL_CNPJ_SCOPE ?? "cnpj"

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
    const token = readString(parsedRecord, ["access_token"])

    if (!response.ok || !token) {
      return {
        token: null,
        error: `Falha ao obter token OAuth da Nuvem Fiscal (HTTP ${response.status}).`,
      }
    }

    return {
      token,
      error: null as string | null,
    }
  } catch (error) {
    return {
      token: null,
      error: `Falha ao obter token OAuth da Nuvem Fiscal: ${
        error instanceof Error ? error.message : `${error}`
      }`,
    }
  }
}

const resolveCnpjEndpointPath = (cnpj: string) => {
  const configuredTemplate =
    process.env.NUVEM_FISCAL_CNPJ_ENDPOINT ?? "/cnpj/{cnpj}"
  const encodedCnpj = encodeURIComponent(cnpj)

  if (configuredTemplate.includes("{cnpj}")) {
    return configuredTemplate.replace("{cnpj}", encodedCnpj)
  }

  const trimmed = configuredTemplate.endsWith("/")
    ? configuredTemplate.slice(0, -1)
    : configuredTemplate

  return `${trimmed}/${encodedCnpj}`
}

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const cnpj = cleanDigits(`${req.params.cnpj ?? ""}`)

  if (cnpj.length !== 14) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "CNPJ invalido. Informe 14 digitos."
    )
  }

  const tokenResult = await resolveNuvemFiscalToken()
  if (!tokenResult.token) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      tokenResult.error ?? "Nao foi possivel autenticar na Nuvem Fiscal."
    )
  }

  const baseUrl =
    process.env.NUVEM_FISCAL_BASE_URL ?? "https://api.nuvemfiscal.com.br"
  const endpointPath = resolveCnpjEndpointPath(cnpj)
  const requestUrl = `${baseUrl.replace(/\/$/, "")}${
    endpointPath.startsWith("/") ? endpointPath : `/${endpointPath}`
  }`

  const response = await fetch(requestUrl, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${tokenResult.token}`,
      Accept: "application/json",
    },
  })

  const rawText = await response.text()
  const parsedBody = parseJsonSafe(rawText)
  const parsedRecord = isObject(parsedBody)
    ? parsedBody
    : rawText
      ? ({ raw: rawText } as Record<string, unknown>)
      : {}

  if (!response.ok) {
    const providerMessage = readString(parsedRecord, [
      "mensagem",
      "message",
      "erro.mensagem",
      "detail",
      "error_description",
    ])

    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Consulta CNPJ falhou na Nuvem Fiscal (HTTP ${response.status})${
        providerMessage ? `: ${providerMessage}` : "."
      }`
    )
  }

  const razaoSocial = readString(parsedRecord, [
    "razao_social",
    "nome_razao_social",
    "nome_empresarial",
    "empresa.razao_social",
  ])
  const inscricaoEstadual = readString(parsedRecord, [
    "inscricao_estadual",
    "ie",
    "estabelecimento.inscricao_estadual",
  ])
  const endereco = buildAddressLine(parsedRecord)
  const numero = readString(parsedRecord, [
    "numero",
    "endereco.numero",
    "estabelecimento.numero",
    "estabelecimento.endereco.numero",
  ])
  const complemento = readString(parsedRecord, [
    "complemento",
    "endereco.complemento",
    "estabelecimento.complemento",
    "estabelecimento.endereco.complemento",
  ])
  const bairro = readString(parsedRecord, [
    "bairro",
    "endereco.bairro",
    "estabelecimento.bairro",
    "estabelecimento.endereco.bairro",
  ])
  const cidade = readString(parsedRecord, [
    "cidade",
    "nome_municipio",
    "municipio.nome_municipio",
    "municipio.descricao",
    "municipio",
    "cidade.nome",
    "cidade.descricao",
    "municipio.nome",
    "endereco.localidade",
    "endereco.cidade",
    "endereco.municipio",
    "endereco.nome_municipio",
    "endereco.municipio.nome",
    "endereco.municipio.descricao",
    "estabelecimento.cidade",
    "estabelecimento.municipio",
    "estabelecimento.nome_municipio",
    "estabelecimento.cidade.nome",
    "estabelecimento.cidade.descricao",
    "estabelecimento.endereco.cidade",
    "estabelecimento.endereco.localidade",
    "estabelecimento.endereco.municipio",
    "estabelecimento.endereco.nome_municipio",
    "estabelecimento.endereco.municipio.nome",
    "estabelecimento.endereco.municipio.descricao",
    "estabelecimento.municipio.nome",
    "estabelecimento.municipio.descricao",
  ])
  const codigoIbgeMunicipio = cleanDigits(
    readString(parsedRecord, [
      "codigo_ibge_municipio",
      "codigo_municipio",
      "codigo_municipio_ibge",
      "municipio.codigo",
      "municipio.codigo_municipio",
      "cidade.codigo_ibge",
      "cidade.ibge",
      "municipio.codigo_ibge",
      "municipio.ibge",
      "municipio.codigo_ibge",
      "endereco.codigo_ibge_municipio",
      "endereco.codigo_municipio",
      "endereco.ibge",
      "estabelecimento.codigo_ibge_municipio",
      "estabelecimento.codigo_municipio_ibge",
      "estabelecimento.codigo_municipio",
      "estabelecimento.ibge",
      "estabelecimento.municipio.codigo_ibge",
      "estabelecimento.municipio.ibge",
      "estabelecimento.cidade.codigo_ibge",
      "estabelecimento.cidade.ibge",
      "estabelecimento.endereco.codigo_ibge_municipio",
      "estabelecimento.endereco.codigo_municipio",
      "estabelecimento.endereco.municipio.codigo_ibge",
      "estabelecimento.endereco.municipio.ibge",
      "estabelecimento.endereco.ibge",
      "estabelecimento.cidade.codigo_ibge",
    ]) ?? ""
  )
  const uf = readString(parsedRecord, [
    "uf",
    "estado",
    "endereco.uf",
    "estabelecimento.uf",
    "estabelecimento.estado.sigla",
  ])
  const cep = cleanDigits(
    readString(parsedRecord, [
      "cep",
      "endereco.cep",
      "estabelecimento.cep",
      "estabelecimento.endereco.cep",
    ]) ?? ""
  )
  const telefone = cleanDigits(
    readString(parsedRecord, [
      "telefone",
      "telefone_1",
      "ddd_telefone_1",
      "estabelecimento.telefone",
    ]) ?? ""
  )
  const email = readString(parsedRecord, [
    "email",
    "correio_eletronico",
    "estabelecimento.email",
  ])

  const normalizedUf = (uf ?? "").trim().toUpperCase()

  const viaCepLookup = await lookupViaCep(cep)

  const resolvedEndereco = endereco ?? viaCepLookup?.logradouro ?? ""
  const resolvedBairro = bairro ?? viaCepLookup?.bairro ?? ""
  const resolvedCidade = cidade ?? viaCepLookup?.cidade ?? ""
  const resolvedUf =
    normalizedUf || `${viaCepLookup?.uf ?? ""}`.trim().toUpperCase() || ""
  const resolvedComplemento = complemento ?? viaCepLookup?.complemento ?? ""
  const resolvedCodigoIbgeMunicipio =
    codigoIbgeMunicipio.length === 7
      ? codigoIbgeMunicipio
      : cleanDigits(viaCepLookup?.ibge ?? "")

  const codigoIbgeUf =
    readNumber(parsedRecord, [
      "codigo_ibge_uf",
      "estado.codigo_ibge",
      "estabelecimento.estado.codigo_ibge",
    ]) ?? UF_TO_IBGE_CODE[resolvedUf] ?? null

  res.json({
    cnpj_lookup: {
      cnpj,
      razao_social: razaoSocial ?? "",
      inscricao_estadual: inscricaoEstadual ?? "",
      endereco: resolvedEndereco,
      numero: numero ?? "",
      complemento: resolvedComplemento,
      bairro: resolvedBairro,
      cidade: resolvedCidade,
      codigo_ibge_municipio: resolvedCodigoIbgeMunicipio,
      uf: resolvedUf,
      cep,
      telefone,
      email: email ?? "",
      codigo_ibge_uf: codigoIbgeUf,
    },
  })
}
