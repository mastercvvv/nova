import { defineRouteConfig } from "@medusajs/admin-sdk"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Table,
  Text,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../../lib/sdk"

type FiscalIssuer = {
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

type FormData = {
  razao_social: string
  cnpj: string
  inscricao_estadual: string
  crt: string
  endereco: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  codigo_ibge_municipio: string
  uf: string
  cep: string
  telefone: string
  email: string
  codigo_ibge_uf: string
}

const EMPTY_FORM: FormData = {
  razao_social: "",
  cnpj: "",
  inscricao_estadual: "",
  crt: "4",
  endereco: "",
  numero: "",
  complemento: "",
  bairro: "",
  cidade: "",
  codigo_ibge_municipio: "",
  uf: "",
  cep: "",
  telefone: "",
  email: "",
  codigo_ibge_uf: "",
}

const cleanDigits = (value: string) => value.replace(/\D/g, "")

const FiscalEmitentePage = () => {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormData>(EMPTY_FORM)

  const { data, isLoading } = useQuery({
    queryKey: ["fiscal-issuer"],
    queryFn: () => sdk.client.fetch<{ fiscal_issuers: FiscalIssuer[] }>("/admin/fiscal-issuer"),
  })

  const issuer = data?.fiscal_issuers?.[0] ?? null

  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      sdk.client.fetch("/admin/fiscal-issuer", {
        method: "POST",
        body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fiscal-issuer"] })
      toast.success("Emitente fiscal criado.")
      resetForm()
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Erro ao criar emitente fiscal."
      toast.error(message)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      sdk.client.fetch(`/admin/fiscal-issuer/${id}`, {
        method: "PUT",
        body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fiscal-issuer"] })
      toast.success("Emitente fiscal atualizado.")
      resetForm()
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Erro ao atualizar emitente fiscal."
      toast.error(message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/fiscal-issuer/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fiscal-issuer"] })
      toast.success("Emitente fiscal removido.")
    },
    onError: () => {
      toast.error("Erro ao remover emitente fiscal.")
    },
  })

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setShowForm(false)
  }

  const openNew = () => {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setShowForm(true)
  }

  const openEdit = (value: FiscalIssuer) => {
    setForm({
      razao_social: value.razao_social ?? "",
      cnpj: value.cnpj ?? "",
      inscricao_estadual: value.inscricao_estadual ?? "",
      crt: `${value.crt ?? 4}`,
      endereco: value.endereco ?? "",
      numero: value.numero ?? "",
      complemento: value.complemento ?? "",
      bairro: value.bairro ?? "",
      cidade: value.cidade ?? "",
      codigo_ibge_municipio: value.codigo_ibge_municipio ?? "",
      uf: value.uf ?? "",
      cep: value.cep ?? "",
      telefone: value.telefone ?? "",
      email: value.email ?? "",
      codigo_ibge_uf: `${value.codigo_ibge_uf ?? ""}`,
    })
    setEditingId(value.id)
    setShowForm(true)
  }

  const handleSubmit = () => {
    const cnpj = cleanDigits(form.cnpj)
    const cep = cleanDigits(form.cep)
    const codigoIbgeMunicipio = cleanDigits(form.codigo_ibge_municipio)
    const codigoIbgeUf = Number.parseInt(form.codigo_ibge_uf, 10)
    const crt = Number.parseInt(form.crt, 10)
    const uf = form.uf.trim().toUpperCase()

    if (
      !form.razao_social.trim() ||
      cnpj.length !== 14 ||
      !form.inscricao_estadual.trim() ||
      !form.endereco.trim() ||
      !form.numero.trim() ||
      !form.bairro.trim() ||
      !form.cidade.trim() ||
      codigoIbgeMunicipio.length !== 7 ||
      uf.length !== 2 ||
      cep.length !== 8 ||
      !Number.isFinite(codigoIbgeUf)
    ) {
      toast.error("Preencha os campos obrigatorios do emitente (CNPJ/CEP/IBGE validos).")
      return
    }

    const payload = {
      razao_social: form.razao_social.trim(),
      cnpj,
      inscricao_estadual: form.inscricao_estadual.trim(),
      crt: Number.isFinite(crt) ? crt : 4,
      endereco: form.endereco.trim(),
      numero: form.numero.trim(),
      complemento: form.complemento.trim() || null,
      bairro: form.bairro.trim(),
      cidade: form.cidade.trim(),
      codigo_ibge_municipio: codigoIbgeMunicipio,
      uf,
      cep,
      telefone: form.telefone.trim() || null,
      email: form.email.trim() || null,
      codigo_ibge_uf: codigoIbgeUf,
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, body: payload })
      return
    }

    createMutation.mutate(payload)
  }

  const isMutating =
    createMutation.isPending || updateMutation.isPending || deleteMutation.isPending

  return (
    <>
      <div className="flex flex-col gap-6 p-6">
        <Container className="p-0 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base">
            <div>
              <Heading level="h1">Emitente Fiscal</Heading>
              <Text size="small" className="text-ui-fg-subtle">
                Configure o CNPJ emissor usado na NF-e.
              </Text>
            </div>
            <Button size="small" onClick={openNew} disabled={showForm || Boolean(issuer)}>
              Novo Emitente
            </Button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center p-8">
              <Text size="small" className="text-ui-fg-subtle">
                Carregando emitente...
              </Text>
            </div>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Razao social</Table.HeaderCell>
                  <Table.HeaderCell>CNPJ</Table.HeaderCell>
                  <Table.HeaderCell>Cidade/UF</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell></Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {!issuer ? (
                  <Table.Row>
                    <Table.Cell>
                      <Text size="small" className="text-ui-fg-subtle py-4 block">
                        Nenhum emitente cadastrado.
                      </Text>
                    </Table.Cell>
                  </Table.Row>
                ) : (
                  <Table.Row className="cursor-pointer" onClick={() => openEdit(issuer)}>
                    <Table.Cell>
                      <Text size="small" leading="compact" weight="plus">
                        {issuer.razao_social}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Text size="small" leading="compact">
                        {issuer.cnpj}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Text size="small" leading="compact">
                        {issuer.cidade} / {issuer.uf}
                      </Text>
                    </Table.Cell>
                    <Table.Cell>
                      <Badge size="2xsmall" color="green" rounded="full">
                        Ativo
                      </Badge>
                    </Table.Cell>
                    <Table.Cell>
                      <Button
                        size="small"
                        variant="danger"
                        disabled={deleteMutation.isPending}
                        onClick={(event) => {
                          event.stopPropagation()
                          deleteMutation.mutate(issuer.id)
                        }}
                      >
                        Excluir
                      </Button>
                    </Table.Cell>
                  </Table.Row>
                )}
              </Table.Body>
            </Table>
          )}
        </Container>

        {showForm ? (
          <Container className="p-0 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base">
              <Heading level="h2">{editingId ? "Editar Emitente" : "Novo Emitente"}</Heading>
              <div className="flex items-center gap-2">
                <Button
                  size="small"
                  variant="secondary"
                  disabled={isMutating}
                  onClick={resetForm}
                >
                  Cancelar
                </Button>
                <Button
                  size="small"
                  disabled={isMutating}
                  isLoading={isMutating}
                  onClick={handleSubmit}
                >
                  Salvar
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 px-6 py-6">
              <div className="flex flex-col gap-y-2 md:col-span-2">
                <Label>Razao social</Label>
                <Input
                  value={form.razao_social}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, razao_social: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>CNPJ (14 digitos)</Label>
                <Input
                  value={form.cnpj}
                  onChange={(event) => setForm((prev) => ({ ...prev, cnpj: event.target.value }))}
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Inscricao estadual</Label>
                <Input
                  value={form.inscricao_estadual}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, inscricao_estadual: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>CRT</Label>
                <Input
                  type="number"
                  value={form.crt}
                  onChange={(event) => setForm((prev) => ({ ...prev, crt: event.target.value }))}
                />
              </div>

              <div className="flex flex-col gap-y-2 md:col-span-2">
                <Label>Endereco</Label>
                <Input
                  value={form.endereco}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, endereco: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Numero</Label>
                <Input
                  value={form.numero}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, numero: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Complemento (opcional)</Label>
                <Input
                  value={form.complemento}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, complemento: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Bairro</Label>
                <Input
                  value={form.bairro}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, bairro: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Cidade</Label>
                <Input
                  value={form.cidade}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, cidade: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Codigo IBGE municipio (7 digitos)</Label>
                <Input
                  value={form.codigo_ibge_municipio}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      codigo_ibge_municipio: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>UF</Label>
                <Input
                  value={form.uf}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, uf: event.target.value.toUpperCase() }))
                  }
                  maxLength={2}
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>CEP (8 digitos)</Label>
                <Input
                  value={form.cep}
                  onChange={(event) => setForm((prev) => ({ ...prev, cep: event.target.value }))}
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Codigo IBGE UF</Label>
                <Input
                  type="number"
                  value={form.codigo_ibge_uf}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, codigo_ibge_uf: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Telefone (opcional)</Label>
                <Input
                  value={form.telefone}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, telefone: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Email (opcional)</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
                />
              </div>
            </div>
          </Container>
        ) : null}
      </div>
      <Toaster />
    </>
  )
}

export const config = defineRouteConfig({
  label: "Emitente Fiscal",
})

export default FiscalEmitentePage
