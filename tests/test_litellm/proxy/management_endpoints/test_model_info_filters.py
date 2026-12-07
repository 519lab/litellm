from litellm.proxy.management_endpoints.model_info_filters import (
    UNKNOWN_PROVIDER,
    ModelInfoFilter,
    apply_model_info_filters,
    deployment_provider,
)


def _deployment(model: str, **extra: object) -> dict[str, object]:
    return {"model_name": model, "litellm_params": {"model": model}, **extra}


CLAUDE = _deployment("anthropic/claude-haiku-5-5", model_info={"access_groups": ["fast"]})
GPT = _deployment("gpt-5.1", model_info={"access_groups": ["fast", "big"]})
CUSTOM = {
    "model_name": "local",
    "litellm_params": {"model": "my-model", "custom_llm_provider": "hosted_vllm"},
    "model_info": {},
}
AGENT = {"model_name": "a2a/helper", "litellm_params": {"model": "helper", "custom_llm_provider": "a2a"}}


def test_provider_prefers_the_explicit_provider_then_the_routed_one_then_the_cost_map():
    assert deployment_provider(CUSTOM) == "hosted_vllm"
    assert deployment_provider(CLAUDE) == "anthropic"
    assert deployment_provider(GPT) == "openai"
    assert (
        deployment_provider(
            {"litellm_params": {"model": "not-a-routable-name"}, "model_info": {"litellm_provider": "bedrock"}}
        )
        == "bedrock"
    )


def test_provider_is_unknown_when_nothing_identifies_it_or_the_row_is_malformed():
    assert deployment_provider({"litellm_params": {"model": "not-a-routable-name"}}) == UNKNOWN_PROVIDER
    assert deployment_provider({"litellm_params": "not a mapping"}) == UNKNOWN_PROVIDER
    assert deployment_provider({}) == UNKNOWN_PROVIDER


def test_no_filter_keeps_every_row_in_order_and_counts_each_provider():
    result = apply_model_info_filters([CLAUDE, GPT, CUSTOM, AGENT], ModelInfoFilter())

    assert result.matches == ((CLAUDE, "anthropic"), (GPT, "openai"), (CUSTOM, "hosted_vllm"), (AGENT, "a2a"))
    assert result.provider_counts == {"anthropic": 1, "openai": 1, "hosted_vllm": 1, "a2a": 1}


def test_provider_filter_narrows_the_rows_but_not_the_counts_so_every_chip_keeps_its_number():
    result = apply_model_info_filters([CLAUDE, GPT, CUSTOM], ModelInfoFilter(provider="openai"))

    assert result.matches == ((GPT, "openai"),)
    assert result.provider_counts == {"anthropic": 1, "openai": 1, "hosted_vllm": 1}


def test_access_group_filter_narrows_both_the_rows_and_the_counts():
    result = apply_model_info_filters([CLAUDE, GPT, CUSTOM, AGENT], ModelInfoFilter(access_group="big"))

    assert result.matches == ((GPT, "openai"),)
    assert result.provider_counts == {"openai": 1}


def test_filters_combine():
    both = apply_model_info_filters([CLAUDE, GPT], ModelInfoFilter(provider="anthropic", access_group="fast"))
    none = apply_model_info_filters([CLAUDE, GPT], ModelInfoFilter(provider="anthropic", access_group="big"))

    assert both.matches == ((CLAUDE, "anthropic"),)
    assert none.matches == ()
    assert none.provider_counts == {"openai": 1}


def test_direct_access_filter_keeps_only_rows_marked_directly_accessible_and_counts_within_them():
    direct = _deployment("anthropic/claude-haiku-5-5", model_info={"direct_access": True})
    team_only = _deployment("openai/gpt-5.1", model_info={"direct_access": False})
    unmarked = _deployment("openai/gpt-5.1")

    result = apply_model_info_filters([direct, team_only, unmarked], ModelInfoFilter(direct_access_only=True))

    assert result.matches == ((direct, "anthropic"),)
    assert result.provider_counts == {"anthropic": 1}
