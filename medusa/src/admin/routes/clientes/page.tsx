import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Users } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Table,
  Text,
  toast,
  Toaster,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import { sdk } from "../../lib/sdk"

type TipoPessoa = "PF" | "PJ"
type IndIEDest = "1" | "2" | "9"

type CustomerFiscalProfile = {
  id: string
  customer_id: string
  tipo_pessoa: TipoPessoa
  cpf_cnpj: string
  nome_razao_social: string
  email?: string
  telefone?: string
  inscricao_estadual?: string
  ind_ie_dest: IndIEDest
  cep: string
  rua: string
  numero: string
  complemento?: string
  bairro: string
  cidade: string
  estado: string
  codigo_ibge_municipio: string
}

type AdminCustomerLite = {
  id: string
  email?: string | null
  first_name?: string | null
  last_name?: string | null
}

type FormData = {
  customer_id: string
  tipo_pessoa: TipoPessoa
  cpf_cnpj: string
  nome_razao_social: string
  email: string
  telefone: string
  inscricao_estadual: string
  ind_ie_dest: IndIEDest
  cep: string
  rua: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  estado: string
  codigo_ibge_municipio: string
}

const EMPTY_FORM: FormData = {
  customer_id: "",
  tipo_pessoa: "PF",
  cpf_cnpj: "",
  nome_razao_social: "",
  email: "",
  telefone: "",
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
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS",
  "MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC",
  "SP","SE","TO",
]

const isProfileComplete = (p: CustomerFiscalProfile) =>
  !!(
    p.cpf_cnpj &&
    p.nome_razao_social &&
    p.cep &&
    p.rua &&
    p.numero &&
    p.bairro &&
    p.cidade &&
    p.estado &&
    p.codigo_ibge_municipio
  )

const getCustomerLabel = (customer: AdminCustomerLite) => {
  const fullName = [customer.first_name, customer.last_name]
    .filter(Boolean)
    .join(" ")
    .trim()

  if (fullName && customer.email) {
    return `${fullName} (${customer.email})`
  }

  return fullName || customer.email || customer.id
}

