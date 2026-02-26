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

type ResolveIssuerIbgeCodesInput = {
  codigo_ibge_municipio?: string | null
  codigo_ibge_uf?: number | null
  cep: string
  uf: string
}

const lookupMunicipioIbgeByCep = async (cep: string) => {
  const normalizedCep = cleanDigits(cep)
  if (normalizedCep.length !== 8) {
    return null
  }

  try {
    const response = await fetch(
      `https://viacep.com.br/ws/${encodeURIComponent(normalizedCep)}/json/`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      }
    )

    if (!response.ok) {
      return null
    }

    const json = (await response.json()) as Record<string, unknown>
    if (json.erro === true) {
      return null
    }

    const ibge = cleanDigits(`${json.ibge ?? ""}`)
    return ibge.length === 7 ? ibge : null
  } catch {
    return null
  }
}

const getNormalizedUfIbgeCode = (value: number | null | undefined) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null
  }

  const normalized = Math.trunc(value)
  return normalized > 0 ? normalized : null
}

export const resolveIssuerIbgeCodes = async ({
  codigo_ibge_municipio,
  codigo_ibge_uf,
  cep,
  uf,
}: ResolveIssuerIbgeCodesInput) => {
  const providedMunicipioCode = cleanDigits(`${codigo_ibge_municipio ?? ""}`)
  const municipioCodeFromCep =
    providedMunicipioCode.length === 7 ? null : await lookupMunicipioIbgeByCep(cep)

  const resolvedMunicipioCode =
    providedMunicipioCode.length === 7 ? providedMunicipioCode : municipioCodeFromCep

  const providedUfCode = getNormalizedUfIbgeCode(codigo_ibge_uf)
  const resolvedUf = `${uf ?? ""}`.trim().toUpperCase()
  const resolvedUfCode = providedUfCode ?? UF_TO_IBGE_CODE[resolvedUf] ?? null

  if (!resolvedMunicipioCode) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Nao foi possivel determinar o codigo IBGE do municipio automaticamente. Confira o CEP do emitente."
    )
  }

  if (!resolvedUfCode) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Nao foi possivel determinar o codigo IBGE da UF automaticamente. Confira a UF do emitente."
    )
  }

  return {
    codigo_ibge_municipio: resolvedMunicipioCode,
    codigo_ibge_uf: resolvedUfCode,
  }
}
