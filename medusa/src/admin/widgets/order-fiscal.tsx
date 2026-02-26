import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useMemo, useState } from "react"
import { sdk } from "../lib/sdk"

type FiscalEvent = {
  id: string
  status: string
  mensagem?: string | null
  created_at?: string | null
}

type FiscalDocument = {
  id: string
  status: string
  ambiente?: string | null
  serie?: string | null
  numero_nf?: string | null
  nuvem_fiscal_id?: string | null
  chave_acesso?: string | null
  protocolo?: string | null
  mensagem_erro?: string | null
  url_danfe?: string | null
  url_xml?: string | null
  created_at?: string | null
  events?: FiscalEvent[]
}

type OrderFiscalResponse = {
  order_id: string
  fiscal_document: FiscalDocument | null
  fiscal_events: FiscalEvent[]
  fiscal_documents: FiscalDocument[]
}

type SyncFiscalStatusResponse = {
  order_id: string
  status: string
  changed: boolean
  skipped: boolean
}

const toDateTimeLabel = (value?: string | null) => {
  if (!value) {
    return "-"
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return value
  }

  return parsed.toLocaleString("pt-BR")
}

const formatStatus = (status?: string | null) => {
  const normalized = `${status ?? ""}`.trim().toLowerCase()
  if (!normalized) {
    return "sem_status"
  }

  return normalized
}

const statusLabel = (status?: string | null) => {
  const normalized = formatStatus(status)
  switch (normalized) {
    case "rascunho":
      return "Rascunho"
    case "pendente":
      return "Pendente"
    case "autorizado":
      return "Autorizado"
    case "rejeitado":
      return "Rejeitado"
    case "denegado":
      return "Denegado"
    case "cancelado":
      return "Cancelado"
    case "erro":
      return "Erro"
    default:
      return normalized
  }
}

const statusColor = (
  status?: string | null
): "green" | "orange" | "red" | "grey" => {
  const normalized = formatStatus(status)

  if (normalized === "autorizado") {
    return "green"
  }

  if (normalized === "pendente") {
    return "orange"
  }

  if (normalized === "erro" || normalized === "rejeitado" || normalized === "denegado") {
    return "red"
  }

  return "grey"
}

const isTerminalFiscalStatus = (status?: string | null) => {
  const normalized = formatStatus(status)
  return (
    normalized === "autorizado" ||
    normalized === "rejeitado" ||
    normalized === "denegado" ||
    normalized === "cancelado" ||
    normalized === "erro"
  )
}

const hasAuthorizedFiscalDocument = (fiscalDocuments: FiscalDocument[]) =>
  fiscalDocuments.some((document) => formatStatus(document.status) === "autorizado")

const canEmitFiscalDocument = (
  fiscalDocument: FiscalDocument | null,
  fiscalDocuments: FiscalDocument[]
) => {
  if (hasAuthorizedFiscalDocument(fiscalDocuments)) {
    return false
  }

  if (!fiscalDocument) {
    return true
  }

  const normalized = formatStatus(fiscalDocument.status)
  return normalized === "rascunho" || normalized === "erro"
}

const buildNfeFileBaseName = (fiscalDocument: FiscalDocument) => {
  const serie = `${fiscalDocument.serie ?? "0"}`.trim() || "0"
  const numero = `${fiscalDocument.numero_nf ?? "0"}`.trim() || "0"
  return `nfe_${serie}_${numero}_${fiscalDocument.id.slice(0, 8)}`
}

const OrderFiscalWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const queryClient = useQueryClient()
  const [isAutoSyncEnabled, setIsAutoSyncEnabled] = useState(true)

  const { data, isLoading, isError } = useQuery({
    queryKey: ["order-fiscal", order.id],
    queryFn: async () => {
      if (isAutoSyncEnabled) {
        try {
          await sdk.client.fetch<SyncFiscalStatusResponse>(
            `/admin/orders/${order.id}/fiscal/sync`,
            { method: "POST" }
          )
        } catch {
          // Em modo automatico, ignora erro de sync e tenta carregar o estado local atual.
        }
      }

      return sdk.client.fetch<OrderFiscalResponse>(`/admin/orders/${order.id}/fiscal`)
    },
    refetchInterval: isAutoSyncEnabled ? 3000 : false,
  })

  const invalidateFiscalQuery = async () => {
    await queryClient.invalidateQueries({
      queryKey: ["order-fiscal", order.id],
    })
  }

  const emitMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch(`/admin/orders/${order.id}/fiscal/emit`, {
        method: "POST",
        body: {},
      }),
    onSuccess: async () => {
      await invalidateFiscalQuery()
      setIsAutoSyncEnabled(true)
      toast.success("Solicitacao de emissao criada (preparo automatico).")
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel iniciar a emissao fiscal."
      toast.error(message)
    },
  })

  const syncMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch<SyncFiscalStatusResponse>(`/admin/orders/${order.id}/fiscal/sync`, {
        method: "POST",
      }),
    onSuccess: async (result) => {
      await invalidateFiscalQuery()
      if (result.changed) {
        toast.success("Status fiscal sincronizado com sucesso.")
      } else {
        toast.success("Sem alteracoes no status fiscal.")
      }
    },
    onError: (error: unknown) => {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Nao foi possivel sincronizar o status fiscal."
      toast.error(message)
    },
  })

  const fiscalDocument = data?.fiscal_document ?? null
  const fiscalDocuments = useMemo(() => {
    const documents = data?.fiscal_documents ?? []
    return [...documents].sort((left, right) => {
      const leftDate = new Date(left.created_at ?? 0).getTime()
      const rightDate = new Date(right.created_at ?? 0).getTime()
      return rightDate - leftDate
    })
  }, [data?.fiscal_documents])
  const fiscalEvents = data?.fiscal_events ?? []
  const hasAuthorized = hasAuthorizedFiscalDocument(fiscalDocuments)
  const canEmit = canEmitFiscalDocument(fiscalDocument, fiscalDocuments)
  const isBusy = emitMutation.isPending || syncMutation.isPending

  useEffect(() => {
    if (isAutoSyncEnabled && isTerminalFiscalStatus(fiscalDocument?.status)) {
      setIsAutoSyncEnabled(false)
    }
  }, [isAutoSyncEnabled, fiscalDocument?.status])

  const downloadRemoteFile = async (url: string, filename: string) => {
    try {
      const response = await fetch(url)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }

      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = objectUrl
      anchor.download = filename
      document.body.append(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(objectUrl)
      toast.success(`Arquivo salvo: ${filename}`)
    } catch {
      window.open(url, "_blank", "noopener,noreferrer")
      toast.success("Arquivo aberto em nova aba para download.")
    }
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div className="flex flex-col gap-y-1">
          <Heading level="h2">Fiscal</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Emita e acompanhe automaticamente o status da NF-e deste pedido.
          </Text>
        </div>
        <Badge
          size="2xsmall"
          color={statusColor(fiscalDocument?.status)}
          rounded="full"
        >
          {fiscalDocument ? statusLabel(fiscalDocument.status) : "Sem NF-e"}
        </Badge>
      </div>

      <div className="flex flex-col gap-4 px-6 py-4">
        {isLoading ? (
          <Text size="small" className="text-ui-fg-subtle">
            Carregando dados fiscais...
          </Text>
        ) : isError ? (
          <Text size="small" className="text-ui-fg-subtle">
            Nao foi possivel carregar os dados fiscais do pedido.
          </Text>
        ) : !fiscalDocument ? (
          <Text size="small" className="text-ui-fg-subtle">
            Nenhum documento fiscal criado para este pedido.
          </Text>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Numero
              </Text>
              <Text size="small" className="text-ui-fg-subtle">
                {fiscalDocument.serie ?? "-"} / {fiscalDocument.numero_nf ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Ambiente
              </Text>
              <Text size="small" className="text-ui-fg-subtle">
                {fiscalDocument.ambiente ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Nuvem Fiscal ID
              </Text>
              <Text size="small" className="text-ui-fg-subtle break-all">
                {fiscalDocument.nuvem_fiscal_id ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Chave de acesso
              </Text>
              <Text size="small" className="text-ui-fg-subtle break-all">
                {fiscalDocument.chave_acesso ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Protocolo
              </Text>
              <Text size="small" className="text-ui-fg-subtle break-all">
                {fiscalDocument.protocolo ?? "-"}
              </Text>
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" leading="compact" weight="plus">
                Criado em
              </Text>
              <Text size="small" className="text-ui-fg-subtle">
                {toDateTimeLabel(fiscalDocument.created_at)}
              </Text>
            </div>
            {fiscalDocument.mensagem_erro ? (
              <div className="md:col-span-2 flex flex-col gap-y-1">
                <Text size="small" leading="compact" weight="plus">
                  Mensagem de erro
                </Text>
                <Text size="small" className="text-ui-fg-subtle">
                  {fiscalDocument.mensagem_erro}
                </Text>
              </div>
            ) : null}
            {(fiscalDocument.url_danfe || fiscalDocument.url_xml) && (
              <div className="md:col-span-2 flex flex-col gap-y-1">
                <Text size="small" leading="compact" weight="plus">
                  Arquivos
                </Text>
                <div className="flex flex-col gap-y-1">
                  {fiscalDocument.url_danfe ? (
                    <a
                      href={fiscalDocument.url_danfe}
                      target="_blank"
                      rel="noreferrer"
                      className="text-ui-fg-interactive text-sm"
                    >
                      DANFE
                    </a>
                  ) : null}
                  {fiscalDocument.url_xml ? (
                    <a
                      href={fiscalDocument.url_xml}
                      target="_blank"
                      rel="noreferrer"
                      className="text-ui-fg-interactive text-sm"
                    >
                      XML
                    </a>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          <Button
            size="small"
            variant="secondary"
            disabled={isBusy}
            isLoading={syncMutation.isPending}
            onClick={() => syncMutation.mutate()}
          >
            Sincronizar agora
          </Button>
          <Button
            size="small"
            disabled={isBusy || !canEmit}
            isLoading={emitMutation.isPending}
            onClick={() => emitMutation.mutate()}
          >
            Emitir NF-e
          </Button>
        </div>
        <Text size="xsmall" className="text-ui-fg-subtle">
          {isAutoSyncEnabled
            ? "Sincronizacao automatica ativa a cada 3s."
            : "Sincronizacao automatica pausada (status final atingido)."}
        </Text>
        {hasAuthorized ? (
          <Text size="small" className="text-ui-fg-subtle">
            Este pedido ja possui NF-e autorizada. Nova emissao foi bloqueada.
          </Text>
        ) : null}

        <div className="flex flex-col gap-2">
          <Text size="small" leading="compact" weight="plus">
            Notas fiscais criadas
          </Text>
          {fiscalDocuments.length === 0 ? (
            <Text size="small" className="text-ui-fg-subtle">
              Nenhuma NF-e criada para este pedido.
            </Text>
          ) : (
            fiscalDocuments.map((document) => {
              const fileBaseName = buildNfeFileBaseName(document)
              return (
                <div
                  key={document.id}
                  className="border border-ui-border-base rounded-md px-3 py-2 flex flex-col gap-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <Text size="small" leading="compact" weight="plus">
                        NF-e {document.serie ?? "-"} / {document.numero_nf ?? "-"}
                      </Text>
                      <Text size="xsmall" className="text-ui-fg-subtle">
                        {toDateTimeLabel(document.created_at)}
                      </Text>
                    </div>
                    <Badge
                      size="2xsmall"
                      color={statusColor(document.status)}
                      rounded="full"
                    >
                      {statusLabel(document.status)}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={!document.url_danfe}
                      onClick={() =>
                        document.url_danfe
                          ? void downloadRemoteFile(
                              document.url_danfe,
                              `${fileBaseName}.pdf`
                            )
                          : undefined
                      }
                    >
                      Salvar PDF
                    </Button>
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={!document.url_xml}
                      onClick={() =>
                        document.url_xml
                          ? void downloadRemoteFile(
                              document.url_xml,
                              `${fileBaseName}.xml`
                            )
                          : undefined
                      }
                    >
                      Salvar XML
                    </Button>
                    {!document.url_danfe || !document.url_xml ? (
                      <Text size="small" className="text-ui-fg-subtle">
                        Arquivos ainda nao disponiveis.
                      </Text>
                    ) : null}
                  </div>
                </div>
              )
            })
          )}
        </div>

        <div className="flex flex-col gap-2">
          <Text size="small" leading="compact" weight="plus">
            Historico fiscal
          </Text>
          {fiscalEvents.length === 0 ? (
            <Text size="small" className="text-ui-fg-subtle">
              Sem eventos registrados para este pedido.
            </Text>
          ) : (
            fiscalEvents.map((event) => (
              <div
                key={event.id}
                className="border border-ui-border-base rounded-md px-3 py-2 flex flex-col gap-y-1"
              >
                <div className="flex items-center justify-between gap-3">
                  <Badge
                    size="2xsmall"
                    color={statusColor(event.status)}
                    rounded="full"
                  >
                    {statusLabel(event.status)}
                  </Badge>
                  <Text size="xsmall" className="text-ui-fg-subtle">
                    {toDateTimeLabel(event.created_at)}
                  </Text>
                </div>
                <Text size="small" className="text-ui-fg-subtle">
                  {event.mensagem ?? "-"}
                </Text>
              </div>
            ))
          )}
        </div>
      </div>
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.side.before",
})

export default OrderFiscalWidget
