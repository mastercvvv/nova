import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminCustomer, DetailWidgetProps } from "@medusajs/framework/types"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Text,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { sdk } from "../lib/sdk"

type TipoPessoa = "PF" | "PJ"
type IndIEDestForm = "1" | "2" | "9"

type CustomerFiscalProfile = {
  id: string
  customer_id: string
  tipo_pessoa: TipoPessoa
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
  estado: string
  codigo_ibge_municipio: string
}

type CustomerFiscalProfilesResponse = {
  customer_fiscal_profiles: CustomerFiscalProfile[]
}

type FormData = {
  tipo_pessoa: TipoPessoa
  cpf_cnpj: string
  nome_razao_social: string
  inscricao_estadual: string
  ind_ie_dest: IndIEDestForm
  cep: string
  rua: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  estado: string
  codigo_ibge_municipio: string
}

type UpsertPayload = {
  tipo_pessoa: TipoPessoa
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
  estado: string
  codigo_ibge_municipio: string
}

const EMPTY_FORM: FormData = {
  tipo_pessoa: "PF",
  cpf_cnpj: "",
  nome_razao_social: "",
  inscricao_estadual: "",
  ind_ie_dest: "9",
  cep: "",
  rua: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  estado: "",
  codigo_ibge_municipio: "",
}

const UF_OPTIONS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
]

const cleanDigits = (value: string) => value.replace(/\D/g, "")

const normalizeInscricaoEstadual = (value: string) => {
  const normalized = value.trim().toUpperCase()

  if (!normalized) {
    return null
  }

  if (normalized === "ISENTO") {
    return "ISENTO"
  }

  const sanitized = normalized.replace(/[^0-9A-Z]/g, "")
  return sanitized || null
}

const toFormData = (profile: CustomerFiscalProfile | null): FormData => {
  if (!profile) {
    return EMPTY_FORM
  }

  const indIEDest = [1, 2, 9].includes(profile.ind_ie_dest) ? profile.ind_ie_dest : 9

  return {
    tipo_pessoa: profile.tipo_pessoa ?? "PF",
    cpf_cnpj: profile.cpf_cnpj ?? "",
    nome_razao_social: profile.nome_razao_social ?? "",
    inscricao_estadual: profile.inscricao_estadual ?? "",
    ind_ie_dest: `${indIEDest}` as IndIEDestForm,
    cep: profile.cep ?? "",
    rua: profile.rua ?? "",
    numero: profile.numero ?? "",
    complemento: profile.complemento ?? "",
    bairro: profile.bairro ?? "",
    cidade: profile.cidade ?? "",
    estado: profile.estado ?? "",
    codigo_ibge_municipio: profile.codigo_ibge_municipio ?? "",
  }
}

const isProfileComplete = (profile: CustomerFiscalProfile | null) =>
  !!(
    profile &&
    profile.cpf_cnpj &&
    profile.nome_razao_social &&
    profile.cep &&
    profile.rua &&
    profile.numero &&
    profile.bairro &&
    profile.cidade &&
    profile.estado &&
    profile.codigo_ibge_municipio
  )

