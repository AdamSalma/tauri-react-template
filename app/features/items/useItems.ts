import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useBridge, type ItemPatch, type NewItem } from '@/bridge';

/** Cache key for the item list. NativeEvents also invalidates it when another window changes an item. */
export const ITEMS_QUERY_KEY = ['items'] as const;

export interface UpdateItemRequest {
  id: string;
  patch: ItemPatch;
}

export function useItems() {
  const bridge = useBridge();
  return useQuery({
    queryKey: ITEMS_QUERY_KEY,
    queryFn: () => bridge.items.list(),
  });
}

function useInvalidateItems() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ITEMS_QUERY_KEY });
}

export function useCreateItem() {
  const bridge = useBridge();
  const invalidate = useInvalidateItems();
  return useMutation({
    mutationFn: (input: NewItem) => bridge.items.create(input),
    onSuccess: () => invalidate(),
  });
}

export function useUpdateItem() {
  const bridge = useBridge();
  const invalidate = useInvalidateItems();
  return useMutation({
    mutationFn: ({ id, patch }: UpdateItemRequest) => bridge.items.update(id, patch),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteItem() {
  const bridge = useBridge();
  const invalidate = useInvalidateItems();
  return useMutation({
    mutationFn: (id: string) => bridge.items.remove(id),
    onSuccess: () => invalidate(),
  });
}
