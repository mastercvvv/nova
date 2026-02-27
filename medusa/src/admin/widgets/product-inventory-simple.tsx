import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminProduct, DetailWidgetProps } from "@medusajs/framework/types"
import {
  Badge,
  Button,
  Container,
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
  manage_inventory?: boolean | null
  inventory_items?: Array<{
    inventory_item_id?: string | null
  }> | null
}

type StockLocationLite = {
  id: string
  name?: string | null
}

type InventoryLevelLite = {
  id: string
  location_id: string
  stocked_quantity?: number | null
  reserved_quantity?: number | null
  incoming_quantity?: number | null
  available_quantity?: number | null
}

type SimplifiedInventoryMetadata = {
  enabled?: boolean
  location_id?: string | null
}

const METADATA_KEY = "nova_simplified_inventory"

const toRecord = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return {}
  }
  return value as Record<string, unknown>
}

const getSettingsFromMetadata = (metadata: unknown) => {
  const root = toRecord(metadata)
  const raw = root[METADATA_KEY]
  const settings = toRecord(raw) as SimplifiedInventoryMetadata

  return {
    enabled: typeof settings.enabled === "boolean" ? settings.enabled : true,
    location_id: typeof settings.location_id === "string" ? settings.location_id : "",
  }
}

const getInventoryItemId = (variant: ProductVariantLite | null | undefined) => {
  if (!variant?.inventory_items?.length) {
    return ""
  }

  const firstLinkedItem = variant.inventory_items.find(
    (entry) => typeof entry.inventory_item_id === "string" && entry.inventory_item_id.length > 0
  )

  return firstLinkedItem?.inventory_item_id ?? ""
}

const parseStockedQuantity = (value: string) => {
  const normalized = value.trim().replace(",", ".")
  const parsed = Number(normalized)

  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new Error("Informe uma quantidade valida (numero >= 0).")
  }

  return parsed
}

