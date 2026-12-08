import type { AllProxyModelsResponse, PaginatedModelInfoResponse, ProxyModel } from "./useModels";

export const mockProxyModel: ProxyModel = {
  id: "model-1",
  object: "model",
  created: 1234567890,
  owned_by: "openai",
};

export const mockPaginatedModelInfoResponse: PaginatedModelInfoResponse = {
  data: [{ id: "model-1", name: "Test Model" }],
  total_count: 1,
  current_page: 1,
  total_pages: 1,
  size: 50,
};

export const mockAllProxyModelsResponse: AllProxyModelsResponse = {
  data: [mockProxyModel],
};