const CustomerFiscalWidget = ({ data: customer }: DetailWidgetProps<AdminCustomer>) => {
  const queryClient = useQueryClient()
  const [form, setForm] = useState<FormData>(EMPTY_FORM)
  const [isCepLoading, setIsCepLoading] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ["customer-fiscal", customer.id],
    queryFn: () =>
      sdk.client.fetch<CustomerFiscalProfilesResponse>(
        `/admin/customers-fiscal?customer_id=${encodeURIComponent(customer.id)}`
      ),
  })

  const profile = data?.customer_fiscal_profiles?.[0] ?? null

  useEffect(() => {
    setForm(toFormData(profile))
  }, [profile])

  const status = useMemo(() => {
    if (!profile) {
      return {
        label: "Nao cadastrado",
        color: "grey" as const,
      }
    }

    if (isProfileComplete(profile)) {
      return {
        label: "Completo",
        color: "green" as const,
      }
    }

    return {
      label: "Incompleto",
      color: "orange" as const,
    }
  }, [profile])

  const invalidateQuery = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["customer-fiscal", customer.id],
    })
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: UpsertPayload) => {
      if (profile) {
        await sdk.client.fetch(`/admin/customers-fiscal/${profile.id}`, {
          method: "PUT",
          body: payload,
        })
        return "updated" as const
      }

      await sdk.client.fetch(`/admin/customers-fiscal`, {
        method: "POST",
        body: {
          ...payload,
          customer_id: customer.id,
        },
      })
      return "created" as const
    },
    onSuccess: async (mode) => {
      await invalidateQuery()
      toast.success(
        mode === "created"
          ? "Cadastro fiscal criado no cliente."
          : "Cadastro fiscal atualizado no cliente."
      )
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Erro ao salvar cadastro fiscal do cliente."
      toast.error(message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!profile) {
        return
      }

      await sdk.client.fetch(`/admin/customers-fiscal/${profile.id}`, {
        method: "DELETE",
      })
    },
    onSuccess: async () => {
      await invalidateQuery()
      setForm(EMPTY_FORM)
      toast.success("Cadastro fiscal removido do cliente.")
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Erro ao remover cadastro fiscal do cliente."
      toast.error(message)
    },
  })

  const isBusy = saveMutation.isPending || deleteMutation.isPending || isCepLoading

  const buildPayload = (): UpsertPayload | null => {
    const cpfCnpj = cleanDigits(form.cpf_cnpj)
    const cep = cleanDigits(form.cep)
    const codigoIbgeMunicipio = cleanDigits(form.codigo_ibge_municipio)
    const estado = form.estado.trim().toUpperCase()
    const indIEDest = Number.parseInt(form.ind_ie_dest, 10)

    const missingFields: string[] = []

    if (form.tipo_pessoa === "PF" && cpfCnpj.length !== 11) {
      missingFields.push("cpf (11 digitos)")
    }
    if (form.tipo_pessoa === "PJ" && cpfCnpj.length !== 14) {
      missingFields.push("cnpj (14 digitos)")
    }
    if (!form.nome_razao_social.trim()) {
      missingFields.push("nome/razao social")
    }
    if (!Number.isFinite(indIEDest) || ![1, 2, 9].includes(indIEDest)) {
      missingFields.push("indicador IE")
    }
    if (cep.length !== 8) {
      missingFields.push("cep (8 digitos)")
    }
    if (!form.rua.trim()) {
      missingFields.push("rua")
    }
    if (!form.numero.trim()) {
      missingFields.push("numero")
    }
    if (!form.bairro.trim()) {
      missingFields.push("bairro")
    }
    if (!form.cidade.trim()) {
      missingFields.push("cidade")
    }
    if (estado.length !== 2) {
      missingFields.push("UF")
    }
    if (codigoIbgeMunicipio.length !== 7) {
      missingFields.push("codigo IBGE do municipio (7 digitos)")
    }

    if (missingFields.length > 0) {
      toast.error(`Preencha os campos obrigatorios: ${missingFields.join(", ")}.`)
      return null
    }

    return {
      tipo_pessoa: form.tipo_pessoa,
      cpf_cnpj: cpfCnpj,
      nome_razao_social: form.nome_razao_social.trim(),
      inscricao_estadual: normalizeInscricaoEstadual(form.inscricao_estadual),
      ind_ie_dest: indIEDest,
      cep,
      rua: form.rua.trim(),
      numero: form.numero.trim(),
      complemento: form.complemento.trim() || null,
      bairro: form.bairro.trim(),
      cidade: form.cidade.trim(),
      estado,
      codigo_ibge_municipio: codigoIbgeMunicipio,
    }
  }

  const handleSave = () => {
    const payload = buildPayload()
    if (!payload) {
      return
    }

    saveMutation.mutate(payload)
  }

  const fetchViaCep = async () => {
    const cep = cleanDigits(form.cep)
    if (cep.length !== 8) {
      toast.error("CEP deve ter 8 digitos.")
      return
    }

    setIsCepLoading(true)

    try {
      const response = await fetch(`https://viacep.com.br/ws/${encodeURIComponent(cep)}/json/`)
      const json = (await response.json()) as Record<string, unknown>
      if (json.erro === true) {
        toast.error("CEP nao encontrado.")
        return
      }

      setForm((prev) => ({
        ...prev,
        rua: `${json.logradouro ?? prev.rua}`,
        bairro: `${json.bairro ?? prev.bairro}`,
        cidade: `${json.localidade ?? prev.cidade}`,
        estado: `${json.uf ?? prev.estado}`.toUpperCase(),
        codigo_ibge_municipio: `${json.ibge ?? prev.codigo_ibge_municipio}`,
      }))

      toast.success("Endereco preenchido pelo CEP.")
    } catch {
      toast.error("Erro ao consultar CEP.")
    } finally {
      setIsCepLoading(false)
    }
  }

  return (
    <Container className="p-0 overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base">
        <div>
          <Heading level="h2">Cadastro Fiscal</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Perfil fiscal vinculado ao cliente atual para emissao de NF-e.
          </Text>
        </div>
        <Badge size="2xsmall" color={status.color} rounded="full">
          {status.label}
        </Badge>
      </div>

      {isLoading ? (
        <div className="px-6 py-6">
          <Text size="small" className="text-ui-fg-subtle">
            Carregando cadastro fiscal...
          </Text>
        </div>
      ) : (
        <div className="px-6 py-6 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-y-1">
            <Label>Tipo de Pessoa</Label>
            <Select
              value={form.tipo_pessoa}
              onValueChange={(value) =>
                setForm((prev) => ({ ...prev, tipo_pessoa: value as TipoPessoa }))
              }
            >
              <Select.Trigger>
                <Select.Value placeholder="Selecione" />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="PF">PF - Pessoa Fisica</Select.Item>
                <Select.Item value="PJ">PJ - Pessoa Juridica</Select.Item>
              </Select.Content>
            </Select>
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>{form.tipo_pessoa === "PF" ? "CPF" : "CNPJ"}</Label>
            <Input
              value={form.cpf_cnpj}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, cpf_cnpj: event.target.value }))
              }
              disabled={isBusy}
            />
          </div>

          <div className="flex flex-col gap-y-1 md:col-span-2">
            <Label>Nome / Razao Social</Label>
            <Input
              value={form.nome_razao_social}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, nome_razao_social: event.target.value }))
              }
              disabled={isBusy}
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>Inscricao Estadual (opcional)</Label>
            <Input
              value={form.inscricao_estadual}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, inscricao_estadual: event.target.value }))
              }
              disabled={isBusy}
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>Indicador IE do Destinatario</Label>
            <Select
              value={form.ind_ie_dest}
              onValueChange={(value) =>
                setForm((prev) => ({ ...prev, ind_ie_dest: value as IndIEDestForm }))
              }
            >
              <Select.Trigger>
                <Select.Value placeholder="Selecione" />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="1">1 - Contribuinte</Select.Item>
                <Select.Item value="2">2 - Isento</Select.Item>
                <Select.Item value="9">9 - Nao contribuinte</Select.Item>
              </Select.Content>
            </Select>
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>CEP</Label>
            <div className="flex items-center gap-2">
              <Input
                value={form.cep}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, cep: event.target.value }))
                }
                disabled={isBusy}
              />
              <Button
                size="small"
                variant="secondary"
                onClick={fetchViaCep}
                isLoading={isCepLoading}
                disabled={isBusy}
              >
                Buscar
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-y-1 md:col-span-2">
            <Label>Rua / Logradouro</Label>
            <Input
              value={form.rua}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, rua: event.target.value }))
              }
              disabled={isBusy}
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>Numero</Label>
            <Input
              value={form.numero}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, numero: event.target.value }))
              }
              disabled={isBusy}
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>Complemento (opcional)</Label>
            <Input
              value={form.complemento}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, complemento: event.target.value }))
              }
              disabled={isBusy}
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>Bairro</Label>
            <Input
              value={form.bairro}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, bairro: event.target.value }))
              }
              disabled={isBusy}
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>Cidade</Label>
            <Input
              value={form.cidade}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, cidade: event.target.value }))
              }
              disabled={isBusy}
            />
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>Estado (UF)</Label>
            <Select
              value={form.estado}
              onValueChange={(value) => setForm((prev) => ({ ...prev, estado: value }))}
            >
              <Select.Trigger>
                <Select.Value placeholder="UF" />
              </Select.Trigger>
              <Select.Content>
                {UF_OPTIONS.map((uf) => (
                  <Select.Item key={uf} value={uf}>
                    {uf}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>

          <div className="flex flex-col gap-y-1">
            <Label>Codigo IBGE do Municipio</Label>
            <Input
              value={form.codigo_ibge_municipio}
              onChange={(event) =>
                setForm((prev) => ({
                  ...prev,
                  codigo_ibge_municipio: event.target.value,
                }))
              }
              disabled={isBusy}
            />
          </div>

          <div className="flex items-center justify-end gap-2 md:col-span-2">
            {profile ? (
              <Button
                size="small"
                variant="danger"
                onClick={() => deleteMutation.mutate()}
                disabled={isBusy}
                isLoading={deleteMutation.isPending}
              >
                Excluir cadastro fiscal
              </Button>
            ) : null}

            <Button
              size="small"
              onClick={handleSave}
              disabled={isBusy}
              isLoading={saveMutation.isPending}
            >
              {profile ? "Salvar alteracoes" : "Criar cadastro fiscal"}
            </Button>
          </div>
        </div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "customer.details.after",
})

export default CustomerFiscalWidget
