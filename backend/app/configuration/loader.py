import json
from functools import lru_cache
from pathlib import Path

from .models import CompanyConfig

CONFIGURATION_DIRECTORY = Path(__file__).resolve().parent.parent / "configurations"


@lru_cache(maxsize=32)
def load_configuration(configuration_id: str) -> CompanyConfig:
    path = CONFIGURATION_DIRECTORY / f"{configuration_id}.json"

    if not path.is_file():
        raise FileNotFoundError(configuration_id)

    with path.open("r", encoding="utf-8") as config_file:
        payload = json.load(config_file)

    return CompanyConfig.model_validate(payload)
