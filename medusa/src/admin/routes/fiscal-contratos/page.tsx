import { defineRouteConfig } from "@medusajs/admin-sdk"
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
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../../lib/sdk"

type FiscalEnvironment = "homologacao" | "producao"

type FiscalContract = {
  id: string
  natureza_operacao: string
  cfop_dentro_estado: string
  cfop_fora_estado: string
  cfop_exterior: string
  crt_emitente: number
  modalidade_base_icms: number
  ind_pres: number
  fin_nfe: number
  ambiente: FiscalEnvironment
  serie: string
  ativo: boolean
}

type FormData = {
  natureza_operacao: string
  cfop_dentro_estado: string
  cfop_fora_estado: string
  cfop_exterior: string
  crt_emitente: string
  modalidade_base_icms: string
  ind_pres: string
  fin_nfe: string
  ambiente: FiscalEnvironment
  serie: string
  ativo: boolean
}

const EMPTY_FORM: FormData = {
  natureza_operacao: "Venda de Mercadorias",
  cfop_dentro_estado: "5102",
  cfop_fora_estado: "6102",
  cfop_exterior: "7102",
  crt_emitente: "4",
  modalidade_base_icms: "3",
  ind_pres: "1",
  fin_nfe: "1",
  ambiente: "homologacao",
  serie: "1",
  ativo: true,
}

const cleanDigits = (value: string) => value.replace(/\D/g, "")

