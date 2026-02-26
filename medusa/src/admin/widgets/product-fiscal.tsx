import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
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

type ProductVariantLite = {
  id: string
  title?: string | null
  sku?: string | null
}

type ProductFiscalProfile = {
  id: string
  variant_id: string
  ncm: string
  cest?: string | null
  gtin: string
  origem: number
  csosn: string
  pis_cst: string
  cofins_cst: string
  cfop_override?: string | null
  unidade_medida: string
  aliquota_icms: number
  aliquota_pis: number
  aliquota_cofins: number
}

type FiscalFormState = {
  ncm: string
  cest: string
  gtin: string
  origem: string
  csosn: string
  pis_cst: string
  cofins_cst: string
  cfop_override: string
  unidade_medida: string
  aliquota_icms: string
  aliquota_pis: string
  aliquota_cofins: string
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
  { value: "3", label: "3 - Nacional com conteudo importacao > 40%" },
  { value: "4", label: "4 - Nacional conforme processos basicos" },
  { value: "5", label: "5 - Nacional com conteudo importacao <= 40%" },
  { value: "6", label: "6 - Estrangeira importacao direta sem similar" },
  { value: "7", label: "7 - Estrangeira mercado interno sem similar" },
  { value: "8", label: "8 - Nacional com conteudo importacao > 70%" },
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

const DEFAULT_FORM: FiscalFormState = {
  ncm: "",
  cest: "",
  gtin: "SEM GTIN",
  origem: "0",
  csosn: "102",
  pis_cst: "07",
  cofins_cst: "07",
  cfop_override: "",
  unidade_medida: "UN",
  aliquota_icms: "0",
  aliquota_pis: "0",
  aliquota_cofins: "0",
}

const toFormState = (profile?: ProductFiscalProfile): FiscalFormState => {
  if (!profile) {
    return DEFAULT_FORM
  }

  return {
    ncm: profile.ncm ?? "",
    cest: profile.cest ?? "",
    gtin: profile.gtin ?? "SEM GTIN",
    origem: `${profile.origem ?? 0}`,
    csosn: profile.csosn ?? "102",
    pis_cst: profile.pis_cst ?? "07",
    cofins_cst: profile.cofins_cst ?? "07",
    cfop_override: profile.cfop_override ?? "",
    unidade_medida: profile.unidade_medida ?? "UN",
    aliquota_icms: `${profile.aliquota_icms ?? 0}`,
    aliquota_pis: `${profile.aliquota_pis ?? 0}`,
    aliquota_cofins: `${profile.aliquota_cofins ?? 0}`,
  }
}

const parseRate = (value: string) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const ProductFiscalWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()
  const [selectedVariantId, setSelectedVariantId] = useState("")
  const [form, setForm] = useState<FiscalFormState>(DEFAULT_FORM)

  const { data: variantsData, isLoading: isLoadingVariants } = useQuery({
    queryKey: ["product-fiscal-variants", product.id],
    queryFn: () =>
      sdk.admin.product.listVariants(product.id, {
        limit: 100,
        fields: "id,title,sku",
      }),
  })

  const variants = useMemo(
    () => ((variantsData?.variants ?? []) as ProductVariantLite[]),
    [variantsData?.variants]
  )

  const variantIds = useMemo(() => variants.map((variant) => variant.id), [variants])
  const variantIdsParam = useMemo(() => variantIds.join(","), [variantIds])

  const { data: profilesData, isLoading: isLoadingProfiles } = useQuery({
    queryKey: ["product-fiscal-profiles", product.id, variantIdsParam],
    queryFn: () =>
      sdk.client.fetch<{ product_fiscal_profiles: ProductFiscalProfile[] }>(
        `/admin/products-fiscal?variant_ids=${encodeURIComponent(variantIdsParam)}`
      ),
    enabled: variantIds.length > 0,
  })

  const profiles = profilesData?.product_fiscal_profiles ?? []

  const profilesByVariant = useMemo(() => {
    const map = new Map<string, ProductFiscalProfile>()
    for (const profile of profiles) {
      if (!map.has(profile.variant_id)) {
        map.set(profile.variant_id, profile)
      }
    }
    return map
  }, [profiles])

  useEffect(() => {
    if (!selectedVariantId && variants.length > 0) {
      setSelectedVariantId(variants[0].id)
    }
  }, [selectedVariantId, variants])

  const selectedVariant = useMemo(
    () => variants.find((variant) => variant.id === selectedVariantId),
    [selectedVariantId, variants]
  )
  const selectedProfile = selectedVariantId
    ? profilesByVariant.get(selectedVariantId)
    : undefined

  useEffect(() => {
    setForm(toFormState(selectedProfile))
  }, [selectedVariantId, selectedProfile])

  const setField = (field: keyof FiscalFormState, value: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }))
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedVariantId) {
        throw new Error("Selecione uma variante para continuar.")
      }

      const ncm = form.ncm.trim()
      const cest = form.cest.trim()
      const cfopOverride = form.cfop_override.trim()

      if (!/^\d{8}$/.test(ncm)) {
        throw new Error("NCM deve ter exatamente 8 digitos.")
      }

      if (cest.length > 0 && !/^\d{7}$/.test(cest)) {
        throw new Error("CEST deve ter 7 digitos quando informado.")
      }

      if (cfopOverride.length > 0 && !/^\d{4}$/.test(cfopOverride)) {
        throw new Error("CFOP override deve ter 4 digitos quando informado.")
      }

      const payload = {
        ncm,
        cest: cest || null,
        gtin: form.gtin.trim() || "SEM GTIN",
        origem: Number(form.origem),
        csosn: form.csosn,
        pis_cst: form.pis_cst,
        cofins_cst: form.cofins_cst,
        cfop_override: cfopOverride || null,
        unidade_medida: form.unidade_medida,
        aliquota_icms: parseRate(form.aliquota_icms),
        aliquota_pis: parseRate(form.aliquota_pis),
        aliquota_cofins: parseRate(form.aliquota_cofins),
      }

      if (selectedProfile) {
        return sdk.client.fetch(`/admin/products-fiscal/${selectedProfile.id}`, {
          method: "PUT",
          body: payload,
        })
      }

      return sdk.client.fetch("/admin/products-fiscal", {
        method: "POST",
        body: {
          variant_id: selectedVariantId,
          ...payload,
        },
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["product-fiscal-profiles", product.id],
      })
      toast.success("Perfil fiscal salvo.")
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel salvar o perfil fiscal."
      toast.error(message)
    },
  })

  const hasVariants = variants.length > 0
  const isBusy = saveMutation.isPending || isLoadingProfiles
  const isConfigured = Boolean(selectedProfile)

  return (
    <Container className="p-0 overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-ui-border-base">
        <div className="flex flex-col gap-y-1">
          <Heading level="h2">Fiscal por Variante</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Configure dados fiscais no cadastro nativo do produto.
          </Text>
        </div>
        {selectedVariantId ? (
          <Badge size="2xsmall" color={isConfigured ? "green" : "orange"} rounded="full">
            {isConfigured ? "Configurado" : "Pendente"}
          </Badge>
        ) : null}
      </div>

      <div className="flex flex-col gap-6 px-6 py-6">
        {isLoadingVariants ? (
          <Text size="small" className="text-ui-fg-subtle">
            Carregando variantes...
          </Text>
        ) : !hasVariants ? (
          <Text size="small" className="text-ui-fg-subtle">
            Este produto nao possui variantes para configuracao fiscal.
          </Text>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-y-2">
                <Label>Variante</Label>
                <Select
                  value={selectedVariantId}
                  onValueChange={(value) => setSelectedVariantId(value)}
                >
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione uma variante" />
                  </Select.Trigger>
                  <Select.Content>
                    {variants.map((variant) => (
                      <Select.Item key={variant.id} value={variant.id}>
                        {variant.title || variant.id}
                        {variant.sku ? ` (${variant.sku})` : ""}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>ID da variante</Label>
                <Input value={selectedVariant?.id || ""} disabled />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-y-2">
                <Label>NCM (8 digitos)</Label>
                <Input
                  value={form.ncm}
                  onChange={(e) => setField("ncm", e.target.value)}
                  maxLength={8}
                  placeholder="00000000"
                  disabled={isBusy}
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>CEST (opcional)</Label>
                <Input
                  value={form.cest}
                  onChange={(e) => setField("cest", e.target.value)}
                  maxLength={7}
                  placeholder="0000000"
                  disabled={isBusy}
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>CFOP Override (opcional)</Label>
                <Input
                  value={form.cfop_override}
                  onChange={(e) => setField("cfop_override", e.target.value)}
                  maxLength={4}
                  placeholder="0000"
                  disabled={isBusy}
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>GTIN</Label>
                <Input
                  value={form.gtin}
                  onChange={(e) => setField("gtin", e.target.value)}
                  placeholder="SEM GTIN"
                  disabled={isBusy}
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Unidade de Medida</Label>
                <Select
                  value={form.unidade_medida}
                  onValueChange={(value) => setField("unidade_medida", value)}
                >
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione" />
                  </Select.Trigger>
                  <Select.Content>
                    {UNIDADE_OPTIONS.map((option) => (
                      <Select.Item key={option.value} value={option.value}>
                        {option.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Origem</Label>
                <Select value={form.origem} onValueChange={(value) => setField("origem", value)}>
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione" />
                  </Select.Trigger>
                  <Select.Content>
                    {ORIGEM_OPTIONS.map((option) => (
                      <Select.Item key={option.value} value={option.value}>
                        {option.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>CSOSN</Label>
                <Select value={form.csosn} onValueChange={(value) => setField("csosn", value)}>
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione" />
                  </Select.Trigger>
                  <Select.Content>
                    {CSOSN_OPTIONS.map((option) => (
                      <Select.Item key={option.value} value={option.value}>
                        {option.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>PIS CST</Label>
                <Select value={form.pis_cst} onValueChange={(value) => setField("pis_cst", value)}>
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione" />
                  </Select.Trigger>
                  <Select.Content>
                    {PIS_COFINS_OPTIONS.map((option) => (
                      <Select.Item key={option.value} value={option.value}>
                        {option.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>COFINS CST</Label>
                <Select
                  value={form.cofins_cst}
                  onValueChange={(value) => setField("cofins_cst", value)}
                >
                  <Select.Trigger>
                    <Select.Value placeholder="Selecione" />
                  </Select.Trigger>
                  <Select.Content>
                    {PIS_COFINS_OPTIONS.map((option) => (
                      <Select.Item key={option.value} value={option.value}>
                        {option.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Aliquota ICMS (%)</Label>
                <Input
                  type="number"
                  value={form.aliquota_icms}
                  onChange={(e) => setField("aliquota_icms", e.target.value)}
                  disabled={isBusy}
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Aliquota PIS (%)</Label>
                <Input
                  type="number"
                  value={form.aliquota_pis}
                  onChange={(e) => setField("aliquota_pis", e.target.value)}
                  disabled={isBusy}
                />
              </div>
              <div className="flex flex-col gap-y-2">
                <Label>Aliquota COFINS (%)</Label>
                <Input
                  type="number"
                  value={form.aliquota_cofins}
                  onChange={(e) => setField("aliquota_cofins", e.target.value)}
                  disabled={isBusy}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                size="small"
                isLoading={saveMutation.isPending}
                disabled={isBusy || !selectedVariantId}
                onClick={() => saveMutation.mutate()}
              >
                Salvar Perfil Fiscal
              </Button>
            </div>
          </>
        )}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.after",
})

export default ProductFiscalWidget
