import { defineRouteConfig } from "@medusajs/admin-sdk"
import { TagSolid } from "@medusajs/icons"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Label,
  Select,
  Table,
  Toaster,
  toast,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { sdk } from "../../lib/sdk"

type ProductFiscalProfile = {
  id: string
  variant_id: string
  ncm: string
  csosn: string
  unidade_medida: string
  origem: string
  gtin: string
  cest?: string
  cfop_override?: string
  pis_cst?: string
  cofins_cst?: string
  aliquota_icms?: number | string
  aliquota_pis?: number | string
  aliquota_cofins?: number | string
}

const EMPTY_FORM: Omit<ProductFiscalProfile, "id"> = {
  variant_id: "",
  ncm: "",
  csosn: "",
  unidade_medida: "",
  origem: "",
  gtin: "SEM GTIN",
  cest: "",
  cfop_override: "",
  pis_cst: "",
  cofins_cst: "",
  aliquota_icms: "",
  aliquota_pis: "",
  aliquota_cofins: "",
}

const UNIDADE_OPTIONS = [
  { value: "UN", label: "UN" },
  { value: "KG", label: "KG" },
  { value: "LT", label: "LT" },
  { value: "MT", label: "MT" },
  { value: "CX", label: "CX" },
  { value: "PC", label: "PC" },
  { value: "DZ", label: "DZ" },
  { value: "M2", label: "M2" },
  { value: "M3", label: "M3" },
]

const ORIGEM_OPTIONS = [
  { value: "0", label: "0 - Nacional" },
  { value: "1", label: "1 - Estrangeira importacao direta" },
  { value: "2", label: "2 - Estrangeira adquirida mercado interno" },
  { value: "3", label: "3 - Nacional com conteudo importacao superior 40%" },
  { value: "4", label: "4 - Nacional conforme processos basicos" },
  { value: "5", label: "5 - Nacional com conteudo importacao inferior 40%" },
  { value: "6", label: "6 - Estrangeira importacao direta sem similar" },
  { value: "7", label: "7 - Estrangeira mercado interno sem similar" },
  { value: "8", label: "8 - Nacional conteudo importacao superior 70%" },
]

const CSOSN_OPTIONS = [
  { value: "102", label: "102 - Tributada pelo Simples sem credito" },
  { value: "103", label: "103 - Isencao ICMS faixa receita" },
  { value: "300", label: "300 - Imune" },
  { value: "400", label: "400 - Nao tributada" },
  { value: "500", label: "500 - ICMS cobrado anteriormente por ST" },
  { value: "900", label: "900 - Outros" },
]

const PIS_COFINS_OPTIONS = [
  { value: "01", label: "01 - Tributavel aliquota basica" },
  { value: "04", label: "04 - Tributavel monofasica" },
  { value: "06", label: "06 - Aliquota zero" },
  { value: "07", label: "07 - Isenta" },
  { value: "08", label: "08 - Sem incidencia" },
  { value: "09", label: "09 - Com suspensao" },
  { value: "99", label: "99 - Outras" },
]