const FiscalContratosPage = () => {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<FormData>(EMPTY_FORM)

  const { data, isLoading } = useQuery({
    queryKey: ["fiscal-contract"],
    queryFn: () =>
      sdk.client.fetch<{ fiscal_contracts: FiscalContract[] }>("/admin/fiscal-contract"),
  })

  const contracts = data?.fiscal_contracts ?? []

  const createMutation = useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      sdk.client.fetch("/admin/fiscal-contract", {
        method: "POST",
        body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fiscal-contract"] })
      toast.success("Contrato fiscal criado.")
      resetForm()
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Erro ao criar contrato fiscal."
      toast.error(message)
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      sdk.client.fetch(`/admin/fiscal-contract/${id}`, {
        method: "PUT",
        body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fiscal-contract"] })
      toast.success("Contrato fiscal atualizado.")
      resetForm()
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Erro ao atualizar contrato fiscal."
      toast.error(message)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/fiscal-contract/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fiscal-contract"] })
      toast.success("Contrato fiscal removido.")
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Erro ao remover contrato fiscal."
      toast.error(message)
    },
  })

  const activateMutation = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/fiscal-contract/${id}`, {
        method: "PUT",
        body: {
          ativo: true,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fiscal-contract"] })
      toast.success("Contrato fiscal ativado.")
    },
    onError: () => {
      toast.error("Erro ao ativar contrato fiscal.")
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

  const openEdit = (value: FiscalContract) => {
    setForm({
      natureza_operacao: value.natureza_operacao ?? "",
      cfop_dentro_estado: value.cfop_dentro_estado ?? "",
      cfop_fora_estado: value.cfop_fora_estado ?? "",
      cfop_exterior: value.cfop_exterior ?? "",
      crt_emitente: `${value.crt_emitente ?? 4}`,
      modalidade_base_icms: `${value.modalidade_base_icms ?? 3}`,
      ind_pres: `${value.ind_pres ?? 1}`,
      fin_nfe: `${value.fin_nfe ?? 1}`,
      ambiente: value.ambiente ?? "homologacao",
      serie: value.serie ?? "1",
      ativo: Boolean(value.ativo),
    })
    setEditingId(value.id)
    setShowForm(true)
  }

  const handleSubmit = () => {
    const cfopDentro = cleanDigits(form.cfop_dentro_estado)
    const cfopFora = cleanDigits(form.cfop_fora_estado)
    const cfopExterior = cleanDigits(form.cfop_exterior)
    const crtEmitente = Number.parseInt(form.crt_emitente, 10)
    const modalidadeBaseIcms = Number.parseInt(form.modalidade_base_icms, 10)
    const indPres = Number.parseInt(form.ind_pres, 10)
    const finNfe = Number.parseInt(form.fin_nfe, 10)
    const serie = form.serie.trim()

    if (
      !form.natureza_operacao.trim() ||
      cfopDentro.length !== 4 ||
      cfopFora.length !== 4 ||
      cfopExterior.length !== 4 ||
      !Number.isFinite(crtEmitente) ||
      !Number.isFinite(modalidadeBaseIcms) ||
      !Number.isFinite(indPres) ||
      !Number.isFinite(finNfe) ||
      !serie
    ) {
      toast.error("Preencha os campos obrigatorios do contrato fiscal.")
      return
    }

    const payload = {
      natureza_operacao: form.natureza_operacao.trim(),
      cfop_dentro_estado: cfopDentro,
      cfop_fora_estado: cfopFora,
      cfop_exterior: cfopExterior,
      crt_emitente: crtEmitente,
      modalidade_base_icms: modalidadeBaseIcms,
      ind_pres: indPres,
      fin_nfe: finNfe,
      ambiente: form.ambiente,
      serie,
      ativo: form.ativo,
    }

    if (editingId) {
      updateMutation.mutate({ id: editingId, body: payload })
      return
    }

    createMutation.mutate(payload)
  }

  const isMutating =
    createMutation.isPending ||
    updateMutation.isPending ||
    deleteMutation.isPending ||
    activateMutation.isPending

  return (
    <>
      <div className="flex flex-col gap-6 p-6">
        <Container className="p-0 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base">
            <div>
              <Heading level="h1">Contratos Fiscais</Heading>
              <Text size="small" className="text-ui-fg-subtle">
                Defina regras de operacao e ambiente da NF-e.
              </Text>
            </div>
            <Button size="small" onClick={openNew} disabled={showForm}>
              Novo Contrato
            </Button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center p-8">
              <Text size="small" className="text-ui-fg-subtle">
                Carregando contratos...
              </Text>
            </div>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Natureza</Table.HeaderCell>
                  <Table.HeaderCell>Ambiente</Table.HeaderCell>
                  <Table.HeaderCell>Serie</Table.HeaderCell>
                  <Table.HeaderCell>CFOP</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                  <Table.HeaderCell></Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {contracts.length === 0 ? (
                  <Table.Row>
                    <Table.Cell>
                      <Text size="small" className="text-ui-fg-subtle py-4 block">
                        Nenhum contrato fiscal cadastrado.
                      </Text>
                    </Table.Cell>
                  </Table.Row>
                ) : (
                  contracts.map((contract) => (
                    <Table.Row
                      key={contract.id}
                      className="cursor-pointer"
                      onClick={() => openEdit(contract)}
                    >
                      <Table.Cell>
                        <Text size="small" leading="compact" weight="plus">
                          {contract.natureza_operacao}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        <Badge
                          size="2xsmall"
                          rounded="full"
                          color={contract.ambiente === "producao" ? "green" : "orange"}
                        >
                          {contract.ambiente}
                        </Badge>
                      </Table.Cell>
                      <Table.Cell>
                        <Text size="small" leading="compact">
                          {contract.serie}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        <Text size="small" leading="compact">
                          {contract.cfop_dentro_estado} / {contract.cfop_fora_estado}
                        </Text>
                      </Table.Cell>
                      <Table.Cell>
                        {contract.ativo ? (
                          <Badge size="2xsmall" color="green" rounded="full">
                            Ativo
                          </Badge>
                        ) : (
                          <Badge size="2xsmall" color="grey" rounded="full">
                            Inativo
                          </Badge>
                        )}
                      </Table.Cell>
                      <Table.Cell>
                        <div className="flex items-center justify-end gap-2">
                          {!contract.ativo ? (
                            <Button
                              size="small"
                              variant="secondary"
                              disabled={activateMutation.isPending}
                              onClick={(event) => {
                                event.stopPropagation()
                                activateMutation.mutate(contract.id)
                              }}
                            >
                              Ativar
                            </Button>
                          ) : null}
                          <Button
                            size="small"
                            variant="danger"
                            disabled={deleteMutation.isPending}
                            onClick={(event) => {
                              event.stopPropagation()
                              deleteMutation.mutate(contract.id)
                            }}
                          >
                            Excluir
                          </Button>
                        </div>
                      </Table.Cell>
                    </Table.Row>
                  ))
                )}
              </Table.Body>
            </Table>
          )}
        </Container>

        {showForm ? (
          <Container className="p-0 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base">
              <Heading level="h2">{editingId ? "Editar Contrato" : "Novo Contrato"}</Heading>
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
                <Label>Natureza da operacao</Label>
                <Input
                  value={form.natureza_operacao}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, natureza_operacao: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>CFOP dentro do estado</Label>
                <Input
                  value={form.cfop_dentro_estado}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, cfop_dentro_estado: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>CFOP fora do estado</Label>
                <Input
                  value={form.cfop_fora_estado}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, cfop_fora_estado: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>CFOP exterior</Label>
                <Input
                  value={form.cfop_exterior}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, cfop_exterior: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Serie</Label>
                <Input
                  value={form.serie}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, serie: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Ambiente</Label>
                <Select
                  value={form.ambiente}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, ambiente: value as FiscalEnvironment }))
                  }
                >
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione" />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="homologacao">homologacao</Select.Item>
                    <Select.Item value="producao">producao</Select.Item>
                  </Select.Content>
                </Select>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>CRT emitente</Label>
                <Input
                  type="number"
                  value={form.crt_emitente}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, crt_emitente: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Modalidade base ICMS</Label>
                <Input
                  type="number"
                  value={form.modalidade_base_icms}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      modalidade_base_icms: event.target.value,
                    }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Indicador presenca (indPres)</Label>
                <Input
                  type="number"
                  value={form.ind_pres}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, ind_pres: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Finalidade NF-e (finNFe)</Label>
                <Input
                  type="number"
                  value={form.fin_nfe}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, fin_nfe: event.target.value }))
                  }
                />
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Status</Label>
                <Select
                  value={form.ativo ? "ativo" : "inativo"}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, ativo: value === "ativo" }))
                  }
                >
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione" />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="ativo">Ativo</Select.Item>
                    <Select.Item value="inativo">Inativo</Select.Item>
                  </Select.Content>
                </Select>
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
  label: "Contratos Fiscais",
})

export default FiscalContratosPage
