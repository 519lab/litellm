from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Generic, TypeVar

from pydantic import BaseModel, ConfigDict, ValidationError

import litellm

UNKNOWN_PROVIDER = "unknown"

Deployment = TypeVar("Deployment", bound=Mapping[str, object])


class _DeploymentParams(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)

    model: str | None = None
    custom_llm_provider: str | None = None


class _DeploymentInfo(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)

    litellm_provider: str | None = None
    access_groups: tuple[str, ...] | None = None
    direct_access: bool | None = None


class _DeploymentFacets(BaseModel):
    model_config = ConfigDict(extra="ignore", frozen=True)

    litellm_params: _DeploymentParams = _DeploymentParams()
    model_info: _DeploymentInfo = _DeploymentInfo()


@dataclass(frozen=True, slots=True)
class ModelInfoFilter:
    provider: str | None = None
    access_group: str | None = None
    direct_access_only: bool = False


@dataclass(frozen=True, slots=True)
class FilteredModels(Generic[Deployment]):
    matches: tuple[tuple[Deployment, str], ...]
    provider_counts: Mapping[str, int]


def _facets(deployment: Mapping[str, object]) -> _DeploymentFacets:
    try:
        return _DeploymentFacets.model_validate(deployment)
    except ValidationError:
        return _DeploymentFacets()


def _provider_from_model_name(model: str) -> str | None:
    try:
        _, provider, _, _ = litellm.get_llm_provider(model=model)
    except Exception:  # noqa: BLE001  # get_llm_provider raises assorted errors for names it cannot route
        return None
    return provider or None


def deployment_provider(deployment: Mapping[str, object]) -> str:
    facets = _facets(deployment)
    params = facets.litellm_params
    if params.custom_llm_provider:
        return params.custom_llm_provider
    from_name = _provider_from_model_name(params.model) if params.model else None
    return from_name or facets.model_info.litellm_provider or UNKNOWN_PROVIDER


def _in_scope(deployment: Mapping[str, object], model_filter: ModelInfoFilter) -> bool:
    info = _facets(deployment).model_info
    if model_filter.direct_access_only and info.direct_access is not True:
        return False
    return model_filter.access_group is None or model_filter.access_group in (info.access_groups or ())


def apply_model_info_filters(
    deployments: Sequence[Deployment],
    model_filter: ModelInfoFilter,
) -> FilteredModels[Deployment]:
    in_group = tuple(d for d in deployments if _in_scope(d, model_filter))
    with_provider = tuple((d, deployment_provider(d)) for d in in_group)
    return FilteredModels(
        matches=tuple(
            (d, provider)
            for d, provider in with_provider
            if model_filter.provider is None or provider == model_filter.provider
        ),
        provider_counts=dict(Counter(provider for _, provider in with_provider)),
    )