const ProductInventorySimpleWidget = ({ data: product }: DetailWidgetProps<AdminProduct>) => {
  const queryClient = useQueryClient()

  const parsedSettings = useMemo(
    () => getSettingsFromMetadata((product as { metadata?: unknown }).metadata),
    [product]
  )

  const [mode, setMode] = useState<"simplified" | "native">(
    parsedSettings.enabled ? "simplified" : "native"
  )
  const [locationId, setLocationId] = useState(parsedSettings.location_id)
  const [selectedVariantId, setSelectedVariantId] = useState("")
  const [quantityInput, setQuantityInput] = useState("0")

  const isSimplifiedMode = mode === "simplified"

  const { data: variantsData, isLoading: isLoadingVariants } = useQuery({
    queryKey: ["inventory-simple-variants", product.id],
    queryFn: () =>
      sdk.admin.product.listVariants(product.id, {
        limit: 100,
        fields: "id,title,sku,manage_inventory,*inventory_items",
      }),
  })

  const variants = useMemo(
    () => ((variantsData?.variants ?? []) as ProductVariantLite[]),
    [variantsData?.variants]
  )

  useEffect(() => {
    if (!selectedVariantId && variants.length > 0) {
      setSelectedVariantId(variants[0].id)
      return
    }

    if (selectedVariantId && !variants.some((variant) => variant.id === selectedVariantId)) {
      setSelectedVariantId(variants[0]?.id ?? "")
    }
  }, [selectedVariantId, variants])

  const { data: stockLocationsData, isLoading: isLoadingLocations } = useQuery({
    queryKey: ["inventory-simple-locations"],
    queryFn: () =>
      sdk.admin.stockLocation.list({
        limit: 100,
        fields: "id,name",
      }),
  })

  const stockLocations = useMemo(
    () => ((stockLocationsData?.stock_locations ?? []) as StockLocationLite[]),
    [stockLocationsData?.stock_locations]
  )

  useEffect(() => {
    setMode(parsedSettings.enabled ? "simplified" : "native")
    setLocationId(parsedSettings.location_id)
  }, [parsedSettings.enabled, parsedSettings.location_id, product.id])

  useEffect(() => {
    if (!locationId && stockLocations.length > 0) {
      setLocationId(stockLocations[0].id)
    }
  }, [locationId, stockLocations])

  const selectedVariant = useMemo(
    () => variants.find((variant) => variant.id === selectedVariantId) ?? null,
    [selectedVariantId, variants]
  )

  const inventoryItemId = useMemo(() => getInventoryItemId(selectedVariant), [selectedVariant])

  const { data: levelsData, isLoading: isLoadingLevels } = useQuery({
    queryKey: ["inventory-simple-levels", inventoryItemId],
    queryFn: () =>
      sdk.admin.inventoryItem.listLevels(inventoryItemId, {
        limit: 100,
        fields: "id,location_id,stocked_quantity,reserved_quantity,incoming_quantity,available_quantity",
      }),
    enabled: Boolean(inventoryItemId),
  })

  const levels = useMemo(
    () => ((levelsData?.inventory_levels ?? []) as InventoryLevelLite[]),
    [levelsData?.inventory_levels]
  )

  const levelForLocation = useMemo(() => {
    if (!locationId) {
      return null
    }

    return levels.find((level) => level.location_id === locationId) ?? null
  }, [levels, locationId])

  useEffect(() => {
    const stocked = levelForLocation?.stocked_quantity ?? 0
    setQuantityInput(`${stocked}`)
  }, [levelForLocation?.id, levelForLocation?.stocked_quantity, locationId, selectedVariantId])

  const saveModeMutation = useMutation({
    mutationFn: async () => {
      if (isSimplifiedMode && !locationId) {
        throw new Error("Selecione uma location para o modo simplificado.")
      }

      const existingMetadata = toRecord((product as { metadata?: unknown }).metadata)

      return sdk.admin.product.update(product.id, {
        metadata: {
          ...existingMetadata,
          [METADATA_KEY]: {
            enabled: isSimplifiedMode,
            location_id: isSimplifiedMode ? locationId : null,
          },
        },
      })
    },
    onSuccess: () => {
      toast.success("Configuracao de estoque salva.")
      queryClient.invalidateQueries({ queryKey: ["product", product.id] })
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Falha ao salvar configuracao.")
    },
  })

  const saveStockMutation = useMutation({
    mutationFn: async () => {
      if (!isSimplifiedMode) {
        throw new Error("Ative o modo simplificado para usar este campo.")
      }

      if (!locationId) {
        throw new Error("Selecione uma location.")
      }

      if (!selectedVariant) {
        throw new Error("Selecione uma variante.")
      }

      if (selectedVariant.manage_inventory === false) {
        throw new Error("A variante esta com controle de inventario desativado.")
      }

      if (!inventoryItemId) {
        throw new Error("Nao foi encontrado inventory item para esta variante.")
      }

      const stockedQuantity = parseStockedQuantity(quantityInput)

      if (levelForLocation?.id) {
        await sdk.admin.inventoryItem.batchInventoryItemLocationLevels(inventoryItemId, {
          update: [
            {
              id: levelForLocation.id,
              location_id: locationId,
              stocked_quantity: stockedQuantity,
            },
          ],
        })
      } else {
        await sdk.admin.inventoryItem.batchInventoryItemLocationLevels(inventoryItemId, {
          create: [
            {
              location_id: locationId,
              stocked_quantity: stockedQuantity,
            },
          ],
        })
      }
    },
    onSuccess: () => {
      toast.success("Estoque atualizado.")
      queryClient.invalidateQueries({ queryKey: ["inventory-simple-levels", inventoryItemId] })
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Falha ao atualizar estoque.")
    },
  })

  const isBusy = saveModeMutation.isPending || saveStockMutation.isPending
  const hasVariants = variants.length > 0

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Text size="small" leading="compact" weight="plus">
            Estoque simplificado
          </Text>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Campo unico de estoque no cadastro do produto, usando location em segundo plano.
          </Text>
        </div>
        <Badge color={isSimplifiedMode ? "green" : "grey"}>
          {isSimplifiedMode ? "Simplificado" : "Nativo"}
        </Badge>
      </div>

      <div className="flex flex-col gap-y-4 px-6 py-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-y-2">
            <Label>Modo de estoque</Label>
            <Select
              value={mode}
              onValueChange={(value) => setMode(value as "simplified" | "native")}
              disabled={isBusy}
            >
              <Select.Trigger>
                <Select.Value placeholder="Selecione" />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="simplified">Simplificado</Select.Item>
                <Select.Item value="native">Nativo (original Medusa)</Select.Item>
              </Select.Content>
            </Select>
          </div>

          <div className="flex flex-col gap-y-2">
            <Label>Location padrao</Label>
            <Select
              value={locationId}
              onValueChange={setLocationId}
              disabled={isBusy || isLoadingLocations || stockLocations.length === 0}
            >
              <Select.Trigger>
                <Select.Value
                  placeholder={
                    isLoadingLocations ? "Carregando locations..." : "Selecione uma location"
                  }
                />
              </Select.Trigger>
              <Select.Content>
                {stockLocations.map((location) => (
                  <Select.Item key={location.id} value={location.id}>
                    {location.name?.trim() || location.id}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>
        </div>

        <div className="flex justify-end">
          <Button
            size="small"
            variant="secondary"
            isLoading={saveModeMutation.isPending}
            disabled={isBusy}
            onClick={() => saveModeMutation.mutate()}
          >
            Salvar configuracao
          </Button>
        </div>

        {!isSimplifiedMode ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Modo nativo ativo. O Medusa volta ao fluxo original de inventory sem perder dados.
          </Text>
        ) : !hasVariants ? (
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Este produto nao possui variantes para controle de estoque.
          </Text>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-y-2">
                <Label>Variante</Label>
                <Select
                  value={selectedVariantId}
                  onValueChange={setSelectedVariantId}
                  disabled={isBusy || isLoadingVariants}
                >
                  <Select.Trigger>
                    <Select.Value
                      placeholder={isLoadingVariants ? "Carregando variantes..." : "Selecione"}
                    />
                  </Select.Trigger>
                  <Select.Content>
                    {variants.map((variant) => (
                      <Select.Item key={variant.id} value={variant.id}>
                        {variant.title?.trim() || variant.id}
                        {variant.sku ? ` (${variant.sku})` : ""}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>

              <div className="flex flex-col gap-y-2">
                <Label>Estoque (quantidade)</Label>
                <Input
                  type="number"
                  min={0}
                  step="any"
                  value={quantityInput}
                  onChange={(e) => setQuantityInput(e.target.value)}
                  disabled={
                    isBusy ||
                    !selectedVariant ||
                    selectedVariant.manage_inventory === false ||
                    !locationId ||
                    !inventoryItemId ||
                    isLoadingLevels
                  }
                />
              </div>
            </div>

            {selectedVariant?.manage_inventory === false ? (
              <Text size="small" leading="compact" className="text-ui-fg-subtle">
                Esta variante esta sem controle de inventario. Ative o controle de inventario na
                variante para usar este campo.
              </Text>
            ) : null}

            <div className="flex justify-end">
              <Button
                size="small"
                isLoading={saveStockMutation.isPending}
                disabled={
                  isBusy ||
                  !selectedVariantId ||
                  !locationId ||
                  !inventoryItemId ||
                  selectedVariant?.manage_inventory === false
                }
                onClick={() => saveStockMutation.mutate()}
              >
                Salvar estoque
              </Button>
            </div>
          </>
        )}
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.before",
})

export default ProductInventorySimpleWidget
