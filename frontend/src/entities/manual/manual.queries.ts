import { useQuery } from "@tanstack/react-query"
import { api, unwrap } from "@/shared/api"

export interface SourceRef {
  readonly manual: string
  readonly slug: string
  readonly page: number
  readonly quote?: string | undefined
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