const ProdutosFiscalPage = () => {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<Omit<ProductFiscalProfile, "id">>(EMPTY_FORM)

  const { data, isLoading } = useQuery({
    queryKey: ["products-fiscal"],
    queryFn: () =>
      sdk.client.fetch<{ product_fiscal_profiles: ProductFiscalProfile[] }>(
        "/admin/products-fiscal"
      ),
  })

  const profiles = data?.product_fiscal_profiles ?? []

  const createMutation = useMutation({
    mutationFn: (body: Omit<ProductFiscalProfile, "id">) =>
      sdk.client.fetch("/admin/products-fiscal", {
        method: "POST",
        body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products-fiscal"] })
      toast.success("Perfil fiscal criado com sucesso")
      resetForm()
    },
    onError: () => {
      toast.error("Erro ao criar perfil fiscal")
    },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<ProductFiscalProfile> }) =>
      sdk.client.fetch(`/admin/products-fiscal/${id}`, {
        method: "PUT",
        body,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products-fiscal"] })
      toast.success("Perfil fiscal atualizado com sucesso")
      resetForm()
    },
    onError: () => {
      toast.error("Erro ao atualizar perfil fiscal")
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/products-fiscal/${id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products-fiscal"] })
      toast.success("Perfil fiscal removido com sucesso")
    },
    onError: () => {
      toast.error("Erro ao remover perfil fiscal")
    },
  })

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setEditingId(null)
    setShowForm(false)
  }

  const handleEdit = (profile: ProductFiscalProfile) => {
    setForm({
      variant_id: profile.variant_id ?? "",
      ncm: profile.ncm ?? "",
      csosn: profile.csosn ?? "",
      unidade_medida: profile.unidade_medida ?? "",
      origem: profile.origem ?? "",
      gtin: profile.gtin ?? "SEM GTIN",
      cest: profile.cest ?? "",
      cfop_override: profile.cfop_override ?? "",
      pis_cst: profile.pis_cst ?? "",
      cofins_cst: profile.cofins_cst ?? "",
      aliquota_icms: profile.aliquota_icms ?? "",
      aliquota_pis: profile.aliquota_pis ?? "",
      aliquota_cofins: profile.aliquota_cofins ?? "",
    })
    setEditingId(profile.id)
    setShowForm(true)
  }

  const handleSubmit = () => {
    const payload = {
      ...form,
      origem: Number(form.origem),
      aliquota_icms: Number(form.aliquota_icms) || 0,
      aliquota_pis: Number(form.aliquota_pis) || 0,
      aliquota_cofins: Number(form.aliquota_cofins) || 0,
      cest: form.cest || null,
      cfop_override: form.cfop_override || null,
    }
    if (editingId) {
      updateMutation.mutate({ id: editingId, body: payload as any })
    } else {
      createMutation.mutate(payload as any)
    }
  }

  const isMutating = createMutation.isPending || updateMutation.isPending

  const setField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  return (
    <>
      <div className="flex flex-col gap-6 p-6">
        <Container className="p-0 overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4">
            <Heading level="h1">Produtos Fiscal</Heading>
            <Button
              size="small"
              variant="secondary"
              onClick={() => {
                resetForm()
                setShowForm(true)
              }}
            >
              Novo Produto Fiscal
            </Button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <span className="text-ui-fg-subtle text-sm">Carregando...</span>
            </div>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Variant ID</Table.HeaderCell>
                  <Table.HeaderCell>NCM</Table.HeaderCell>
                  <Table.HeaderCell>CSOSN</Table.HeaderCell>
                  <Table.HeaderCell>Unidade</Table.HeaderCell>
                  <Table.HeaderCell>Origem</Table.HeaderCell>
                  <Table.HeaderCell>GTIN</Table.HeaderCell>
                  <Table.HeaderCell></Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {profiles.length === 0 ? (
                  <Table.Row>
                    <Table.Cell>
                      <span className="text-ui-fg-subtle text-sm">
                        Nenhum perfil fiscal cadastrado
                      </span>
                    </Table.Cell>
                  </Table.Row>
                ) : (
                  profiles.map((profile) => (
                    <Table.Row
                      key={profile.id}
                      className="cursor-pointer hover:bg-ui-bg-base-hover"
                      onClick={() => handleEdit(profile)}
                    >
                      <Table.Cell>
                        <span className="font-mono text-xs text-ui-fg-subtle">
                          {profile.variant_id
                            ? `${profile.variant_id.slice(0, 8)}...`
                            : "-"}
                        </span>
                      </Table.Cell>
                      <Table.Cell>{profile.ncm ?? "-"}</Table.Cell>
                      <Table.Cell>
                        {profile.csosn ? (
                          <Badge size="2xsmall" color="blue" rounded="full">
                            {profile.csosn}
                          </Badge>
                        ) : (
                          "-"
                        )}
                      </Table.Cell>
                      <Table.Cell>{profile.unidade_medida ?? "-"}</Table.Cell>
                      <Table.Cell>{profile.origem ?? "-"}</Table.Cell>
                      <Table.Cell>{profile.gtin ?? "-"}</Table.Cell>
                      <Table.Cell>
                        <Button
                          size="small"
                          variant="danger"
                          disabled={deleteMutation.isPending}
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteMutation.mutate(profile.id)
                          }}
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
            <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base">
              <Heading level="h2">
                {editingId ? "Editar Perfil Fiscal" : "Novo Perfil Fiscal"}
              </Heading>
              <div className="flex items-center gap-x-2">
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
                  isLoading={isMutating}
                  disabled={isMutating}
                  onClick={handleSubmit}
                >
                  Salvar
                </Button>
              </div>
            </div>

            <div className="flex flex-col gap-6 px-6 py-6">
              <div className="flex flex-col gap-3">
                <Heading level="h3">Identificacao</Heading>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-y-2">
                    <Label>ID da variante do produto</Label>
                    <Input
                      value={form.variant_id}
                      onChange={(e) => setField("variant_id", e.target.value)}
                      placeholder="variant_01..."
                    />
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>Unidade de Medida</Label>
                    <Select
                      value={form.unidade_medida}
                      onValueChange={(v) => setField("unidade_medida", v)}
                    >
                      <Select.Trigger>
                        <Select.Value placeholder="Selecione" />
                      </Select.Trigger>
                      <Select.Content>
                        {UNIDADE_OPTIONS.map((opt) => (
                          <Select.Item key={opt.value} value={opt.value}>
                            {opt.label}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>GTIN</Label>
                    <Input
                      value={form.gtin}
                      onChange={(e) => setField("gtin", e.target.value)}
                      placeholder="SEM GTIN"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <Heading level="h3">Classificacao Fiscal</Heading>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-y-2">
                    <Label>NCM (8 digitos)</Label>
                    <Input
                      value={form.ncm}
                      onChange={(e) => setField("ncm", e.target.value)}
                      placeholder="00000000"
                      maxLength={8}
                    />
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>CEST (7 digitos, opcional)</Label>
                    <Input
                      value={form.cest}
                      onChange={(e) => setField("cest", e.target.value)}
                      placeholder="0000000"
                      maxLength={7}
                    />
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>CFOP Override (4 digitos, opcional)</Label>
                    <Input
                      value={form.cfop_override}
                      onChange={(e) => setField("cfop_override", e.target.value)}
                      placeholder="0000"
                      maxLength={4}
                    />
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>Origem</Label>
                    <Select
                      value={form.origem}
                      onValueChange={(v) => setField("origem", v)}
                    >
                      <Select.Trigger>
                        <Select.Value placeholder="Selecione" />
                      </Select.Trigger>
                      <Select.Content>
                        {ORIGEM_OPTIONS.map((opt) => (
                          <Select.Item key={opt.value} value={opt.value}>
                            {opt.label}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <Heading level="h3">Tributacao</Heading>
                <div className="grid grid-cols-2 gap-4">
                  <div className="flex flex-col gap-y-2">
                    <Label>CSOSN</Label>
                    <Select
                      value={form.csosn}
                      onValueChange={(v) => setField("csosn", v)}
                    >
                      <Select.Trigger>
                        <Select.Value placeholder="Selecione" />
                      </Select.Trigger>
                      <Select.Content>
                        {CSOSN_OPTIONS.map((opt) => (
                          <Select.Item key={opt.value} value={opt.value}>
                            {opt.label}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>PIS CST</Label>
                    <Select
                      value={form.pis_cst}
                      onValueChange={(v) => setField("pis_cst", v)}
                    >
                      <Select.Trigger>
                        <Select.Value placeholder="Selecione" />
                      </Select.Trigger>
                      <Select.Content>
                        {PIS_COFINS_OPTIONS.map((opt) => (
                          <Select.Item key={opt.value} value={opt.value}>
                            {opt.label}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>COFINS CST</Label>
                    <Select
                      value={form.cofins_cst}
                      onValueChange={(v) => setField("cofins_cst", v)}
                    >
                      <Select.Trigger>
                        <Select.Value placeholder="Selecione" />
                      </Select.Trigger>
                      <Select.Content>
                        {PIS_COFINS_OPTIONS.map((opt) => (
                          <Select.Item key={opt.value} value={opt.value}>
                            {opt.label}
                          </Select.Item>
                        ))}
                      </Select.Content>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>Aliquota ICMS (%)</Label>
                    <Input
                      type="number"
                      value={form.aliquota_icms as string}
                      onChange={(e) => setField("aliquota_icms", e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>Aliquota PIS (%)</Label>
                    <Input
                      type="number"
                      value={form.aliquota_pis as string}
                      onChange={(e) => setField("aliquota_pis", e.target.value)}
                      placeholder="0.00"
                    />
                  </div>
                  <div className="flex flex-col gap-y-2">
                    <Label>Aliquota COFINS (%)</Label>
                    <Input
                      type="number"
                      value={form.aliquota_cofins as string}
                      onChange={(e) =>
                        setField("aliquota_cofins", e.target.value)
                      }
                      placeholder="0.00"
                    />
                  </div>
                </div>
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
  label: "Produtos Fiscal",
  icon: TagSolid,
})

export default ProdutosFiscalPage