const ClientesPage = () => {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormData>(EMPTY_FORM)
  const [customerSearch, setCustomerSearch] = useState("")
  const [isCustomerSearchFocused, setIsCustomerSearchFocused] = useState(false)
  const [cepLoading, setCepLoading] = useState(false)

  const { data, isLoading } = useQuery({
    queryKey: ["customers-fiscal"],
    queryFn: () =>
      sdk.client.fetch<{ customer_fiscal_profiles: CustomerFiscalProfile[] }>(
        "/admin/customers-fiscal"
      ),
  })

  const profiles = data?.customer_fiscal_profiles ?? []

  const { data: customersData, isLoading: isLoadingCustomers } = useQuery({
    queryKey: ["customers-fiscal", "customers"],
    queryFn: () =>
      sdk.admin.customer.list({
        limit: 100,
        fields: "id,email,first_name,last_name",
      }),
  })

  const customers = (customersData?.customers ?? []) as AdminCustomerLite[]
  const customerById = useMemo(
    () => new Map(customers.map((customer) => [customer.id, customer])),
    [customers]
  )

  const customerSuggestions = useMemo(() => {
    const query = customerSearch.trim().toLowerCase()
    if (!query) {
      return []
    }

    return customers
      .filter((customer) => {
        const fullName = [customer.first_name, customer.last_name]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
        const email = `${customer.email ?? ""}`.toLowerCase()

        return (
          fullName.includes(query) ||
          email.includes(query) ||
          customer.id.toLowerCase().includes(query)
        )
      })
      .slice(0, 8)
  }, [customerSearch, customers])

  const createMutation = useMutation({
    mutationFn: (body: FormData & { customer_id: string }) =>
      sdk.client.fetch("/admin/customers-fiscal", {
        method: "POST",
        body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers-fiscal"] })
      toast.success("Cliente criado com sucesso.")
      resetForm()
    },
    onError: () => {
      toast.error("Erro ao criar cliente.")
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<FormData> }) =>
      sdk.client.fetch(`/admin/customers-fiscal/${id}`, {
        method: "PUT",
        body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers-fiscal"] })
      toast.success("Cliente atualizado com sucesso.")
      resetForm()
    },
    onError: () => {
      toast.error("Erro ao atualizar cliente.")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/customers-fiscal/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["customers-fiscal"] })
      toast.success("Cliente removido.")
    },
    onError: () => {
      toast.error("Erro ao remover cliente.")
    },
  })

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setCustomerSearch("")
    setIsCustomerSearchFocused(false)
    setEditingId(null)
    setShowForm(false)
  }

  const openNew = () => {
    setForm(EMPTY_FORM)
    setCustomerSearch("")
    setIsCustomerSearchFocused(false)
    setEditingId(null)
    setShowForm(true)
  }

  const handleSelectCustomer = (customer: AdminCustomerLite) => {
    setForm((prev) => ({
      ...prev,
      customer_id: customer.id,
    }))
    setCustomerSearch(getCustomerLabel(customer))
    setIsCustomerSearchFocused(false)
  }

  const openEdit = (profile: CustomerFiscalProfile) => {
    const selectedCustomer = customerById.get(profile.customer_id)

    setForm({
      customer_id: profile.customer_id,
      tipo_pessoa: profile.tipo_pessoa,
      cpf_cnpj: profile.cpf_cnpj,
      nome_razao_social: profile.nome_razao_social,
      email: profile.email ?? "",
      telefone: profile.telefone ?? "",
      inscricao_estadual: profile.inscricao_estadual ?? "",
      ind_ie_dest: profile.ind_ie_dest,
      cep: profile.cep,
      rua: profile.rua,
      numero: profile.numero,
      complemento: profile.complemento ?? "",
      bairro: profile.bairro,
      cidade: profile.cidade,
      estado: profile.estado,
      codigo_ibge_municipio: profile.codigo_ibge_municipio,
    })
    setCustomerSearch(
      selectedCustomer ? getCustomerLabel(selectedCustomer) : profile.customer_id
    )
    setIsCustomerSearchFocused(false)
    setEditingId(profile.id)
    setShowForm(true)
  }

  const handleSubmit = () => {
    if (!form.customer_id.trim()) {
      toast.error("Selecione um cliente do cadastro do Medusa.")
      return
    }

    if (!form.cpf_cnpj || !form.nome_razao_social || !form.cep || !form.rua || !form.numero || !form.bairro || !form.cidade || !form.estado) {
      toast.error("Preencha os campos obrigatórios.")
      return
    }
    const payload = {
      ...form,
      ind_ie_dest: Number(form.ind_ie_dest),
      inscricao_estadual: form.inscricao_estadual || undefined,
      complemento: form.complemento || undefined,
    }
    const { customer_id, ...updatePayload } = payload

    if (editingId) {
      updateMutation.mutate({ id: editingId, body: updatePayload as any })
    } else {
      createMutation.mutate({ ...payload, customer_id } as any)
    }
  }

  const fetchViaCep = async () => {
    const cep = form.cep.replace(/\D/g, "")
    if (cep.length !== 8) {
      toast.error("CEP deve ter 8 dígitos.")
      return
    }
    setCepLoading(true)
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cep}/json/`)
      const json = await res.json()
      if (json.erro) {
        toast.error("CEP não encontrado.")
      } else {
        setForm((prev) => ({
          ...prev,
          rua: json.logradouro ?? prev.rua,
          bairro: json.bairro ?? prev.bairro,
          cidade: json.localidade ?? prev.cidade,
          estado: json.uf ?? prev.estado,
          codigo_ibge_municipio: json.ibge ?? prev.codigo_ibge_municipio,
        }))
        toast.success("Endereço preenchido pelo CEP.")
      }
    } catch {
      toast.error("Erro ao consultar CEP.")
    } finally {
      setCepLoading(false)
    }
  }

  const isMutating = createMutation.isPending || updateMutation.isPending

  const field = (
    label: string,
    key: keyof FormData,
    optional = false,
    placeholder = ""
  ) => (
    <div className="flex flex-col gap-y-1">
      <Label>
        {label}
        {optional && (
          <span className="text-ui-fg-subtle ml-1 font-normal">(opcional)</span>
        )}
      </Label>
      <Input
        placeholder={placeholder}
        value={form[key] as string}
        onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
      />
    </div>
  )

  return (
    <>
      <div className="flex flex-col gap-y-4 p-6">
        <Container className="p-0 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4">
            <Heading level="h1">Clientes Fiscais</Heading>
            <Button size="small" onClick={openNew} disabled={showForm}>
              Novo Cliente
            </Button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center p-8">
              <span className="text-ui-fg-subtle text-sm">Carregando...</span>
            </div>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Nome / Razão Social</Table.HeaderCell>
                  <Table.HeaderCell>CPF / CNPJ</Table.HeaderCell>
                  <Table.HeaderCell>Tipo</Table.HeaderCell>
                  <Table.HeaderCell>Cidade / UF</Table.HeaderCell>
                  <Table.HeaderCell>Status NF-e</Table.HeaderCell>
                  <Table.HeaderCell></Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {profiles.length === 0 ? (
                  <Table.Row>
                    <Table.Cell>
                      <Text
                        size="small"
                        leading="compact"
                        className="text-ui-fg-subtle py-4 text-center block"
                      >
                        Nenhum cliente cadastrado.
                      </Text>
                    </Table.Cell>
                  </Table.Row>
                ) : (
                  profiles.map((profile) => (
                    <Table.Row
                      key={profile.id}
                      className="cursor-pointer"
                      onClick={() => openEdit(profile)}
                    >
                      <Table.Cell>
                        <Text size="small" leading="compact" weight="plus">
                          {profile.nome_razao_social}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        <Text size="small" leading="compact">
                          {profile.cpf_cnpj}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        <Text size="small" leading="compact">
                          {profile.tipo_pessoa}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        <Text size="small" leading="compact">
                          {profile.cidade && profile.estado
                            ? `${profile.cidade} / ${profile.estado}`
                            : "-"}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        {isProfileComplete(profile) ? (
                          <Badge color="green" size="2xsmall" rounded="full">
                            Completo
                          </Badge>
                        ) : (
                          <Badge color="orange" size="2xsmall" rounded="full">
                            Incompleto
                          </Badge>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <Button
                          size="small"
                          variant="danger"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteMutation.mutate(profile.id)
                          }}
                          disabled={deleteMutation.isPending}
                        >
                          Excluir
                        </Button>
                      </Table.Cell>
                    </Table.Row>
                  ))
                )}
              </Table.Body>
            </Table>
          )}
        </Container>

        {showForm && (
          <Container className="p-0 overflow-hidden">
            <div className="px-6 py-4 border-b border-ui-border-base">
              <Heading level="h2">
                {editingId ? "Editar Cliente" : "Novo Cliente"}
              </Heading>
            </div>

            <div className="px-6 py-6 flex flex-col gap-y-8">
              <div className="flex flex-col gap-y-4">
                <Heading level="h3">Dados Pessoais</Heading>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-y-1 col-span-2">
                    <Label>Cliente Medusa (busca por nome/email)</Label>
                    <Input
                      value={customerSearch}
                      placeholder="Digite o inicio do nome ou email"
                      onFocus={() => setIsCustomerSearchFocused(true)}
                      onBlur={() => {
                        setTimeout(() => {
                          setIsCustomerSearchFocused(false)
                        }, 120)
                      }}
                      onChange={(e) => {
                        const value = e.target.value
                        setCustomerSearch(value)
                        setForm((prev) => ({
                          ...prev,
                          customer_id: "",
                        }))
                      }}
                    />
                    {isCustomerSearchFocused && customerSearch.trim().length > 0 ? (
                      <div className="border border-ui-border-base rounded-md overflow-hidden">
                        {isLoadingCustomers ? (
                          <Text size="small" className="text-ui-fg-subtle px-3 py-2 block">
                            Carregando clientes...
                          </Text>
                        ) : customerSuggestions.length === 0 ? (
                          <Text size="small" className="text-ui-fg-subtle px-3 py-2 block">
                            Nenhum cliente encontrado.
                          </Text>
                        ) : (
                          customerSuggestions.map((customer) => (
                            <button
                              key={customer.id}
                              type="button"
                              className="w-full text-left px-3 py-2 text-sm hover:bg-ui-bg-subtle border-b border-ui-border-base last:border-b-0"
                              onMouseDown={(event) => {
                                event.preventDefault()
                                handleSelectCustomer(customer)
                              }}
                            >
                              {getCustomerLabel(customer)}
                            </button>
                          ))
                        )}
                      </div>
                    ) : null}
                    {form.customer_id ? (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Cliente selecionado: {form.customer_id}
                      </Text>
                    ) : (
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        Obrigatorio para emissao de NF-e.
                      </Text>
                    )}
                  </div>
                  <div className="flex flex-col gap-y-1">
                    <Label>Tipo de Pessoa</Label>
                    <Select
                      value={form.tipo_pessoa}
                      onValueChange={(v) =>
                        setForm((prev) => ({ ...prev, tipo_pessoa: v as TipoPessoa }))
                      }
                    >
                      <Select.Trigger>
                        <Select.Value placeholder="Selecione" />
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="PF">PF - Pessoa Física</Select.Item>
                        <Select.Item value="PJ">PJ - Pessoa Jurídica</Select.Item>
                      </Select.Content>
                    </Select>
                  </div>
                  {field("CPF / CNPJ", "cpf_cnpj", false, "000.000.000-00 ou 00.000.000/0000-00")}
                  {field("Nome / Razão Social", "nome_razao_social")}
                  {field("E-mail", "email", true, "email@exemplo.com")}
                  {field("Telefone", "telefone", true, "(11) 90000-0000")}
                </div>
              </div>

              <div className="flex flex-col gap-y-4">
                <Heading level="h3">Documento Fiscal</Heading>
                <div className="grid grid-cols-2 gap-4">
                  {field("Inscrição Estadual", "inscricao_estadual", true)}
                  <div className="flex flex-col gap-y-1">
                    <Label>Indicador IE do Destinatário</Label>
                    <Select
                      value={form.ind_ie_dest}
                      onValueChange={(v) =>
                        setForm((prev) => ({ ...prev, ind_ie_dest: v as IndIEDest }))
                      }
                    >
                      <Select.Trigger>
                        <Select.Value placeholder="Selecione" />
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="1">1 - Contribuinte</Select.Item>
                        <Select.Item value="2">2 - Isento</Select.Item>
                        <Select.Item value="9">9 - Não Contribuinte</Select.Item>
                      </Select.Content>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-y-4">
                <Heading level="h3">Endereço</Heading>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-y-1">
                    <Label>CEP</Label>
                    <div className="flex gap-x-2">
                      <Input
                        placeholder="00000-000"
                        value={form.cep}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, cep: e.target.value }))
                        }
                        onBlur={() => {
                          if (form.cep.replace(/\D/g, "").length === 8) {
                            fetchViaCep()
                          }
                        }}
                      />
                      <Button
                        size="small"
                        variant="secondary"
                        onClick={fetchViaCep}
                        isLoading={cepLoading}
                        disabled={cepLoading}
                        type="button"
                      >
                        Buscar
                      </Button>
                    </div>
                  </div>
                  {field("Rua / Logradouro", "rua")}
                  {field("Número", "numero")}
                  {field("Complemento", "complemento", true)}
                  {field("Bairro", "bairro")}
                  {field("Cidade", "cidade")}
                  <div className="flex flex-col gap-y-1">
                    <Label>Estado (UF)</Label>
                    <Select
                      value={form.estado}
                      onValueChange={(v) =>
                        setForm((prev) => ({ ...prev, estado: v }))
                      }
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
                  {field("Código IBGE do Município", "codigo_ibge_municipio")}
                </div>
              </div>

              <div className="flex items-center justify-end gap-x-2">
                <Button
                  size="small"
                  variant="secondary"
                  onClick={resetForm}
                  disabled={isMutating}
                >
                  Cancelar
                </Button>
                <Button
                  size="small"
                  onClick={handleSubmit}
                  isLoading={isMutating}
                  disabled={isMutating}
                >
                  {editingId ? "Salvar Alterações" : "Criar Cliente"}
                </Button>
              </div>
            </div>
          </Container>
        )}
      </div>
      <Toaster />
    </>
  )
}

export const config = defineRouteConfig({
  label: "Clientes",
  icon: Users,
})

export default ClientesPage
