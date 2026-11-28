import { useQuery } from "@tanstack/react-query"
import { api, unwrap } from "@/shared/api"

export interface SourceRef {
  readonly manual: string
  readonly slug: string
  readonly page: number
  readonly quote?: string | undefined
  readonly figure?: boolean | undefined
}

export function sourceKey(source: SourceRef): string {
  return `${source.slug}-${source.page.toString()}`
}

export function useManualPage(source: SourceRef | null) {
  return useQuery({
    queryKey: ["manual-page", source?.slug, source?.page],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/v1/manuals/{slug}/pages/{pdf_page}", {
          params: { path: { slug: source?.slug ?? "", pdf_page: source?.page ?? 0 } },
          signal,
        }),
      ),
    enabled: source !== null,
    staleTime: Number.POSITIVE_INFINITY,
  })
}

export function useQuoteMarks(source: SourceRef) {
  const quote = source.quote?.trim() ?? ""
  return useQuery({
    queryKey: ["manual-marks", source.slug, source.page, quote],
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/api/v1/manuals/{slug}/pages/{pdf_page}/marks", {
          params: { path: { slug: source.slug, pdf_page: source.page }, query: { quote } },
          signal,
        }),
      ),
    enabled: quote !== "",
    staleTime: Number.POSITIVE_INFINITY,
  })
}

export function pageImageUrl(source: SourceRef): string {
  return `/api/v1/manuals/${encodeURIComponent(source.slug)}/pages/${source.page.toString()}/image`
}
